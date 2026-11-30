'use client';

import React, { useState, useEffect, useRef } from 'react';
import { roomManager } from '../lib/realtime/roomManager';
import { UserProfile } from '../lib/types';
import { useChatStore } from '../lib/store/useChatStore';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import confetti from 'canvas-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Gamepad2,
  X,
  RotateCcw,
  Sparkles,
  Trophy,
  Zap,
  HelpCircle,
  Flame,
  CheckCircle2,
  AlertCircle,
  Timer,
  Award,
  ChevronRight,
  ChevronLeft,
  Play,
  Pause,
  RefreshCw,
  Users,
  Flag,
  MessageSquare,
  Share2,
  Scale,
  HeartHandshake,
  Check,
} from 'lucide-react';

export type GameType = 'menu' | 'connect4' | 'tictactoe' | 'redgreenflag' | 'wouldyourather' | 'rockpaperscissors';

interface CampusGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  partner: UserProfile;
  isDarkMode?: boolean;
  initialGame?: GameType;
}

export interface FlagQuestion {
  id: number;
  category: string;
  scenario: string;
  difficulty: 'classic' | 'spicy' | 'campus' | 'deep';
}

export interface FlagHistoryEntry {
  question: FlagQuestion;
  myChoice: 'RED' | 'GREEN' | 'TIMEOUT';
  partnerChoice: 'RED' | 'GREEN' | 'TIMEOUT';
  isMatch: boolean;
}

export interface SmartFeedbackData {
  synergyScore: number;
  matchCount: number;
  totalQuestions: number;
  archetypeTitle: string;
  archetypeBadge: string;
  archetypeDescription: string;
  biggestRedFlagAlliance?: string;
  biggestGreenFlagAlliance?: string;
  spiciestDebate?: {
    scenario: string;
    myChoice: string;
    partnerChoice: string;
  };
  strictnessVerdict: string;
  myRedCount: number;
  partnerRedCount: number;
}

export function computeFlagSmartFeedback(
  history: FlagHistoryEntry[],
  currentUsername: string,
  partnerUsername: string
): SmartFeedbackData {
  const total = history.length || QUESTIONS_PER_ROUND;
  const matches = history.filter((h) => h.isMatch).length;
  const synergyScore = total > 0 ? Math.round((matches / total) * 100) : 0;

  let archetypeTitle = "Twin Flame Alignment";
  let archetypeBadge = "Uncanny Synergy 💖";
  let archetypeDescription = "You two operate on the exact same campus wavelength! Your boundaries, instincts, and green flags match up almost seamlessly. You'd either be an unstoppable duo or complete partners in crime.";

  if (synergyScore < 29) {
    archetypeTitle = "🌪️ Total Chaos & Intrigue";
    archetypeBadge = "Wild Card Dynamic 🎭";
    archetypeDescription = "Polar opposites across the board! Where one sees a red flag, the other sees a green flag. Perfect chemistry for playful banter and a spicy, unpredictable campus dynamic.";
  } else if (synergyScore < 58) {
    archetypeTitle = "⚡ Spicy Debate Partners";
    archetypeBadge = "Opposites in Motion 🌶️";
    archetypeDescription = "You two look at campus dilemmas from wonderfully contrasting perspectives. One is chill and forgiving while the other maintains high standards. Late-night conversations will never run dry.";
  } else if (synergyScore < 85) {
    archetypeTitle = "🔥 Balanced Chemistry";
    archetypeBadge = "Dynamic Duo 🤝";
    archetypeDescription = "You share solid core values with just enough healthy divergence to keep things lively. You agree on what truly matters while keeping each other sharp on the nuances.";
  }

  const mutualRed = history.find((h) => h.myChoice === 'RED' && h.partnerChoice === 'RED');
  const mutualGreen = history.find((h) => h.myChoice === 'GREEN' && h.partnerChoice === 'GREEN');
  const debate = history.find((h) => !h.isMatch && h.myChoice !== 'TIMEOUT' && h.partnerChoice !== 'TIMEOUT');

  const myRedCount = history.filter((h) => h.myChoice === 'RED').length;
  const partnerRedCount = history.filter((h) => h.partnerChoice === 'RED').length;

  let strictnessVerdict = "You both have an identical standard filter!";
  if (myRedCount > partnerRedCount) {
    strictnessVerdict = `${currentUsername} has a stricter radar (${myRedCount} 🚩) compared to ${partnerUsername} (${partnerRedCount} 🚩)!`;
  } else if (partnerRedCount > myRedCount) {
    strictnessVerdict = `${partnerUsername} has a stricter radar (${partnerRedCount} 🚩) compared to ${currentUsername} (${myRedCount} 🚩)!`;
  }

  return {
    synergyScore,
    matchCount: matches,
    totalQuestions: total,
    archetypeTitle,
    archetypeBadge,
    archetypeDescription,
    biggestRedFlagAlliance: mutualRed?.question.scenario,
    biggestGreenFlagAlliance: mutualGreen?.question.scenario,
    spiciestDebate: debate ? {
      scenario: debate.question.scenario,
      myChoice: debate.myChoice === 'RED' ? '🚩 Red Flag' : '🟢 Green Flag',
      partnerChoice: debate.partnerChoice === 'RED' ? '🚩 Red Flag' : '🟢 Green Flag',
    } : undefined,
    strictnessVerdict,
    myRedCount,
    partnerRedCount,
  };
}

// ─── Red Flag or Green Flag Questions (28 Curated Dating & Campus Scenarios) ───
export const RAW_FLAG_QUESTIONS: FlagQuestion[] = [
  {
    id: 1,
    category: "Dating & Exes",
    scenario: "They are still close best friends with their ex and hang out one-on-one regularly.",
    difficulty: "spicy",
  },
  {
    id: 2,
    category: "Communication",
    scenario: "They leave you on 'Delivered' for 2 days, but post 5 Instagram stories throughout the day.",
    difficulty: "spicy",
  },
  {
    id: 3,
    category: "Campus Life",
    scenario: "They remind the professor 2 minutes before class ends that there was supposed to be a quiz today.",
    difficulty: "campus",
  },
  {
    id: 4,
    category: "Romance & Dates",
    scenario: "They offer to pay the entire bill on the first date without making a scene or expecting anything.",
    difficulty: "classic",
  },
  {
    id: 5,
    category: "Lifestyle & Phone",
    scenario: "They have 0 unread emails, 0 unread notification badges, and a pristine organized phone home screen.",
    difficulty: "classic",
  },
  {
    id: 6,
    category: "Academic Solidarity",
    scenario: "They share their complete color-coded lecture notes and exam reviewer in the group chat before finals.",
    difficulty: "campus",
  },
  {
    id: 7,
    category: "Social Habits",
    scenario: "They check their phone and scroll TikTok while you are in the middle of telling them an emotional personal story.",
    difficulty: "spicy",
  },
  {
    id: 8,
    category: "Character & Respect",
    scenario: "They are extremely sweet to you, but rude or impatient to cafeteria servers and university security guards.",
    difficulty: "classic",
  },
  {
    id: 9,
    category: "Thoughtfulness",
    scenario: "They remember tiny, obscure details you mentioned in passing weeks ago (like your exact coffee order or favorite candy).",
    difficulty: "classic",
  },
  {
    id: 10,
    category: "Study Habits",
    scenario: "They only start a 10-page thesis chapter 3 hours before the 11:59 PM deadline and submit at 11:58 PM.",
    difficulty: "campus",
  },
  {
    id: 11,
    category: "Conflict & Maturity",
    scenario: "They apologize immediately and take sincere accountability whenever they realize they made a mistake.",
    difficulty: "deep",
  },
  {
    id: 12,
    category: "Social Media",
    scenario: "They have 3,000 active followers but strictly refuse to post you or even acknowledge having a partner anywhere online.",
    difficulty: "spicy",
  },
  {
    id: 13,
    category: "Group Projects",
    scenario: "They quietly do 90% of the entire group project all by themselves just to make sure everyone gets a 1.0 (A) grade.",
    difficulty: "campus",
  },
  {
    id: 14,
    category: "Independence",
    scenario: "They actively encourage you to spend time with your own friends and have hobbies outside the relationship.",
    difficulty: "classic",
  },
  {
    id: 15,
    category: "Friendship Loyalty",
    scenario: "They gossip and talk badly about their closest best friend the instant they step out of the room.",
    difficulty: "spicy",
  },
  {
    id: 16,
    category: "Communication",
    scenario: "They prefer calling you on the phone immediately instead of texting back and forth for 20 minutes.",
    difficulty: "classic",
  },
  {
    id: 17,
    category: "Humor & Ego",
    scenario: "They can genuinely laugh at themselves without getting defensive when they do something clumsy or awkward.",
    difficulty: "deep",
  },
  {
    id: 18,
    category: "Dating Memories",
    scenario: "They still keep a dedicated photo album of their ex in their private hidden phone gallery folder.",
    difficulty: "spicy",
  },
  {
    id: 19,
    category: "Daily Routine",
    scenario: "They wake up at 5:00 AM every single morning including weekends and holidays to run or workout.",
    difficulty: "classic",
  },
  {
    id: 20,
    category: "Campus Etiquette",
    scenario: "They borrow your pens, highlighters, or scientific calculators during class and never remember to return them.",
    difficulty: "campus",
  },
  {
    id: 21,
    category: "Texting Style",
    scenario: "They send 10 rapid 2-word text bubbles in a row within 5 seconds instead of sending one complete paragraph.",
    difficulty: "classic",
  },
  {
    id: 22,
    category: "Support & Hype",
    scenario: "They actively celebrate your personal wins and hype up your achievements to everyone they know.",
    difficulty: "classic",
  },
  {
    id: 23,
    category: "Food Habits",
    scenario: "They put hot sauce / sriracha / extra chili on literally every single meal, including breakfast toast.",
    difficulty: "classic",
  },
  {
    id: 24,
    category: "Caring & Late Nights",
    scenario: "They always ask 'Have you eaten dinner yet?' or 'Did you get home safe?' before starting a late-night chat.",
    difficulty: "classic",
  },
  {
    id: 25,
    category: "Transparency",
    scenario: "They share their permanent live GPS location with 15 different friends and family members 24/7.",
    difficulty: "spicy",
  },
  {
    id: 26,
    category: "Study Sessions",
    scenario: "They bring extra snacks, milk tea, or coffee for the entire study table without anyone asking.",
    difficulty: "campus",
  },
  {
    id: 27,
    category: "Emotional Intelligence",
    scenario: "They ask 'Do you want advice or do you just want to vent right now?' when you share a stressful problem.",
    difficulty: "deep",
  },
  {
    id: 28,
    category: "Dating Pace",
    scenario: "They say 'I think I love you' or plan a couple vacation after talking for only 3 days.",
    difficulty: "spicy",
  },
];

export const QUESTIONS_PER_ROUND = 7;

// Deterministic pair-specific shuffle that rotates 7 unique questions from the deck
export function getShuffledQuestionsForPair(userId1: string, userId2: string): FlagQuestion[] {
  const seedString = [userId1 || 'u1', userId2 || 'u2'].sort().join(':');
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    hash = ((hash << 5) - hash) + seedString.charCodeAt(i);
    hash |= 0;
  }

  let seed = Math.abs(hash) || 123456789;
  const random = () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const copy = [...RAW_FLAG_QUESTIONS];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, QUESTIONS_PER_ROUND);
}

export const CampusGamesModal: React.FC<CampusGamesModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  partner,
  isDarkMode = false,
  initialGame = 'menu',
}) => {
  const [activeGame, setActiveGame] = useState<GameType>(initialGame);

  useEffect(() => {
    if (isOpen && initialGame) {
      setActiveGame(initialGame);
    }
  }, [isOpen, initialGame]);

  // Determines who is Player 1 (Red / X / Host) vs Player 2 (Yellow / O / Guest) based on deterministic ID sort
  const isHost = currentUser.id < partner.id;
  const myPlayerId = isHost ? 1 : 2;

  // ─── CONNECT 4 STATE ────────────────────────────────────────────────────────
  // 6 rows x 7 columns (null | 1 | 2)
  const [c4Board, setC4Board] = useState<(number | null)[][]>(() =>
    Array(6).fill(null).map(() => Array(7).fill(null))
  );
  const [c4Turn, setC4Turn] = useState<number>(1);
  const [c4Winner, setC4Winner] = useState<number | 'draw' | null>(null);
  const [c4Scores, setC4Scores] = useState({ p1: 0, p2: 0 });

  // ─── TIC TAC TOE STATE ──────────────────────────────────────────────────────
  const [tttBoard, setTttBoard] = useState<(number | null)[]>(Array(9).fill(null));
  const [tttTurn, setTttTurn] = useState<number>(1);
  const [tttWinner, setTttWinner] = useState<number | 'draw' | null>(null);
  const [tttScores, setTttScores] = useState({ p1: 0, p2: 0 });

  // ─── RED FLAG OR GREEN FLAG STATE (7 Scenarios per match) ───────────────────
  const [flagQuestions, setFlagQuestions] = useState<FlagQuestion[]>(() =>
    getShuffledQuestionsForPair(currentUser.id, partner.id)
  );

  useEffect(() => {
    setFlagQuestions(getShuffledQuestionsForPair(currentUser.id, partner.id));
  }, [currentUser.id, partner.id]);

  const [flagIndex, setFlagIndex] = useState(0);
  const [flagMyChoice, setFlagMyChoice] = useState<'RED' | 'GREEN' | null>(null);
  const [flagPartnerChoice, setFlagPartnerChoice] = useState<'RED' | 'GREEN' | null>(null);
  const [flagTimerSeconds, setFlagTimerSeconds] = useState(10);
  const [flagStats, setFlagStats] = useState({ matches: 0, totalAnswered: 0 });
  const [flagAutoSkipNotice, setFlagAutoSkipNotice] = useState(false);
  const [flagHistory, setFlagHistory] = useState<FlagHistoryEntry[]>([]);
  const [flagIsFinished, setFlagIsFinished] = useState(false);
  const [flagFeedbackStep, setFlagFeedbackStep] = useState<number>(0);
  const [isAutoPlayingFeedback, setIsAutoPlayingFeedback] = useState<boolean>(true);
  const [flagSharedToChat, setFlagSharedToChat] = useState(false);
  const { sendMessage, setActionToast } = useChatStore();

  const flagTimerRef = useRef<NodeJS.Timeout | null>(null);
  const flagAutoAdvanceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastEvaluatedQRef = useRef<number>(-1);
  const scheduledAdvanceQRef = useRef<number>(-1);

  // ─── RED FLAG OR GREEN FLAG AUTOMATIC SMART FEEDBACK ANIMATION SEQUENCE ─────
  useEffect(() => {
    if (!flagIsFinished || !isAutoPlayingFeedback) return;

    // Time to display each section before smoothly fading to next:
    // Step 0 (Archetype & Synergy): 4200ms
    // Step 1 (Mutual Dealbreakers & Green Flags): 4000ms
    // Step 2 (Debates & Standards Radar): 4000ms
    // Step 3 (Round Breakdown): stops at breakdown for manual review & actions
    const stepDurations = [4200, 4000, 4000, 5000];
    const duration = stepDurations[flagFeedbackStep] || 4000;

    const timer = setTimeout(() => {
      setFlagFeedbackStep((prev) => {
        if (prev < 3) {
          return prev + 1;
        } else {
          // Reached final breakdown summary: pause auto-play so user can freely explore and share
          setIsAutoPlayingFeedback(false);
          return prev;
        }
      });
    }, duration);

    return () => clearTimeout(timer);
  }, [flagIsFinished, flagFeedbackStep, isAutoPlayingFeedback]);

  // ─── ROCK PAPER SCISSORS STATE ──────────────────────────────────────────────
  const [rpsMyChoice, setRpsMyChoice] = useState<'rock' | 'paper' | 'scissors' | null>(null);
  const [rpsPartnerChoice, setRpsPartnerChoice] = useState<'rock' | 'paper' | 'scissors' | null>(null);
  const [rpsResult, setRpsResult] = useState<'win' | 'lose' | 'draw' | null>(null);
  const [rpsScores, setRpsScores] = useState({ me: 0, partner: 0 });
  const [rpsRoundNumber, setRpsRoundNumber] = useState(1);
  const rpsNextRoundTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [victoryData, setVictoryData] = useState<{
    winnerUsername: string;
    isMe: boolean;
    gameName: string;
  } | null>(null);
  const victoryTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetAllGameBoards = () => {
    // Fresh Connect 4 board
    setC4Board(Array(6).fill(null).map(() => Array(7).fill(null)));
    setC4Turn(1);
    setC4Winner(null);

    // Fresh Tic-Tac-Toe board
    setTttBoard(Array(9).fill(null));
    setTttTurn(1);
    setTttWinner(null);

    // Fresh RPS state (First to 3 wins, Best of 5)
    setRpsMyChoice(null);
    setRpsPartnerChoice(null);
    setRpsResult(null);
    setRpsScores({ me: 0, partner: 0 });
    setRpsRoundNumber(1);
    if (rpsNextRoundTimerRef.current) clearTimeout(rpsNextRoundTimerRef.current);

    // Fresh Red Flag or Green Flag state
    setFlagIndex(0);
    setFlagMyChoice(null);
    setFlagPartnerChoice(null);
    setFlagTimerSeconds(10);
    setFlagStats({ matches: 0, totalAnswered: 0 });
    setFlagAutoSkipNotice(false);
    setFlagHistory([]);
    setFlagIsFinished(false);
    setFlagFeedbackStep(0);
    setIsAutoPlayingFeedback(true);
    setFlagSharedToChat(false);
    lastEvaluatedQRef.current = -1;
    scheduledAdvanceQRef.current = -1;
    if (flagTimerRef.current) clearInterval(flagTimerRef.current);
    if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);

    // Return to game selection menu for fresh next match
    setActiveGame('menu');
  };

  const triggerVictory = (winnerPlayerId: number, gameName: string) => {
    const isMe = winnerPlayerId === myPlayerId;
    const winnerUsername = isMe ? currentUser.username : partner.username;

    setVictoryData({
      winnerUsername,
      isMe,
      gameName,
    });

    if (isMe) {
      try {
        confetti({
          particleCount: 100,
          spread: 80,
          origin: { y: 0.5 },
          colors: ['#f5e211', '#701a31', '#8ed462', '#ff705d', '#2ba0ff'],
        });
      } catch (e) {}
    }

    if (victoryTimerRef.current) clearTimeout(victoryTimerRef.current);
    victoryTimerRef.current = setTimeout(() => {
      setVictoryData(null);
      resetAllGameBoards();
      onClose();
      roomManager.sendGameSignal({ action: 'AUTO_RESET_AND_CLOSE' });
    }, 3800);
  };

  useEffect(() => {
    return () => {
      if (victoryTimerRef.current) clearTimeout(victoryTimerRef.current);
    };
  }, []);

  // ─── REALTIME GAME SIGNALS LISTENER ─────────────────────────────────────────
  useEffect(() => {
    const unsub = roomManager.onGameSignal((data) => {
      if (!data) return;

      switch (data.action) {
        case 'OPEN_DRAWER':
          setActiveGame(data.game || 'menu');
          break;

        case 'CHANGE_GAME':
          setActiveGame(data.game);
          break;

        case 'CLOSE_DRAWER':
          onClose();
          break;

        case 'GAME_UNPARTICIPATE':
          setVictoryData(null);
          resetAllGameBoards();
          setActiveGame('menu');
          onClose();
          break;

        case 'AUTO_RESET_AND_CLOSE':
          setVictoryData(null);
          resetAllGameBoards();
          onClose();
          break;

        // Connect 4 signals
        case 'C4_MOVE':
          setC4Board(data.board);
          setC4Turn(data.nextTurn);
          setC4Winner(data.winner);
          if (data.scores) setC4Scores(data.scores);
          if (data.winner === 1 || data.winner === 2) {
            triggerVictory(data.winner, 'Connect 4');
          }
          break;

        case 'C4_RESET':
          setC4Board(Array(6).fill(null).map(() => Array(7).fill(null)));
          setC4Turn(1);
          setC4Winner(null);
          break;

        // Tic Tac Toe signals
        case 'TTT_MOVE':
          setTttBoard(data.board);
          setTttTurn(data.nextTurn);
          setTttWinner(data.winner);
          if (data.scores) setTttScores(data.scores);
          if (data.winner === 1 || data.winner === 2) {
            triggerVictory(data.winner, 'Tic-Tac-Toe');
          }
          break;

        case 'TTT_RESET':
          setTttBoard(Array(9).fill(null));
          setTttTurn(1);
          setTttWinner(null);
          break;

        // Red Flag or Green Flag signals
        case 'FLAG_PICK':
        case 'WYR_PICK':
          if (data.questionIndex === undefined || data.questionIndex === flagIndex) {
            setFlagPartnerChoice(data.choice);
          }
          break;

        case 'FLAG_NEXT_QUESTION':
        case 'WYR_NEXT_QUESTION':
          if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);
          scheduledAdvanceQRef.current = -1;
          lastEvaluatedQRef.current = -1;

          setFlagIndex(data.nextIndex);
          setFlagMyChoice(null);
          setFlagPartnerChoice(null);
          setFlagTimerSeconds(10);
          setFlagAutoSkipNotice(false);
          if (data.stats) setFlagStats(data.stats);
          if (data.historyItem) {
            setFlagHistory((prev) => {
              // Avoid duplicates
              const exists = prev.some((h) => h.question.id === data.historyItem.question.id);
              return exists ? prev : [...prev, data.historyItem];
            });
          }
          break;

        case 'FLAG_FINISH':
          if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);
          scheduledAdvanceQRef.current = -1;
          lastEvaluatedQRef.current = -1;
          if (data.stats) setFlagStats(data.stats);
          if (data.history) setFlagHistory(data.history);
          setFlagIsFinished(true);
          setFlagFeedbackStep(0);
          setIsAutoPlayingFeedback(true);
          try {
            confetti({
              particleCount: 120,
              spread: 90,
              origin: { y: 0.5 },
              colors: ['#f5e211', '#701a31', '#8ed462', '#ff705d', '#2ba0ff'],
            });
          } catch (e) {}
          break;

        case 'FLAG_RESTART_ROUND':
          if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);
          if (flagTimerRef.current) clearInterval(flagTimerRef.current);
          scheduledAdvanceQRef.current = -1;
          lastEvaluatedQRef.current = -1;

          if (data.questions) setFlagQuestions(data.questions);
          setFlagIndex(0);
          setFlagMyChoice(null);
          setFlagPartnerChoice(null);
          setFlagTimerSeconds(10);
          setFlagStats({ matches: 0, totalAnswered: 0 });
          setFlagAutoSkipNotice(false);
          setFlagHistory([]);
          setFlagIsFinished(false);
          setFlagFeedbackStep(0);
          setIsAutoPlayingFeedback(true);
          setFlagSharedToChat(false);
          setActiveGame('redgreenflag');
          break;

        // RPS signals
        case 'RPS_PICK':
          setRpsPartnerChoice(data.choice);
          break;

        case 'RPS_NEXT_ROUND':
          if (rpsNextRoundTimerRef.current) clearTimeout(rpsNextRoundTimerRef.current);
          setRpsMyChoice(null);
          setRpsPartnerChoice(null);
          setRpsResult(null);
          if (data.roundNumber) setRpsRoundNumber(data.roundNumber);
          if (data.scores) setRpsScores(data.scores);
          break;

        case 'RPS_RESET':
          if (rpsNextRoundTimerRef.current) clearTimeout(rpsNextRoundTimerRef.current);
          setRpsMyChoice(null);
          setRpsPartnerChoice(null);
          setRpsResult(null);
          setRpsScores({ me: 0, partner: 0 });
          setRpsRoundNumber(1);
          break;
      }
    });

    return () => {
      unsub();
    };
  }, [onClose, myPlayerId, currentUser.username, partner.username, flagIndex]);

  // ─── RED FLAG OR GREEN FLAG 10-SECOND COUNTDOWN TIMER ───────────────────────
  useEffect(() => {
    if (activeGame !== 'redgreenflag' && activeGame !== 'wouldyourather') {
      if (flagTimerRef.current) clearInterval(flagTimerRef.current);
      return;
    }

    if (flagIsFinished) {
      if (flagTimerRef.current) clearInterval(flagTimerRef.current);
      return;
    }

    // Stop countdown if both already picked
    if (flagMyChoice && flagPartnerChoice) {
      if (flagTimerRef.current) clearInterval(flagTimerRef.current);
      return;
    }

    if (flagTimerRef.current) clearInterval(flagTimerRef.current);
    flagTimerRef.current = setInterval(() => {
      setFlagTimerSeconds((prev) => {
        if (prev <= 1) {
          if (flagTimerRef.current) clearInterval(flagTimerRef.current);
          setFlagAutoSkipNotice(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (flagTimerRef.current) clearInterval(flagTimerRef.current);
    };
  }, [activeGame, flagIndex, flagIsFinished, flagMyChoice, flagPartnerChoice]);

  // ─── RED FLAG OR GREEN FLAG EVALUATION & AUTO-ADVANCEMENT ───────────────────
  useEffect(() => {
    if (activeGame !== 'redgreenflag' && activeGame !== 'wouldyourather') return;
    if (flagIsFinished) return;

    const bothAnswered = Boolean(flagMyChoice && flagPartnerChoice);
    const isTimeout = flagTimerSeconds === 0;

    if (!bothAnswered && !isTimeout) return;

    // Check if advancement has already been scheduled for this question index
    if (scheduledAdvanceQRef.current === flagIndex) return;
    scheduledAdvanceQRef.current = flagIndex;

    const currentQ = flagQuestions[flagIndex] || RAW_FLAG_QUESTIONS[0];
    const myPick = flagMyChoice || 'TIMEOUT';
    const partnerPick = flagPartnerChoice || 'TIMEOUT';
    const isMatch = myPick !== 'TIMEOUT' && myPick === partnerPick;

    const historyItem: FlagHistoryEntry = {
      question: currentQ,
      myChoice: myPick,
      partnerChoice: partnerPick,
      isMatch,
    };

    setFlagHistory((prev) => {
      const exists = prev.some((h) => h.question.id === currentQ.id);
      return exists ? prev : [...prev, historyItem];
    });

    setFlagStats((prev) => {
      const nextStats = {
        matches: prev.matches + (isMatch ? 1 : 0),
        totalAnswered: prev.totalAnswered + 1,
      };

      const nextQIndex = flagIndex + 1;
      const isFinalQuestion = nextQIndex >= QUESTIONS_PER_ROUND;
      const advanceDelay = isTimeout ? 1800 : 2500;

      if (isHost) {
        if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);
        flagAutoAdvanceTimerRef.current = setTimeout(() => {
          if (isFinalQuestion) {
            setFlagIsFinished(true);
            setFlagFeedbackStep(0);
            setIsAutoPlayingFeedback(true);
            try {
              confetti({
                particleCount: 120,
                spread: 90,
                origin: { y: 0.5 },
                colors: ['#f5e211', '#701a31', '#8ed462', '#ff705d', '#2ba0ff'],
              });
            } catch (e) {}

            setFlagHistory((currentHistory) => {
              roomManager.sendGameSignal({
                action: 'FLAG_FINISH',
                stats: nextStats,
                history: currentHistory,
              });
              return currentHistory;
            });
          } else {
            advanceFlagQuestion(nextQIndex, nextStats, historyItem);
          }
        }, advanceDelay);
      } else {
        // Guest Fallback Timer: in case Host packet is dropped, smoothly advance to next question
        if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);
        flagAutoAdvanceTimerRef.current = setTimeout(() => {
          if (isFinalQuestion) {
            setFlagIsFinished(true);
            setFlagFeedbackStep(0);
            setIsAutoPlayingFeedback(true);
          } else {
            advanceFlagQuestion(nextQIndex, nextStats, historyItem);
          }
        }, advanceDelay + 2000);
      }

      return nextStats;
    });
  }, [activeGame, flagIndex, flagMyChoice, flagPartnerChoice, flagTimerSeconds, flagIsFinished, isHost, flagQuestions]);

  const advanceFlagQuestion = (
    targetIndex: number,
    statsToBroadcast?: { matches: number; totalAnswered: number },
    historyItem?: FlagHistoryEntry
  ) => {
    if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);
    scheduledAdvanceQRef.current = -1;
    lastEvaluatedQRef.current = -1;

    setFlagIndex(targetIndex);
    setFlagMyChoice(null);
    setFlagPartnerChoice(null);
    setFlagTimerSeconds(10);
    setFlagAutoSkipNotice(false);

    roomManager.sendGameSignal({
      action: 'FLAG_NEXT_QUESTION',
      nextIndex: targetIndex,
      stats: statsToBroadcast,
      historyItem,
    });
  };

  const handleFlagPick = (choice: 'RED' | 'GREEN') => {
    if (flagMyChoice || flagTimerSeconds === 0) return;
    setFlagMyChoice(choice);
    roomManager.sendGameSignal({
      action: 'FLAG_PICK',
      choice,
      questionIndex: flagIndex,
    });
  };

  const handleRestartFlagRound = () => {
    const newQuestions = [...RAW_FLAG_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, QUESTIONS_PER_ROUND);
    if (flagAutoAdvanceTimerRef.current) clearTimeout(flagAutoAdvanceTimerRef.current);
    if (flagTimerRef.current) clearInterval(flagTimerRef.current);
    scheduledAdvanceQRef.current = -1;
    lastEvaluatedQRef.current = -1;

    setFlagQuestions(newQuestions);
    setFlagIndex(0);
    setFlagMyChoice(null);
    setFlagPartnerChoice(null);
    setFlagTimerSeconds(10);
    setFlagStats({ matches: 0, totalAnswered: 0 });
    setFlagAutoSkipNotice(false);
    setFlagHistory([]);
    setFlagIsFinished(false);
    setFlagFeedbackStep(0);
    setIsAutoPlayingFeedback(true);
    setFlagSharedToChat(false);
    setActiveGame('redgreenflag');

    roomManager.sendGameSignal({
      action: 'FLAG_RESTART_ROUND',
      questions: newQuestions,
    });
  };

  const handleShareFlagFeedbackToChat = (feedback: SmartFeedbackData) => {
    if (flagSharedToChat) return;

    // Visual alignment bar: e.g. 🟩🟩🟩🟩🟩🟩⬜⬜ 75%
    const filledCount = Math.round((feedback.synergyScore / 100) * 8);
    const emptyCount = 8 - filledCount;
    const visualBar = `${'🟩'.repeat(Math.max(0, Math.min(8, filledCount)))}${'⬜'.repeat(Math.max(0, Math.min(8, emptyCount)))}`;

    const lines: string[] = [
      `🚩 RED FLAG OR GREEN FLAG 🟢`,
      `✦ CAMPUS VIBE REPORT ✦`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `${feedback.archetypeTitle}`,
      `${feedback.archetypeBadge}`,
      ``,
      `📊 Vibe Alignment: ${feedback.synergyScore}% (${feedback.matchCount}/${feedback.totalQuestions} Matched)`,
      `${visualBar}`,
    ];

    if (feedback.biggestRedFlagAlliance) {
      lines.push(``);
      lines.push(`🚩 Mutual Dealbreaker:`);
      lines.push(`"${feedback.biggestRedFlagAlliance}"`);
    }

    if (feedback.biggestGreenFlagAlliance) {
      lines.push(``);
      lines.push(`🟢 Shared Green Flag:`);
      lines.push(`"${feedback.biggestGreenFlagAlliance}"`);
    }

    if (feedback.spiciestDebate) {
      lines.push(``);
      lines.push(`⚡ Spiciest Debate:`);
      lines.push(`"${feedback.spiciestDebate.scenario}"`);
      lines.push(`↳ You: ${feedback.spiciestDebate.myChoice} • Partner: ${feedback.spiciestDebate.partnerChoice}`);
    }

    lines.push(``);
    lines.push(`⚖️ Standards Radar: ${feedback.strictnessVerdict}`);
    lines.push(`━━━━━━━━━━━━━━━━━━━━`);
    lines.push(`💬 Drop your takes in the chat below!`);

    const msg = lines.join('\n');

    const gameData = {
      game_id: 'redgreenflag',
      game_name: 'Red Flag or Green Flag',
      game_emoji: '🚩',
      session_id: `flag_${Date.now()}`,
      status: 'completed' as const,
      scores: {
        [currentUser.id]: feedback.matchCount,
        [partner.id]: feedback.matchCount,
      },
      game_state: feedback,
    };

    try {
      sendMessage(msg, undefined, undefined, gameData);
      setFlagSharedToChat(true);
    } catch (e) {
      console.error(e);
    }
  };

  // ─── RPS EVALUATION (BEST OF 5 / FIRST TO 3 WINS) ─────────────────────────
  useEffect(() => {
    if (activeGame !== 'rockpaperscissors') return;
    if (rpsMyChoice && rpsPartnerChoice && !rpsResult) {
      let result: 'win' | 'lose' | 'draw' = 'draw';
      let nextScores = { ...rpsScores };
      if (rpsMyChoice === rpsPartnerChoice) {
        result = 'draw';
        setRpsResult('draw');
      } else if (
        (rpsMyChoice === 'rock' && rpsPartnerChoice === 'scissors') ||
        (rpsMyChoice === 'paper' && rpsPartnerChoice === 'rock') ||
        (rpsMyChoice === 'scissors' && rpsPartnerChoice === 'paper')
      ) {
        result = 'win';
        nextScores.me += 1;
        setRpsResult('win');
        setRpsScores(nextScores);
      } else {
        result = 'lose';
        nextScores.partner += 1;
        setRpsResult('lose');
        setRpsScores(nextScores);
      }

      // Check if match won (first to 3 wins)
      const isMatchOver = nextScores.me >= 3 || nextScores.partner >= 3;
      if (isMatchOver) {
        const matchWinnerId = nextScores.me >= 3 ? myPlayerId : (myPlayerId === 1 ? 2 : 1);
        triggerVictory(matchWinnerId, 'Rock Paper Scissors (Best of 5)');

        // Automatically broadcast completed match banner to chat (invoker or host sends once)
        if (isHost) {
          const winnerName = nextScores.me >= 3 ? currentUser.username : partner.username;
          const loserScore = nextScores.me >= 3 ? nextScores.partner : nextScores.me;
          const msgText = `👑 ${winnerName} won the Rock Paper Scissors Series (3 - ${loserScore})!`;

          sendMessage(
            msgText,
            undefined,
            undefined,
            {
              game_id: 'rockpaperscissors',
              game_name: 'Rock Paper Scissors (Best of 5)',
              game_emoji: '✌️',
              session_id: 'rps_' + Date.now(),
              status: 'completed',
              scores: {
                [currentUser.username]: nextScores.me,
                [partner.username]: nextScores.partner,
              },
              winner_id: nextScores.me >= 3 ? currentUser.id : partner.id,
              game_state: {
                gameType: 'rockpaperscissors',
                winnerName,
                isDraw: false,
                p1Name: currentUser.username,
                p2Name: partner.username,
                scores: nextScores,
                totalRounds: rpsRoundNumber,
              }
            }
          );
        }
      }
    }
  }, [activeGame, rpsMyChoice, rpsPartnerChoice, rpsResult, isHost, currentUser.username, partner.username, currentUser.id, partner.id, myPlayerId, rpsScores, rpsRoundNumber, sendMessage]);

  const handleRpsPick = (choice: 'rock' | 'paper' | 'scissors') => {
    if (rpsMyChoice || (rpsScores.me >= 3 || rpsScores.partner >= 3)) return;
    setRpsMyChoice(choice);
    roomManager.sendGameSignal({
      action: 'RPS_PICK',
      choice,
    });
  };

  const handleRpsNextRound = () => {
    if (rpsNextRoundTimerRef.current) clearTimeout(rpsNextRoundTimerRef.current);
    const nextRound = rpsResult === 'draw' ? rpsRoundNumber : rpsRoundNumber + 1;
    setRpsMyChoice(null);
    setRpsPartnerChoice(null);
    setRpsResult(null);
    setRpsRoundNumber(nextRound);

    roomManager.sendGameSignal({
      action: 'RPS_NEXT_ROUND',
      roundNumber: nextRound,
      scores: {
        me: rpsScores.partner, // partner's perspective
        partner: rpsScores.me,
      },
    });
  };

  const handleRpsReset = () => {
    if (rpsNextRoundTimerRef.current) clearTimeout(rpsNextRoundTimerRef.current);
    setRpsMyChoice(null);
    setRpsPartnerChoice(null);
    setRpsResult(null);
    setRpsScores({ me: 0, partner: 0 });
    setRpsRoundNumber(1);
    roomManager.sendGameSignal({ action: 'RPS_RESET' });
  };

  // ─── CONNECT 4 LOGIC ────────────────────────────────────────────────────────
  const checkC4Win = (board: (number | null)[][]): number | 'draw' | null => {
    const rows = 6;
    const cols = 7;

    // Check horizontal, vertical, and diagonals
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const player = board[r][c];
        if (!player) continue;

        // Horizontal right
        if (c + 3 < cols && player === board[r][c + 1] && player === board[r][c + 2] && player === board[r][c + 3]) return player;
        // Vertical down
        if (r + 3 < rows && player === board[r + 1][c] && player === board[r + 2][c] && player === board[r + 3][c]) return player;
        // Diagonal down-right
        if (r + 3 < rows && c + 3 < cols && player === board[r + 1][c + 1] && player === board[r + 2][c + 2] && player === board[r + 3][c + 3]) return player;
        // Diagonal down-left
        if (r + 3 < rows && c - 3 >= 0 && player === board[r + 1][c - 1] && player === board[r + 2][c - 2] && player === board[r + 3][c - 3]) return player;
      }
    }

    // Check if board full
    const isFull = board[0].every((cell) => cell !== null);
    return isFull ? 'draw' : null;
  };

  const handleC4ColumnClick = (colIdx: number) => {
    if (c4Winner || c4Turn !== myPlayerId) return;

    // Find lowest open row in this column
    let targetRow = -1;
    for (let r = 5; r >= 0; r--) {
      if (c4Board[r][colIdx] === null) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return; // column is full

    const nextBoard = c4Board.map((row) => [...row]);
    nextBoard[targetRow][colIdx] = myPlayerId;

    const winnerResult = checkC4Win(nextBoard);
    const nextTurn = myPlayerId === 1 ? 2 : 1;

    let updatedScores = { ...c4Scores };
    if (winnerResult === 1) updatedScores.p1 += 1;
    if (winnerResult === 2) updatedScores.p2 += 1;

    setC4Board(nextBoard);
    setC4Turn(nextTurn);
    setC4Winner(winnerResult);
    if (winnerResult === 1 || winnerResult === 2) {
      setC4Scores(updatedScores);
      triggerVictory(winnerResult, 'Connect 4');
    }

    // Automatically post completed match banner to chat
    if (winnerResult !== null) {
      const winnerName = winnerResult === 'draw'
        ? 'Draw Game'
        : (winnerResult === 1 ? (isHost ? currentUser.username : partner.username) : (isHost ? partner.username : currentUser.username));
      const isMeWinner = (winnerResult === myPlayerId);

      const msgText = winnerResult === 'draw'
        ? `🤝 Connect 4: Match ended in a draw between ${currentUser.username} and ${partner.username}!`
        : `🏆 ${winnerName} won the Connect 4 match (${updatedScores.p1} - ${updatedScores.p2})!`;

      sendMessage(
        msgText,
        undefined,
        undefined,
        {
          game_id: 'connect4',
          game_name: 'Connect 4 in a Row',
          game_emoji: '🔴',
          session_id: 'c4_' + Date.now(),
          status: 'completed',
          scores: {
            [isHost ? currentUser.username : partner.username]: updatedScores.p1,
            [isHost ? partner.username : currentUser.username]: updatedScores.p2,
          },
          winner_id: winnerResult === 'draw' ? 'draw' : (isMeWinner ? currentUser.id : partner.id),
          game_state: {
            gameType: 'connect4',
            winnerResult,
            winnerName,
            isDraw: winnerResult === 'draw',
            p1Name: isHost ? currentUser.username : partner.username,
            p2Name: isHost ? partner.username : currentUser.username,
            scores: updatedScores,
          }
        }
      );
    }

    roomManager.sendGameSignal({
      action: 'C4_MOVE',
      board: nextBoard,
      nextTurn,
      winner: winnerResult,
      scores: updatedScores,
    });
  };

  const handleC4Reset = () => {
    setC4Board(Array(6).fill(null).map(() => Array(7).fill(null)));
    setC4Turn(1);
    setC4Winner(null);
    roomManager.sendGameSignal({ action: 'C4_RESET' });
  };

  // ─── TIC TAC TOE LOGIC ──────────────────────────────────────────────────────
  const checkTttWin = (b: (number | null)[]): number | 'draw' | null => {
    const lines = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
      [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
      [0, 4, 8], [2, 4, 6],             // diagonals
    ];
    for (const [a, bIdx, c] of lines) {
      if (b[a] && b[a] === b[bIdx] && b[a] === b[c]) return b[a];
    }
    return b.every((cell) => cell !== null) ? 'draw' : null;
  };

  const handleTttCellClick = (idx: number) => {
    if (tttWinner || tttBoard[idx] !== null || tttTurn !== myPlayerId) return;

    const nextBoard = [...tttBoard];
    nextBoard[idx] = myPlayerId;

    const winnerResult = checkTttWin(nextBoard);
    const nextTurn = myPlayerId === 1 ? 2 : 1;

    let updatedScores = { ...tttScores };
    if (winnerResult === 1) updatedScores.p1 += 1;
    if (winnerResult === 2) updatedScores.p2 += 1;

    setTttBoard(nextBoard);
    setTttTurn(nextTurn);
    setTttWinner(winnerResult);
    if (winnerResult === 1 || winnerResult === 2) {
      setTttScores(updatedScores);
      triggerVictory(winnerResult, 'Tic-Tac-Toe');
    }

    // Automatically post completed match banner to chat
    if (winnerResult !== null) {
      const winnerName = winnerResult === 'draw'
        ? 'Draw Game'
        : (winnerResult === 1 ? (isHost ? currentUser.username : partner.username) : (isHost ? partner.username : currentUser.username));
      const isMeWinner = (winnerResult === myPlayerId);

      const msgText = winnerResult === 'draw'
        ? `🤝 Tic-Tac-Toe: Match ended in a draw between ${currentUser.username} and ${partner.username}!`
        : `🏆 ${winnerName} won the Tic-Tac-Toe match (${updatedScores.p1} - ${updatedScores.p2})!`;

      sendMessage(
        msgText,
        undefined,
        undefined,
        {
          game_id: 'tictactoe',
          game_name: 'Tic-Tac-Toe',
          game_emoji: '✕',
          session_id: 'ttt_' + Date.now(),
          status: 'completed',
          scores: {
            [isHost ? currentUser.username : partner.username]: updatedScores.p1,
            [isHost ? partner.username : currentUser.username]: updatedScores.p2,
          },
          winner_id: winnerResult === 'draw' ? 'draw' : (isMeWinner ? currentUser.id : partner.id),
          game_state: {
            gameType: 'tictactoe',
            winnerResult,
            winnerName,
            isDraw: winnerResult === 'draw',
            p1Name: isHost ? currentUser.username : partner.username,
            p2Name: isHost ? partner.username : currentUser.username,
            scores: updatedScores,
          }
        }
      );
    }

    roomManager.sendGameSignal({
      action: 'TTT_MOVE',
      board: nextBoard,
      nextTurn,
      winner: winnerResult,
      scores: updatedScores,
    });
  };

  const handleTttReset = () => {
    setTttBoard(Array(9).fill(null));
    setTttTurn(1);
    setTttWinner(null);
    roomManager.sendGameSignal({ action: 'TTT_RESET' });
  };

  const handleSendGameInvite = (game: GameType) => {
    let gameName = 'Campus Mini-Game';
    let gameEmoji = '🎮';
    if (game === 'redgreenflag') {
      gameName = 'Red Flag or Green Flag?';
      gameEmoji = '🚩';
    } else if (game === 'connect4') {
      gameName = 'Connect 4 in a Row';
      gameEmoji = '🔴';
    } else if (game === 'tictactoe') {
      gameName = 'Tic-Tac-Toe';
      gameEmoji = '✕';
    } else if (game === 'rockpaperscissors') {
      gameName = 'Rock Paper Scissors';
      gameEmoji = '✌️';
    }

    const sessionId = `invite_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    sendMessage(
      `🎮 Let's play ${gameName}!`,
      undefined,
      undefined,
      {
        game_id: game,
        game_name: gameName,
        game_emoji: gameEmoji,
        session_id: sessionId,
        status: 'invited',
      }
    );

    setActionToast({
      type: 'announcement',
      message: `🎮 Invitation to play ${gameName} sent in chat!`,
    });

    onClose();
  };

  const switchGame = (game: GameType) => {
    setActiveGame(game);
  };

  const handleLeaveGame = () => {
    if (activeGame !== 'menu') {
      roomManager.sendGameSignal({
        action: 'GAME_UNPARTICIPATE',
        game: activeGame,
        username: currentUser.username,
      });
      resetAllGameBoards();
      setActiveGame('menu');
      onClose();
    }
  };

  const handleClose = () => {
    if (activeGame !== 'menu' && !flagIsFinished) {
      roomManager.sendGameSignal({
        action: 'GAME_UNPARTICIPATE',
        game: activeGame,
        username: currentUser.username,
      });
      resetAllGameBoards();
      setActiveGame('menu');
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      data-theme={isDarkMode ? 'dark' : undefined}
      className={`fixed inset-0 z-50 flex flex-col justify-end bg-black/55 animate-in fade-in duration-200 ${isDarkMode ? 'dark' : ''}`}
    >
      {/* Bottom Sheet Modal Container */}
      <div
        className="w-full max-w-2xl mx-auto rounded-t-[28px] border-t border-x border-[var(--border-hairline)] flex flex-col max-h-[92dvh] sm:max-h-[88vh] h-[92dvh] sm:h-auto overflow-hidden relative animate-in slide-in-from-bottom duration-300 bg-[var(--surface-canvas)] text-[var(--text-ink)]"
      >
        {/* Modal Top Header Bar */}
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between bg-[#f5e211] text-[#2c2e2a] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#2c2e2a] text-[#f5e211] flex items-center justify-center">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-medium tracking-tight leading-tight text-[#2c2e2a]">
                Games &amp; Icebreakers
              </h3>
              <p className="text-[11px] font-medium text-[#2c2e2a]/80">
                Playing with {partner.username}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeGame !== 'menu' && (
              <button
                type="button"
                onClick={handleLeaveGame}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#fffdf6] hover:bg-[#b42318] hover:text-white text-[#2c2e2a] rounded-full border border-[#2c2e2a]/20 transition-colors cursor-pointer flex items-center gap-1"
                title="Leave this game for both players"
              >
                <span>Leave Game</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="w-9 h-9 rounded-full bg-[#fffdf6] hover:bg-[#2c2e2a] hover:text-[#fffdf6] text-[#2c2e2a] border border-[#2c2e2a]/20 flex items-center justify-center transition-colors cursor-pointer"
              title="Close Games Drawer"
              aria-label="Close Games Drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Game Canvas Area */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col items-center justify-start w-full min-h-0">

          {/* ═══════════════════════════════════════════════════════════════════
              VIEW: GAME SELECTION MENU
             ═══════════════════════════════════════════════════════════════════ */}
          {activeGame === 'menu' && (
            <div className="w-full space-y-4 max-w-lg mx-auto py-1 sm:py-2 pb-6">
              <div className="text-center space-y-1 bg-[var(--surface-card)] p-4 rounded-[20px] border border-[var(--border-hairline)]">
                <h4 className="text-lg sm:text-xl font-medium text-[var(--text-ink)] tracking-tight">Choose a Game to Invite</h4>
                <p className="text-xs font-normal text-[var(--text-muted)] leading-relaxed">
                  Select a mini-game below to send an interactive invitation to <span className="underline decoration-2 decoration-[#8ed462] text-[var(--text-ink)]">{partner.username}</span> in chat!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                {/* Game Card 1: Red Flag or Green Flag */}
                <button
                  type="button"
                  onClick={() => handleSendGameInvite('redgreenflag')}
                  className="p-4 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex flex-col items-start justify-between gap-3 transition-colors text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#ff705d] text-[#2c2e2a] flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Flag className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
                    </div>
                    <span className="text-[10px] font-medium uppercase px-2.5 py-0.5 bg-[#ff705d]/25 text-[var(--text-ink)] border border-[#ff705d]/50 rounded-full">
                      10s Vibe Check
                    </span>
                  </div>

                  <div className="w-full space-y-1">
                    <h5 className="text-sm sm:text-base font-medium text-[var(--text-ink)] leading-snug">
                      Red Flag or Green Flag?
                    </h5>
                    <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                      10-second rapid dating &amp; campus dilemma vibe check with instant compatibility stats.
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between w-full">
                    <span className="text-[11px] font-medium px-3 py-1 bg-[#8ed462] text-[#2c2e2a] rounded-full">
                      Send Invitation 🚀
                    </span>
                    <span className="text-sm font-medium">🚩🟢</span>
                  </div>
                </button>

                {/* Game Card 2: Connect 4 */}
                <button
                  type="button"
                  onClick={() => handleSendGameInvite('connect4')}
                  className="p-4 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex flex-col items-start justify-between gap-3 transition-colors text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="w-11 h-11 rounded-full bg-[#2ba0ff] text-[#2c2e2a] flex items-center justify-center group-hover:scale-105 transition-transform">
                      <div className="flex gap-0.5">
                        <span className="w-3 h-3 rounded-full bg-[#fffdf6] border border-[#2c2e2a]/30" />
                        <span className="w-3 h-3 rounded-full bg-[#f5e211] border border-[#2c2e2a]/30" />
                      </div>
                    </div>
                    <span className="text-[10px] font-medium uppercase px-2.5 py-0.5 bg-[#f5e211] text-[#2c2e2a] rounded-full">
                      Classic 4-in-Row
                    </span>
                  </div>

                  <div className="w-full space-y-1">
                    <h5 className="text-sm sm:text-base font-medium text-[var(--text-ink)] leading-snug">
                      Connect 4 in a Row
                    </h5>
                    <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                      Classic 7x6 tactical board game. Connect 4 discs to defeat your partner.
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between w-full">
                    <span className="text-[11px] font-medium px-3 py-1 bg-[#8ed462] text-[#2c2e2a] rounded-full">
                      Send Invitation 🚀
                    </span>
                    <span className="text-sm font-medium">🔴🟡</span>
                  </div>
                </button>

                {/* Game Card 3: Tic Tac Toe */}
                <button
                  type="button"
                  onClick={() => handleSendGameInvite('tictactoe')}
                  className="p-4 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex flex-col items-start justify-between gap-3 transition-colors text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="w-11 h-11 rounded-full bg-[#f5e211] text-[#2c2e2a] flex items-center justify-center group-hover:scale-105 transition-transform font-medium text-base">
                      ✕ ◯
                    </div>
                    <span className="text-[10px] font-medium uppercase px-2.5 py-0.5 bg-[#8ed462] text-[#2c2e2a] rounded-full">
                      15s Quick Duel
                    </span>
                  </div>

                  <div className="w-full space-y-1">
                    <h5 className="text-sm sm:text-base font-medium text-[var(--text-ink)] leading-snug">
                      Tic-Tac-Toe
                    </h5>
                    <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                      Quick 3x3 match to settle campus debates in 15 seconds.
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between w-full">
                    <span className="text-[11px] font-medium px-3 py-1 bg-[#8ed462] text-[#2c2e2a] rounded-full">
                      Send Invitation 🚀
                    </span>
                    <span className="text-sm font-medium">✕◯</span>
                  </div>
                </button>

                {/* Game Card 4: Rock Paper Scissors */}
                <button
                  type="button"
                  onClick={() => handleSendGameInvite('rockpaperscissors')}
                  className="p-4 bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[20px] flex flex-col items-start justify-between gap-3 transition-colors text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="w-11 h-11 rounded-full bg-[#701a31] text-white flex items-center justify-center group-hover:scale-105 transition-transform text-xl">
                      ✌️
                    </div>
                    <span className="text-[10px] font-medium uppercase px-2.5 py-0.5 bg-[#701a31]/15 text-[#701a31] dark:text-[var(--accent-maroon-ink)] rounded-full">
                      Best of 5
                    </span>
                  </div>

                  <div className="w-full space-y-1">
                    <h5 className="text-sm sm:text-base font-medium text-[var(--text-ink)] leading-snug">
                      Rock Paper Scissors
                    </h5>
                    <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                      First to 3 wins (Best of 5 series). Rapid shootout series with live score tracker.
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between w-full">
                    <span className="text-[11px] font-medium px-3 py-1 bg-[#8ed462] text-[#2c2e2a] rounded-full">
                      Send Invitation 🚀
                    </span>
                    <span className="text-sm font-medium">✊✋✌️</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              VIEW: RED FLAG OR GREEN FLAG (Game Play or Smart Feedback Report)
             ═══════════════════════════════════════════════════════════════════ */}
          {(activeGame === 'redgreenflag' || activeGame === 'wouldyourather') && (() => {
            if (flagIsFinished) {
              const feedback = computeFlagSmartFeedback(flagHistory, currentUser.username, partner.username);

              const FEEDBACK_TABS = [
                { id: 0, label: 'Synergy & Vibe', short: '✨ Synergy', icon: Sparkles },
                { id: 1, label: 'Flag Alliances', short: '🚩 Alliances', icon: Flag },
                { id: 2, label: 'Debates & Radar', short: '⚡ Radar', icon: Flame },
                { id: 3, label: 'Round Breakdown', short: '📋 Full Log', icon: Scale },
              ];

              return (
                <div className="w-full max-w-lg mx-auto space-y-3 py-1 animate-in zoom-in-95 duration-300">
                  {/* Story-style Auto-progress Bars */}
                  <div className="flex items-center gap-1.5 px-1 pt-1">
                    {FEEDBACK_TABS.map((tab) => {
                      const isPast = tab.id < flagFeedbackStep;
                      const isCurrent = tab.id === flagFeedbackStep;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setFlagFeedbackStep(tab.id);
                          }}
                          aria-label={`Jump to ${tab.label}`}
                          className="flex-1 h-1.5 bg-[var(--border-hairline)] rounded-full overflow-hidden relative cursor-pointer"
                        >
                          {isPast ? (
                            <div className="w-full h-full bg-[#8ed462] rounded-full" />
                          ) : isCurrent ? (
                            <motion.div
                              key={`progress-${tab.id}-${isAutoPlayingFeedback}`}
                              initial={{ width: '0%' }}
                              animate={{ width: isAutoPlayingFeedback ? '100%' : '100%' }}
                              transition={{
                                duration: isAutoPlayingFeedback ? (tab.id === 0 ? 4.2 : 4.0) : 0,
                                ease: 'linear',
                              }}
                              className="h-full bg-[#8ed462] rounded-full"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  {/* Divided Smart Feedback Content */}
                  <div className="min-h-[290px] flex flex-col justify-center">
                    <AnimatePresence mode="wait">
                      {flagFeedbackStep === 0 && (
                        <motion.div
                          key="feedback-step-0"
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.98 }}
                          transition={{ duration: 0.25, ease: 'easeInOut' }}
                          className="space-y-3"
                        >
                          {/* Top Trophy & Synergy Archetype Card */}
                          <div className="p-5 bg-[#f5e211] border border-[#2c2e2a]/20 rounded-[28px] text-center relative overflow-hidden text-[#2c2e2a]">
                            <h3 className="text-2xl sm:text-3xl font-medium text-[#2c2e2a] tracking-tight leading-tight">
                              {feedback.archetypeTitle}
                            </h3>

                            <div className="my-3 flex items-center justify-center gap-3">
                              <div className="px-4 py-1.5 bg-[#fffdf6] border border-[#2c2e2a]/20 rounded-[20px]">
                                <span className="text-2xl sm:text-3xl font-medium text-[#701a31]">
                                  {feedback.matchCount} / {feedback.totalQuestions}
                                </span>
                                <span className="block text-[10px] font-medium uppercase text-[#5b5d59]">
                                  Matched Flags
                                </span>
                              </div>
                            </div>

                            <p className="text-xs sm:text-sm font-normal text-[#2c2e2a] leading-relaxed bg-[#fffdf6]/85 p-3.5 rounded-[20px] border border-[#2c2e2a]/15">
                              {feedback.archetypeDescription}
                            </p>
                          </div>
                        </motion.div>
                      )}

                      {flagFeedbackStep === 1 && (
                        <motion.div
                          key="feedback-step-1"
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.98 }}
                          transition={{ duration: 0.25, ease: 'easeInOut' }}
                          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                        >
                          {/* Mutual Dealbreaker Card */}
                          <div className="p-4 bg-[#ff705d]/20 border border-[#ff705d]/50 rounded-[20px] flex flex-col justify-between min-h-[140px]">
                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-medium text-[#701a31] dark:text-[#ff705d] mb-1.5">
                                <Flag className="w-3.5 h-3.5 fill-current" />
                                <span>Mutual Dealbreaker</span>
                              </div>
                              <p className="text-xs sm:text-sm font-medium text-[var(--text-ink)] leading-snug">
                                {feedback.biggestRedFlagAlliance
                                  ? `"${feedback.biggestRedFlagAlliance}"`
                                  : "No mutual red flags — you both kept an open mind!"}
                              </p>
                            </div>
                            <span className="text-[10px] font-medium text-[var(--text-muted)] mt-3 pt-2 border-t border-[var(--border-hairline)] block">
                              {feedback.biggestRedFlagAlliance ? "🚩 Both waved Red Flag" : "✨ High tolerance"}
                            </span>
                          </div>

                          {/* Shared Green Flag Card */}
                          <div className="p-4 bg-[#8ed462]/20 border border-[#8ed462]/50 rounded-[20px] flex flex-col justify-between min-h-[140px]">
                            <div>
                              <div className="flex items-center gap-1.5 text-xs font-medium text-[#2c2e2a] dark:text-[#8ed462] mb-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Shared Green Flag</span>
                              </div>
                              <p className="text-xs sm:text-sm font-medium text-[var(--text-ink)] leading-snug">
                                {feedback.biggestGreenFlagAlliance
                                  ? `"${feedback.biggestGreenFlagAlliance}"`
                                  : "No mutual green flags — strict standards all around!"}
                              </p>
                            </div>
                            <span className="text-[10px] font-medium text-[var(--text-muted)] mt-3 pt-2 border-t border-[var(--border-hairline)] block">
                              {feedback.biggestGreenFlagAlliance ? "🟢 Both waved Green Flag" : "⚡ Tough judges"}
                            </span>
                          </div>
                        </motion.div>
                      )}

                      {flagFeedbackStep === 2 && (
                        <motion.div
                          key="feedback-step-2"
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.98 }}
                          transition={{ duration: 0.25, ease: 'easeInOut' }}
                          className="space-y-3"
                        >
                          {/* Spiciest Debate Card */}
                          <div className="p-4 bg-[#f5e211]/20 border border-[#f5e211]/60 rounded-[20px]">
                            <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-ink)] mb-1">
                              <Flame className="w-3.5 h-3.5 text-[#701a31] dark:text-[#f5e211]" />
                              <span>Spiciest Campus Debate</span>
                            </div>
                            {feedback.spiciestDebate ? (
                              <div className="space-y-1.5">
                                <p className="text-xs font-medium text-[var(--text-ink)]">
                                  "{feedback.spiciestDebate.scenario}"
                                </p>
                                <div className="flex items-center gap-2 text-[11px] font-medium flex-wrap">
                                  <span className="px-2.5 py-0.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-full">
                                    You: {feedback.spiciestDebate.myChoice}
                                  </span>
                                  <span className="text-[var(--text-muted)]">vs</span>
                                  <span className="px-2.5 py-0.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-full">
                                    {partner.username}: {feedback.spiciestDebate.partnerChoice}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs font-medium text-[var(--text-ink)]">
                                Flawless harmony! You didn&apos;t have any major disagreements.
                              </p>
                            )}
                          </div>

                          {/* Standards Radar Card */}
                          <div className="p-4 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] space-y-2">
                            <div className="flex items-center justify-between text-xs font-medium">
                              <div className="flex items-center gap-1.5 text-[var(--text-ink)]">
                                <Scale className="w-3.5 h-3.5 text-[#701a31] dark:text-[var(--accent-maroon-ink)]" />
                                <span>Standards &amp; Strictness Radar</span>
                              </div>
                              <span className="text-[10px] text-[var(--text-muted)] font-normal">
                                {feedback.strictnessVerdict}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[11px] font-medium pt-1">
                              <div className="p-2.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[14px] text-center">
                                <span className="text-[var(--text-muted)] block text-[10px]">You</span>
                                <span>{feedback.myRedCount} 🚩 Red • {feedback.totalQuestions - feedback.myRedCount} 🟢 Green</span>
                              </div>
                              <div className="p-2.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-[14px] text-center">
                                <span className="text-[var(--text-muted)] block text-[10px]">{partner.username}</span>
                                <span>{feedback.partnerRedCount} 🚩 Red • {feedback.totalQuestions - feedback.partnerRedCount} 🟢 Green</span>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}

                      {flagFeedbackStep === 3 && (
                        <motion.div
                          key="feedback-step-3"
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8, scale: 0.98 }}
                          transition={{ duration: 0.25, ease: 'easeInOut' }}
                          className="space-y-2"
                        >
                          {flagHistory.length > 0 ? (
                            <div className="p-4 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-[var(--text-ink)]">
                                  Full Round Breakdown ({flagHistory.length} Scenarios):
                                </span>
                                <span className="text-[10px] font-medium px-2.5 py-0.5 bg-[#8ed462]/25 text-[var(--text-ink)] rounded-full border border-[#8ed462]/50">
                                  {feedback.matchCount} Matches
                                </span>
                              </div>
                              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                                {flagHistory.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className={`p-2 rounded-[14px] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[11px] font-medium ${
                                      item.isMatch ? 'bg-[#8ed462]/15' : 'bg-[#ff705d]/15'
                                    }`}
                                  >
                                    <span className="line-clamp-1 flex-1 text-[var(--text-ink)]">
                                      <strong className="font-medium">Q{idx + 1}:</strong> {item.question.scenario}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0 text-[10px] font-medium">
                                      <span className={`px-2 py-0.5 rounded-full border border-[var(--border-hairline)] ${
                                        item.myChoice === 'RED' ? 'bg-[#ff705d]/30 text-[var(--text-ink)]' : 'bg-[#8ed462]/30 text-[var(--text-ink)]'
                                      }`}>
                                        You: {item.myChoice === 'RED' ? '🚩' : '🟢'}
                                      </span>
                                      <span className={`px-2 py-0.5 rounded-full border border-[var(--border-hairline)] ${
                                        item.partnerChoice === 'RED' ? 'bg-[#ff705d]/30 text-[var(--text-ink)]' : 'bg-[#8ed462]/30 text-[var(--text-ink)]'
                                      }`}>
                                        {item.partnerChoice === 'RED' ? '🚩' : '🟢'}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="p-4 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] text-center text-xs font-medium text-[var(--text-muted)]">
                              No history recorded for this round.
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Navigation Stepper & Play/Pause Controls */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFlagFeedbackStep((prev) => Math.max(0, prev - 1));
                      }}
                      disabled={flagFeedbackStep === 0}
                      className={`py-2 px-3.5 rounded-full border border-[var(--border-hairline)] font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                        flagFeedbackStep === 0
                          ? 'opacity-35 cursor-not-allowed bg-[var(--surface-sandstone)] text-[var(--text-muted)]'
                          : 'bg-[var(--surface-card)] hover:bg-[var(--surface-sandstone)] text-[var(--text-ink)]'
                      }`}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (flagFeedbackStep === 3) {
                          setFlagFeedbackStep(0);
                          setIsAutoPlayingFeedback(true);
                        } else {
                          setIsAutoPlayingFeedback((prev) => !prev);
                        }
                      }}
                      className="btn-pill-ghost py-1.5 px-4 text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      {flagFeedbackStep === 3 ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Replay Story</span>
                        </>
                      ) : isAutoPlayingFeedback ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Auto Play</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (flagFeedbackStep < FEEDBACK_TABS.length - 1) {
                          setFlagFeedbackStep((prev) => prev + 1);
                        } else {
                          setFlagFeedbackStep(0);
                          setIsAutoPlayingFeedback(true);
                        }
                      }}
                      className="py-2 px-3.5 bg-[#f5e211] text-[#2c2e2a] rounded-full font-medium text-xs flex items-center gap-1 hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      <span>{flagFeedbackStep === FEEDBACK_TABS.length - 1 ? 'Replay' : 'Next'}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Action Buttons Toolbar */}
                  <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
                    <button
                      type="button"
                      onClick={() => handleShareFlagFeedbackToChat(feedback)}
                      disabled={flagSharedToChat}
                      className={`w-full sm:flex-1 py-2.5 px-4 rounded-full font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                        flagSharedToChat
                          ? 'bg-[#8ed462] text-[#2c2e2a] opacity-90'
                          : 'btn-pill-coral'
                      }`}
                    >
                      {flagSharedToChat ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Shared to Chat Room!</span>
                        </>
                      ) : (
                        <>
                          <MessageSquare className="w-4 h-4" />
                          <span>Share Summary to Chat</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleRestartFlagRound}
                      className="w-full sm:flex-1 btn-pill-grass py-2.5 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Play Another Round</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => switchGame('menu')}
                      className="w-full sm:w-auto btn-pill-ghost py-2.5 px-4 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Menu</span>
                    </button>
                  </div>
                </div>
              );
            }

            const currentQ = flagQuestions[flagIndex] || RAW_FLAG_QUESTIONS[0];
            const isAnsweredBoth = Boolean(flagMyChoice && flagPartnerChoice);
            const isMatch = flagMyChoice === flagPartnerChoice;
            const synergyPct = flagStats.totalAnswered > 0 ? Math.round((flagStats.matches / flagStats.totalAnswered) * 100) : 0;

            return (
              <div className="w-full max-w-md mx-auto space-y-3 sm:space-y-4 py-1 pb-6">
                {/* Question Tracker & Stats Accumulator */}
                <div className="flex items-center justify-between gap-2 p-2.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] text-xs font-medium">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2.5 py-0.5 bg-[#701a31] text-white rounded-full">
                      Q{flagIndex + 1}/{flagQuestions.length}
                    </span>
                    <span className="px-2.5 py-0.5 bg-[var(--surface-sandstone)] text-[var(--text-ink)] border border-[var(--border-hairline)] rounded-full text-[10px] uppercase tracking-wide">
                      {currentQ.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-medium uppercase bg-[#f5e211]/25 text-[var(--text-ink)] border border-[#f5e211]/50">
                      {currentQ.difficulty === 'spicy' ? '🔥 Spicy' : currentQ.difficulty === 'campus' ? '🏫 Campus' : currentQ.difficulty === 'deep' ? '💭 Deep' : '⭐ Classic'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2.5 py-0.5 bg-[#8ed462] text-[#2c2e2a] rounded-full flex items-center gap-1">
                      <span>{synergyPct}% Alignment</span>
                    </span>
                    <span className="text-[var(--text-muted)] font-normal text-[11px]">({flagStats.matches} matches)</span>
                  </div>
                </div>

                {/* 10-Second Animated Timer Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-[var(--text-ink)]">
                    <span className="flex items-center gap-1">
                      <Timer className="w-3.5 h-3.5 text-[#ff705d]" />
                      <span>Time Remaining</span>
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full font-medium ${
                      flagTimerSeconds <= 3 ? 'bg-[var(--color-danger-fill)] text-white animate-pulse' : 'bg-[#f5e211] text-[#2c2e2a]'
                    }`}>
                      {flagTimerSeconds}s
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-full overflow-hidden p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ${
                        flagTimerSeconds <= 3 ? 'bg-[var(--color-danger-fill)]' : 'bg-[#8ed462]'
                      }`}
                      style={{ width: `${(flagTimerSeconds / 10) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Auto Skip Alert Notice */}
                {flagAutoSkipNotice && (
                  <div className="p-2.5 bg-[#f5e211] border border-[#2c2e2a]/20 text-[#2c2e2a] rounded-[20px] text-center text-xs font-medium animate-bounce">
                    ⏳ 10 seconds expired! Moving to the next scenario...
                  </div>
                )}

                {/* Scenario Presentation Card */}
                <div className="p-5 sm:p-6 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[28px] text-center relative overflow-hidden">
                  <div className="absolute top-2 left-4 text-3xl sm:text-4xl text-[var(--text-ink)]/10 select-none font-serif leading-none">“</div>
                  <div className="absolute bottom-1 right-4 text-3xl sm:text-4xl text-[var(--text-ink)]/10 select-none font-serif leading-none">”</div>

                  <div className="relative z-10 space-y-2">
                    <p className="text-[11px] sm:text-xs font-medium uppercase tracking-wider text-[#701a31] dark:text-[var(--accent-maroon-ink)]">
                      Is this a Red Flag or a Green Flag?
                    </p>
                    <p className="text-sm sm:text-lg font-medium text-[var(--text-ink)] leading-snug px-1 sm:px-2">
                      {currentQ.scenario}
                    </p>
                  </div>
                </div>

                {/* Both Answered Reveal Banner */}
                {isAnsweredBoth && (
                  <div className={`p-3.5 border border-[var(--border-hairline)] rounded-[20px] text-center animate-in zoom-in-95 duration-200 text-[#2c2e2a] ${
                    isMatch
                      ? flagMyChoice === 'RED'
                        ? 'bg-[#ff705d]/30 text-[var(--text-ink)]'
                        : 'bg-[#8ed462]/30 text-[var(--text-ink)]'
                      : 'bg-[#f5e211]/30 text-[var(--text-ink)]'
                  }`}>
                    {isMatch ? (
                      <div className="font-medium text-sm flex items-center justify-center gap-1.5">
                        <span>
                          {flagMyChoice === 'RED'
                            ? 'You BOTH called this a Red Flag! 🚩'
                            : 'You BOTH called this a Green Flag! 🟢'}
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-0.5">
                        <div className="font-medium text-sm flex items-center justify-center gap-1.5">
                          <span>⚡ Debate Alert! You had different takes.</span>
                        </div>
                        <p className="text-xs font-normal text-[var(--text-muted)]">
                          You chose <span className="font-medium text-[var(--text-ink)]">{flagMyChoice === 'RED' ? '🚩 Red Flag' : '🟢 Green Flag'}</span>, while {partner.username} chose <span className="font-medium text-[var(--text-ink)]">{flagPartnerChoice === 'RED' ? '🚩 Red Flag' : '🟢 Green Flag'}</span>.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Red Flag & Green Flag Choice Buttons */}
                <div className="grid grid-cols-2 gap-3">
                  {/* RED FLAG BUTTON */}
                  <button
                    type="button"
                    disabled={Boolean(flagMyChoice) || flagTimerSeconds === 0}
                    onClick={() => handleFlagPick('RED')}
                    className={`p-4 rounded-[20px] border flex flex-col items-center justify-center gap-2 transition-colors relative overflow-hidden group cursor-pointer ${
                      flagMyChoice === 'RED'
                        ? 'bg-[#ff705d] text-[#2c2e2a] border-[#2c2e2a] ring-2 ring-[#ff705d]/50'
                        : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[#ff705d]/15 hover:border-[#ff705d]'
                    }`}
                  >
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-[var(--border-hairline)] flex items-center justify-center text-xl sm:text-2xl transition-transform group-hover:scale-105 ${
                      flagMyChoice === 'RED' ? 'bg-[#fffdf6] text-[#2c2e2a]' : 'bg-[#ff705d]/20 text-[#2c2e2a]'
                    }`}>
                      🚩
                    </div>
                    <div className="text-center">
                      <span className="text-xs sm:text-base font-medium tracking-tight block">
                        RED FLAG
                      </span>
                    </div>

                    {flagMyChoice === 'RED' && (
                      <span className="text-[10px] font-medium bg-[#fffdf6] text-[#2c2e2a] px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-[#b42318]" /> Locked In
                      </span>
                    )}

                    {isAnsweredBoth && flagPartnerChoice === 'RED' && (
                      <div className="w-full mt-1 pt-1.5 border-t border-black/15 text-[10px] font-medium text-center flex items-center justify-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#b42318] animate-ping" />
                        <span>{partner.username} picked Red Flag</span>
                      </div>
                    )}
                  </button>

                  {/* GREEN FLAG BUTTON */}
                  <button
                    type="button"
                    disabled={Boolean(flagMyChoice) || flagTimerSeconds === 0}
                    onClick={() => handleFlagPick('GREEN')}
                    className={`p-4 rounded-[20px] border flex flex-col items-center justify-center gap-2 transition-colors relative overflow-hidden group cursor-pointer ${
                      flagMyChoice === 'GREEN'
                        ? 'bg-[#8ed462] text-[#2c2e2a] border-[#2c2e2a] ring-2 ring-[#8ed462]/50'
                        : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[#8ed462]/15 hover:border-[#8ed462]'
                    }`}
                  >
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border border-[var(--border-hairline)] flex items-center justify-center text-xl sm:text-2xl transition-transform group-hover:scale-105 ${
                      flagMyChoice === 'GREEN' ? 'bg-[#2c2e2a] text-[#8ed462]' : 'bg-[#8ed462]/20'
                    }`}>
                      🟢
                    </div>
                    <div className="text-center">
                      <span className="text-xs sm:text-base font-medium tracking-tight block">
                        GREEN FLAG
                      </span>
                    </div>

                    {flagMyChoice === 'GREEN' && (
                      <span className="text-[10px] font-medium bg-[#2c2e2a] text-[#fffdf6] px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-[#8ed462]" /> Locked In
                      </span>
                    )}

                    {isAnsweredBoth && flagPartnerChoice === 'GREEN' && (
                      <div className="w-full mt-1 pt-1.5 border-t border-black/15 text-[10px] font-medium text-center flex items-center justify-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-[#2c2e2a] animate-ping" />
                        <span>{partner.username} picked Green Flag</span>
                      </div>
                    )}
                  </button>
                </div>

                {/* Waiting indicator */}
                <div className="text-center text-xs font-medium text-[var(--text-muted)]">
                  {flagMyChoice && !flagPartnerChoice && (
                    <span className="inline-flex items-center gap-1.5 text-[#701a31] dark:text-[var(--accent-maroon-ink)] animate-pulse">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Vote locked in! Waiting for {partner.username} to vote...
                    </span>
                  )}
                  {!flagMyChoice && (
                    <span>Vote Red or Green before the 10-second timer expires!</span>
                  )}
                </div>
              </div>
            );
          })()}

          {/* ═══════════════════════════════════════════════════════════════════
              VIEW: CONNECT 4 (4 IN A ROW)
             ═══════════════════════════════════════════════════════════════════ */}
          {activeGame === 'connect4' && (
            <div className="w-full max-w-md mx-auto space-y-3">
              {/* Scoreboard & Turn Header */}
              <div className="flex items-center justify-between p-3 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] text-xs font-medium text-[var(--text-ink)]">
                <div className="flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-[#ff705d] border border-[#2c2e2a]/30 shrink-0" />
                  <span>You ({myPlayerId === 1 ? c4Scores.p1 : c4Scores.p2})</span>
                </div>

                <div className="px-3 py-1 rounded-full border border-[var(--border-hairline)] font-medium text-[11px] bg-[var(--surface-sandstone)]">
                  {c4Winner ? (
                    c4Winner === 'draw' ? 'Draw Game!' : c4Winner === myPlayerId ? '🎉 You Won!' : `🏆 ${partner.username} Won!`
                  ) : (
                    c4Turn === myPlayerId ? '🔴 Your Turn!' : `⏳ ${partner.username}'s Turn`
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span>{partner.username} ({myPlayerId === 1 ? c4Scores.p2 : c4Scores.p1})</span>
                  <span className="w-4 h-4 rounded-full bg-[#f5e211] border border-[#2c2e2a]/30 shrink-0" />
                </div>
              </div>

              {/* Connect 4 Board */}
              <div className="bg-[#2ba0ff] p-3 sm:p-4 border border-[#2c2e2a]/20 rounded-[28px]">
                {/* Column Drop Buttons Header */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2 mb-2">
                  {[0, 1, 2, 3, 4, 5, 6].map((col) => (
                    <button
                      key={col}
                      type="button"
                      disabled={Boolean(c4Winner) || c4Turn !== myPlayerId}
                      onClick={() => handleC4ColumnClick(col)}
                      className={`h-7 sm:h-8 rounded-full flex items-center justify-center font-medium text-xs transition-colors ${
                        c4Turn === myPlayerId && !c4Winner
                          ? 'bg-[#fffdf6] hover:bg-[#f5e211] text-[#2c2e2a] active:scale-95 cursor-pointer'
                          : 'bg-white/40 text-[#2c2e2a]/40 cursor-not-allowed'
                      }`}
                      title={`Drop in column ${col + 1}`}
                    >
                      ↓
                    </button>
                  ))}
                </div>

                {/* 6x7 Matrix Grid */}
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2 bg-[#1674c4] p-2.5 rounded-[20px]">
                  {c4Board.map((row, rIdx) =>
                    row.map((cell, cIdx) => (
                      <button
                        key={`${rIdx}-${cIdx}`}
                        type="button"
                        onClick={() => handleC4ColumnClick(cIdx)}
                        disabled={Boolean(c4Winner) || c4Turn !== myPlayerId}
                        className="aspect-square rounded-full border border-white/25 flex items-center justify-center bg-[#0f5a9a] overflow-hidden relative"
                      >
                        {cell === 1 && (
                          <div className="w-full h-full rounded-full bg-[#ff705d] border border-[#2c2e2a]/30 animate-in zoom-in-75 duration-200" />
                        )}
                        {cell === 2 && (
                          <div className="w-full h-full rounded-full bg-[#f5e211] border border-[#2c2e2a]/30 animate-in zoom-in-75 duration-200" />
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Reset / Rematch Controls */}
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleC4Reset}
                  className="btn-pill-ghost px-5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart Match</span>
                </button>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              VIEW: TIC TAC TOE (3X3)
             ═══════════════════════════════════════════════════════════════════ */}
          {activeGame === 'tictactoe' && (
            <div className="w-full max-w-sm mx-auto space-y-3">
              {/* Scoreboard */}
              <div className="flex items-center justify-between p-3 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] text-xs font-medium text-[var(--text-ink)]">
                <div className="flex items-center gap-1.5 text-[#701a31] dark:text-[var(--accent-maroon-ink)]">
                  <span>You (✕)</span>
                  <span className="px-2 py-0.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-full">{myPlayerId === 1 ? tttScores.p1 : tttScores.p2}</span>
                </div>

                <div className="px-3 py-1 rounded-full font-medium text-[11px] bg-[#f5e211] text-[#2c2e2a]">
                  {tttWinner ? (
                    tttWinner === 'draw' ? 'Draw!' : tttWinner === myPlayerId ? '🎉 You Won!' : `🏆 ${partner.username} Won!`
                  ) : (
                    tttTurn === myPlayerId ? 'Your Turn (✕)' : `${partner.username}'s Turn`
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[#ff705d]">
                  <span>{partner.username} (◯)</span>
                  <span className="px-2 py-0.5 bg-[var(--surface-sandstone)] border border-[var(--border-hairline)] rounded-full">{myPlayerId === 1 ? tttScores.p2 : tttScores.p1}</span>
                </div>
              </div>

              {/* 3x3 Grid */}
              <div className="grid grid-cols-3 gap-2.5 p-3.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[28px]">
                {tttBoard.map((cell, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={Boolean(tttWinner) || cell !== null || tttTurn !== myPlayerId}
                    onClick={() => handleTttCellClick(idx)}
                    className={`aspect-square rounded-[20px] border border-[var(--border-hairline)] flex items-center justify-center font-medium text-3xl sm:text-4xl transition-colors ${
                      cell === null && tttTurn === myPlayerId && !tttWinner
                        ? 'bg-[var(--surface-sandstone)] hover:bg-[#8ed462]/20 cursor-pointer active:scale-95'
                        : 'bg-[var(--surface-card)]'
                    }`}
                  >
                    {cell === 1 && <span className="text-[#701a31] dark:text-[var(--accent-maroon-ink)] animate-in zoom-in-75">✕</span>}
                    {cell === 2 && <span className="text-[#f5e211] animate-in zoom-in-75">◯</span>}
                  </button>
                ))}
              </div>

              {/* Rematch Button */}
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleTttReset}
                  className="btn-pill-ghost px-5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart Tic-Tac-Toe</span>
                </button>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              VIEW: ROCK PAPER SCISSORS (BEST OF 5 / FIRST TO 3 WINS)
             ═══════════════════════════════════════════════════════════════════ */}
          {activeGame === 'rockpaperscissors' && (() => {
            const isSeriesOver = rpsScores.me >= 3 || rpsScores.partner >= 3;
            const isMeChampion = rpsScores.me >= 3;

            return (
              <div className="w-full max-w-sm mx-auto space-y-3.5">
                {/* Series Scoreboard Tracker */}
                <div className="flex items-center justify-between p-3.5 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-[20px] text-xs font-medium text-[var(--text-ink)]">
                  {/* Left: Your Score & Indicators */}
                  <div className="flex flex-col items-start gap-1">
                    <div className="flex items-center gap-1.5">
                      <span>You</span>
                      <span className="text-[10px] bg-[#2c2e2a] text-[#fffdf6] px-2 py-0.2 rounded-full font-medium">
                        {rpsScores.me}/3
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[0, 1, 2].map((dotIdx) => (
                        <span
                          key={dotIdx}
                          className={`w-3.5 h-3.5 rounded-full border border-[var(--border-hairline)] transition-transform ${
                            rpsScores.me > dotIdx ? 'bg-[#8ed462] scale-110' : 'bg-[var(--surface-sandstone)]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Center: Best of 5 & Round Indicator */}
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="px-2.5 py-0.5 bg-[#f5e211] text-[#2c2e2a] rounded-full text-[10px] font-medium uppercase">
                      Best of 5
                    </span>
                    <span className="text-[10px] font-normal text-[var(--text-muted)]">
                      {isSeriesOver ? 'Series Complete' : `Round ${rpsRoundNumber} of 5`}
                    </span>
                  </div>

                  {/* Right: Partner's Score & Indicators */}
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] bg-[#2c2e2a] text-[#fffdf6] px-2 py-0.2 rounded-full font-medium">
                        {rpsScores.partner}/3
                      </span>
                      <span className="truncate max-w-[70px]">{partner.username}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {[0, 1, 2].map((dotIdx) => (
                        <span
                          key={dotIdx}
                          className={`w-3.5 h-3.5 rounded-full border border-[var(--border-hairline)] transition-transform ${
                            rpsScores.partner > dotIdx ? 'bg-[#ff705d] scale-110' : 'bg-[var(--surface-sandstone)]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Series Champion Conclusion Banner */}
                {isSeriesOver && (
                  <div className={`p-4 border border-[var(--border-hairline)] rounded-[20px] text-center space-y-2.5 animate-in zoom-in-95 text-[#2c2e2a] ${
                    isMeChampion ? 'bg-[#8ed462]' : 'bg-[#ff705d]'
                  }`}>
                    <div className="space-y-1">
                      <span className="text-2xl block">{isMeChampion ? '👑🏆' : '🎉👏'}</span>
                      <h4 className="font-medium text-base sm:text-lg">
                        {isMeChampion
                          ? `Series Champion! You won ${rpsScores.me} - ${rpsScores.partner}!`
                          : `${partner.username} won the series ${rpsScores.partner} - ${rpsScores.me}!`}
                      </h4>
                      <p className="text-xs font-normal">
                        {isMeChampion
                          ? 'Outstanding performance in the Best-of-5 Shootout!'
                          : 'Great duel! Ready for a rematch?'}
                      </p>
                    </div>

                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleRpsReset}
                        className="px-4 py-2 bg-[#fffdf6] text-[#2c2e2a] hover:bg-[#f5e211] font-medium text-xs rounded-full flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Play Another Series</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => switchGame('menu')}
                        className="px-4 py-2 bg-[#2c2e2a] text-[#fffdf6] hover:opacity-90 font-medium text-xs rounded-full transition-opacity cursor-pointer"
                      >
                        <span>Menu</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Round Result Reveal Banner (During active series) */}
                {!isSeriesOver && rpsResult && (
                  <div className={`p-4 border rounded-[20px] text-center space-y-2 animate-in zoom-in-95 text-[var(--text-ink)] ${
                    rpsResult === 'win'
                      ? 'bg-[#8ed462]/20 border-[#8ed462]'
                      : rpsResult === 'lose'
                      ? 'bg-[#ff705d]/20 border-[#ff705d]'
                      : 'bg-[#f5e211]/20 border-[#f5e211]'
                  }`}>
                    <div className="flex items-center justify-center gap-3 text-xs font-medium">
                      <span className="px-3 py-1 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-full">
                        You: {rpsMyChoice === 'rock' ? '✊ Rock' : rpsMyChoice === 'paper' ? '✋ Paper' : '✌️ Scissors'}
                      </span>
                      <span className="text-[var(--text-muted)] font-normal">vs</span>
                      <span className="px-3 py-1 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-full">
                        {partner.username}: {rpsPartnerChoice === 'rock' ? '✊ Rock' : rpsPartnerChoice === 'paper' ? '✋ Paper' : '✌️ Scissors'}
                      </span>
                    </div>

                    <div className="font-medium text-sm">
                      {rpsResult === 'win' && `🎉 You won Round ${rpsRoundNumber}! (+1 Win)`}
                      {rpsResult === 'lose' && `🏆 ${partner.username} won Round ${rpsRoundNumber}! (+1 Win)`}
                      {rpsResult === 'draw' && "🤝 Tie Round! Both picked the same (Replaying round)!"}
                    </div>

                    <button
                      type="button"
                      onClick={handleRpsNextRound}
                      className="btn-pill-grass px-5 py-2 text-xs flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
                    >
                      <span>Next Round ({rpsResult === 'draw' ? `Replay Round ${rpsRoundNumber}` : `Round ${rpsRoundNumber + 1}`}) →</span>
                    </button>
                  </div>
                )}

                {/* 3 Choice Option Buttons */}
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { key: 'rock' as const, label: 'Rock', icon: '✊' },
                    { key: 'paper' as const, label: 'Paper', icon: '✋' },
                    { key: 'scissors' as const, label: 'Scissors', icon: '✌️' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={Boolean(rpsMyChoice) || isSeriesOver}
                      onClick={() => handleRpsPick(item.key)}
                      className={`p-3.5 sm:p-5 rounded-[20px] border flex flex-col items-center gap-1.5 transition-colors ${
                        rpsMyChoice === item.key
                          ? 'bg-[#701a31] text-white border-[#701a31] scale-105'
                          : isSeriesOver
                          ? 'bg-[var(--surface-sandstone)] text-[var(--text-muted)] border-[var(--border-hairline)] cursor-not-allowed opacity-50'
                          : 'bg-[var(--surface-card)] text-[var(--text-ink)] border-[var(--border-hairline)] hover:bg-[var(--surface-sandstone)] active:scale-95 cursor-pointer'
                      }`}
                    >
                      <span className="text-3xl sm:text-4xl">{item.icon}</span>
                      <span className="text-xs font-medium">{item.label}</span>
                      {rpsMyChoice === item.key && (
                        <span className="text-[9px] font-medium bg-[#fffdf6] text-[#2c2e2a] px-2 py-0.2 rounded-full">
                          Locked In
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Status Indicator */}
                {!isSeriesOver && (
                  <div className="text-center text-xs font-medium text-[var(--text-ink)]">
                    {rpsMyChoice && !rpsPartnerChoice && (
                      <span className="inline-flex items-center gap-1.5 animate-pulse bg-[var(--surface-card)] px-3.5 py-1.5 rounded-full border border-[var(--border-hairline)]">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Move locked in! Waiting for {partner.username} to pick...
                      </span>
                    )}
                    {!rpsMyChoice && rpsPartnerChoice && (
                      <span className="inline-flex items-center gap-1.5 text-[#2c2e2a] bg-[#f5e211] px-3.5 py-1.5 rounded-full animate-bounce">
                        ⚡ {partner.username} is locked in! Make your pick!
                      </span>
                    )}
                    {!rpsMyChoice && !rpsPartnerChoice && (
                      <span className="text-[var(--text-muted)] font-normal">
                        Pick Rock, Paper, or Scissors for Round {rpsRoundNumber}!
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

        </div>

        {/* ═══════════════════════════════════════════════════════════════════
            VICTORY & DUEL WINNER CELEBRATION OVERLAY (DotLottie Animation)
           ═══════════════════════════════════════════════════════════════════ */}
        {victoryData && (
          <div className="absolute inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-6 text-center animate-in zoom-in-95 fade-in duration-300">
            {/* Animated Lottie Winner Cup */}
            <div className="relative">
              <DotLottieReact
                src="/animated-assets/winner.lottie"
                loop={true}
                autoplay={true}
                className="w-48 h-48 sm:w-60 sm:h-60 mx-auto"
              />
            </div>

            {/* Winner Title Badge */}
            <div className="mt-1 space-y-2 max-w-sm mx-auto">
              <div className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full font-medium text-xs sm:text-sm uppercase tracking-wider text-[#2c2e2a] ${
                victoryData.isMe ? 'bg-[#8ed462] animate-bounce' : 'bg-[#f5e211]'
              }`}>
                <Trophy className="w-4 h-4" />
                <span>{victoryData.isMe ? 'Victory! You Won!' : `${victoryData.winnerUsername} Won!`}</span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-medium text-white tracking-tight">
                {victoryData.isMe ? 'Campus Duel Champion!' : 'Better Luck Next Round!'}
              </h3>

              <p className="text-xs sm:text-sm text-[#b5b5ae] font-normal">
                {victoryData.gameName} duel concluded. Returning to the chatroom...
              </p>

              {/* Pulsing countdown pill */}
              <div className="pt-1.5">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-white/15 text-white rounded-full text-xs font-medium border border-white/25 animate-pulse">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>Switching to chatroom...</span>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
