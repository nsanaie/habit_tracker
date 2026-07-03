/* palette / tokens — ported verbatim from prototype/habit-tracker.jsx */
export const P = {
  bg: "#0B0D11",
  surface: "#12151B",
  raised: "#191E26",
  border: "#242A35",
  text: "#E9EDF2",
  dim: "#8A93A0",
  faint: "#59626F",
  ice: "#A7D3E8",
  iceBright: "#D6F0FC",
  iceDeep: "#5E93AE",
} as const;

export const HEAT = ["#171B22", "#1C3140", "#265167", "#357A97", "#67B5D6", "#C4EAF9"] as const;

/* paused-day cell in the heatmap: neutral, visually distinct from level 0 */
export const HEAT_PAUSED = "#12151B";

export const PRIORITY = {
  high: { label: "High", color: "#E0938F" },
  medium: { label: "Med", color: "#D9BC85" },
  low: { label: "Low", color: "#77818F" },
} as const;

export const CAT_COLORS = ["#A7D3E8", "#A9D8B8", "#D8B8D9", "#C9C3E8", "#E8C9A7", "#B8D9D3"] as const;

export const FONT = "'Space Grotesk', system-ui, sans-serif";

export const AMBER = { bg: "#2A2417", text: "#D9BC85", border: "#3D3421" } as const;
