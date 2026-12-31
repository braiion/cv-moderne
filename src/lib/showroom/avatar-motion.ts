import * as THREE from "three";

/**
 * Moves the figure along with the page: it follows a place that travels with the scroll, walks there, turns with real
 * steps, shifts its weight and settles into a pose. Nothing is a recorded transition: every bone chases the pose of the
 * current section with its own spring, and the legs are solved from feet that only ever stand still or swing. The place
 * can therefore move at any moment, in any direction, without a jump or a sliding foot.
 *
 * The poses are read from clips.glb (one clip per pose, named `pose-…`).
 *
 * The walk is read from one table, WALK, of the type `Gait` below. A recorded walk can take its place as it is:
 * - One cycle is two steps, in a straight line, at a steady pace. Every channel is a list of values evenly spread over
 *   the cycle, 24 or more, as many as wanted; the last one joins the first. Phase 0 is the left heel touching the ground.
 * - `cycle` is the way travelled in one cycle and `leg` the length from hip to ankle, leg straight, both in metres: the
 *   steps are scaled to the legs of this figure.
 * - `contact` gives, for each foot, the phase at which it touches the ground and the one at which its toes leave it.
 * - `height` and `side` say where the pelvis is, in centimetres: above its place when standing straight (so mostly
 *   negative), and to the left of the line it follows.
 * - `bones` holds angles in degrees, away from the figure standing straight with its arms hanging, each bone relative to
 *   its parent, along the axes of the figure: `x` points to its left (positive bends the trunk forwards, and takes a
 *   hanging limb backwards), `y` up (positive turns to its left), `z` ahead (positive raises its left side).
 *   They are applied in the order y, x, z. A bone or an axis left out does not move.
 * - Bones: bassin, ventre, poitrine, then clavicule, bras, avantbras, main, cuisse, jambe, pied, followed by L or R. When
 *   the R side is left out, it does what the L side does, mirrored, half a cycle later. A recorded walk is never quite
 *   even: give it both.
 * The phase follows the way really travelled. The legs of the table say where the feet go and how they roll; the legs on
 * screen are then solved for feet that stay where they landed, so thighs and knees come out within a degree or two of it.
 */

/** Where the figure belongs, seen from the angle `azimuth`: metres towards it, metres to the right, turn in degrees. */
export interface Spot { towards: number; right: number; turn: number }

export interface MotionStage {
  /** Angle around the car, in degrees; 0 looks at its front. */
  azimuth: number;
  /** Read again at every call: it may travel with the scroll. */
  spot: Spot;
  /** Clip name, without its `pose-` prefix. */
  pose: string;
  /** What the figure looks at. The head never turns further than a neck can. */
  look: "visitor" | "car";
  /** Head leaning towards its left shoulder (positive) or right shoulder (negative), and nodding down, in degrees. */
  lean?: number;
  nod?: number;
  /** Share of the way between the visitor (0) and the car (1), when a pose looks somewhere in between. */
  glance?: number;
  /** 0 to 1, when the head comes with its `sourire` shape. Leave out to use the smile that goes with the pose. */
  smile?: number;
}

export interface MotionInput {
  /** Same value as the scene: 0 to 4, whole when a stage is settled. */
  position: number;
  /** Seconds since the previous call. */
  seconds: number;
  /** World position of the camera. */
  eye: THREE.Vector3;
  /** Matches prefers-reduced-motion: the pose is shown at once and nothing moves. */
  still?: boolean;
  /** First call, or the scene was not drawn since the previous one (résumé on top, hidden tab): the figure is found in place. */
  unseen?: boolean;
  /** On the last stage, the figure waits for this before greeting. Leave out to greet at once. */
  greet?: boolean;
  /** Breathing and small shifts of weight while a pose is held. */
  idle?: boolean;
}

/** One cycle of a walk: see the top of this file. */
export interface Gait {
  cycle: number;
  leg: number;
  contact: Readonly<Record<"L" | "R", { lands: number; leaves: number }>>;
  height: readonly number[];
  side: readonly number[];
  bones: Readonly<Record<string, Readonly<Partial<Record<"x" | "y" | "z", readonly number[]>>>>>;
}

/** What the scene has to do next: nothing, a frame now and then (30 per second is enough), or every frame. */
export type Activity = "still" | "idle" | "moving";

const NEUTRAL = "attente";
/** Poses that rest against the car: taken only once in place, and held without swaying. */
const PROPPED: ReadonlySet<string> = new Set(["adosse"]);
const RAD = Math.PI / 180;
/** The car, in metres: half its width and half its length, plus room for the shoulders. */
const CAR = { x: 1.3, z: 2.62 };
const CORNER = { x: 1.45, z: 2.8 };
/** Closest the middle of the body ever walks to the middle of the car, unless its place is against it. */
const BODYWORK = { x: 1.1, z: 2.42 };
/** Distance from the middle of the car at which it stops before it backs onto it. */
const IN_FRONT = 1.4;
const STEP = 1 / 120;
/** A quiet walk, and the brisk one it takes when the page skips far ahead, in metres per second. */
const PACE = { walk: 1.42, brisk: 2.3 };
/** Fastest move sideways or backwards. */
const SIDE_STEP = 0.42;
/** How it gathers speed, how it slows down as it arrives, and the most it can brake, in metres per second squared. */
const PUSH = 2.2;
const SLOW_DOWN = 1.12;
const BRAKE = 4.5;
/** At rest, the page must take its place this far before it follows, unless the page has stopped. */
const SETS_OFF = 0.35;
/** Length of a step: a person chooses it from the pace. Between its two limits, whole steps fit the way that is left. */
const STEP_LENGTH = { least: 0.45, most: 0.88 };
/** Steps per second at an easy pace; it slows down with its steps as it arrives. */
const CADENCE = 1.9;
const stepFor = (speed: number) => clamp(Math.sqrt(0.395 * Math.max(speed, 0.1)), STEP_LENGTH.least, STEP_LENGTH.most);
/** Seconds: the weight going onto one foot before the other leaves the ground, then the shortest and longest time in the air. */
const WEIGHT_SHIFT = 0.24;
/**
 * Bend of the knee of the leg that carries, in degrees, every twentieth of a cycle from the heel touching the ground: it gives under
 * the weight, straightens as the body comes over it, then folds as the heel rises. The hips follow that knee: the other way round,
 * a knee close to straight shakes at every step, as a few millimetres are worth several degrees to it.
 */
const CARRYING = [8, 13, 17.5, 19.5, 18.5, 16, 13.5, 12, 12, 14.5, 19, 27, 36];
/** Shares of a cycle, from the heel touching the ground, over which a leg takes the weight; the other one gives it up. */
const TAKES = [-0.16, 0.05] as const;
const AIR = { least: 0.3, turn: 0.38, joins: 0.31, most: 0.56 };
/** Length of the last step of a way, for one of the others. A row of ever shorter steps looks like a limp. */
const LAST_STEP = 0.88;
/** Room between the two feet, from middle to middle, while walking. */
const TRACK = 0.17;
/** Limits of the joints, in radians: turn of a foot under its knee, turn of a thigh inwards and outwards. */
const ANKLE_TURN = 15 * RAD;
const THIGH_TURN = [-14 * RAD, 20 * RAD] as const;
/** How far a foot opens towards the way it is about to face. */
const OPENS = 0.55;
/** How far it may open when it gets to its final place, the body still turning. */
const ARRIVES_OPEN = 0.42;
/**
 * The toes, for a figure that has them: flat on the ground while the heel rises over their joint, up to `flat`, then they give
 * less and less and stop `gives` further, as the foot rolls over its tip. `lifts`: how much of the angle of a raised foot they add
 * to it, up to `most`. `straight`: share of the time in the air it takes them to straighten.
 */
const TOES = { flat: 20 * RAD, gives: 14 * RAD, lifts: 0.4, most: 8 * RAD, straight: 0.4 };
/** Under the toes, the sole curves up like a parabola: metres ahead of the ankle where that begins, where the shoe ends, and how much. */
const SOLE = { curves: 0.15, ends: 0.249, bend: 2 };
/** The hips turn this far over a standing foot, then wait for it to step: away from the other foot, or towards it. */
const PIVOT = { out: [0.5, 0.85], in: [0.4, 0.7] } as const;
/** Room between the ankles, across the hips, from which they no longer turn if that spreads the legs, in metres; 0.25 at rest. */
const SPREAD = [0.26, 0.32] as const;
/** Beyond this angle with the hips, a foot on the ground raises its heel and turns on its ball. */
const SWIVEL = 0.35;
/**
 * Called to go another way than the one it faces, it turns before it goes: the first foot opens on the spot, the body stays
 * over the other one, which hardly turns on its ball, then that one comes around for the first real step.
 */
const OPENING = {
  /** Fastest drift of the body until the first foot is down, then until the other one leaves. */
  still: 0.06, side: 0.15,
  /** Fastest turn of the hips, how far they turn over the foot on the ground, and how far the first foot opens. */
  spin: 1.7, pivot: [0.6, 1], opens: 0.7,
  /** Room between the ankles when the first foot lands, and how much it already stands for the way ahead. */
  apart: 0.27, ahead: 0.5,
  /** See SWIVEL. */
  swivel: 0.72,
  /** Seconds: the first foot in the air, then the weight going onto it. */
  air: 0.34, shift: 0.09,
} as const;
/** No foot stays on the ground further than this from the body: less when the body does not go where the foot points. */
const DRAGS = { behind: 0.68, aside: 0.57 };
/** The trunk is one turn between hips and chest. The belly always takes the same part of it, so that it never goes its own way. */
const SPINE = {
  belly: 0.45,
  /** Most the chest turns away from the hips: standing, then on the move. */
  held: 15 * RAD, moving: 13 * RAD,
};
/** Standing at ease: the weight rests on one leg, that hip rises, the shoulders lean the other way and the back is loose. */
const AT_EASE = { shift: 0.005, hips: 0.8 * RAD, shoulders: 1 * RAD, loins: -1.5 * RAD, back: 4 * RAD };
/** Part of the roll of a raised arm that the shoulder takes; the elbow takes the rest, so that the sleeve keeps its width. */
const SHOULDER_ROLL = 0.85;

/**
 * The walk of a solid man of 1.84 m, at ease: steps of 0.75 m, 112 a minute. The trunk and the arms are recorded:
 * `m_walk_neutral_03` of Microsoft Rocketbox (MIT licence), arms a little lower to suit the loose sweatshirt. The legs and
 * the pelvis are drawn by hand, even on both sides: the recorded hips sway too much here. The back makes up for the pelvis under
 * it, so that the shoulders travel as recorded: change one and the other has to be worked out again, or the chest rocks.
 */
const WALK: Gait = {
  cycle: 1.5,
  leg: 0.772,
  contact: { L: { lands: 0, leaves: 0.605 }, R: { lands: 0.5, leaves: 0.105 } },
  height: [
    -4.4, -4.6, -4.5, -4.3, -3.9, -3.4, -2.8, -2.1, -1.5, -1.1, -0.7, -0.6, -0.6, -0.8, -1.3, -1.8, -2.4, -3, -3.6, -4.1, -4.4,
    -4.6, -4.5, -4.3, -3.9, -3.4, -2.8, -2.1, -1.5, -1.1, -0.7, -0.6, -0.6, -0.8, -1.3, -1.8, -2.4, -3, -3.6, -4.1
  ],
  side: [
    -0.3, -0.1, 0.2, 0.5, 0.7, 1, 1.2, 1.4, 1.5, 1.6, 1.7, 1.7, 1.7, 1.7, 1.6, 1.4, 1.3, 1.1, 0.8, 0.6, 0.3, 0.1, -0.2, -0.5, -0.7,
    -1, -1.2, -1.4, -1.5, -1.6, -1.7, -1.7, -1.7, -1.7, -1.6, -1.4, -1.3, -1.1, -0.8, -0.6
  ],
  bones: {
    bassin: {
      x: [
        3.6, 3.8, 3.8, 3.8, 3.6, 3.5, 3.2, 3, 2.8, 2.5, 2.4, 2.2, 2.2, 2.2, 2.4, 2.5, 2.8, 3, 3.2, 3.5, 3.6, 3.8, 3.8, 3.8, 3.6,
        3.5, 3.2, 3, 2.8, 2.5, 2.4, 2.2, 2.2, 2.2, 2.4, 2.5, 2.8, 3, 3.2, 3.5
      ],
      y: [
        -4.5, -4.4, -4.3, -4, -3.6, -3.2, -2.6, -2, -1.4, -0.7, 0, 0.7, 1.4, 2, 2.6, 3.2, 3.6, 4, 4.3, 4.4, 4.5, 4.4, 4.3, 4, 3.6,
        3.2, 2.6, 2, 1.4, 0.7, 0, -0.7, -1.4, -2, -2.6, -3.2, -3.6, -4, -4.3, -4.4
      ],
      z: [
        1.1, 1.5, 1.9, 2.3, 2.5, 2.8, 2.9, 3, 3, 2.9, 2.8, 2.6, 2.3, 2, 1.6, 1.2, 0.7, 0.3, -0.2, -0.7, -1.1, -1.5, -1.9, -2.3,
        -2.5, -2.8, -2.9, -3, -3, -2.9, -2.8, -2.6, -2.3, -2, -1.6, -1.2, -0.7, -0.3, 0.2, 0.7
      ],
    },
    ventre: {
      x: [
        1, 1, 1, 1, 1.1, 1.2, 1.3, 1.3, 1.4, 1.5, 1.5, 1.5, 1.3, 1.2, 0.9, 0.8, 0.7, 0.8, 0.9, 1, 1, 1, 1, 1, 1.1, 1.2, 1.3,
        1.3, 1.4, 1.5, 1.5, 1.5, 1.3, 1.2, 0.9, 0.8, 0.7, 0.8, 0.9, 1
      ],
      y: [
        4.2, 4.1, 4, 3.8, 3.4, 3, 2.4, 1.7, 1.1, 0.3, -0.4, -1, -1.5, -1.9, -2.4, -2.8, -3.2, -3.6, -3.9, -4.1, -4.2, -4.1, -4,
        -3.8, -3.4, -3, -2.4, -1.7, -1.1, -0.3, 0.4, 1, 1.5, 1.9, 2.4, 2.8, 3.2, 3.6, 3.9, 4.1
      ],
      z: [
        -0.4, -0.7, -1, -1.3, -1.4, -1.6, -1.6, -1.6, -1.5, -1.4, -1.3, -1.2, -1.1, -1, -0.9, -0.8, -0.6, -0.4, -0.1, 0.2, 0.4,
        0.7, 1, 1.3, 1.4, 1.6, 1.6, 1.6, 1.5, 1.4, 1.3, 1.2, 1.1, 1, 0.9, 0.8, 0.6, 0.4, 0.1, -0.2
      ],
    },
    poitrine: {
      x: [
        1.3, 1.2, 1.3, 1.3, 1.4, 1.4, 1.6, 1.6, 1.7, 1.8, 1.8, 1.8, 1.6, 1.4, 1.2, 1, 0.9, 1, 1.1, 1.2, 1.3, 1.2, 1.3, 1.3, 1.4,
        1.4, 1.6, 1.6, 1.7, 1.8, 1.8, 1.8, 1.6, 1.4, 1.2, 1, 0.9, 1, 1.1, 1.2
      ],
      y: [
        5.1, 5, 4.9, 4.6, 4.1, 3.6, 2.9, 2.1, 1.3, 0.4, -0.5, -1.2, -1.8, -2.4, -2.9, -3.5, -3.9, -4.4, -4.7, -5, -5.1, -5,
        -4.9, -4.6, -4.1, -3.6, -2.9, -2.1, -1.3, -0.4, 0.5, 1.2, 1.8, 2.4, 2.9, 3.5, 3.9, 4.4, 4.7, 5
      ],
      z: [
        -0.5, -0.8, -1.2, -1.5, -1.7, -2, -2, -2, -1.9, -1.7, -1.6, -1.5, -1.4, -1.3, -1.1, -1, -0.7, -0.5, -0.1, 0.2, 0.5, 0.8,
        1.2, 1.5, 1.7, 2, 2, 2, 1.9, 1.7, 1.6, 1.5, 1.4, 1.3, 1.1, 1, 0.7, 0.5, 0.1, -0.2
      ],
    },
    claviculeL: {
      x: [
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, -0.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      ],
      y: [
        1.6, 1.5, 1.4, 1.3, 1.2, 1, 0.8, 0.5, 0.3, 0.1, -0.1, -0.4, -0.5, -0.8, -1.1, -1.4, -1.7, -2, -2.3, -2.6, -2.7, -2.9, -2.9, -2.7, -2.5, -2.1, -1.7, -1.3, -0.7, -0.2, 0.3, 0.8, 1.1, 1.4, 1.7, 1.8, 1.8, 1.8, 1.7, 1.6,
      ],
      z: [
        -0.9, -0.9, -0.9, -1, -1, -1, -1, -1, -1, -1, -0.9, -0.9, -0.9, -0.9, -0.9, -1, -1.2, -1.4, -1.5, -1.6, -1.4, -1.2, -1.1, -1.1, -1.3, -1.5, -1.7, -1.7, -1.5, -1.3, -1.2, -1.1, -0.9, -0.8, -0.8, -0.8, -0.8, -0.8, -0.8, -0.9,
      ],
    },
    brasL: {
      x: [
        18.4, 16.9, 15.3, 13.7, 11.6, 9.1, 6.4, 3.9, 1.7, -0.3, -2, -3.7, -5.4, -6.8, -7.8, -8.7, -9.5, -10.5, -11.5, -12, -12.3, -12.1, -11.6, -11.1, -10.6, -9.8, -8.7, -7.2, -5.3, -3.1, -0.6, 2.2, 5.7, 9.6, 13.3, 16.8, 19.4, 20.7, 20.8, 19.8,
      ],
      y: [
        -8.2, -8.4, -8.6, -9.1, -10.3, -12.5, -14.7, -16.4, -17.5, -18.6, -19.9, -21, -21.9, -23.3, -24.4, -25, -25, -24.5, -23.4, -21.5, -18.8, -15.7, -13.3, -12.3, -12.4, -12.7, -12.7, -12.7, -12.8, -13, -13.5, -12.6, -10.4, -8.5, -6.9, -6.1, -6.2, -6.9, -7.6, -8,
      ],
      z: [
        0.3, 0.7, 1.4, 2.3, 3.2, 4.1, 5.1, 6.1, 7.2, 8.5, 10.1, 11.9, 13.9, 16.2, 18.2, 19.7, 20.9, 21.8, 22.3, 21.9, 20.3, 17.8, 15.3, 13.4, 12.1, 11.1, 9.9, 8.7, 7.6, 6.5, 5.7, 4.5, 3.2, 2.3, 1.8, 1.3, 0.9, 0.4, 0, 0,
      ],
    },
    avantbrasL: {
      x: [
        -6.3, -4.9, -4.3, -4.2, -4.1, -4, -4.3, -5.3, -7.3, -9.7, -12.5, -14.8, -17.2, -20, -22.7, -25.1, -27, -28.5, -29.4,
        -29.7, -29.4, -28.3, -26.4, -23.4, -19.6, -15.6, -12.2, -9.4, -7.1, -5.2, -3.4, -2.7, -3, -3.5, -4.4, -5.7, -7.2, -8.4,
        -8.8, -7.9
      ],
    },
    mainL: {
      x: [
        -1.2, -1.2, -1.2, -1.1, -1.1, -1.2, -1.2, -1.3, -1.4, -1.5, -1.6, -1.7, -2, -2.3, -2.6, -3, -3.2, -3.5, -3.7, -3.8,
        -3.9, -3.8, -3.8, -3.6, -3.3, -3, -2.7, -2.4, -2.3, -2.3, -2.2, -2.2, -2.1, -2, -1.7, -1.5, -1.3, -1.3, -1.2, -1.2
      ],
      y: [
        -13.9, -14.6, -15.2, -15.3, -15.1, -14.4, -13.6, -12.8, -12.1, -11.2, -10.2, -9.5, -8.7, -7.8, -6.9, -6.3, -6, -6.1,
        -6.3, -6.9, -7.8, -9, -10.3, -11.5, -12.7, -14.1, -15.5, -16.8, -17.7, -18, -17.5, -16.8, -15.8, -14, -12.2, -11.1, -11,
        -11.4, -12.1, -12.9
      ],
      z: [
        1, 1.5, 2.1, 2.6, 3.3, 4.2, 5.1, 5.6, 5.8, 5.8, 5.9, 6.1, 6.5, 6.9, 7.4, 7.8, 8.2, 8.6, 9, 9.4, 9.5, 9.5, 9.3, 8.8, 8.2,
        7.5, 6.9, 6.5, 6.4, 6.3, 6, 5.2, 3.9, 2.3, 0.9, 0.1, -0.2, -0.1, 0.1, 0.5
      ],
    },
    cuisseL: {
      x: [
        -31.3, -33.5, -33.1, -31.5, -29, -26.7, -23.8, -20.3, -16.3, -12, -7.4, -2.5, 2.7, 5.5, 6.5, 7.8, 9.6, 11.6, 14, 15.9, 16.7,
        15, 13, 10.5, 10.5, 7, -3.8, -10.8, -16, -20.4, -24.4, -27.8, -29.9, -31.6, -32.7, -32.9, -32.5, -32.1, -31.8, -31.4
      ],
    },
    jambeL: {
      x: [
        9.9, 17.1, 19.1, 19.6, 19.1, 19.9, 20.3, 19.4, 17.5, 14.7, 11.4, 7.3, 2.4, 1.8, 4.7, 6.7, 7.8, 8.2, 7.9, 8.2, 10.4, 16.5,
        22.5, 27.8, 28.3, 33.9, 49.3, 56, 59.8, 60.2, 57.9, 54.1, 47, 37.8, 28.2, 17.9, 10.2, 3.9, 2.8, 5.8
      ],
    },
    piedL: {
      x: [
        -2.3, -2.7, 0.7, 3.4, 5.3, 3.3, 0.3, -2.1, -3.9, -5.3, -6.4, -7, -7.2, -8.8, -11.5, -13.8, -15.6, -16.8, -17.1, -16.9,
        -16.2, -14.9, -11.2, -4.7, 3.6, 5.8, 3.2, 1.9, -0.5, -2.4, -5.7, -8.8, -8.1, -5.4, -1.8, 2.6, 5, 7.3, 5.5, 1.7
      ],
    },
  },
};

const BASE = "bassin";
const SIDES = ["L", "R"] as const;
const FINGERS = ["pouce1", "pouce2", ...["index", "majeur", "annulaire", "auriculaire"].flatMap((name) => [1, 2, 3].map((n) => name + n))];

/** Spring of each bone: seconds before it follows a new pose, speed, and damping (under 1, it overshoots a little). */
const FEEL: Readonly<Record<string, readonly [delay: number, speed: number, damping: number]>> = {
  bassin: [0, 9.5, 1],
  // Belly and chest move as one: see SPINE.
  ventre: [0.04, 9, 1],
  poitrine: [0.04, 9, 1],
  clavicule: [0.08, 10, 0.85],
  bras: [0.1, 9.5, 0.78],
  avantbras: [0.15, 10.5, 0.74],
  main: [0.2, 12, 0.66],
  doigts: [0.24, 13, 0.8],
};

/**
 * Life while a pose is held. The sizes, the speeds and the delays from the trunk to the hands are close to those
 * of a recorded man standing at ease. The recording itself is not played: a loop of a few seconds is recognised at once.
 */
interface Idling {
  /** Slow wander of the trunk and the arms, of the head, and depth of the breath: 1 for a free standing man. */
  sway: number;
  head: number;
  breath: number;
  /** Look aside, in degrees: positive to its left. */
  glance: number;
  /** How far the hips go when the weight changes legs, in metres to its left: always back from the side the pose leans to. */
  weight: number;
  /** Leaning back, the chin is already close to the hood: the head only goes up. */
  leansBack?: true;
  /** Hands that rest on something, and what carries it: they stay there and the arm gives. */
  holds?: Readonly<Partial<Record<"L" | "R", "room" | "hips" | "head">>>;
}
const IDLING: Readonly<Record<string, Idling>> = {
  attente: { sway: 1, head: 1, breath: 1, glance: 0, weight: 0 },
  // The hips stay against the wing, one hand on the bonnet, the other one on the thigh.
  adosse: { sway: 0.45, head: 0.8, breath: 1, glance: 14, weight: 0, leansBack: true, holds: { L: "room", R: "room" } },
  bonneoccaz: { sway: 1, head: 1, breath: 1, glance: -24, weight: -0.023 },
  revguessr: { sway: 0.9, head: 0.8, breath: 1, glance: 7, weight: -0.021, holds: { L: "head" } },
  // It looks towards the car: the look aside is for the visitor.
  paddock: { sway: 1, head: 1, breath: 1, glance: -21, weight: -0.023, holds: { R: "hips" } },
  // The screen is on his right. The pose already puts the weight on the right leg.
  normandie: { sway: 0.75, head: 0.8, breath: 0.9, glance: -29, weight: 0.021, holds: { L: "hips" } },
  contact: { sway: 1, head: 1, breath: 1, glance: -20, weight: 0.023 },
};
/** Seconds this life takes to come once the pose is held, and to leave when the figure is called. */
const COMES = 1.6;
const GOES = 0.45;
/** Turn of the hips when all the weight has changed legs, and part of a look aside that the chest takes. */
const HIP_TILT = 1.9 * RAD;
const CHEST_LOOKS = 0.25;

/** Smile that goes with each pose, then once the pose has finished moving. */
const SMILES: Readonly<Record<string, readonly [during: number, after: number]>> = {
  attente: [0.6, 0.6],
  adosse: [0.7, 0.7],
  bonneoccaz: [0.7, 0.7],
  // It listens.
  revguessr: [0.4, 0.4],
  paddock: [0.7, 0.7],
  normandie: [0.62, 0.74],
  contact: [0.9, 0.75],
};

/**
 * Share of the moves of the chest that reaches the head (x: nod, y: turn, z: tilt), and how the neck carries them: a head
 * kept level like a camera looks stiff. Only what moves goes through, so a body at rest holds its head as the stage asks.
 */
const GIVE = { x: 0.7, y: 0.2, z: 0.75, speed: 11, damping: 0.55, settles: 1.5 };
/** The head nods as the body drops onto each step, in radians per metre. */
const NOD = 1.7;
/** Arms hang from the shoulders: they stay behind as the body sets off, and swing on as it stops. Radians per metre per second squared. */
const TRAIL = { arm: 0.05, most: 0.16, speed: 6.5, damping: 0.32 } as const;
/** How fast the lower half of the neck comes after the head, per second. */
const NAPE = 9;

/** Share of the `clignement` shape used by a blink: the lids of this head only meet at 1. */
const SHUT = 1;
/**
 * The armholes of the sweatshirt are low: under a raised left arm, the cloth would stretch flat from the waist to the elbow.
 * Its `manche` shape gives the sleeve its volume and its folds back, as the arm goes from one angle to the other, in
 * degrees away from the trunk. It is made for a hand held up: with the hand on the hip, the cloth falls well without it.
 */
const SLEEVE = { from: 35, to: 72 };

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mix = (from: number, to: number, ratio: number) => from + (to - from) * ratio;
const ramp = (value: number, from: number, to: number) => {
  const ratio = clamp((value - from) / (to - from));
  return ratio * ratio * (3 - 2 * ratio);
};
/** Shortest way from one angle to another. */
const turnTo = (from: number, to: number) => {
  const turn = (to - from) % (2 * Math.PI);
  return turn > Math.PI ? turn - 2 * Math.PI : turn < -Math.PI ? turn + 2 * Math.PI : turn;
};

/** Value of a channel of the walk, between its samples. */
const read = (values: readonly number[] | undefined, phase: number) => {
  if (!values) return 0;
  const count = values.length;
  const at = (phase - Math.floor(phase)) * count;
  const first = Math.floor(at) % count;
  const t = at - Math.floor(at);
  const before = values[(first + count - 1) % count];
  const a = values[first];
  const b = values[(first + 1) % count];
  const after = values[(first + 2) % count];
  return a + 0.5 * t * (b - before + t * (2 * before - 5 * a + 4 * b - after + t * (3 * (a - b) + after - before)));
};

/** Follows a value, then slows down over the last third so that it never passes the limit. */
const hold = (value: number, limit: number) => {
  const free = limit * 0.7;
  const over = Math.abs(value) - free;
  return over <= 0 ? value : Math.sign(value) * (free + (limit - free) * Math.tanh(over / (limit - free)));
};

/** A number between 0 and 1 that looks drawn by lot, always the same for the same draw: the bench can play it again. */
const lot = (at: number, seed: number) => {
  const value = Math.sin(at * 127.1 + seed * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
/** Smooth way between numbers drawn by lot, about one every `pace` seconds, from -1 to 1: it never comes round again. */
const wander = (time: number, pace: number, seed: number) => {
  const at = Math.floor(time / pace);
  const ratio = time / pace - at;
  const [before, from, to, after] = [lot(at - 1, seed), lot(at, seed), lot(at + 1, seed), lot(at + 2, seed)];
  const bend = 2 * before - 5 * from + 4 * to - after + (3 * (from - to) + after - before) * ratio;
  return clamp(2 * from + (to - before + bend * ratio) * ratio - 1, -1, 1);
};

class Spring {
  velocity = 0;
  constructor(public value: number, private speed: number, private damping = 1) {}
  step(target: number, seconds: number) {
    this.velocity += (this.speed * this.speed * (target - this.value) - 2 * this.damping * this.speed * this.velocity) * seconds;
    this.value += this.velocity * seconds;
    return this.value;
  }
  set(value: number) {
    this.value = value;
    this.velocity = 0;
  }
}

interface Joint {
  bone: THREE.Object3D;
  parent: number;
  /** At rest: place in the figure, orientation of the bone and of its parent. */
  at: THREE.Vector3;
  rest: THREE.Quaternion;
  parentRest: THREE.Quaternion;
  /** Turn away from rest relative to the parent, along the axes of the figure: what the spring moves. */
  turn: THREE.Quaternion;
  spin: THREE.Vector3;
  delay: number;
  speed: number;
  damping: number;
  sprung: boolean;
  pose: Pose;
  /** This frame: with the moves added on top, relative to the parent, then in the figure. */
  shown: THREE.Quaternion;
  total: THREE.Quaternion;
  place: THREE.Vector3;
}

interface Pose {
  name: string;
  length: number;
  finalTurns: THREE.Quaternion[];
  tracks: (THREE.Interpolant | undefined)[];
  base: THREE.Interpolant | undefined;
  feet: Record<"L" | "R", { x: number; z: number; yaw: number }>;
}

interface Swing {
  /** Tip of the foot as it left the ground, and way it had to go. */
  tip: number;
  way: number;
  /** Share of the time in the air, and share gained per second. */
  time: number;
  rate: number;
  /** A step of the walk, or a foot that only follows the body: aside, backwards, on the spot. */
  walks: boolean;
  /** First step of a turn: it opens on the spot. */
  opens: boolean;
  /** Second step of a turn: it walks, wherever the hips look. */
  follows: boolean;
  /** Whole steps left to the end of the way, this one included: the last one but one brings a foot to its final place. */
  steps: number;
  /** Where it lands; the page may still move that. */
  x: number;
  z: number;
  yaw: number;
  stride: number;
  room: number; aside: number;
  /** How far it goes around the other foot on its way, for now. */
  side: number;
  fromX: number;
  fromZ: number;
  around: number;
  byX: number;
  byZ: number;
}

interface Foot {
  side: "L" | "R";
  sign: 1 | -1;
  hip: number;
  knee: number;
  ankle: number;
  /** Not every figure has toes. */
  toes: number | undefined;
  /** Where it stands in the room, flat. */
  x: number;
  z: number;
  yaw: number;
  /** Heel up (positive) or toes up (negative). */
  tip: number;
  height: number;
  /** Bones at rest: thigh, shin, and the numbers that give the bend of the knee for a given distance from hip to ankle. */
  thigh: THREE.Vector3;
  shin: THREE.Vector3;
  knees: { constant: number; size: number; straight: number };
  /** Length of the step it landed with, against the one of the table: how far its toes were up. */
  stride: number;
  swing: Swing | null;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

/** Orientation whose long axis is `along` and whose front is as close as possible to `front`. */
const frameOf = (() => {
  const side = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  return (along: THREE.Vector3, front: THREE.Vector3, out: THREE.Quaternion) => {
    side.crossVectors(along, front).normalize();
    forward.crossVectors(side, along).normalize();
    return out.setFromRotationMatrix(matrix.makeBasis(side, along, forward));
  };
})();

export type Motion = ReturnType<typeof createMotion>;

/**
 * @param group moved and turned in the room by the motion; holds `model` and the contact shadow.
 * @param model the loaded figure, with its 51 bones.
 * @param stages one entry per stage. Read again at every call, so that the places may move.
 */
export function createMotion(group: THREE.Object3D, model: THREE.Object3D, clips: readonly THREE.AnimationClip[], stages: () => readonly MotionStage[]) {
  // --- skeleton
  model.updateMatrixWorld(true);
  const toFigure = model.matrixWorld.clone().invert();
  const joints: Joint[] = [];
  const index = new Map<string, number>();
  const locate = (object: THREE.Object3D) => {
    const place = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    new THREE.Matrix4().multiplyMatrices(toFigure, object.matrixWorld).decompose(place, turn, new THREE.Vector3());
    return { place, turn };
  };
  const visit = (bone: THREE.Object3D, parent: number) => {
    const name = bone.name.replace(/[^a-z0-9]/gi, "");
    const kind = name.replace(/[LR]$/, "");
    const { place, turn } = locate(bone);
    const [delay, speed, damping] = FEEL[kind] ?? (FINGERS.includes(kind) ? FEEL.doigts : FEEL.poitrine);
    index.set(name, joints.length);
    joints.push({
      bone, parent, at: place, rest: turn, parentRest: bone.parent ? locate(bone.parent).turn : new THREE.Quaternion(),
      turn: new THREE.Quaternion(), spin: new THREE.Vector3(), delay, speed, damping,
      sprung: !/^(cuisse|jambe|pied|orteils|cou|tete|torsion\d)$/.test(kind), pose: undefined as unknown as Pose,
      shown: new THREE.Quaternion(), total: new THREE.Quaternion(), place: place.clone(),
    });
    const self = joints.length - 1;
    for (const child of bone.children) if ((child as THREE.Bone).isBone) visit(child, self);
  };
  let base: THREE.Object3D | undefined;
  model.traverse((object) => { if (object.name === BASE) base = object; });
  if (!base) throw new Error("Figure without its skeleton");
  visit(base, -1);
  const joint = (name: string) => {
    const found = index.get(name);
    if (found === undefined) throw new Error(`Missing bone: ${name}`);
    return found;
  };
  const [belly, chest, neck, head] = ["ventre", "poitrine", "cou", "tete"].map(joint);
  const arms = SIDES.map((side) => ({
    side, collar: joint(`clavicule${side}`), upper: joint(`bras${side}`), fore: joint(`avantbras${side}`), hand: joint(`main${side}`),
    /** Bones along the forearm that share out the turn of the hand, when the figure has them. */
    twists: [1, 2].flatMap((n) => index.get(`torsion${n}${side}`) ?? []).map((at, n) => ({ at, share: (n + 1) / 3 })),
  }));

  // --- moves on top of the pose: turns along the axes of the figure, before those of the pose
  const extra = new THREE.Quaternion();
  const add = (at: number, axis: THREE.Vector3, angle: number) => {
    if (angle) joints[at].shown.premultiply(extra.setFromAxisAngle(axis, angle));
  };
  const inverse = new THREE.Quaternion();
  const follow = (at: number) => {
    const { parent, shown, total, place } = joints[at];
    if (parent < 0) { total.copy(shown); return; }
    const above = joints[parent];
    total.multiplyQuaternions(above.total, shown);
    place.copy(joints[at].at).sub(above.at).applyQuaternion(above.total).add(above.place);
  };
  const write = ({ bone, rest, parentRest, shown }: Joint) => {
    bone.quaternion.copy(parentRest).invert().multiply(shown).multiply(rest);
  };

  // --- shapes of the face and of the sleeve: only when the figure comes with them
  const shapes = { clignement: [] as { mesh: THREE.Mesh; slot: number }[], sourire: [] as { mesh: THREE.Mesh; slot: number }[], manche: [] as { mesh: THREE.Mesh; slot: number }[] };
  model.traverse((object) => {
    const mesh = object as THREE.Mesh;
    for (const name of ["clignement", "sourire", "manche"] as const) {
      const slot = mesh.morphTargetDictionary?.[name];
      if (slot !== undefined) shapes[name].push({ mesh, slot });
    }
  });
  const setShape = (name: keyof typeof shapes, value: number) => {
    for (const { mesh, slot } of shapes[name]) if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[slot] = value;
  };
  /** Seconds until the next blink; negative while the lids move. */
  let blink = 1.5;
  const smile = new Spring(0, 5);
  const drawFace = (stage: MotionStage, seconds: number, still: boolean) => {
    const [during, after] = SMILES[pose.name] ?? SMILES[NEUTRAL];
    const wanted = stage.smile ?? (still || sincePose > pose.length + 0.5 ? after : during);
    if (still) smile.set(wanted);
    else smile.step(wanted, Math.min(seconds, 0.05));
    setShape("sourire", clamp(smile.value));
    blink = still ? 1.5 : blink - seconds;
    // Lids close fast and open more slowly.
    const lids = blink > 0 ? 0 : blink > -0.07 ? -blink / 0.07 : 1 - ramp(-blink, 0.09, 0.24);
    setShape("clignement", lids * SHUT);
    if (blink < -0.24) blink = 2.2 + 3.6 * Math.random();
  };

  // --- legs
  const makeFoot = (side: "L" | "R"): Foot => {
    const [hip, knee, ankle] = ["cuisse", "jambe", "pied"].map((name) => joint(name + side));
    const thigh = joints[knee].at.clone().sub(joints[hip].at);
    const shin = joints[ankle].at.clone().sub(joints[knee].at);
    // The knee is a plain hinge across the figure: the distance from hip to ankle only depends on its bend.
    const constant = thigh.x * shin.x;
    const cosine = thigh.dot(shin) - constant;
    const sine = thigh.z * shin.y - thigh.y * shin.z;
    return {
      side, sign: side === "L" ? 1 : -1, hip, knee, ankle, toes: index.get(`orteils${side}`), x: 0, z: 0, yaw: 0, tip: 0, height: 0, stride: 0, swing: null,
      thigh, shin, knees: { constant, size: Math.hypot(cosine, sine), straight: Math.atan2(sine, cosine) },
    };
  };
  const feet = { L: makeFoot("L"), R: makeFoot("R") };
  const both = [feet.L, feet.R];
  const otherThan = (foot: Foot) => (foot === feet.L ? feet.R : feet.L);
  const ankleHeight = joints[feet.L.ankle].at.y;
  const longest = Math.min(...both.map(({ thigh, shin, knees }) => Math.sqrt(thigh.lengthSq() + shin.lengthSq() + 2 * (knees.constant + knees.size))));
  /** From the hip to the ankle, for a bend of the knee in degrees. */
  const spanOf = ({ thigh, shin, knees }: Foot, bent: number) => Math.sqrt(thigh.lengthSq() + shin.lengthSq() + 2 * (knees.constant + knees.size * Math.cos(bent * RAD)));
  const carryingBend = (since: number) => {
    const at = clamp(since * 20, 0, CARRYING.length - 1.001);
    const first = Math.floor(at);
    const [before, from, to, after] = [-1, 0, 1, 2].map((each) => CARRYING[clamp(first + each, 0, CARRYING.length - 1)]);
    const t = at - first;
    return from + (t / 2) * (to - before + t * (2 * before - 5 * from + 4 * to - after + t * (3 * (from - to) + after - before)));
  };
  /** A leg is never quite straight. */
  const reach = longest * 0.9985;
  const toesAt = feet.L.toes === undefined ? null : joints[feet.L.toes].at.clone().sub(joints[feet.L.ankle].at);
  /** The foot tips over the joint of the toes or over the heel, this far ahead of and behind the ankle. Without toes, over its tip. */
  const BALL = toesAt ? Math.hypot(toesAt.x, toesAt.z) : 0.195;
  const HINGE = toesAt ? ankleHeight + toesAt.y : 0;
  /** Heel up, it turns on what still touches the ground: the front of the sole under the toes. */
  const TURNS_ON = toesAt ? 0.17 : BALL;
  /** Tip of a foot on the ground, in radians, from which the hips come down rather: with toes, the heel goes further up. */
  const TIPTOE = toesAt ? 1 : 0.85;
  const HEEL = 0.07;
  const TOES_OUT = 0.17;

  // --- the walk of the table on this skeleton
  /** Metres of this figure for one of the table, and way of one step. */
  const scale = longest / WALK.leg;
  const step = (WALK.cycle * scale) / 2;
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  /** Angles of a bone at a moment of the walk: the middle of its swing counts for `middle`, the swing itself for `size`. */
  const channels = new Map<number, { values: Partial<Record<"x" | "y" | "z", readonly number[]>>; mean: Record<"x" | "y" | "z", number>; mirror: 1 | -1; shift: number }>();
  for (const [at, name] of [...index.keys()].entries()) {
    const own = WALK.bones[name];
    const values = own ?? (name.endsWith("R") ? WALK.bones[`${name.slice(0, -1)}L`] : undefined);
    if (!values) continue;
    const mean = { x: 0, y: 0, z: 0 };
    for (const axis of ["x", "y", "z"] as const) mean[axis] = (values[axis] ?? []).reduce((sum, value, _, { length }) => sum + value / length, 0);
    channels.set(at, { values, mean, mirror: own ? 1 : -1, shift: own ? 0 : 0.5 });
  }
  const walkTurn = (at: number, phase: number, middle: number, size: number, out: THREE.Quaternion) => {
    const channel = channels.get(at);
    if (!channel) return out.identity();
    const { values, mean, mirror, shift: late } = channel;
    const angle = (axis: "x" | "y" | "z") => (mean[axis] * middle + (read(values[axis], phase + late) - mean[axis]) * size) * RAD;
    return out.setFromEuler(euler.set(angle("x"), angle("y") * mirror, angle("z") * mirror));
  };
  /** Bend of the toes for a given tip of the foot, `time` being how long it has been in the air: raised with it, or left behind on the ground. */
  const foldOf = (tip: number, time = 0) => {
    if (!toesAt) return 0;
    if (tip < 0) return Math.max(tip * TOES.lifts, -TOES.most);
    const bent = tip < TOES.flat ? tip : TOES.flat + TOES.gives * (1 - Math.exp((TOES.flat - tip) / TOES.gives));
    return bent * (1 - ramp(time, 0, TOES.straight));
  };
  /** How far the ankle goes ahead and up when the foot tips over its ball or over its heel. */
  const rocker = (tip: number, time = 0) => {
    const pivot = tip > 0 ? BALL : -HEEL;
    const height = tip > 0 ? HINGE : 0;
    const ahead = pivot - pivot * Math.cos(tip) + (ankleHeight - height) * Math.sin(tip);
    const up = height + pivot * Math.sin(tip) + (ankleHeight - height) * Math.cos(tip);
    const rolls = tip - foldOf(tip, time);
    if (!toesAt || tip <= 0 || rolls <= 0) return { ahead, up };
    // What the toes do not take rolls along the curve of the sole, without sliding, and carries their joint with it.
    const along = Math.min(Math.tan(rolls) / (2 * SOLE.bend), SOLE.ends - SOLE.curves);
    const reaches = SOLE.curves + along - BALL;
    const under = HINGE - SOLE.bend * along * along;
    const travelled = along + (2 / 3) * SOLE.bend * SOLE.bend * along ** 3;
    return {
      ahead: ahead + SOLE.curves + travelled - BALL - reaches * Math.cos(rolls) + under * Math.sin(rolls),
      up: up - HINGE + under * Math.cos(rolls) + reaches * Math.sin(rolls),
    };
  };
  const SAMPLES = 40;
  const stepsOf = (foot: Foot) => {
    const { lands, leaves } = WALK.contact[foot.side];
    const air = (((lands - leaves) % 1) + 1) % 1;
    const at = (phase: number, time = 0) => {
      for (let each = 0; each < joints.length; each++) {
        walkTurn(each, phase, 1, 1, joints[each].shown);
        if (each === 0) joints[0].place.copy(joints[0].at).add(sampleBase.set(read(WALK.side, phase), read(WALK.height, phase), 0).multiplyScalar(0.01 * scale));
        follow(each);
      }
      const { total, place } = joints[foot.ankle];
      const tip = Math.asin(clamp(-new THREE.Vector3(0, 0, 1).applyQuaternion(total).y, -1, 1));
      const { ahead, up } = rocker(tip, time);
      return { tip, ahead: place.z - ahead, height: place.y - up };
    };
    const tips = Array.from({ length: SAMPLES }, (_, each) => at(each / SAMPLES).tip);
    // In the air: share of the way done, height and tip, from the toes leaving the ground to the heel touching it.
    const flight = Array.from({ length: SAMPLES + 1 }, (_, each) => {
      const time = each / SAMPLES;
      const { tip, ahead, height } = at(leaves + time * air, time);
      return { tip, way: ahead + 2 * step * time * air, height };
    });
    const [first, last] = [flight[0], flight[SAMPLES]];
    let done = 0;
    return {
      lands, leaves, air, tips,
      /** How far ahead of the body the foot lands. */
      ahead: at(lands).ahead,
      flight: flight.map(({ tip, way, height }, each) => {
        done = Math.max(done, (way - first.way) / (last.way - first.way));
        return { tip, way: each < SAMPLES ? Math.min(done, 0.999) : 1, height: Math.max(0, height - mix(first.height, last.height, each / SAMPLES)) };
      }),
    };
  };
  const sampleBase = new THREE.Vector3();
  const stepping = { L: stepsOf(feet.L), R: stepsOf(feet.R) };
  const inFlight = (foot: Foot, time: number, key: "tip" | "way" | "height") => {
    const at = clamp(time) * SAMPLES;
    const first = Math.min(SAMPLES - 1, Math.floor(at));
    const { flight } = stepping[foot.side];
    return mix(flight[first][key], flight[first + 1][key], at - first);
  };

  // --- poses
  const samplers = (clip: THREE.AnimationClip) => {
    const find = (name: string, property: string) =>
      clip.tracks.find((track) => track.name.replace(/[^a-z0-9.]/gi, "").replace(/([LR]?)\.([a-z]+)$/i, "$1.$2") === `${name}.${property}`);
    const create = (track: THREE.KeyframeTrack | undefined) =>
      (track as (THREE.KeyframeTrack & { createInterpolant(): THREE.Interpolant }) | undefined)?.createInterpolant();
    const names = [...index.keys()];
    return { tracks: names.map((name) => create(find(name, "quaternion"))), base: create(find(BASE, "position")) };
  };
  const sample = new THREE.Quaternion();
  const goal = new THREE.Quaternion();
  /** Turn of a bone in a pose, relative to its parent and along the axes of the figure. */
  const readTurn = (pose: Pose, at: number, time: number, out: THREE.Quaternion) => {
    // The last frame also serves as the target for the entire hold, including static clips.
    if (time >= pose.length && pose.finalTurns[at]) return out.copy(pose.finalTurns[at]);
    const track = pose.tracks[at];
    if (!track) return out.identity();
    const { rest, parentRest } = joints[at];
    sample.fromArray(track.evaluate(Math.min(time, pose.length)) as unknown as number[]);
    return out.copy(parentRest).multiply(sample).multiply(inverse.copy(rest).invert());
  };
  const readBase = (pose: Pose, time: number, out: THREE.Vector3) => {
    if (!pose.base) return out.set(0, 0, 0);
    return out.fromArray(pose.base.evaluate(Math.min(time, pose.length)) as unknown as number[]).sub(joints[0].at);
  };
  const poses = new Map<string, Pose>();
  const baseShift = new THREE.Vector3();
  for (const clip of clips) {
    if (!clip.name.startsWith("pose-")) continue;
    const pose: Pose = { name: clip.name.slice(5), finalTurns: [], ...samplers(clip), length: clip.duration, feet: { L: { x: 0, z: 0, yaw: 0 }, R: { x: 0, z: 0, yaw: 0 } } };
    // Where the feet stand in this pose.
    for (let at = 0; at < joints.length; at++) {
      pose.finalTurns.push(readTurn(pose, at, pose.length, joints[at].shown).clone());
      if (at === 0) joints[0].place.copy(joints[0].at).add(readBase(pose, pose.length, baseShift));
      follow(at);
    }
    for (const { side, ankle } of both) {
      const { place, total } = joints[ankle];
      const front = new THREE.Vector3(0, 0, 1).applyQuaternion(total);
      pose.feet[side] = { x: place.x, z: place.z, yaw: Math.atan2(front.x, front.z) };
    }
    poses.set(pose.name, pose);
  }
  const poseOf = (name: string) => {
    const pose = poses.get(name) ?? poses.get(NEUTRAL);
    if (!pose) throw new Error(`Missing pose: ${name}`);
    return pose;
  };
  const neutral = poseOf(NEUTRAL);
  for (const each of joints) each.pose = neutral;

  // --- life while a pose is held
  /** A move made now and then: where it goes from and to, for how long already, and when the next one comes. */
  const gesture = (first: number) => ({ from: 0, to: 0, age: 0, next: first, first, count: 0 });
  const glance = gesture(1.4);
  const weight = gesture(3.6);
  const breathing = { phase: 0, count: 0 };
  /** 0 to 1: how much of this life shows. */
  let awake = 0;
  let isHeld = false;
  const lively = () => ramp(awake, 0, 1);
  /** Taken with the pose, and kept until this life has left: the figure drops its pose before that. */
  let idling = IDLING[NEUTRAL];
  /** Where a gesture is, for a part of the body that sets off `late` and `takes` so many seconds. */
  const reached = ({ from, to, age }: typeof glance, late: number, takes: number) => mix(from, to, ramp(age, late, late + takes));
  const liveOn = (seconds: number, isOn: boolean) => {
    if (isOn && awake === 0) {
      idling = IDLING[pose.name] ?? IDLING[NEUTRAL];
      // Settle onto the other leg before following the open hand towards the screen.
      if (pose.name === "normandie") {
        weight.next = 0.35;
        glance.next = 1.05;
      }
    }
    awake = clamp(awake + (isOn ? seconds / COMES : -seconds / GOES));
    if (awake === 0) {
      for (const each of [glance, weight]) Object.assign(each, { from: 0, to: 0, age: 0, next: each.first });
      breathing.phase = 0;
      return;
    }
    breathing.phase += seconds / (3.5 + 1.5 * lot(breathing.count, 5));
    if (breathing.phase >= 1) Object.assign(breathing, { phase: breathing.phase - 1, count: breathing.count + 1 });
    for (const each of [glance, weight]) {
      each.age += seconds;
      if (each.age < each.next) continue;
      const chance = lot(++each.count, each === glance ? 7 : 8);
      const isBack = each.to !== 0;
      // Now and then, a short look the other way.
      const goes = each === glance && idling !== IDLING.normandie && lot(each.count, 9) < 0.22 ? -0.45 : 0.75 + 0.25 * chance;
      const stays = each === glance ? (isBack ? 3 + 5 * chance : 1.6 + 0.9 * chance) : 4.5 + 5 * chance;
      Object.assign(each, { from: each.to, to: isBack ? 0 : goes, age: 0, next: stays });
    }
  };
  /** Metres the hips are to the left of the pose: the body never stands quite still over its feet. */
  const weightAside = () => {
    const { weight: goes } = idling;
    return goes ? (goes * reached(weight, 0, 1.5) + wander(life, 2.3, 23) * 0.005) * lively() : 0;
  };
  /** The breath comes in faster than it goes, then rests; some are deeper. */
  const breathIn = () => (ramp(breathing.phase, 0, 0.4) - ramp(breathing.phase, 0.44, 0.92)) * (0.75 + 0.5 * lot(breathing.count, 6));
  /** What the eyes look at: they leave before the head does. */
  const sight = new THREE.Vector3();
  const aimSight = (eye: THREE.Vector3) => {
    const angle = idling.glance * RAD * reached(glance, 0, 0.12) * lively();
    const x = eye.x - root.x;
    const z = eye.z - root.z;
    return sight.set(root.x + x * Math.cos(angle) + z * Math.sin(angle), eye.y, root.z + z * Math.cos(angle) - x * Math.sin(angle));
  };

  // --- state
  const root = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, spin: 0 };
  let stageIndex = -1;
  let present = false;
  let pose = neutral;
  /** Seconds since the figure set off, since the pose was taken, and since the figure came into being. */
  let sinceCall = 9;
  let sincePose = 9;
  let life = 0;
  let calm = 0;
  /**
   * Where the walk is in its cycle, foot that landed last, share of the time spent on both feet since then, and size of
   * the movements against those of the table.
   */
  const walk = { phase: 0, last: feet.R as Foot, support: 1, begins: true, opens: false, steps: 0, length: 0, pace: 1, size: new Spring(0, 15, 1) };
  /** The cycle as the body shows it: when the same foot goes twice, the phase starts over and the body catches up smoothly. */
  const shown = { phase: 0, late: 0, was: 0 };
  /** Place the figure walks to: that of the page, unless the page only creeps. */
  const goalNow = { x: 0, z: 0 };
  /** Stages per second, smoothed, and the position it was read from. */
  let drift = 0;
  let lastPosition = 0;
  /** Where the place was at the previous call, and how fast it travels. */
  const goalWas = { x: 0, z: 0 };
  const feed = { x: 0, z: 0 };
  /**
   * Where that place is going to stop, as the page eases from stage to stage: steps and turns are planned for it. Read
   * from the way it goes for each share of the move.
   */
  const ends = { x: 0, z: 0, yaw: 0 };
  const nowhere = { x: 0, z: 0, yaw: 0, ratio: 0 };
  const course = { from: -1, known: false, first: nowhere, was: nowhere, slope: { x: 0, z: 0, yaw: 0 }, bend: { x: 0, z: 0, yaw: 0 } };
  /** Resting: small moves of the page do not wake the figure. */
  let resting = true;
  const shift = { x: new Spring(0, 9, 1), y: new Spring(0, 15, 1), z: new Spring(0, 9, 1) };
  const leanAhead = new Spring(0, 8, 1);
  const leanAside = new Spring(0, 8, 1);
  const dip = new Spring(0, 16, 0.85);
  const windUp = new Spring(0, 9, 1);
  /** How much the body has left its pose for the walk, 0 to 1. It starts when the figure is called, before it travels. */
  const freed = new Spring(0, 11, 1);
  const gaze = { yaw: new Spring(0, 10, 0.95), pitch: new Spring(0, 9, 1), lean: new Spring(0, 7, 0.9) };

  /** The chest as it has been lately, and what the head takes of the way it moves around that. */
  const steady = new THREE.Vector3();
  const trail = new Spring(0, TRAIL.speed, TRAIL.damping);
  const given = { x: new Spring(0, GIVE.speed, GIVE.damping), y: new Spring(0, GIVE.speed, GIVE.damping), z: new Spring(0, GIVE.speed, GIVE.damping) };
  /** Turn of the head against the chest, as the lower half of the neck follows it. */
  const nape = new THREE.Quaternion();

  /** Calls left during which the camera may still jump to its place, and where it was. */
  let freshCalls = 0;
  const eyeWas = { x: 0, z: 0 };

  const spotOf = (stage: MotionStage) => {
    const azimuth = stage.azimuth * RAD;
    const { towards, right, turn } = stage.spot;
    return {
      x: Math.sin(azimuth) * towards + Math.cos(azimuth) * right,
      z: Math.cos(azimuth) * towards - Math.sin(azimuth) * right,
      yaw: azimuth + turn * RAD,
    };
  };

  // --- the way there: straight, or around the car
  const blocked = (ax: number, az: number, bx: number, bz: number) => {
    // Leaning on the car, an end of the way is inside the box: the box then stops just short of it.
    const beside = (x: number, z: number) => (Math.abs(z) < CAR.z ? Math.max(0.8, Math.abs(x) - 0.01) : CAR.x);
    const width = Math.min(CAR.x, beside(ax, az), beside(bx, bz));
    let from = 0;
    let to = 1;
    for (const [start, delta, half] of [[ax, bx - ax, width], [az, bz - az, CAR.z]] as const) {
      if (Math.abs(delta) < 1e-6) {
        if (Math.abs(start) >= half) return false;
        continue;
      }
      const first = (-half - start) / delta;
      const second = (half - start) / delta;
      from = Math.max(from, Math.min(first, second));
      to = Math.min(to, Math.max(first, second));
    }
    return to - from > 0.02;
  };
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => ({ x: x * CORNER.x, z: z * CORNER.z }));
  /** Next point to walk to, way to the end, and whether it first stops in front of the car, its back to it. */
  const way = { x: 0, z: 0, length: 0, stops: false };
  const findWay = (placeX: number, goalZ: number) => {
    const { x, z } = root;
    // A place against the car is reached from in front of it, never along the bodywork.
    const isAgainst = Math.abs(placeX) < CAR.x && Math.abs(goalZ) < CAR.z;
    way.stops = isAgainst && (Math.abs(z - goalZ) > 0.15 || Math.abs(turnTo(root.yaw, placeX > 0 ? Math.PI / 2 : -Math.PI / 2)) > 0.6);
    const goalX = way.stops ? Math.sign(placeX) * IN_FRONT : placeX;
    const span = (ax: number, az: number, bx: number, bz: number) => (blocked(ax, az, bx, bz) ? 1000 : 0) + Math.hypot(bx - ax, bz - az);
    way.x = goalX;
    way.z = goalZ;
    way.length = span(x, z, goalX, goalZ);
    if (way.length < 1000) return;
    corners.forEach((first, at) => {
      const start = span(x, z, first.x, first.z);
      const one = start + span(first.x, first.z, goalX, goalZ);
      if (one < way.length) Object.assign(way, first, { length: one });
      for (const second of [corners[(at + 1) % 4], corners[(at + 3) % 4]]) {
        const two = start + span(first.x, first.z, second.x, second.z) + span(second.x, second.z, goalX, goalZ);
        if (two < way.length) Object.assign(way, first, { length: two });
      }
    });
    way.length %= 1000;
  };

  const home = { x: 0, z: 0, yaw: 0 };
  /** Where a foot rests in a pose, for a body standing there. `open`: turn it takes ahead of the body. */
  const homeOf = (foot: Foot, showing: Pose, x: number, z: number, yaw: number, open = 0) => {
    const stand = showing.feet[foot.side];
    home.x = x + Math.cos(yaw) * stand.x + Math.sin(yaw) * stand.z;
    home.z = z - Math.sin(yaw) * stand.x + Math.cos(yaw) * stand.z;
    home.yaw = yaw + stand.yaw + open;
    return home;
  };

  const settle = (stage: MotionStage, showing: Pose) => {
    const spot = spotOf(stage);
    Object.assign(root, spot, { vx: 0, vz: 0, spin: 0 });
    Object.assign(goalWas, spot);
    Object.assign(goalNow, { x: spot.x, z: spot.z });
    Object.assign(ends, spot);
    course.from = -1;
    feed.x = feed.z = 0;
    resting = true;
    isRising = false;
    Object.assign(walk, { phase: 0, support: 1, begins: true, opens: false });
    pose = showing;
    sinceCall = sincePose = 9;
    for (const each of joints) {
      each.pose = pose;
      each.spin.set(0, 0, 0);
      if (each.sprung) readTurn(pose, index.get(each.bone.name.replace(/[^a-z0-9]/gi, "")) ?? 0, 9, each.turn);
    }
    readBase(pose, 9, baseShift);
    shift.x.set(baseShift.x);
    shift.y.set(baseShift.y);
    shift.z.set(baseShift.z);
    for (const spring of [leanAhead, leanAside, dip, windUp, freed, walk.size]) spring.set(0);
    for (const foot of both) {
      Object.assign(foot, homeOf(foot, pose, spot.x, spot.z, spot.yaw), { tip: 0, height: 0, stride: 0, swing: null });
    }
    gaze.yaw.set(NaN);
    isHeld = false;
    awake = 0;
    liveOn(0, false);
  };

  /** Share of the turn towards the way it goes, and how long that way has been behind its back. */
  const going = new Spring(0, 17, 1);
  let behindBack = 0;
  let detour = 0;
  let isNearProp = false;
  let isRising = false;
  /** Getting up from the car: how much the right arm is still held back from the walk, and its hand lifted off the bonnet. */
  let clings = 0;
  let lifts = 0;
  const onTheMove = (speed: number) => ramp(speed, 0.25, 1.1);

  /** Where the foot in the air lands, and the way the body has to go until then. */
  const landing = { x: 0, z: 0, yaw: 0, stride: 0, body: 0 };
  interface Course {
    heading: number; facing: number;
    /** Way left to the place of the page, and to where that place is going to stop. */
    distance: number; total: number;
    speed: number; isDirect: boolean; isCruising: boolean; walks: boolean;
    /** The pose it ends in, and where. */
    lands: Pose; x: number; z: number; yaw: number;
  }
  /**
   * Whole steps to the end of the way. The foot on the side it turns to at the end gets there first and opens, the other
   * one comes around it: two steps for a turn, not a row of small ones.
   */
  const planned = { steps: 1, length: 0, pace: 0 };
  const planSteps = (next: Foot, trip: Course) => {
    const under = otherThan(next);
    // Few long steps rather than one more: a row of ever shorter ones looks like a limp.
    const usual = 1 * stepFor(Math.max(trip.speed, 0.9 * PACE.walk));
    const goX = Math.sin(trip.heading);
    const goZ = Math.cos(trip.heading);
    const straight = (trip.x - root.x) * goX + (trip.z - root.z) * goZ;
    const turn = turnTo(trip.heading, trip.yaw);
    // No further than the body gets while the foot is in the air.
    const most = clamp((under.x - root.x) * goX + (under.z - root.z) * goZ + 0.28 + trip.speed * 0.5, 0.35, STEP_LENGTH.most);
    // Full steps to the end: the last one is hardly shorter, then the other foot joins it at once.
    // While the hips still have to come round, the last ones stay short, or the foot left behind would spread the legs.
    const straightOn = ramp(trip.speed, 1, 1.25) * (1 - ramp(Math.abs(turnTo(root.yaw, trip.heading)), 0.15, 0.4));
    const share = (steps: number) => (steps > 2 ? 1 : steps > 1 ? mix(0.88, 1, straightOn) : mix(0.7, LAST_STEP, straightOn));
    let least = Infinity;
    planned.steps = 1;
    planned.length = 0;
    for (let steps = 1; steps < 14; steps++) {
      const arrives = steps % 2 ? next : under;
      homeOf(arrives, trip.lands, trip.x, trip.z, trip.yaw);
      const left = (home.x - under.x) * goX + (home.z - under.z) * goZ + trip.total - straight;
      const shares = steps > 1 ? steps - 2 + share(2) + share(1) : share(1);
      // When this step has to be shorter, the next ones make up for it.
      const own = share(steps);
      const length = steps > 1 && (left * own) / shares > most ? most : (left * own) / shares;
      if (steps > 1 && length < 0.12) break;
      const full = length < most || steps === 1 ? length / own : (left - most) / (shares - own);
      const cost = Math.abs(Math.log(Math.max(full, 0.1) / usual)) + 20 * Math.max(0, full - STEP_LENGTH.most) + (arrives.sign * turn < 0 ? 0.5 * Math.min(1, Math.abs(turn) / 1.4) : 0);
      if (cost >= least) continue;
      least = cost;
      planned.steps = steps;
      planned.length = clamp(length, 0, most);
      planned.pace = CADENCE * Math.max(steps > 2 ? full : length, 0.42);
    }
    return planned;
  };
  const findLanding = (foot: Foot, swing: Swing, trip: Course) => {
    const { heading, facing, distance, isCruising, lands } = trip;
    const under = otherThan(foot);
    const wait = (1 - swing.time) / swing.rate;
    // The body goes on turning while the foot is in the air.
    const left = turnTo(root.yaw, facing);
    const sense = Math.sign(left);
    // But no further than the foot on the ground lets it.
    const [from, to] = sense === under.sign ? PIVOT.in : swing.opens ? OPENING.pivot : PIVOT.out;
    const held = Math.max(0, turnTo(root.yaw, under.yaw) * sense + mix(from, to, 0.6));
    // On the way, the foot on the inside of the turn lands ahead: the hips only follow once the other one has come past.
    const hold = sense === foot.sign && trip.walks ? Math.min(held, 0.1) : held;
    const yaw = root.yaw + sense * Math.min(Math.abs(left), Math.max(Math.abs(root.spin), 1.9) * wait, hold);
    const open = clamp(turnTo(yaw, facing) * foot.sign, -0.1, swing.opens ? OPENING.opens : OPENS) * foot.sign;
    /** Its final place, turned as far as the hips allow it when it lands. */
    const comeToRest = () => {
      homeOf(foot, lands, trip.x, trip.z, trip.yaw);
      const natural = yaw + lands.feet[foot.side].yaw;
      home.yaw = natural + clamp(turnTo(natural, home.yaw) * foot.sign, -0.25, ARRIVES_OPEN) * foot.sign;
      return home;
    };
    const goX = Math.sin(heading);
    const goZ = Math.cos(heading);
    const support = (under.x - root.x) * goX + (under.z - root.z) * goZ;
    if (swing.walks) {
      const { length } = walk;
      if (swing.steps > 1) {
        landing.stride = length / step;
        const ahead = stepping[foot.side].ahead * Math.min(1.1, landing.stride);
        // A body that has yet to gather speed does not get that far.
        const soon = AIR.most * (1 - swing.time);
        landing.body = clamp(support + length - ahead, 0.02, Math.max(0.05, (Math.max(trip.speed, 0.25) + 0.6 * soon) * soon));
        // Along the curve the body is following.
        const middle = heading + turnTo(root.yaw, yaw) * 0.5;
        // In front of where the body will be going, not of where it looks: it would end up beside the hips.
        const course = yaw + clamp(turnTo(yaw, heading), -0.5, 0.5) * 0.5;
        const sin = Math.sin(course);
        const cos = Math.cos(course);
        const aside = foot.sign * TRACK * 0.5;
        landing.x = root.x + Math.sin(middle) * landing.body + sin * ahead + cos * aside;
        landing.z = root.z + Math.cos(middle) * landing.body + cos * ahead - sin * aside;
        landing.yaw = yaw + open;
        return;
      }
      // This foot gets to its place; then the other one joins it.
      Object.assign(landing, comeToRest());
      const reached = (landing.x - root.x) * goX + (landing.z - root.z) * goZ;
      landing.stride = clamp((reached - support) / step, 0, 1);
      landing.body = clamp(reached - stepping[foot.side].ahead * landing.stride, 0.02, Math.max(0.02, trip.total));
      return;
    }
    landing.stride = 0;
    landing.body = 0;
    // Turning on the spot, backwards or aside: under the body, or straight to where the foot will rest.
    const closes = distance < 0.34 && !isCruising && Math.hypot(trip.x - root.x, trip.z - root.z) < 0.6;
    const lead = wait + 0.1;
    const stands = swing.opens ? turnTo(yaw, heading) * OPENING.ahead : 0;
    Object.assign(landing, closes ? comeToRest() : homeOf(foot, neutral, root.x + root.vx * lead, root.z + root.vz * lead, yaw + stands, open - stands));
    const apart = Math.hypot(landing.x - under.x, landing.z - under.z);
    if (swing.opens && apart > OPENING.apart) {
      landing.x = mix(under.x, landing.x, OPENING.apart / apart);
      landing.z = mix(under.z, landing.z, OPENING.apart / apart);
    }
  };

  /** Whether a foot is too far from where it belongs in the end, its turn included: nobody stands to the centimetre. */
  const isAway = (foot: Foot, trip: Course) => {
    homeOf(foot, trip.lands, trip.x, trip.z, trip.yaw);
    const ratio = PROPPED.has(trip.lands.name) ? 0.6 : 1;
    return Math.hypot(home.x - foot.x, home.z - foot.z) > 0.07 * ratio || Math.abs(turnTo(foot.yaw, home.yaw)) > 0.33 * ratio;
  };
  const strayOf = (foot: Foot) => Math.hypot(foot.x - root.x, foot.z - root.z);
  /** Foot that leaves the ground next, if one has to. */
  const nextFoot = (trip: Course) => {
    const { distance, heading, facing } = trip;
    // When the page turned back, a foot may be left alone, far from the body.
    const strayed = both.find((foot) => strayOf(foot) > 0.56 && strayOf(otherThan(foot)) < 0.34);
    if (strayed) return strayed;
    const isGoing = !resting && (distance > 0.3 || trip.isCruising);
    if (isGoing || Math.abs(turnTo(root.yaw, facing)) > 0.35) {
      if (!walk.begins || walk.support < 1) return otherThan(walk.last);
      // The first step goes to the side it turns to; straight ahead, the foot behind or the one that carries less.
      const turn = turnTo(root.yaw, isGoing ? (trip.isDirect ? Math.atan2(trip.x - root.x, trip.z - root.z) : heading) : facing);
      if (Math.abs(turn) > 0.3 && Math.abs(turn) < 2.8) {
        // Unless the other foot gets there in fewer steps: crossing over is as natural in a slight turn.
        const inside = turn > 0 ? feet.L : feet.R;
        const { steps } = planSteps(inside, trip);
        return (trip.walks || isRising) && Math.abs(turn) < 1.5 && planSteps(otherThan(inside), trip).steps < steps ? otherThan(inside) : inside;
      }
      const behind = (feet.L.x - feet.R.x) * Math.sin(heading) + (feet.L.z - feet.R.z) * Math.cos(heading);
      return Math.abs(behind) > 0.06 ? (behind < 0 ? feet.L : feet.R) : shift.x.value > 0 ? feet.R : feet.L;
    }
    const second = otherThan(walk.last);
    return isAway(second, trip) ? second : isAway(walk.last, trip) ? walk.last : null;
  };

  /** How much further than a leg can follow the body has gone from a foot, in metres; negative while there is room. */
  const leftBehind = (foot: Foot) => {
    const pace = Math.hypot(root.vx, root.vz) || 1;
    const rolls = 0.36 + 0.24 * Math.max(0, (Math.sin(foot.yaw) * root.vx + Math.cos(foot.yaw) * root.vz) / pace);
    return ((root.x - foot.x) * root.vx + (root.z - foot.z) * root.vz) / pace - rolls;
  };

  // --- one step of the walk
  const advance = (seconds: number, target: ReturnType<typeof spotOf>, showing: Pose, lands: Pose) => {
    // It walks towards a point of the way a little ahead of its place, which only gives the pace.
    const beyond = Math.hypot(ends.x - target.x, ends.z - target.z);
    const lead = Math.min(1, 0.7 / Math.max(beyond, 0.7));
    findWay(target.x, target.z);
    const distance = way.length;
    findWay(mix(target.x, ends.x, lead), mix(target.z, ends.z, lead));
    const total = way.length + beyond * (1 - lead);
    // The weight goes onto one foot before anything travels.
    // Off the car, it stands up first.
    if (sinceCall > 1.2) isRising = false;
    const ready = isRising ? ramp(sinceCall, 0.12, 0.5) : ramp(sinceCall, 0.06, 0.34);
    const near = Math.hypot(way.x - root.x, way.z - root.z) || 1;
    const isDirect = Math.hypot(way.x - mix(target.x, ends.x, lead), way.z - mix(target.z, ends.z, lead)) < 1e-6 || (way.stops && way.x === IN_FRONT);
    const { stops } = way;
    const travels = Math.hypot(feed.x, feed.z);
    const isCruising = !isDirect || travels > 0.45;
    // An even pace, then it slows down over the last step and a half.
    const top = mix(PACE.walk, PACE.brisk, ramp(distance, 2, 4));
    // Shorter steps are slower ones.
    const short = walk.steps > 0 ? (walk.pace * top) / PACE.walk : top;
    const demand = resting ? 0 : Math.min(top, short, Math.sqrt(2 * SLOW_DOWN * total), total * 5, travels + distance * 4);
    freed.step(ramp(Math.max(demand * ready, Math.hypot(root.vx, root.vz)), 0.05, 0.6), seconds);
    let wantX = ((way.x - root.x) / near) * demand * ready;
    let wantZ = ((way.z - root.z) / near) * demand * ready;
    // Faces the way it goes, except for a few steps aside; when the way turns back, it first steps backwards.
    const heading = demand > 0.05 ? Math.atan2(way.x - root.x, way.z - root.z) : root.yaw;
    behindBack = Math.abs(turnTo(root.yaw, heading)) > 2 && demand > 0.3 ? behindBack + seconds : 0;
    const worthIt = Math.max(isDirect ? 0 : 1, going.value > 0.5 ? ramp(total, 0.35, 1.15) : ramp(total, 0.45, 0.9));
    // It backs into the car rather than turning around at the last moment.
    const backsIn = PROPPED.has(showing.name) || (isNearProp && !stops && distance < 0.6);
    going.step(backsIn || (behindBack > 0 && behindBack < 0.16) ? 0 : worthIt * ramp(sinceCall, 0, 0.12), seconds);
    // The way to its place and the turn at the end go through the same side: never a full spin.
    const aside = turnTo(ends.yaw, heading);
    detour = going.value < 0.05 || Math.abs(detour) > 3.8 ? aside : detour + turnTo(detour, aside);
    const facing = ends.yaw + detour * clamp(going.value);
    // Nobody walks sideways: until the body faces the way, it hardly moves. As it arrives, it turns on what is left of its pace.
    const frontX = Math.sin(root.yaw);
    const frontZ = Math.cos(root.yaw);
    const carried = backsIn ? SIDE_STEP : mix(1.3, 0, ramp(total, 0.75, 1));
    const wantFront = Math.max(-Math.max(carried, backsIn || going.value < 0.3 ? SIDE_STEP : 0), wantX * frontX + wantZ * frontZ);
    // From rest, it turns before it goes, and gathers speed as it comes round.
    const slow = 1 - ramp(Math.hypot(root.vx, root.vz), 0.5, 0.9);
    const turnsFirst = backsIn || isRising ? 0 : (1 - ramp(Math.cos(turnTo(root.yaw, heading)), 0.2, 0.85)) * ramp(total, 0.5, 0.9) * slow;
    const isOpening = walk.begins || (walk.opens && both.some((foot) => foot.swing?.opens));
    const most = mix(Math.max(carried, SIDE_STEP * (1 - 0.6 * ramp(Math.abs(root.spin), 0.8, 2.4))), isOpening ? OPENING.still : OPENING.side, turnsFirst);
    const wantSide = clamp(wantX * frontZ - wantZ * frontX, -most, most);
    wantX = frontX * wantFront + frontZ * wantSide;
    wantZ = frontZ * wantFront - frontX * wantSide;
    // Nor does it run away from a foot on the ground: it only rolls far over a foot that points the way it goes.
    for (const foot of both) {
      if (foot.swing) continue;
      const held = 1 - 0.85 * ramp(leftBehind(foot), -0.06, 0.12);
      wantX *= held;
      wantZ *= held;
    }
    const pushX = wantX - root.vx;
    const pushZ = wantZ - root.vz;
    const push = Math.hypot(pushX, pushZ);
    const grip = Math.min(1, ((pushX * root.vx + pushZ * root.vz < 0 ? BRAKE : PUSH) * seconds) / (push || 1));
    const accelX = (pushX * grip) / seconds;
    const accelZ = (pushZ * grip) / seconds;
    root.vx += pushX * grip;
    root.vz += pushZ * grip;
    // Whatever the way, it slows down towards the bodywork and slides along it rather than go into it.
    const besideX = Math.abs(root.x) - BODYWORK.x;
    const besideZ = Math.abs(root.z) - BODYWORK.z;
    if (Math.max(besideX, besideZ) < 0.4 && !isNearProp && !(Math.abs(ends.x) < CAR.x && Math.abs(ends.z) < CAR.z)) {
      const axis = besideX > besideZ ? "x" : "z";
      const speedOf = axis === "x" ? "vx" : "vz";
      const inwards = -Math.sign(root[axis]);
      const excess = root[speedOf] * inwards - Math.max(0, besideX, besideZ) * 4;
      if (excess > 0) root[speedOf] -= Math.min(excess, 6 * seconds) * inwards;
    }
    root.x += root.vx * seconds;
    root.z += root.vz * seconds;

    // Against the car, it does not turn before it has stood up: its hand would sweep the bonnet.
    const turn = turnTo(root.yaw, facing) * (resting && PROPPED.has(pose.name) ? 0 : isRising ? ramp(sinceCall, 0.3, 0.65) : ramp(sinceCall, 0, 0.2));
    const swiftness = 8;
    root.spin += clamp(swiftness * swiftness * turn - 2 * swiftness * root.spin, -40, 40) * seconds;
    // The hips wait for feet that are still on the ground.
    let slack = 1;
    for (const foot of both) {
      if (foot.swing) continue;
      const [from, to] = Math.sign(root.spin) === foot.sign ? PIVOT.in : walk.opens ? OPENING.pivot : PIVOT.out;
      slack = Math.min(slack, 1 - ramp((root.yaw - foot.yaw) * Math.sign(root.spin), from, to));
    }
    // Nor do they turn in a way that crosses the legs, now or when the foot in the air lands: the one left behind comes past first.
    const clear = (left: { x: number; z: number }, right: { x: number; z: number }) => {
      const sinHere = Math.sin(root.yaw);
      const cosHere = Math.cos(root.yaw);
      const ahead = (left.x - right.x) * sinHere + (left.z - right.z) * cosHere;
      return root.spin * ahead > 0 ? ramp((left.x - right.x) * cosHere - (left.z - right.z) * sinHere, 0, 0.1) : 1;
    };
    slack = Math.min(slack, clear(feet.L, feet.R), clear(feet.L.swing ?? feet.L, feet.R.swing ?? feet.R));
    // Nor, over the end of a turn, in a way that spreads them: the foot left behind joins the other one first.
    const spreads = (left: { x: number; z: number }, right: { x: number; z: number }) => {
      const sinHere = Math.sin(root.yaw);
      const cosHere = Math.cos(root.yaw);
      const ahead = (left.x - right.x) * sinHere + (left.z - right.z) * cosHere;
      return root.spin * ahead < 0 ? ramp((left.x - right.x) * cosHere - (left.z - right.z) * sinHere, ...SPREAD) : 0;
    };
    slack = Math.min(slack, 1 - spreads(feet.L.swing ?? feet.L, feet.R.swing ?? feet.R) * (1 - ramp(Math.abs(turn), 0.45, 0.7)));
    const fastest = isOpening ? mix(3, OPENING.spin, turnsFirst) : 3;
    root.spin = clamp(root.spin, -fastest, fastest) * mix(1, slack, Math.min(1, seconds * 60));
    root.yaw += root.spin * seconds;

    if (showing !== pose) {
      const propped = PROPPED.has(pose.name);
      pose = showing;
      sincePose = 0;
      // A raised hand must not cross the face: the arm opens before the elbow folds, and the elbow unfolds before the arm comes down.
      for (const { side, upper, fore, hand } of arms) {
        const folding = Math.abs(readTurn(pose, fore, pose.length, goal).w) < Math.abs(joints[fore].turn.w);
        joints[upper].delay = propped ? 0 : folding ? 0.06 : 0.2;
        joints[fore].delay = propped ? 0.04 : folding ? 0.2 : 0.02;
        // Against the car, the right hand lifts its fingers at once, or they would cut through the edge of the wing;
        // the left one waits for the last step to be over, or the thigh would rise through it.
        const leans = PROPPED.has(pose.name);
        joints[hand].delay = leans && side === "R" ? 0 : FEEL.main[0];
        if (leans && side === "L") joints[upper].delay = joints[fore].delay = 0.45;
      }
    }

    // --- feet: one after the other, as far into the cycle as the body has travelled
    const speed = Math.hypot(root.vx, root.vz);
    const sinNow = Math.sin(root.yaw);
    const cosNow = Math.cos(root.yaw);
    const forward = root.vx * sinNow + root.vz * cosNow;
    const along = root.vx * Math.sin(heading) + root.vz * Math.cos(heading);
    const trip: Course = {
      heading, facing, distance, total, speed, isDirect, isCruising, lands: stops ? neutral : lands, ...ends, x: stops ? way.x : ends.x,
      walks: !backsIn && !resting && total > 0.12 && (Math.cos(turnTo(root.yaw + root.spin * 0.2, heading)) > 0.35 || (total < 1.3 && speed > 0.4)),
    };
    let airborne = both.find((foot) => foot.swing);
    const next = airborne ? null : nextFoot(trip);
    if (!airborne) {
      const from = stepping[walk.last.side].lands;
      const onBoth = (((stepping[otherThan(walk.last).side].leaves - from) % 1) + 1) % 1;
      if (next) {
        // The other one, whatever the table says: it is the one that carries.
        if (walk.support >= 1 && walk.begins) Object.assign(walk, { support: 0, last: otherThan(next) });
      }
      // A foot left far behind goes at once, before the hips sink towards it.
      const sunk = PROPPED.has(pose.name) ? 0 : ramp(-shift.y.value, 0.08, 0.13);
      const hurry = 1 / (walk.begins ? WEIGHT_SHIFT : mix(walk.opens ? OPENING.shift : total < 0.35 && walk.steps === 1 ? 0.07 : 0.15, 0.04, next ? Math.max(ramp(leftBehind(next), -0.16, -0.02), sunk) : 0));
      walk.support = Math.min(1, walk.support + seconds * Math.max(hurry, along / (onBoth * 2 * step * Math.max(0.6, walk.last.stride))));
      walk.phase = from + onBoth * walk.support;
      if (next && walk.support >= 1 && ready > 0.3) {
        const under = otherThan(next);
        const { steps } = Object.assign(walk, planSteps(next, trip));
        // The first step of a turn only opens the way for the other foot, which then walks.
        const follows = walk.opens && !walk.begins && !backsIn && !resting && total > 0.5;
        const aims = turnTo(root.yaw, heading);
        walk.opens = (walk.begins || (!walk.opens && speed < 0.3 && aims * next.sign > 0)) && !backsIn && !isRising && !resting && total > 0.7 && Math.abs(aims) > 0.7;
        next.swing = {
          opens: walk.opens, follows,
          tip: next.tip, way: 0, time: 0, rate: 1 / (walk.opens ? OPENING.air : AIR.turn), x: next.x, z: next.z, yaw: next.yaw, stride: 0, room: 0, aside: 0, side: next.sign, fromX: next.x, fromZ: next.z, around: 0, byX: 0, byZ: 0,
          steps, walks: trip.walks || follows,
        };
        walk.last = under;
        walk.begins = false;
        findLanding(next, next.swing, trip);
        Object.assign(next.swing, { x: landing.x, z: landing.z, yaw: landing.yaw, stride: landing.stride });
        next.swing.way = Math.hypot(landing.x - next.x, landing.z - next.z);
        airborne = next;
      } else if (!next && walk.support >= 1) Object.assign(walk, { begins: true, steps: 0 });
    }
    const skipped = walk.phase - shown.was - Math.round(walk.phase - shown.was);
    if (Math.abs(skipped) > 0.06) shown.late -= skipped;
    shown.late = walk.size.value < 0.02 ? 0 : (shown.late - Math.round(shown.late)) * Math.exp(-9 * seconds);
    shown.was = walk.phase;
    shown.phase = (((walk.phase + shown.late) % 1) + 1) % 1;
    walk.size.step(airborne || next ? clamp(forward / PACE.walk, 0, 1.2) : 0, seconds);
    for (const foot of both) {
      const { swing } = foot;
      if (!swing) {
        foot.stride += (0 - foot.stride) * (walk.begins ? Math.min(1, seconds * 8) : 0);
        // In a turn, a foot whose heel is up follows the body on its ball.
        const off = turnTo(foot.yaw, root.yaw);
        const swivel = Math.sign(off) * Math.min(Math.max(0, Math.abs(off) - (walk.opens ? OPENING.swivel : SWIVEL)) * 14, 3.5) * Math.min(1 / 14, seconds) * ramp(foot.tip, 0.05, 0.2);
        const toes = foot.yaw + foot.sign * TOES_OUT;
        foot.x += TURNS_ON * (Math.sin(toes) - Math.sin(toes + swivel));
        foot.z += TURNS_ON * (Math.cos(toes) - Math.cos(toes + swivel));
        foot.yaw += swivel;
        // When the page turns back in the middle of a step, the toes may be dragged along rather than the hips pulled down.
        const stray = Math.max(strayOf(foot), 0.01);
        const inFront = ((root.x - foot.x) * Math.sin(foot.yaw) + (root.z - foot.z) * Math.cos(foot.yaw)) / stray;
        const drag = Math.max(0, 1 - mix(DRAGS.aside, DRAGS.behind, ramp(inFront, 0, 0.8)) / stray) * Math.min(1, seconds * 20);
        foot.x += (root.x - foot.x) * drag;
        foot.z += (root.z - foot.z) * drag;
        continue;
      }
      // The page may move on: early in the air, the plan may still change.
      if (swing.time < 0.4 && !swing.opens) swing.walks = trip.walks || swing.follows;
      homeOf(foot, lands, trip.x, trip.z, trip.yaw);
      const hasMoved = Math.hypot(home.x - root.x, home.z - root.z) > 1.1;
      // Halfway, a step may still grow or be the last one: shortened, it would brake for a length that the body has already gone.
      if (swing.walks && (swing.time < 0.5 || hasMoved)) {
        const plan = planSteps(foot, trip);
        if (swing.time < 0.25 || (hasMoved && swing.steps === 1)) swing.steps = Math.max(plan.steps, hasMoved ? 2 : 1);
        if (swing.steps === plan.steps && (swing.time < 0.5 || swing.steps === 1 || plan.length > walk.length)) Object.assign(walk, plan);
      }
      findLanding(foot, swing, trip);
      // Wherever it has to go, a foot lands within reach of the body.
      const wait = (1 - swing.time) / swing.rate;
      const farX = landing.x - root.x - root.vx * wait;
      const farZ = landing.z - root.z - root.vz * wait;
      const far = Math.hypot(farX, farZ) || 1;
      // A full step ahead of a walk; a slow body, or one that goes the other way, would have to crouch for it.
      const ahead = (farX * root.vx + farZ * root.vz) / far;
      const within = Math.min(1, mix(0.38, 0.62, ramp(ahead, 0.2, 0.9)) / far);
      landing.x -= farX * (1 - within);
      landing.z -= farZ * (1 - within);
      const settles = Math.min(1, seconds * 22) * (1 - ramp(swing.time, 0.7, 0.92));
      swing.x += (landing.x - swing.x) * settles;
      swing.z += (landing.z - swing.z) * settles;
      swing.yaw += turnTo(swing.yaw, landing.yaw) * settles;
      swing.stride += (landing.stride - swing.stride) * settles;
      const joins = !swing.walks && Math.abs(turnTo(root.yaw, facing)) < 0.5 && total < 0.5;
      // The foot lands when the body has come far enough; it never hangs in the air waiting for it.
      const wanted = landing.body > 0 ? ((1 - swing.time) * Math.max(along, 0)) / landing.body : 1 / (swing.opens ? OPENING.air : joins ? AIR.joins : AIR.turn);
      swing.rate += (clamp(wanted, 1 / AIR.most, 1 / AIR.least) - swing.rate) * Math.min(1, seconds * 30);
      const timeWas = swing.time;
      swing.time = Math.min(1, swing.time + seconds * swing.rate);
      const { leaves, air } = stepping[foot.side];
      walk.phase = leaves + air * swing.time;
      let toX = swing.x;
      let toZ = swing.z;
      // Never lands across the other foot.
      const under = otherThan(foot);
      const outX = Math.cos(landing.yaw) * foot.sign;
      const outZ = -Math.sin(landing.yaw) * foot.sign;
      const apart = (toX - under.x) * outX + (toZ - under.z) * outZ;
      const past = Math.abs((toX - under.x) * outZ - (toZ - under.z) * outX);
      const beside = 1 - (swing.walks && swing.steps === 1 ? ramp(Math.hypot(toX - under.x, toZ - under.z), 0.2, 0.32) : ramp(past, 0.22, 0.45));
      swing.room += (clamp(TRACK - apart, 0, 0.3) * beside - swing.room) * Math.min(1, seconds * 25) * (1 - ramp(swing.time, 0.7, 0.92));
      toX += outX * swing.room;
      toZ += outZ * swing.room;
      // Nor on the wrong side of it, for the hips as they are or as they are about to turn.
      const soon = root.yaw + clamp(turnTo(root.yaw, facing), -0.2, 0.2);
      const apartFrom = (sin: number, cos: number) => ((toX - under.x) * cos - (toZ - under.z) * sin) * foot.sign;
      const apartNow = Math.max(apartFrom(sinNow, cosNow), apartFrom(Math.sin(soon), Math.cos(soon)));
      swing.aside += (clamp(0.1 - apartNow, 0, 0.25) - swing.aside) * Math.min(1, seconds * 25) * (1 - ramp(swing.time, 0.75, 0.95));
      toX += cosNow * foot.sign * swing.aside;
      toZ -= sinNow * foot.sign * swing.aside;
      // Closes the remaining gap rather than following a fixed line: the landing point may still move.
      const size = clamp(swing.way / (2 * step));
      const done = (time: number) => mix(ramp(time, 0, 0.94), inFlight(foot, time, "way"), size);
      // The detour of the previous call is taken back first.
      foot.x -= swing.byX;
      foot.z -= swing.byZ;
      const before = done(timeWas);
      const share = before >= 1 ? 1 : clamp((done(swing.time) - before) / (1 - before));
      foot.x += (toX - foot.x) * share;
      foot.z += (toZ - foot.z) * share;
      foot.yaw += turnTo(foot.yaw, swing.yaw) * share;
      // On its way, it goes around the foot on the ground, on its own side.
      const wayX = swing.x - swing.fromX;
      const wayZ = swing.z - swing.fromZ;
      const long = Math.hypot(wayX, wayZ) || 1;
      if (swing.time < 0.15) swing.side = foot.sign * (wayX * sinNow + wayZ * cosNow < 0 ? -1 : 1);
      const { side } = swing;
      const sideX = (wayZ / long) * side;
      const sideZ = (-wayX / long) * side;
      const near = 1 - ramp(Math.abs(((foot.x - under.x) * wayX + (foot.z - under.z) * wayZ) / long), 0.16, 0.42);
      const needs = clamp(TRACK + 0.02 - (foot.x - under.x) * sideX - (foot.z - under.z) * sideZ, 0, 0.35) * near * ramp(long, 0.12, 0.3)
        * ramp(swing.time, 0.05, 0.3) * (1 - ramp(swing.time, 0.72, 0.95));
      swing.around += (needs - swing.around) * Math.min(1, seconds * 16);
      const last = 1 - ramp(swing.time, 0.85, 1);
      swing.byX = sideX * swing.around * last;
      swing.byZ = sideZ * swing.around * last;
      foot.x += swing.byX;
      foot.z += swing.byZ;
      foot.height = inFlight(foot, swing.time, "height") * mix(0.5, 1, size) + Math.sin(Math.PI * swing.time) * 0.025 * (1 - size);
      // The heel goes on rising as the toes leave the ground, then the foot levels out and lands on its heel.
      const tip = inFlight(foot, swing.time, "tip");
      const toes = size * inFlight(foot, 0, "tip");
      foot.tip = tip * (tip > 0 ? size : Math.min(1.1, swing.stride)) + (swing.tip - toes) * (1 - ramp(swing.time, 0, 0.45));
      if (swing.time < 1) continue;
      foot.swing = null;
      foot.height = 0;
      foot.stride = Math.min(1.1, swing.stride);
      walk.last = foot;
      walk.support = 0;
      // The knees take the landing; a full step has it in the table.
      dip.velocity -= 0.07 * (1 - clamp(walk.size.value));
    }

    // --- hips over the foot that carries
    readBase(pose, sincePose, baseShift);
    const sin = Math.sin(root.yaw);
    const cos = Math.cos(root.yaw);
    const carrier = airborne || next ? otherThan((airborne ?? next) as Foot) : null;
    // A walk is even: what the pose shifts to one side fades away. The table moves the hips once the pace is there.
    const aside0 = baseShift.x * (1 - clamp(freed.value));
    const over = carrier ? clamp((cos * (carrier.x - root.x) - sin * (carrier.z - root.z)) * 0.3, -0.032, 0.032) * (1 - clamp(walk.size.value)) : 0;
    shift.x.step(carrier ? mix(aside0, over, 0.85) : aside0, seconds);
    shift.z.step(baseShift.z, seconds);
    const { side: hipsAside, height: hipsUp } = hipsNow();
    // Low enough for both legs to reach the ground, the heels being free to rise.
    let drop = -baseShift.y;
    // Against the car, it goes down as it goes back: only what the legs ask for is urgent.
    const eased = PROPPED.has(pose.name) ? Math.min(drop, -shift.y.value) : drop;
    let urgent = eased;
    for (const foot of both) {
      const hip = joints[foot.hip].at;
      hipAt.copy(hip).sub(joints[0].at).applyQuaternion(joints[0].total).add(joints[0].at);
      const highest = (tip: number) => {
        placeAnkle(foot, tip);
        const across = Math.hypot(ankle.x - hipAt.x - shift.x.value - hipsAside, ankle.z - hipAt.z - shift.z.value);
        return ankle.y + Math.sqrt(Math.max(0.16, reach * reach - across * across));
      };
      let height = highest(foot.swing ? foot.tip : 0);
      // The heel only rises if that helps at once.
      for (let tip = 0.1; tip < TIPTOE && !foot.swing; tip += 0.1) {
        const higher = highest(tip);
        if (higher <= height) break;
        height = higher;
      }
      // A foot about to land already counts.
      const share = foot.swing ? ramp(foot.swing.time, 0.8, 1) : 1;
      drop = Math.max(drop, mix(-baseShift.y, hipAt.y + hipsUp - height, share));
      urgent = Math.max(urgent, mix(eased, hipAt.y + hipsUp - height, share));
    }
    shift.y.step(-drop - 0.003, seconds);
    if (shift.y.value > -urgent) shift.y.value = mix(shift.y.value, -urgent, Math.min(1, seconds * 40));
    const stays = isRising ? 1 - ramp(sinceCall, 0.6, 1.05) : 0;
    clings = Math.max(stays, clings - 4 * seconds);
    lifts += clamp(stays * ramp(sinceCall, 0, 0.07) - lifts, -4 * seconds, 20 * seconds);
    dip.step(sinceCall < 0.16 && !isRising ? -0.012 : 0, seconds);

    // --- the body leans into its own changes of speed
    const sideways = accelX * cos - accelZ * sin;
    leanAhead.step(clamp(0.026 * (accelX * sin + accelZ * cos), -0.05, 0.08), seconds);
    trail.step(clamp(TRAIL.arm * (accelX * sin + accelZ * cos), -TRAIL.most, TRAIL.most), seconds);
    leanAside.step(clamp(-0.01 * sideways - 0.01 * speed * root.spin, -0.09, 0.09), seconds);
    // The chest goes a little ahead of the hips in a turn, always on the same side.
    windUp.step(clamp(turn, -0.9, 0.9) * 0.08, seconds);

    // Breathing, gaze and balance are applied separately in draw. Once the pose has
    // settled, its bone springs need no further substeps until the next movement.
    if (isHeld && resting && sincePose > pose.length + 1) return;
    // --- bones towards the pose
    for (let at = 0; at < joints.length; at++) {
      const each = joints[at];
      if (!each.sprung) continue;
      if (each.pose !== pose && sincePose >= each.delay) each.pose = pose;
      readTurn(each.pose, at, sincePose - each.delay, goal);
      // Remaining turn, as an axis times an angle.
      goal.multiply(inverse.copy(each.turn).invert());
      if (goal.w < 0) goal.set(-goal.x, -goal.y, -goal.z, -goal.w);
      const half = Math.hypot(goal.x, goal.y, goal.z);
      const angle = half < 1e-6 ? 2 : (2 * Math.atan2(half, goal.w)) / half;
      // A pose that moves, such as a wave, is followed more closely.
      const eager = each.speed * (each.pose.length > 0 ? 1.45 : 1);
      const pull = eager * eager;
      const drag = 2 * each.damping * eager;
      const { spin } = each;
      spin.x += (pull * goal.x * angle - drag * spin.x) * seconds;
      spin.y += (pull * goal.y * angle - drag * spin.y) * seconds;
      spin.z += (pull * goal.z * angle - drag * spin.z) * seconds;
      const rate = spin.length();
      if (rate < 1e-6) continue;
      each.turn.premultiply(extra.setFromAxisAngle(aim.copy(spin).divideScalar(rate), rate * seconds)).normalize();
    }
  };

  // --- drawing the body
  const aim = new THREE.Vector3();
  const front = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const bend = new THREE.Vector3();
  const ankle = new THREE.Vector3();
  const current = new THREE.Quaternion();
  const other = new THREE.Quaternion();
  const looking = new THREE.Euler(0, 0, 0, "YXZ");
  /** Moves of the hips read in the table, in metres. */
  const levelOf = WALK.height.reduce((sum, value) => sum + value / WALK.height.length, 0);
  const hipsNow = () => {
    const size = walk.size.value;
    return { side: read(WALK.side, shown.phase) * 0.01 * scale * size + weightAside(), height: read(WALK.height, shown.phase) * 0.01 * scale * size * Math.min(1, size) };
  };
  /** Ankle of a foot in the axes of the figure, for a given tip: it turns around the ball of the foot or the heel, which stays on the ground. */
  const placeAnkle = (foot: Foot, tip: number) => {
    const yaw = foot.yaw - root.yaw + foot.sign * TOES_OUT;
    const { ahead, up } = rocker(tip, foot.swing?.time);
    const dx = foot.x - root.x;
    const dz = foot.z - root.z;
    const cos = Math.cos(root.yaw);
    const sin = Math.sin(root.yaw);
    return ankle.set(cos * dx - sin * dz + Math.sin(yaw) * ahead, up + foot.height, sin * dx + cos * dz + Math.cos(yaw) * ahead);
  };
  const hipAt = new THREE.Vector3();
  /** Moves the hips, already placed, to the height the carrying leg asks for on the move. */
  const carry = () => {
    const moves = ramp(walk.size.value, 0.3, 0.7);
    if (moves <= 0) return;
    const { place, total } = joints[0];
    let level = 0;
    let weight = 0;
    let most = Infinity;
    for (const foot of both) {
      const since = (((shown.phase - stepping[foot.side].lands + 0.2) % 1) + 1) % 1 - 0.2;
      const takes = ramp(since, ...TAKES) * (1 - ramp(since, 0.5 + TAKES[0], 0.5 + TAKES[1]));
      if (takes <= 0) continue;
      hipAt.copy(joints[foot.hip].at).sub(joints[0].at).applyQuaternion(total);
      if (foot.swing) {
        // The hips come down before the heel touches the ground: they already know where it lands.
        const { ahead, up } = rocker(inFlight(foot, 1, "tip") * Math.min(1.1, foot.swing.stride));
        ankle.set(foot.sign * TRACK * 0.5, up, stepping[foot.side].ahead * Math.min(1.1, foot.swing.stride) + ahead);
      } else placeAnkle(foot, foot.tip);
      let across = Math.hypot(ankle.x - hipAt.x - place.x, ankle.z - hipAt.z - place.z);
      const heightFor = (span: number) => ankle.y + Math.sqrt(Math.max(0.16, span * span - across * across)) - hipAt.y;
      level += takes * heightFor(spanOf(foot, carryingBend(since)));
      weight += takes;
      // The leg in front reaches the ground; the heel of the other one is free to rise.
      if (foot.swing) continue;
      if (since >= 0.4) {
        // It rises only so fast: until then, the hips stay within reach of the leg behind.
        placeAnkle(foot, Math.min(TIPTOE, foot.tip + 0.55));
        across = Math.hypot(ankle.x - hipAt.x - place.x, ankle.z - hipAt.z - place.z);
      }
      most = Math.min(most, heightFor(reach));
    }
    if (weight <= 0.05) return;
    // Never above where they are when it stands: a short step would lift the body onto its toes.
    const over = Math.min(level / weight, most) - joints[0].at.y + 0.004;
    place.y = mix(place.y, joints[0].at.y - 0.004 + (over - Math.hypot(over, 0.008)) / 2, moves);
  };
  const fold = new THREE.Quaternion();
  const upright = new THREE.Quaternion();
  const trunk = new THREE.Quaternion();
  const report = { stretch: 0 };
  /** A foot on the ground rolls from its heel onto its toes. */
  const roll = (foot: Foot, seconds: number) => {
    if (foot.swing) return;
    // The table says how the foot rolls: down from the heel, then up onto its toes.
    const { tips, lands } = stepping[foot.side];
    const rolled = read(tips, walk.phase);
    const isLanding = (((walk.phase - lands) % 1) + 1) % 1 < 0.2;
    const turns = walk.opens ? OPENING.swivel : SWIVEL;
    const twisted = 0.28 * ramp(Math.abs(turnTo(foot.yaw, root.yaw)), turns - 0.05, turns + 0.3);
    const wanted = rolled < 0 && isLanding ? rolled * foot.stride : Math.max(twisted, rolled * clamp(walk.size.value));
    // To let the foot turn, the heel comes up and down without haste.
    const rate = foot.tip < 0 || rolled * clamp(walk.size.value) > 0.05 ? 7 : 1;
    foot.tip += clamp(wanted - foot.tip, -rate * seconds, rate * seconds);
  };
  const solveLeg = (foot: Foot, seconds: number) => {
    const hip = joints[foot.hip];
    const knee = joints[foot.knee];
    const end = joints[foot.ankle];
    hip.place.copy(hip.at).sub(joints[0].at).applyQuaternion(joints[0].total).add(joints[0].place);
    if (!foot.swing) {
      // The heel rises as soon as the leg is too short for a flat foot, as long as that brings the ankle closer.
      // Behind the body, it rises sooner: the knee has to bend before the foot leaves the ground.
      const since = (((shown.phase - stepping[foot.side].lands + 0.2) % 1) + 1) % 1 - 0.2;
      const pushes = clamp(walk.size.value * 2) * ramp(since, 0.35, 0.45);
      const within = mix(reach, Math.min(reach, spanOf(foot, carryingBend(since))), pushes);
      let needed = 0;
      let gap = placeAnkle(foot, 0).distanceTo(hip.place) - within;
      while (gap > 0 && needed < TIPTOE + 0.15) {
        const next = placeAnkle(foot, needed + 0.02).distanceTo(hip.place) - within;
        if (next >= gap) break;
        if (next < 0) {
          needed += (0.02 * gap) / (gap - next);
          break;
        }
        gap = next;
        needed += 0.02;
      }
      // Not while it comes down from its heel.
      if (foot.tip >= 0 && needed > foot.tip) foot.tip = Math.min(needed, foot.tip + 12 * seconds);
    }
    placeAnkle(foot, foot.tip);
    if (foot.swing) {
      // In the air, the foot simply follows a leg that is too short.
      const far = ankle.distanceTo(hip.place);
      if (far > reach) ankle.sub(hip.place).multiplyScalar(reach / far).add(hip.place);
    }
    const span = ankle.distanceTo(hip.place);
    report.stretch = Math.max(report.stretch, span - longest);
    aim.copy(ankle).sub(hip.place).divideScalar(span);
    const length = Math.min(span, longest);
    // The thigh follows the foot, so that little of the turn is left to the ankle.
    const turned = (foot.yaw - root.yaw) * foot.sign;
    const yaw = foot.sign * clamp(clamp(turned * 0.5, turned - ANKLE_TURN, turned + ANKLE_TURN), ...THIGH_TURN);
    front.set(Math.sin(yaw), 0, Math.cos(yaw));
    pole.copy(front).addScaledVector(aim, -front.dot(aim)).normalize();
    // Bend of the knee for this distance, then the thigh that brings the ankle where it belongs.
    const { constant, size, straight } = foot.knees;
    const wanted = (length * length - foot.thigh.lengthSq() - foot.shin.lengthSq()) / 2 - constant;
    fold.setFromAxisAngle(X, straight + Math.acos(clamp(wanted / size, -1, 1)));
    bend.copy(foot.shin).applyQuaternion(fold).add(foot.thigh).normalize();
    frameOf(bend, front.crossVectors(bend, X), other);
    hip.total.copy(frameOf(aim, pole, current)).multiply(other.invert());
    knee.total.copy(hip.total).multiply(fold);
    knee.place.copy(foot.thigh).applyQuaternion(hip.total).add(hip.place);
    end.place.copy(foot.shin).applyQuaternion(knee.total).add(knee.place);
    end.total.setFromAxisAngle(Y, foot.yaw - root.yaw + foot.sign * TOES_OUT).multiply(other.setFromAxisAngle(X, foot.tip)).multiply(extra.setFromAxisAngle(Y, -foot.sign * TOES_OUT));
    hip.shown.copy(joints[0].total).invert().multiply(hip.total);
    knee.shown.copy(fold);
    end.shown.copy(knee.total).invert().multiply(end.total);
    if (foot.toes === undefined) return;
    // The joint of the toes lies across the foot, which points outwards.
    const across = front.set(Math.cos(TOES_OUT), 0, -foot.sign * Math.sin(TOES_OUT));
    joints[foot.toes].shown.setFromAxisAngle(across, -foldOf(foot.tip, foot.swing?.time));
    follow(foot.toes);
  };

  /** The body without this life: chest, then for each hand that rests on something, where it is. */
  const calmChest = { place: new THREE.Vector3(), total: new THREE.Quaternion() };
  const calmHips = { place: new THREE.Vector3(), total: new THREE.Quaternion() };
  const rests = { L: { place: new THREE.Vector3(), total: new THREE.Quaternion() }, R: { place: new THREE.Vector3(), total: new THREE.Quaternion() } };
  const note = ({ place, total }: typeof calmChest, at: number) => {
    place.copy(joints[at].place);
    total.copy(joints[at].total);
  };
  /** How far this life bends the trunk forwards: the head goes with it, or the beard would brush the hood. */
  let trunkNod = 0;
  /** Adds life to the bones, from the hips to the fingers, each one a little later than the one that carries it. */
  const liven = () => {
    const shows = lively();
    const { sway, breath, glance: looks, weight: goes, holds } = idling;
    for (let at = 1; at < joints.length; at++) if (joints[at].sprung) follow(at);
    note(calmHips, 0);
    note(calmChest, chest);
    for (const { side, hand } of arms) note(rests[side], hand);
    /** Degrees, `late` seconds after the trunk. */
    const strays = (degrees: number, pace: number, seed: number, late = 0) => wander(life - late, pace, seed) * degrees * RAD * sway * shows;
    const inhaled = breathIn() * breath * shows;
    const turns = strays(2.6, 2.7, 2);
    if (goes) {
      // Over the leg that carries, the hip rises and the shoulders lean the other way.
      const tilt = Math.sign(goes) * HIP_TILT * reached(weight, 0.1, 1.6) * shows;
      add(0, Z, tilt);
      add(0, Y, turns * 0.35);
      joints[0].place.z += wander(life, 3.7, 4) * 0.004 * shows;
      follow(0);
      add(belly, Z, -0.6 * tilt);
      add(chest, Z, -0.8 * tilt);
    }
    trunkNod = strays(1.7, 2.1, 1) - inhaled * 1.7 * RAD;
    const trunkMoves = [
      [X, trunkNod],
      [Y, turns + looks * RAD * CHEST_LOOKS * reached(glance, 0.28, 1) * shows],
      [Z, strays(1.7, 2.4, 3)],
    ] as const;
    for (const [axis, angle] of trunkMoves) {
      add(belly, axis, angle * SPINE.belly);
      add(chest, axis, angle * (1 - SPINE.belly));
    }
    arms.forEach(({ side, collar, upper, fore, hand }, which) => {
      const sign = which ? -1 : 1;
      add(collar, Z, sign * inhaled * 3 * RAD);
      if (holds?.[side]) return;
      add(upper, Z, -sign * inhaled * 2 * RAD + strays(0.9, 3.3, 12 + which, 0.2));
      add(upper, X, strays(1.5, 2.6, 10 + which, 0.2));
      add(fore, X, strays(2, 2.4, 14 + which, 0.35));
      add(hand, X, strays(2.4, 2.2, 16 + which, 0.5));
      add(hand, Z, strays(2.4, 2.9, 18 + which, 0.5));
      FINGERS.forEach((name, each) => {
        // Fingers loosen a little, each at its own time, and close again.
        const at = index.get(name + side);
        if (at !== undefined) joints[at].shown.slerp(upright, (0.5 + 0.5 * wander(life, 1.9, 30 + Math.floor((each + 1) / 3) + 7 * which)) * 0.22 * shows);
      });
    });
  };
  /** Brings a hand where it rests: the shoulder and the elbow give, the elbow stays on its side. */
  const bring = ({ collar, upper, fore, hand }: (typeof arms)[number], to: THREE.Vector3, turn: THREE.Quaternion) => {
    for (const at of [upper, fore, hand]) follow(at);
    const shoulder = joints[upper].place;
    const elbow = joints[fore].place;
    const long = elbow.distanceTo(shoulder);
    const short = joints[hand].place.distanceTo(elbow);
    aim.copy(to).sub(shoulder);
    const span = Math.min(aim.length(), (long + short) * 0.999);
    aim.normalize();
    const along = (long * long - short * short + span * span) / (2 * span);
    front.copy(elbow).sub(shoulder);
    pole.copy(front).addScaledVector(aim, -front.dot(aim)).normalize().multiplyScalar(Math.sqrt(Math.max(0, long * long - along * along))).addScaledVector(aim, along);
    const swing = (at: number, parent: number) => {
      const { shown, total } = joints[at];
      other.setFromUnitVectors(front.normalize(), pole.normalize());
      shown.copy(joints[parent].total).invert().multiply(other.multiply(total));
      follow(at);
    };
    swing(upper, collar);
    follow(fore);
    follow(hand);
    front.copy(joints[hand].place).sub(elbow);
    pole.copy(to).sub(elbow);
    swing(fore, upper);
    joints[hand].shown.copy(joints[fore].total).invert().multiply(turn);
  };
  const restsAt = new THREE.Vector3();
  const restsTurned = new THREE.Quaternion();
  const calmHead = new THREE.Quaternion();
  /** Hands that rest on something stay on it, whatever the rest of the body does. `calmHead` is the head without this life. */
  const holdHands = () => {
    const { holds } = idling;
    if (!holds) return;
    const share = ramp(awake, 0, 0.4);
    for (const arm of arms) {
      const on = holds[arm.side];
      if (!on) continue;
      restsAt.copy(rests[arm.side].place);
      restsTurned.copy(rests[arm.side].total);
      // From where the thing was to where it is now.
      const move = (from: THREE.Vector3, turned: THREE.Quaternion, at: number) => {
        other.copy(joints[at].total).multiply(inverse.copy(turned).invert());
        restsAt.sub(from).applyQuaternion(other).add(joints[at].place);
        restsTurned.premultiply(other);
      };
      if (on === "hips") move(calmHips.place, calmHips.total, 0);
      if (on === "head") {
        joints[head].place.copy(joints[head].at).sub(joints[neck].at).applyQuaternion(joints[neck].total).add(joints[neck].place);
        const { place, total } = calmChest;
        current.copy(total).multiply(extra.copy(upright).slerp(other.copy(total).invert().multiply(calmHead), 0.45));
        bend.copy(joints[neck].at).sub(joints[chest].at).applyQuaternion(total).add(place)
          .add(aim.copy(joints[head].at).sub(joints[neck].at).applyQuaternion(current));
        move(bend, calmHead, head);
      }
      follow(arm.upper);
      follow(arm.fore);
      follow(arm.hand);
      const { place, total } = joints[arm.hand];
      bring(arm, restsAt.lerp(place, 1 - share), restsTurned.slerp(total, 1 - share));
    }
  };

  const drawSleeve = () => {
    const { upper, fore, hand } = arms[0];
    for (const at of [upper, fore, hand]) follow(at);
    pole.set(0, 1, 0).applyQuaternion(joints[chest].total);
    const raised = 180 - aim.copy(joints[fore].place).sub(joints[upper].place).normalize().angleTo(pole) / RAD;
    const handUp = aim.copy(joints[hand].place).sub(joints[fore].place).normalize().dot(pole);
    setShape("manche", clamp((raised - SLEEVE.from) / (SLEEVE.to - SLEEVE.from)) * ramp(handUp, -0.2, 0.5));
  };

  const draw = (stage: MotionStage, eye: THREE.Vector3, seconds: number, idle: number) => {
    for (const each of joints) if (each.sprung) each.shown.copy(each.turn);
    const wave = (period: number, offset = 0) => Math.sin((life / period + offset) * 2 * Math.PI);
    // Resting against the car, only the chest breathes.
    const quiet = PROPPED.has(pose.name);
    const breath = wave(4.1) * idle * (quiet ? 0.5 : 1);
    const drift = quiet ? 0 : (wave(7.3) * 0.6 + wave(11.7, 0.3) * 0.4) * idle;
    const gait = onTheMove(Math.hypot(root.vx, root.vz));
    // A walk is even: what the pose turns to one side fades away, and the table takes over.
    const free = clamp(freed.value);
    const size = walk.size.value;
    trunk.multiplyQuaternions(joints[belly].shown, joints[chest].shown).slerp(upright, free);
    joints[0].shown.slerp(upright, free);
    // Standing, the weight is on one leg: that hip is the higher one and the shoulders lean the other way.
    const ease = quiet ? 0 : clamp(shift.x.value / 0.022, -1, 1) * (1 - free);
    const loose = quiet ? 0 : Math.abs(ease);

    const { side, height } = hipsNow();
    joints[0].place.set(
      joints[0].at.x + shift.x.value + side + ease * AT_EASE.shift + drift * 0.007,
      joints[0].at.y + shift.y.value + height + dip.value - Math.abs(drift) * 0.002,
      joints[0].at.z + shift.z.value + (quiet ? 0 : wave(9.1, 0.6) * 0.004 * idle),
    );
    joints[0].shown.premultiply(walkTurn(0, shown.phase, size, size, extra));
    add(0, Z, leanAside.value * 0.3 + ease * AT_EASE.hips - drift * 0.008);
    add(0, X, leanAhead.value * 0.25);
    follow(0);
    for (const foot of both) roll(foot, seconds);
    carry();
    // The turn of the chest against the hips goes through the limit of the spine, the rest is added as it is.
    walkTurn(belly, shown.phase, size, size, current);
    current.multiply(walkTurn(chest, shown.phase, size, size, extra));
    euler.setFromQuaternion(current, "YXZ");
    const { x: bends, y: twists, z: tilts } = euler;
    const bendTrunk = (axis: THREE.Vector3, angle: number) => trunk.premultiply(extra.setFromAxisAngle(axis, angle));
    bendTrunk(Z, tilts + leanAside.value * 0.7 - ease * (AT_EASE.hips + AT_EASE.shoulders) + drift * 0.01);
    bendTrunk(X, bends + leanAhead.value * 0.75 - breath * 0.009 - dip.value * 0.5);
    const twisted = turnTo(0, 2 * Math.atan2(trunk.y, trunk.w));
    bendTrunk(Y, hold(twisted + twists + windUp.value, mix(SPINE.held, SPINE.moving, free)) - twisted);
    joints[belly].shown.copy(upright).slerp(trunk, SPINE.belly);
    joints[chest].shown.copy(joints[belly].shown).invert().multiply(trunk);
    add(belly, X, loose * AT_EASE.loins);
    add(chest, X, loose * AT_EASE.back);
    for (const { side: which, collar, upper, fore, hand } of arms) {
      const sign = which === "L" ? 1 : -1;
      // The arms leave the pose as the weight shifts, and swing against the legs from the first step.
      // The hand on the bonnet first lifts off it, or it would sweep through the wing.
      const swings = free * (which === "R" ? 1 - clings : 1);
      for (const at of [collar, upper, fore, hand]) joints[at].shown.slerp(walkTurn(at, shown.phase, 1, size, extra), swings);
      add(collar, Z, sign * breath * 0.014);
      add(upper, X, breath * 0.008 - leanAhead.value * 0.5 + trail.value * swings);
      // The forearm comes after the arm: it folds as the arm swings on.
      add(fore, X, Math.min(0, trail.value - trail.velocity * 0.06) * 0.8 * swings);
      // It takes its hand off the bonnet before anything else.
      if (which === "R") add(upper, Z, -0.16 * lifts);
    }
    trunkNod = 0;
    if (awake > 0) liven();
    for (let at = 1; at < joints.length; at++) if (joints[at].sprung) follow(at);
    for (const { upper, fore, hand, twists } of arms) {
      // A raised arm rolls around itself: the shoulder takes a part of it and the elbow the rest, the forearm stays where it is.
      const arm = joints[upper].shown;
      aim.copy(joints[fore].at).sub(joints[upper].at).normalize();
      const rolled = turnTo(0, 2 * Math.atan2(arm.x * aim.x + arm.y * aim.y + arm.z * aim.z, arm.w));
      const moved = rolled * (1 - SHOULDER_ROLL);
      arm.multiply(other.setFromAxisAngle(aim, -moved));
      joints[fore].shown.premultiply(other.setFromAxisAngle(aim, moved));
      if (!twists.length) continue;
      aim.copy(joints[hand].at).sub(joints[fore].at).normalize();
      const { x, y, z, w } = joints[hand].shown;
      const roll = turnTo(0, 2 * Math.atan2(x * aim.x + y * aim.y + z * aim.z, w));
      for (const { at, share } of twists) joints[at].shown.setFromAxisAngle(aim, roll * share);
    }

    // --- eyes first: the head knows where it is going before the body does
    const body = joints[chest].total;
    front.set(0, 0, 1).applyQuaternion(body);
    const chestYaw = Math.atan2(front.x, front.z);
    joints[neck].place.copy(joints[neck].at).sub(joints[chest].at).applyQuaternion(body).add(joints[chest].place);
    const fromX = root.x;
    const fromZ = root.z;
    const toVisitor = Math.atan2(eye.x - fromX, eye.z - fromZ);
    const toCar = Math.atan2(-fromX * 0.75, -fromZ * 0.75);
    const share = stage.glance ?? (stage.look === "car" ? 1 : 0);
    // On the move, it looks where it goes, with an eye on the visitor.
    const subject = toVisitor + turnTo(toVisitor, toCar) * share;
    // Find the visitor with the eyes and head before the feet finish turning.
    const remaining = Math.hypot(ends.x - root.x, ends.z - root.z);
    const followsWalk = stage.look === "visitor" ? ramp(remaining, 0.22, 1.05) : 1;
    const aimYaw = subject + turnTo(subject, root.yaw) * gait * 0.55 * followsWalk;
    const upward = Math.atan2(eye.y - 1.75, Math.hypot(eye.x - fromX, eye.z - fromZ));
    const aimPitch = mix(-clamp(upward, -0.2, 0.2), 0.16, share) + (stage.nod ?? 0) * RAD;
    const isNew = Number.isNaN(gaze.yaw.value);
    euler.setFromQuaternion(body, "YXZ");
    if (isNew) {
      steady.set(euler.x, euler.y, euler.z);
      for (const axis of ["x", "y", "z"] as const) given[axis].set(0);
      gaze.yaw.set(aimYaw);
      gaze.pitch.set(aimPitch);
      gaze.lean.set(-(stage.lean ?? 0) * RAD);
    }
    const target = gaze.yaw.value + turnTo(gaze.yaw.value, aimYaw);
    // The head stands up when the arms leave the pose: leaning and turned, the beard would go through the hood.
    const leans = 1 - Math.max(gait, free);
    const level = levelOf * 0.01 * scale * size * Math.min(1, size);
    for (let left = seconds; left > 1e-6; left -= STEP) {
      const part = Math.min(left, STEP);
      gaze.yaw.step(target, part);
      gaze.pitch.step(aimPitch, part);
      gaze.lean.step(-(stage.lean ?? 0) * RAD * leans, part);
      for (const axis of ["x", "y", "z"] as const) {
        steady[axis] = mix(steady[axis], euler[axis], Math.min(1, part * GIVE.settles));
        given[axis].step((euler[axis] - steady[axis]) * GIVE[axis] - (axis === "x" ? (height - level) * NOD : 0), part);
      }
    }
    // The shoulders swing under the head, which stays on what it looks at.
    const carries = mix(chestYaw, steady.y, clamp(size) * free);
    const { head: nods, glance: looks } = idling;
    const strays = (degrees: number, pace: number, seed: number) => (awake > 0 ? wander(life, pace, seed) * degrees * RAD * nods * lively() : 0);
    const looksAside = looks * RAD * reached(glance, 0.1, 0.75) * lively();
    const offset = turnTo(carries, gaze.yaw.value - root.yaw) + looksAside;
    // Eases into the limit of the neck: further, the beard would brush the hood.
    const limit = 0.96;
    const kept = Math.abs(offset) > Math.PI * 0.8 ? limit * Math.sign(offset) * ((Math.PI - Math.abs(offset)) / (Math.PI * 0.2)) : limit * Math.tanh(offset / limit);
    // Turned as far as it goes, or leaning on its shoulder, the head has no room left: the jaw would brush the hood.
    const leaning = ramp(Math.abs(gaze.lean.value), 0.05, 0.2);
    const room = (1 - ramp(Math.abs(kept), limit * 0.5, limit * 0.9)) * (1 - leaning);
    looking.set(
      gaze.pitch.value + given.x.value * room + breath * 0.004 + wave(5.7, 0.2) * 0.016 * idle,
      carries + kept + given.y.value * room + wave(8.3, 0.7) * 0.036 * idle,
      gaze.lean.value + given.z.value * room + wave(10.3, 0.45) * 0.019 * idle * (1 - leaning),
    );
    calmHead.setFromEuler(euler.copy(looking).set(looking.x, looking.y - looksAside, looking.z));
    const nod = strays(2.2, 1.7, 20) + Math.abs(looksAside) * 0.14;
    looking.x += idling.leansBack ? trunkNod - Math.abs(nod) - 1.6 * RAD * lively() : trunkNod * 0.6 + nod;
    looking.y += strays(4, 2.3, 21);
    looking.z += strays(2.2, 2.6, 22) - looksAside * 0.08;
    goal.setFromEuler(looking);
    current.copy(body).invert().multiply(goal);
    if (isNew) nape.copy(current);
    else nape.slerp(current, 1 - Math.exp(-seconds * NAPE));
    joints[neck].total.copy(body).multiply(other.copy(upright).slerp(nape, 0.45));
    joints[head].total.copy(goal);
    joints[neck].shown.copy(body).invert().multiply(joints[neck].total);
    joints[head].shown.copy(joints[neck].total).invert().multiply(joints[head].total);

    if (awake > 0) holdHands();
    if (shapes.manche.length) drawSleeve();

    for (const foot of both) solveLeg(foot, seconds);
    for (const each of joints) write(each);
    joints[0].bone.position.copy(joints[0].place);
    group.position.set(root.x, 0, root.z);
    group.rotation.y = root.yaw;
    if (shapes.clignement.length || shapes.sourire.length) drawFace(stage, seconds, seconds === 0);
  };

  return {
    /** For the bench: numbers that must stay sound. */
    inspect: () => ({ root, feet, joints, report, walk, pose: pose.name, gait: Math.hypot(root.vx, root.vz) }),
    /** The figure always stands on the floor; its contact shadow is never faded. */
    lift: 1,
    /** Point the eyes have to look at, for a visitor whose eye is there. */
    sightOf: aimSight,
    update({ position, seconds, eye, still = false, unseen = false, greet = true, idle = true }: MotionInput): Activity {
      const all = stages();
      drift = seconds > 0 ? mix(drift, (position - lastPosition) / seconds, Math.min(1, seconds * 20)) : 0;
      lastPosition = position;
      // Halfway between two stages, small moves of the page do not change the subject.
      if (stageIndex < 0 || unseen || still || Math.abs(position - stageIndex) > 0.56) stageIndex = clamp(Math.round(position), 0, all.length - 1);
      const stage = all[stageIndex];
      const own = stageIndex === all.length - 1 && !greet ? neutral : poseOf(stage.pose);
      const propped = PROPPED.has(stage.pose);
      const target = spotOf(stage);
      const off = Math.abs(position - stageIndex);
      group.visible = true;

      // The very first call may come before the camera is in place: the eyes settle again on the next one.
      if (freshCalls > 0 && Math.hypot(eye.x - eyeWas.x, eye.z - eyeWas.z) > 0.5) gaze.yaw.set(NaN);
      freshCalls = unseen || !present ? 2 : freshCalls - 1;
      Object.assign(eyeWas, { x: eye.x, z: eye.z });
      if (still || unseen || !present) {
        const taken = still || off < (propped ? 0.04 : 0.25) ? own : neutral;
        present = true;
        settle(stage, taken);
        if (still) {
          draw(stage, eye, 0, 0);
          return "still";
        }
      }

      if (seconds > 0) {
        const goneX = (target.x - goalWas.x) / seconds;
        const goneZ = (target.z - goalWas.z) / seconds;
        // A place that jumps is not a place that travels.
        const real = Math.hypot(goneX, goneZ) < 14 ? 1 : 0;
        const share = Math.min(1, seconds * 18);
        feed.x = mix(feed.x, goneX * real, share);
        feed.z = mix(feed.z, goneZ * real, share);
      }
      const isPageStill = Math.abs(drift) < 0.03;
      // Between two stages the place eases in and out along a gentle curve: what is left of the move follows from it.
      const from = Math.floor(position);
      const ratio = ramp(position, from, from + 1);
      const { was, first } = course;
      const jumps = Math.hypot(target.x - was.x, target.z - was.z) > 0.5;
      if (from !== course.from || jumps) Object.assign(course, { from, known: false, first: { ...target, ratio } });
      else if (Math.abs(ratio - was.ratio) > 1e-4) {
        // The curve is a parabola: it is known from its first point, its last one and how it goes now.
        const since = first.ratio - ratio;
        const middle = (was.ratio - ratio) / 2;
        for (const axis of ["x", "z", "yaw"] as const) {
          const slope = axis === "yaw" ? turnTo(was.yaw, target.yaw) : target[axis] - was[axis];
          course.slope[axis] = slope / (ratio - was.ratio);
          const gone = axis === "yaw" ? turnTo(target.yaw, first.yaw) : first[axis] - target[axis];
          course.bend[axis] = Math.abs(since) < 0.02 || Math.abs(first.ratio - was.ratio) < 0.005 ? 0 : (gone - course.slope[axis] * since) / (since * since - 2 * middle * since);
          course.slope[axis] -= 2 * course.bend[axis] * middle;
        }
        course.known = true;
      }
      course.was = { ...target, ratio };
      Object.assign(goalWas, target);
      const left = course.known && !isPageStill ? (drift > 0 ? 1 - ratio : -ratio) : 0;
      const last = (axis: "x" | "z" | "yaw") => target[axis] + course.slope[axis] * left + course.bend[axis] * left * left;
      const end = { x: last("x"), z: last("z"), yaw: last("yaw") };
      // A page that only creeps is followed one step at a time; close to the end, it goes there at once.
      const isClose = course.known && Math.hypot(end.x - target.x, end.z - target.z) < SETS_OFF;
      // Leaving a stage for good shows early: the figure sets off with the page, not after it.
      const isOff = off > 0.02 && off < 0.3 && drift * (position - stageIndex) > 0 && Math.abs(drift) > 0.15;
      const isTravelling = Math.hypot(feed.x, feed.z) > (isOff ? 0.12 : 0.45);
      const crept = Math.hypot(target.x - goalNow.x, target.z - goalNow.z);
      // Leaning on the car, it does not get up for a page that hardly moves.
      const holds = resting && propped && pose === own && off < 0.12;
      if (holds && off > 0.02) Object.assign(goalNow, { x: root.x, z: root.z });
      else if (isClose && !isPageStill) Object.assign(goalNow, { x: end.x, z: end.z });
      else if (isPageStill || off < 0.02 || crept > SETS_OFF || isTravelling) Object.assign(goalNow, { x: target.x, z: target.z });
      if (!holds || off <= 0.02) Object.assign(ends, isTravelling ? end : { ...goalNow, yaw: isClose ? end.yaw : target.yaw });
      const gap = Math.hypot(target.x - root.x, target.z - root.z);
      const toGoal = Math.hypot(goalNow.x - root.x, goalNow.z - root.z);
      if (resting && !holds && (toGoal > (isTravelling ? 0.04 : SETS_OFF) || propped || PROPPED.has(pose.name) || (toGoal > 0.012 && (isPageStill || off < 0.02)))) {
        resting = false;
        if (Math.hypot(root.vx, root.vz) < 0.4 && Math.abs(root.spin) < 0.8) {
          sinceCall = 0;
          isRising = PROPPED.has(pose.name);
          // The eyes close as the head turns away.
          if (blink > 0 && gap > 0.05) blink = 0.08;
        }
      } else if (!resting && toGoal < 0.008 && Math.hypot(root.vx, root.vz) < 0.03) {
        resting = true;
      }

      // The pose is let go as soon as the page leaves the stage, and taken again just before the figure is in place.
      isNearProp = propped && off < 0.2;
      const isLeaving = drift * (position - stageIndex) > 0 && !isPageStill;
      const near = propped ? holds || (off < (isLeaving ? 0.015 : 0.04) && gap < 0.05) : off < (isLeaving ? 0.1 : 0.25) && gap < 0.5;
      const showing = near ? own : neutral;
      const hesitates = showing !== pose && sincePose < 0.3 && off > 0.02;

      const aimed = { ...target, x: goalNow.x, z: goalNow.z };
      life += seconds;
      for (let left = Math.min(seconds, 0.1); left > 1e-6; left -= STEP) {
        const part = Math.min(left, STEP);
        sinceCall += part;
        sincePose += part;
        advance(part, aimed, hesitates ? pose : showing, off < 0.25 ? own : neutral);
      }
      // Once the pose is held, only a call ends it: the hips may then change legs without waking the scene.
      const settled = resting && both.every((foot) => !foot.swing) && Math.hypot(root.vx, root.vz) < 0.01 && Math.abs(root.spin) < 0.01
        && sincePose > pose.length + 0.4 && sinceCall > 0.5
        && (isHeld || Math.abs(shift.y.velocity) + Math.abs(shift.x.velocity) + Math.abs(gaze.yaw.velocity) < 0.004
        && joints.every((each) => !each.sprung || each.spin.lengthSq() < 4e-5));
      isHeld = settled;
      liveOn(seconds, settled && idle);
      calm = clamp(calm + (idle ? (settled || sincePose > 0.6 ? seconds : -seconds) : -seconds * 2) * 0.8);
      draw(stage, eye, seconds, ramp(calm, 0, 1) * (1 - lively()));
      // A blink always ends: the scene must not stop on half-closed eyes.
      return !settled ? "moving" : idle || calm > 0 || awake > 0 || blink < 0 ? "idle" : "still";
    },
  };
}
