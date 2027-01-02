/** Small maths helpers shared by the showroom scene. */
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (from: number, to: number, ratio: number) => from + (to - from) * ratio;
export const smooth = (ratio: number) => ratio * ratio * (3 - 2 * ratio);
export const RAD = Math.PI / 180;

/** Below this width the text no longer fits beside the scene. Keep in sync with globals.css. */
export const COMPACT_WIDTH = 900;
/**
 * "wide": the scene fills the window, the text stands beside it. "tall", an upright phone or tablet: it fills the window too,
 * with a short text over the floor. "band", a phone on its side: it fills a band at the top, and the text scrolls below.
 */
export type Layout = "wide" | "tall" | "band";

export interface Stage {
  /** Colour of the floor and backdrop. */
  room: string;
  /** Light in the panes and the reflected edge on clothes, in display RGB. */
  tint: readonly [number, number, number];
  paint: string;
  /** Camera angle around the car, in degrees. It only ever increases, so the camera keeps turning the same way. */
  azimuth: number;
  /** Height the camera looks at. */
  lookY: number;
  /** Strength of the studio lighting. */
  light: number;
}

/** One stage per section, in page order: welcome, four projects, contact. The framing of each one is in framing.ts. */
export const STAGES: readonly Stage[] = [
  { room: "#151416", tint: [1, .46, .13], paint: "#ffac0c", azimuth: 72, lookY: 1, light: 1 },
  { room: "#120f20", tint: [.58, .36, 1], paint: "#8045ff", azimuth: 84, lookY: 1.5, light: 1 },
  { room: "#1d0d13", tint: [1, .19, .145], paint: "#ec1823", azimuth: 195, lookY: 1.5, light: 1 },
  { room: "#0d191b", tint: [.20, .95, .82], paint: "#39454e", azimuth: 258, lookY: 1.5, light: 0.85 },
  { room: "#0c1724", tint: [.21, .66, 1], paint: "#d9e0e5", azimuth: 300, lookY: 1.5, light: 1 },
  { room: "#0a0a10", tint: [1, .55, .19], paint: "#ffac0c", azimuth: 384, lookY: 0.8, light: 0.3 },
];

export const LAST_STAGE = STAGES.length - 1;
/** Projects whose text is on the right: the figure and the phone screen stand on the left of the car. */
export const MIRRORED_STAGES: ReadonlySet<number> = new Set([2, 3]);
