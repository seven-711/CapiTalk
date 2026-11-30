#!/usr/bin/env node
/**
 * CapiTalk Supabase PostgreSQL Dump -> Cloud Firestore Migration Script
 *
 * Parses PostgreSQL `COPY "public"."<table>" (...) FROM stdin;` blocks from
 * `supabase/backup_full_utf8.sql` and batch-writes all 18 CapiTalk collections
 * into Cloud Firestore using `firebase-admin`.
 *
 * Usage:
 *   node scripts/migrate-supabase-to-firebase.mjs --dry-run
 *   node scripts/migrate-supabase-to-firebase.mjs --skip=messages
 *   node scripts/migrate-supabase-to-firebase.mjs --only=messages --batch-limit=15000
 *
 * Environment:
 *   Reads FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL
 *   + FIREBASE_PRIVATE_KEY) from `.env.local` or process.env.
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const args = process.argv.slice(2);
const getArg = (prefix) => {
  const found = args.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
};
const hasFlag = (flag) => args.includes(flag);

const SQL_PATH = path.resolve(process.cwd(), getArg('--file=') || 'supabase/backup_full_utf8.sql');
const DRY_RUN = hasFlag('--dry-run');
const KEEP_DATA_URLS = hasFlag('--keep-data-urls');
const ONLY_TABLES = getArg('--only=') ? new Set(getArg('--only=').split(',').map((s) => s.trim()).filter(Boolean)) : null;
const SKIP_TABLES = new Set((getArg('--skip=') || '').split(',').map((s) => s.trim()).filter(Boolean));
const MAX_ROWS_PER_TABLE = getArg('--limit=') ? Number(getArg('--limit=')) : Infinity;

// Ordered so critical small collections land before 50k+ historical chat messages
// (important on Firebase Spark's 20,000 writes/day free quota).
const IMPORT_PRIORITY = [
  'departments',
  'users',
  'blocks',
  'banned_users',
  'freedom_posts',
  'freedom_comments',
  'midterm_comments',
  'midterm_comment_replies',
  'midterm_reactions',
  'loudspeaker_bookings',
  'notifications',
  'reports',
  'feedback',
  'broadcasts',
  'chat_rooms',
  'device_sessions',
  'queue',
  'messages',
];

function loadEnvFiles() {
  for (const filename of ['.env.local', '.env']) {
    const envPath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(envPath)) continue;
    const content = fs.readFileSync(envPath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

function unescapePgCopyField(raw) {
  if (raw === '\\N') return null;
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[++i];
      switch (next) {
        case 'n': out += '\n'; break;
        case 'r': out += '\r'; break;
        case 't': out += '\t'; break;
        case 'b': out += '\b'; break;
        case 'f': out += '\f'; break;
        case 'v': out += '\v'; break;
        case '\\': out += '\\'; break;
        default: out += next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function parsePgArray(val) {
  if (val == null) return [];
  if (Array.isArray(val)) return val;
  const trimmed = String(val).trim();
  if (trimmed === '{}' || trimmed === '') return [];
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return [trimmed];

  const inner = trimmed.slice(1, -1);
  const items = [];
  let cur = '';
  let inQuotes = false;
  let escaped = false;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (escaped) {
      cur += ch;
      escaped = false;
    } else if (ch === '\\') {
      escaped = true;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      items.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  items.push(cur);
  return items.filter((x) => x !== 'NULL' && x.length > 0);
}

function parseBool(val, fallback = false) {
  if (val == null) return fallback;
  if (typeof val === 'boolean') return val;
  return val === 't' || val === 'true' || val === '1';
}

function parseIntSafe(val, fallback = 0) {
  if (val == null || val === '') return fallback;
  const n = Number.parseInt(String(val), 10);
  return Number.isFinite(n) ? n : fallback;
}

function parseJsonSafe(val, fallback = null) {
  if (val == null || val === '') return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function normalizeIsoTimestamp(val, fallbackNow = false) {
  if (val == null || val === '') return fallbackNow ? new Date().toISOString() : null;
  const str = String(val).trim();
  // PostgreSQL format: "2026-08-15 16:45:08.569947+00" -> ISO-8601
  const normalized = str.includes('T') ? str : str.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00');
  const d = new Date(normalized);
  if (!Number.isNaN(d.getTime())) return d.toISOString();
  return fallbackNow ? new Date().toISOString() : str;
}

function sanitizeImageUrl(val) {
  if (!val) return null;
  const str = String(val);
  if (!KEEP_DATA_URLS && str.startsWith('data:')) {
    return null;
  }
  if (str.length > 500_000) return null;
  return str;
}

function buildTargetKeys(targetId, targetAlias) {
  const keys = new Set();
  const cleanId = (targetId || '').trim().toLowerCase();
  const cleanName = (targetAlias || '').trim().toLowerCase().replace(/^@/, '');
  if (cleanId) keys.add(cleanId);
  if (cleanName) {
    keys.add(cleanName);
    keys.add(`@${cleanName}`);
  }
  return Array.from(keys);
}

async function parseSqlBackup(filePath) {
  const tables = new Map();
  const rl = readline.createInterface({
    input: fs.createReadStream(filePath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  let currentTable = null;
  let currentColumns = [];
  let strippedImagesCount = 0;

  for await (const line of rl) {
    if (!currentTable) {
      const m = line.match(/^COPY\s+"public"\."([^"]+)"\s+\((.+)\)\s+FROM\s+stdin;$/i);
      if (m) {
        currentTable = m[1];
        currentColumns = m[2].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        if (!tables.has(currentTable)) tables.set(currentTable, []);
      }
      continue;
    }

    if (line === '\\.') {
      currentTable = null;
      currentColumns = [];
      continue;
    }

    const rawValues = line.split('\t');
    const row = {};
    for (let i = 0; i < currentColumns.length; i++) {
      row[currentColumns[i]] = i < rawValues.length ? unescapePgCopyField(rawValues[i]) : null;
    }
    tables.get(currentTable).push(row);
  }

  // Transform rows to match Firestore schema and compute cross-table links
  const commentsPerPost = new Map();
  const rawComments = tables.get('freedom_comments') || [];
  for (const c of rawComments) {
    if (c.post_id) {
      commentsPerPost.set(c.post_id, (commentsPerPost.get(c.post_id) || 0) + 1);
    }
  }

  const midtermCommentPostId = new Map();
  for (const mc of tables.get('midterm_comments') || []) {
    if (mc.id) midtermCommentPostId.set(mc.id, mc.post_id || 'midterm_szn_post_1');
  }

  const transformed = new Map();

  for (const [table, rows] of tables.entries()) {
    const out = [];
    for (const r of rows) {
      switch (table) {
        case 'banned_users': {
          const docId = (r.user_id || r.ip_address || r.device_id || `ban_${out.length}`).replace(/[^a-zA-Z0-9_.-]/g, '_');
          out.push({
            docId,
            data: {
              user_id: r.user_id || docId,
              banned_at: normalizeIsoTimestamp(r.banned_at, true),
              device_id: r.device_id || null,
              ip_address: r.ip_address || null,
              username: r.username || null,
              username_lower: r.username ? String(r.username).toLowerCase() : null,
              reason: r.reason || null,
            },
          });
          break;
        }

        case 'blocks': {
          const docId = r.id || `${r.blocker_id}_${r.blocked_id}`;
          out.push({
            docId,
            data: {
              id: docId,
              blocker_id: r.blocker_id,
              blocked_id: r.blocked_id,
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'broadcasts': {
          const docId = r.id || `bc_${out.length}`;
          out.push({
            docId,
            data: {
              id: docId,
              owner_id: r.owner_id || null,
              owner_name: r.owner_name || null,
              title: r.title || null,
              description: r.description || null,
              message: r.description || r.title || '',
              image_url: sanitizeImageUrl(r.image_url),
              action_url: r.action_url || null,
              status: r.status || 'active',
              starts_at: normalizeIsoTimestamp(r.starts_at),
              ends_at: normalizeIsoTimestamp(r.ends_at),
              duration_minutes: r.duration_minutes != null ? parseIntSafe(r.duration_minutes) : null,
              impressions_count: parseIntSafe(r.impressions_count, 0),
              clicks_count: parseIntSafe(r.clicks_count, 0),
              created_at: normalizeIsoTimestamp(r.created_at, true),
              updated_at: normalizeIsoTimestamp(r.updated_at, true),
            },
          });
          break;
        }

        case 'chat_rooms': {
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              user_one: r.user_one,
              user_two: r.user_two,
              status: r.status || 'ended',
              started_at: normalizeIsoTimestamp(r.started_at, true),
              ended_at: normalizeIsoTimestamp(r.ended_at),
            },
          });
          break;
        }

        case 'departments': {
          const docId = String(r.id);
          out.push({
            docId,
            data: {
              id: parseIntSafe(r.id),
              name: r.name,
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'device_sessions': {
          const docId = r.device_id || r.id;
          out.push({
            docId,
            data: {
              id: r.id || docId,
              device_id: r.device_id,
              ip_address: r.ip_address || null,
              post_count: parseIntSafe(r.post_count, 0),
              risk_score: parseIntSafe(r.risk_score, 0),
              is_banned: parseBool(r.is_banned, false),
              last_post_at: normalizeIsoTimestamp(r.last_post_at),
              created_at: normalizeIsoTimestamp(r.created_at, true),
              updated_at: normalizeIsoTimestamp(r.updated_at, true),
            },
          });
          break;
        }

        case 'feedback': {
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              user_id: r.user_id || null,
              username: r.username || 'Anonymous Student',
              category: r.category || 'general',
              rating: parseIntSafe(r.rating, 5),
              message: r.message || '',
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'freedom_comments': {
          const liked = parsePgArray(r.liked_by_users);
          const sanitizedAvatar = sanitizeImageUrl(r.author_avatar);
          if (r.author_avatar && !sanitizedAvatar) strippedImagesCount++;
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              post_id: r.post_id,
              author_id: r.author_id || null,
              author_alias: r.author_alias || 'Anon Student',
              department: r.department || 'General',
              author_avatar: sanitizedAvatar,
              author_bio: r.author_bio || null,
              message: r.message || '',
              reply_to_comment_id: r.reply_to_comment_id || null,
              reply_to_alias: r.reply_to_alias || null,
              likes_count: Math.max(parseIntSafe(r.likes_count, 0), liked.length),
              liked_by_users: liked,
              is_admin: r.author_alias === 'Admin',
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'freedom_posts': {
          const liked = parsePgArray(r.liked_by_users);
          let baseColor = r.color || '#ffc900';
          if (baseColor.includes('||')) {
            baseColor = baseColor.split('||')[0] || '#ffc900';
          }
          const sanitizedImage = sanitizeImageUrl(r.image_url);
          if (r.image_url && !sanitizedImage) strippedImagesCount++;
          const sanitizedAvatar = sanitizeImageUrl(r.author_avatar);
          if (r.author_avatar && !sanitizedAvatar) strippedImagesCount++;

          out.push({
            docId: r.id,
            data: {
              id: r.id,
              title: null,
              author_id: r.author_id || null,
              author_alias: r.author_alias || 'Anon Student',
              department: r.department || 'General',
              author_avatar: sanitizedAvatar,
              author_bio: r.author_bio || null,
              message: r.message || '',
              color: baseColor,
              likes_count: Math.max(parseIntSafe(r.likes_count, 0), liked.length),
              liked_by_users: liked,
              liked_by_profiles: parseJsonSafe(r.liked_by_profiles, {}),
              comments_count: commentsPerPost.get(r.id) || 0,
              is_admin: r.author_alias === 'Admin' || r.author_alias === '👑 CapiTalk Admin',
              is_pinned: parseBool(r.is_pinned, false),
              pinned_at: normalizeIsoTimestamp(r.pinned_at),
              status: r.status || 'approved',
              song_title: r.song_title || null,
              song_artist: r.song_artist || null,
              song_image_url: sanitizeImageUrl(r.song_image_url),
              song_preview_url: sanitizeImageUrl(r.song_preview_url),
              song_link: sanitizeImageUrl(r.song_link),
              dedicated_to: r.dedicated_to || null,
              poll_question: r.poll_question || null,
              poll_options: parseJsonSafe(r.poll_options, null),
              image_url: r.image_type === 'gif' ? sanitizedImage : null,
              image_type: r.image_type === 'gif' && sanitizedImage ? 'gif' : null,
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'loudspeaker_bookings': {
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              user_id: r.user_id,
              author_alias: r.author_alias,
              department: r.department,
              message: r.message,
              theme_color: r.theme_color || null,
              song_title: r.song_title || null,
              song_artist: r.song_artist || null,
              scheduled_at: normalizeIsoTimestamp(r.scheduled_at, true),
              slot_label: r.slot_label || null,
              duration_seconds: parseIntSafe(r.duration_seconds, 30),
              status: r.status || 'completed',
              reaction_counts: parseJsonSafe(r.reaction_counts, { fire: 0, heart: 0, clap: 0, horn: 0 }),
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'messages': {
          const sanitizedImg = sanitizeImageUrl(r.image_url);
          if (r.image_url && !sanitizedImg) strippedImagesCount++;
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              room_id: r.room_id,
              sender_id: r.sender_id,
              sender_username: r.sender_username || 'Student',
              message: r.message || '',
              image_url: sanitizedImg,
              reply_to_id: r.reply_to_id || null,
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'midterm_comments': {
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              post_id: r.post_id || 'midterm_szn_post_1',
              author_id: r.author_id || null,
              author: r.author || 'CU Student',
              department: r.department || 'General',
              avatar_url: sanitizeImageUrl(r.avatar_url),
              avatar_color: r.avatar_color || '#701a31',
              text: r.text || '',
              likes_count: parseIntSafe(r.likes_count, 0),
              liked_by_users: parsePgArray(r.liked_by_users),
              created_at: parseIntSafe(r.created_at, Date.now()),
              created_at_tz: normalizeIsoTimestamp(r.created_at_tz),
            },
          });
          break;
        }

        case 'midterm_comment_replies': {
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              comment_id: r.comment_id,
              post_id: midtermCommentPostId.get(r.comment_id) || 'midterm_szn_post_1',
              author_id: r.author_id || null,
              author: r.author || 'CU Student',
              department: r.department || 'General',
              avatar_url: sanitizeImageUrl(r.avatar_url),
              text: r.text || '',
              likes_count: parseIntSafe(r.likes_count, 0),
              liked_by_users: parsePgArray(r.liked_by_users),
              created_at: parseIntSafe(r.created_at, Date.now()),
              created_at_tz: normalizeIsoTimestamp(r.created_at_tz),
            },
          });
          break;
        }

        case 'midterm_reactions': {
          const docId = `${r.post_id || 'midterm_szn_post_1'}_${r.user_id || r.id}`;
          out.push({
            docId,
            data: {
              id: docId,
              post_id: r.post_id || 'midterm_szn_post_1',
              user_id: r.user_id,
              user_name: r.user_name || 'CU Student',
              reaction_type: r.reaction_type || 'like',
              created_at: normalizeIsoTimestamp(r.created_at, true),
              updated_at: normalizeIsoTimestamp(r.updated_at, true),
            },
          });
          break;
        }

        case 'notifications': {
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              target_user_id: r.target_user_id,
              target_keys: buildTargetKeys(r.target_user_id, null),
              post_id: r.post_id || 'legacy_post',
              type: r.type || 'comment',
              actor_alias: r.actor_alias || 'CU Student',
              actor_department: r.actor_department || 'General',
              message_snippet: r.message_snippet || '',
              comment_text: r.comment_text || null,
              admin_remark: r.admin_remark || null,
              read: parseBool(r.read, false),
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'queue': {
          const docId = r.user_id || r.id;
          out.push({
            docId,
            data: {
              id: docId,
              user_id: r.user_id,
              filter: ['anyone', 'same', 'different'].includes(r.filter) ? r.filter : 'anyone',
              searching_since: normalizeIsoTimestamp(r.searching_since, true),
            },
          });
          break;
        }

        case 'reports': {
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              reporter_id: r.reporter_id,
              reporter_username: r.reporter_username || null,
              reported_user_id: r.reported_user_id,
              reported_username: r.reported_username || null,
              reason: r.reason || 'Report',
              description: r.description || null,
              status: r.status || 'pending',
              admin_remark: r.admin_remark || null,
              target_type: r.target_type || null,
              post_id: r.post_id || null,
              post_message: r.post_message || null,
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        case 'users': {
          const sanitizedAvatar = sanitizeImageUrl(r.avatar_url);
          if (r.avatar_url && !sanitizedAvatar) strippedImagesCount++;
          out.push({
            docId: r.id,
            data: {
              id: r.id,
              username: r.username,
              username_lower: r.username ? String(r.username).toLowerCase() : null,
              department: r.department || 'General',
              avatar_url: sanitizedAvatar,
              bio: r.bio || null,
              status: r.status || 'offline',
              is_banned: parseBool(r.is_banned, false),
              skipped_partner_ids: [],
              created_at: normalizeIsoTimestamp(r.created_at, true),
            },
          });
          break;
        }

        default: {
          const docId = r.id || `${table}_${out.length}`;
          out.push({ docId, data: r });
        }
      }
    }
    transformed.set(table, out);
  }

  return { transformed, strippedImagesCount };
}

function initAdminFirestore() {
  if (getApps().length === 0) {
    const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY || process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (saJson) {
      const parsed = JSON.parse(saJson);
      if (parsed.private_key && typeof parsed.private_key === 'string') {
        parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
      }
      initializeApp({
        credential: cert(parsed),
        projectId: parsed.project_id || parsed.projectId || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      });
    } else {
      const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
      const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
      const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
      if (!projectId || !clientEmail || !privateKey) {
        throw new Error(
          'Missing Firebase Admin credentials. Set FIREBASE_SERVICE_ACCOUNT_KEY (or FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY) in .env or .env.local.'
        );
      }
      initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
    }
  }
  return getFirestore();
}

async function main() {
  loadEnvFiles();
  if (!fs.existsSync(SQL_PATH)) {
    throw new Error(`SQL backup file not found: ${SQL_PATH}`);
  }

  console.log(`Reading PostgreSQL backup: ${SQL_PATH}`);
  const { transformed, strippedImagesCount } = await parseSqlBackup(SQL_PATH);

  const orderedTables = IMPORT_PRIORITY.filter((t) => transformed.has(t));
  for (const t of transformed.keys()) {
    if (!orderedTables.includes(t)) orderedTables.push(t);
  }

  let totalDocs = 0;
  console.log('\nParsed Collection Summary:');
  for (const table of orderedTables) {
    if (ONLY_TABLES && !ONLY_TABLES.has(table)) continue;
    if (SKIP_TABLES.has(table)) continue;
    const count = Math.min(transformed.get(table).length, MAX_ROWS_PER_TABLE);
    totalDocs += count;
    console.log(`  - ${table.padEnd(25)} ${count} docs`);
  }
  console.log(`Total selected documents: ${totalDocs} (stripped ${strippedImagesCount} base64 data:image blobs)`);

  if (totalDocs > 19000 && !DRY_RUN) {
    console.warn(
      '\nWARNING: Selected document count exceeds Firebase Spark free plan daily write quota (20,000/day).\n' +
        'Recommendation: Run with `--skip=messages` first (~4,300 docs) so all users, Freedom Wall posts, comments, blocks, and notifications import cleanly in Day 1, then import `messages` across subsequent days using `--only=messages --limit=15000`.\n'
    );
  }

  if (DRY_RUN) {
    console.log('\n--dry-run enabled. No writes sent to Firestore.');
    return;
  }

  const db = initAdminFirestore();
  const BATCH_SIZE = 400;
  let written = 0;

  for (const table of orderedTables) {
    if (ONLY_TABLES && !ONLY_TABLES.has(table)) continue;
    if (SKIP_TABLES.has(table)) continue;

    const rows = transformed.get(table).slice(0, MAX_ROWS_PER_TABLE);
    if (rows.length === 0) continue;

    console.log(`\nImporting ${table} (${rows.length} docs)...`);
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const slice = rows.slice(i, i + BATCH_SIZE);
      const batch = db.batch();
      for (const item of slice) {
        const ref = db.collection(table).doc(String(item.docId));
        batch.set(ref, item.data, { merge: true });
      }
      await batch.commit();
      written += slice.length;
      console.log(`  [${table}] ${Math.min(i + slice.length, rows.length)}/${rows.length}`);
    }
  }

  console.log(`\nMigration complete! Imported ${written} documents into Cloud Firestore.`);
}

main().catch((err) => {
  console.error('\nMigration failed:', err?.message || err);
  process.exit(1);
});
