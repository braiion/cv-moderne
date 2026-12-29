/** Small maths helpers shared by the showroom scene. */
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (from: number, to: number, ratio: number) => from + (to - from) * ratio;
export const smooth = (ratio: number) => ratio * ratio * (3 - 2 * ratio);
export const RAD = Math.PI / 180;

/** Below this width the scene fills a band at the top of the window and the text scrolls below it. Keep in sync with globals.css. */
export const COMPACT_WIDTH = 900;

export interface Stage {
  /** Colour of the floor and backdrop. */
  room: string;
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
  { room: "#f3f3f1", paint: "#ffc21a", azimuth: 72, lookY: 1, light: 1 },
  { room: "#5b2be0", paint: "#5a22ff", azimuth: 84, lookY: 1.5, light: 1 },
  { room: "#d3141d", paint: "#c4000c", azimuth: 195, lookY: 1.5, light: 1 },
  { room: "#c2c9c7", paint: "#15181a", azimuth: 258, lookY: 1.5, light: 0.85 },
  { room: "#0073b5", paint: "#d9e0e5", azimuth: 300, lookY: 1.5, light: 1 },
  { room: "#0a0a0c", paint: "#ffc21a", azimuth: 384, lookY: 0.8, light: 0.3 },
];

export const LAST_STAGE = STAGES.length - 1;
/** Projects whose text is on the right: the figure and the phone screen stand on the left of the car. */
export const MIRRORED_STAGES: ReadonlySet<number> = new Set([2, 3]);
