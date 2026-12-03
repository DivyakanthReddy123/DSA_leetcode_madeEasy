import { loadFont as loadBebas } from "@remotion/google-fonts/BebasNeue";
import { loadFont as loadBarlowCondensed } from "@remotion/google-fonts/BarlowCondensed";
import { loadFont as loadBarlow } from "@remotion/google-fonts/Barlow";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";

/**
 * OPTIMAL// visual language — an original tactical-HUD look:
 * deep navy field, coral-red action colour, bone-white type, condensed caps.
 * Semantic accents (use them consistently across every episode):
 *   red   = the current focus / active call / danger / "broken"
 *   mint  = a returned value / correct / done
 *   amber = cached / memo hit / warning / attention
 *   cyan  = the TRUST zone (a recursive call we take on faith)
 */
export const C = {
  bg: "#0F1923",
  bgDeep: "#0A1219",
  bgLift: "#14222E",
  panel: "rgba(22, 36, 49, 0.92)",
  panelSolid: "#162431",
  panel2: "#1C2E3E",
  line: "#2A3E50",
  lineSoft: "rgba(236, 232, 225, 0.10)",
  lineFaint: "rgba(236, 232, 225, 0.05)",
  text: "#ECE8E1",
  muted: "#93A4B3",
  dim: "#5D7184",
  red: "#FF4655",
  redDeep: "#BD3944",
  redSoft: "rgba(255, 70, 85, 0.16)",
  redGlow: "rgba(255, 70, 85, 0.45)",
  mint: "#3EF0B8",
  mintSoft: "rgba(62, 240, 184, 0.14)",
  amber: "#FFC24B",
  amberSoft: "rgba(255, 194, 75, 0.15)",
  cyan: "#4FD1FF",
  cyanSoft: "rgba(79, 209, 255, 0.12)",
  violet: "#B9A3FF",
};

export const FONT = {
  display: loadBebas("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily,
  head: loadBarlowCondensed("normal", { weights: ["500", "600", "700", "800"], subsets: ["latin"] }).fontFamily,
  body: loadBarlow("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily,
  mono: loadMono("normal", { weights: ["400", "500", "700"], subsets: ["latin"] }).fontFamily,
};

export const W = 1920;
export const H = 1080;
/** Content safe area (below the HUD + scene title, above the progress bar). */
export const SAFE = { left: 110, right: 1810, top: 236, bottom: 980 };

/** Angled "cut corner" panel shape used everywhere. */
export const cut = (c = 18) =>
  `polygon(0 0, calc(100% - ${c}px) 0, 100% ${c}px, 100% 100%, ${c}px 100%, 0 calc(100% - ${c}px))`;

/** Python syntax colours, tuned for the navy background. */
export const SYNTAX = {
  keyword: "#FF6673",
  builtin: "#7FD8FF",
  fn: "#3EF0B8",
  number: "#FFC24B",
  string: "#C9B6FF",
  comment: "#63798C",
  decorator: "#FFC24B",
  punct: "#9DB0C0",
  ident: "#ECE8E1",
};
