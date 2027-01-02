import { clamp, LAST_STAGE, type Layout, lerp, RAD, smooth, STAGES } from "./stages";

/** Camera height in degrees, distance in metres, then place of the middle of the car on screen: 0.5 is the middle. */
type Shot = readonly [elevation: number, distance: number, screenX: number, screenY: number];

interface Framing {
  /** Shapes (width divided by height) the shots were composed for. In between, the camera stands in between. */
  shapes: readonly number[];
  /** Per stage, one shot per shape. */
  shots: readonly (readonly Shot[])[];
  /** Per shape, where the figure stands on the last stage, seen from its camera: metres towards it, metres to the right. */
  contact: readonly (readonly [towards: number, right: number])[];
}

/** The whole window: the text stands beside the scene. */
const WIDE: Framing = {
  shapes: [1.333, 1.6, 1.78],
  shots: [
    [[3, 7.1, 0.85, 0.562], [3, 7.1, 0.85, 0.562], [3, 7.1, 0.85, 0.562]],
    [[4.5, 14.7, 0.645, 0.43], [4.5, 11.9, 0.645, 0.43], [4.5, 10.8, 0.64, 0.44]],
    [[5, 12.7, 0.32, 0.42], [5, 10.7, 0.34, 0.42], [5, 10.4, 0.35, 0.45]],
    [[5.5, 14.9, 0.36, 0.42], [5.5, 12.3, 0.36, 0.43], [5.5, 11.2, 0.37, 0.44]],
    [[5.5, 14.7, 0.645, 0.43], [5.5, 11.9, 0.645, 0.43], [5.5, 10.8, 0.64, 0.44]],
    [[4.5, 11.8, 0.6, 0.66], [4.5, 9.2, 0.595, 0.66], [4.5, 8.9, 0.6, 0.66]],
  ],
  contact: [[2.5, 1.5], [0.1, 1.9], [0.1, 2]],
};

/** The band at the top of a narrow window. An upright phone shows the same picture, with more of the room above and below. */
const BAND: Framing = {
  shapes: [0.92, 1.125, 1.5],
  shots: [
    [[3, 6.1, 0.81, 0.467], [3, 6.1, 0.753, 0.467], [3, 6.1, 0.69, 0.467]],
    [[5, 11.6, 0.38, 0.4], [5, 9.6, 0.38, 0.41], [4, 7.5, 0.38, 0.41]],
    [[4.5, 10.2, 0.61, 0.38], [4.8, 9.4, 0.61, 0.37], [4.9, 9.4, 0.6, 0.37]],
    [[4.8, 12.1, 0.63, 0.39], [5, 10.3, 0.64, 0.39], [3.5, 8.3, 0.66, 0.39]],
    [[5, 11.6, 0.38, 0.4], [5, 9.6, 0.38, 0.41], [4, 7.5, 0.38, 0.41]],
    [[8, 11, 0.32, 0.4], [8, 8.7, 0.35, 0.4], [8, 6.1, 0.43, 0.42]],
  ],
  contact: [[4.8, 1.2], [2.9, 1.4], [0, 1.7]],
};

/**
 * First stage in the band: whatever its shape, the figure stands in the middle, this far (in heights of the band) from
 * the middle of the car. The still picture of the page follows the same rule: see .hero__still in globals.css.
 */
const welcomeInBand = (aspect: number) => 0.487 + 0.3 / Math.max(aspect, BAND.shapes[0]);

/** On an upright phone: height of that picture, and room left above it, as shares of the window. */
const TALL_PART = 0.5;
const TALL_TOP = 0.1;

const mixAll = (from: readonly number[], to: readonly number[], ratio: number) => from.map((value, index) => lerp(value, to[index], ratio));

/** Camera of each stage and place of the figure on the last one, for the current shape of the scene. */
export function composeFrames(layout: Layout, windowAspect: number) {
  const isBand = layout !== "wide";
  const part = layout === "tall" ? TALL_PART : 1;
  const top = layout === "tall" ? TALL_TOP : 0;
  const aspect = windowAspect / part;
  const { shapes, shots, contact } = isBand ? BAND : WIDE;
  const second = aspect < shapes[1] ? 1 : 2;
  const share = clamp((aspect - shapes[second - 1]) / (shapes[second] - shapes[second - 1]));
  // Even narrower: the camera steps back so that the same width stays in view.
  const further = Math.max(1, shapes[0] / aspect);
  return {
    shots: shots.map((stage, index) => {
      const [elevation, distance, screenX, screenY] = mixAll(stage[second - 1], stage[second], share);
      return {
        elevation,
        distance: distance * further / part,
        screenX: isBand && index === 0 ? welcomeInBand(aspect) : screenX,
        screenY: top + screenY * part,
      };
    }),
    contact: mixAll(contact[second - 1], contact[second], share),
  };
}

export interface Place { x: number; z: number; /** Angle it faces, in degrees: 0 is the way the car points. */ yaw: number }

/**
 * Where the figure stands in the room, in metres, the car being at the centre and pointing towards z.
 * It leans on the front wing, then follows the car around its tail, back to its nose. The places are close to one another:
 * the camera turns around both, which is what brings the figure to one side of the picture, then to the other.
 */
const PLACES: readonly Place[] = [
  { x: 1.017, z: 1.15, yaw: 90 },
  { x: 1.67, z: -2.15, yaw: 76 },
  { x: 0.41, z: -3.85, yaw: 205 },
  { x: -2.2, z: -2.74, yaw: 278 },
  { x: -1.3, z: 2.9, yaw: 296 },
];
/** Bends the way between two places, so that the figure stays clear of the bodywork during the turn. */
const BENDS = [{ x: 2.15, z: -0.3 }, { x: 1.5, z: -3.5 }, { x: -0.9, z: -3.95 }, { x: -2.6, z: 0.6 }] as const;
/** Turn of the figure on the last stage, away from the camera. */
const CONTACT_TURN = -12;

/** Where the figure belongs for a given position in the page: it sets off with the scroll and travels with the camera. */
export function placeAt(position: number, [towards, right]: readonly number[]): Place {
  const last = LAST_STAGE - 1;
  if (position >= last) {
    const { azimuth } = STAGES[LAST_STAGE];
    const sin = Math.sin(azimuth * RAD);
    const cos = Math.cos(azimuth * RAD);
    // Round the nose on the way to contact. In the compact layout this walk stays in view.
    const start = PLACES[last];
    const ratio = smooth(clamp(position - last));
    const curve = (from: number, bend: number, to: number) =>
      lerp(lerp(from, bend, ratio), lerp(bend, to, ratio), ratio);
    return {
      x: curve(start.x, 2.9, sin * towards + cos * right),
      z: curve(start.z, 4.35, cos * towards - sin * right),
      yaw: lerp(start.yaw, azimuth + CONTACT_TURN, ratio),
    };
  }
  const from = Math.min(last - 1, Math.floor(position));
  const ratio = smooth(clamp(position - from));
  const [start, bend, end] = [PLACES[from], BENDS[from], PLACES[from + 1]];
  const curve = (axis: "x" | "z") => lerp(lerp(start[axis], bend[axis], ratio), lerp(bend[axis], end[axis], ratio), ratio);
  return { x: curve("x"), z: curve("z"), yaw: lerp(start.yaw, end.yaw, ratio) };
}
