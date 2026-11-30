import { loadFont } from "@remotion/google-fonts/Inter";

const { fontFamily } = loadFont("normal", {
  weights: ["400", "500", "700", "800"],
  subsets: ["latin"],
});

export const FONT_INTER = fontFamily;

export const CAPITALK_COLORS = {
  cream: "#f5f1e4",
  sandstone: "#e0dbce",
  white: "#ffffff",
  ink: "#2c2e2a",
  muted: "#6d6f6c",
  maroon: "#701a31",
  grass: "#8ed462",
  sky: "#2ba0ff",
  sun: "#f5e211",
  coral: "#ff705d",
} as const;

export const SCENE_DURATIONS = {
  hook: 105,
  match: 150,
  walls: 150,
  gamesAndLoudspeaker: 156,
  finale: 135,
  transitionFrames: 12,
} as const;

export const TOTAL_DURATION_FRAMES =
  SCENE_DURATIONS.hook +
  SCENE_DURATIONS.match +
  SCENE_DURATIONS.walls +
  SCENE_DURATIONS.gamesAndLoudspeaker +
  SCENE_DURATIONS.finale -
  SCENE_DURATIONS.transitionFrames * 4;
