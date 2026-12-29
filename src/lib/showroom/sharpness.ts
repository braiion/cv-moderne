import { clamp } from "./stages";

/**
 * Densities tried, as shares of the density of the screen. The last ones are for ordinary screens: the browser averages
 * several pixels into one, which is what keeps thin lines from breaking up there. Dense screens need no more than their own.
 */
const SHARES = [1 / 2, 2 / 3, 5 / 6, 1, 5 / 4, 3 / 2, 2] as const;
const DENSE_SCREEN = 2;
const LEAST_DENSE = 1;
/** Next to a density that is always tried, one that differs by less than this is not worth a switch. */
const NOTICEABLE = 1.1;
/**
 * In the whole window, then in the band of narrow windows: highest density, and pixels per image at the start, then at most.
 * Whatever the size of the window, the scene starts at the density of the screen, kept between 1.5 and `usual`, or above.
 */
const LIMITS = [{ usual: 1.75, densest: 3, start: 4e6, most: 14e6 }, { usual: 1.6, densest: 2.5, start: 1e6, most: 2.1e6 }] as const;
/** Time for one image at 60 images a second, in milliseconds. */
const FRAME = 16.7;
/** Share of that time the next density may take. */
const COMFORT = 0.65;
/** Quick images in a row, or nearly, before the density goes up. */
const PROOF = 24;
/** The density goes down after ten slow images in a row, or nearly, and sooner if they are very slow. */
const STRAIN = 30;
/** Time to judge a density before going further down, in milliseconds. */
const TRIAL = 1000;
/** Time before trying a higher density again: something else may have kept the card busy the first time, less likely the next ones. */
const FIRST_RETRY = 10_000;
const RETRY = 45_000;

/**
 * Picks the density of the scene. It starts low enough for any device, goes up while the graphics card has time to spare
 * and comes down when images are late because of it.
 * The pace of the images says nothing about spare time, since it never exceeds that of the screen. Asking the card whether
 * it is done, a set time after each image, does; and it works in every browser, unlike timer queries.
 */
export function createSharpness(gl: WebGL2RenderingContext) {
  let densities: readonly number[] = [1];
  let level = -1;
  /** Highest density allowed for now, since the last time it went down. */
  let ceiling = Infinity;
  let loweredAt = -Infinity;
  let patience = FIRST_RETRY;
  let proof = 0;
  let strain = 0;
  /** Highest level the card had time for in all recent images. */
  let affordable = Infinity;

  const move = (to: number) => {
    level = to;
    proof = 0;
    strain = 0;
    affordable = Infinity;
  };

  /** Asks the card whether it is done with what it was just given: soon enough for the best density, for the next ones, then for this one. */
  const probe = (interval: number) => {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) return;
    gl.flush();
    const asked = performance.now();
    const probed = level;
    const due = (index: number) => (index > probed ? FRAME * COMFORT * (densities[probed] / densities[index]) ** 2 : FRAME);
    const ask = (index: number) => setTimeout(() => {
      const waited = performance.now() - asked;
      const isDone = gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED;
      const isLast = isDone || probed !== level || index === probed || (index === probed + 1 && !interval);
      if (isLast) gl.deleteSync(sync);
      if (probed !== level) return;
      if (isDone) {
        // Timers are a few milliseconds late at best. Much later, they prove nothing.
        const best = densities.findLastIndex((_, higher) => higher > probed && waited < due(higher) + 3);
        if (best > probed) {
          proof += 1;
          affordable = Math.min(affordable, best);
        }
        strain = Math.max(0, strain - 1);
      } else if (index === probed) {
        strain = interval > FRAME * 1.3 ? strain + clamp(interval / FRAME, 3, 10) : Math.max(0, strain - 1);
      } else if (index === probed + 1) {
        proof = Math.max(0, proof - 3);
      }
      if (!isLast) ask(index - 1);
    }, Math.max(0, due(index) - (performance.now() - asked)));
    ask(densities.length - 1);
  };

  return {
    /** Density for a canvas of this size. A still scene costs one image at a time: it gets the best one at once. */
    fit(width: number, height: number, isBand: boolean, isStill: boolean) {
      const { usual, densest, start, most } = LIMITS[isBand ? 1 : 0];
      const { devicePixelRatio: screen } = window;
      const safe = clamp(screen, 1.5, usual);
      const within = (budget: number) => (density: number) => density <= safe || width * height * density * density <= budget;
      const wanted = densities[level];
      const always = [LEAST_DENSE, safe];
      const others = SHARES.filter((share) => share <= 1 || screen < DENSE_SCREEN)
        .map((share) => share * screen)
        .filter((density) => density > LEAST_DENSE && density <= densest && within(most)(density))
        .filter((density) => always.every((other) => Math.max(density / other, other / density) > NOTICEABLE));
      densities = [...always, ...others].sort((one, other) => one - other);
      // In a window of another size, the density stays about the same, but not under the usual one without a reason.
      const kept = ceiling === Infinity ? Math.max(wanted, safe) : wanted;
      const target = wanted ? (density: number) => density <= kept : within(isStill ? most : start);
      level = Math.max(0, densities.findLastIndex(target));
      return densities[level];
    },
    /** To be called after each image. `interval`: time since the previous one while the scene moves, 0 otherwise. */
    watch(interval: number) {
      if (interval || level < densities.length - 1) probe(interval);
    },
    /** True when the density changes: the canvas has to be resized. It only goes up at rest, where nobody sees the switch. */
    settle(now: number, atRest: boolean) {
      if (strain >= STRAIN && level > 0 && now > loweredAt + TRIAL) {
        move(level - 1);
        ceiling = densities[level];
        loweredAt = now;
        return true;
      }
      if (ceiling < Infinity && now > loweredAt + patience) {
        ceiling = Infinity;
        patience = RETRY;
      }
      const target = Math.min(affordable, densities.findLastIndex((density) => density <= ceiling));
      if (!atRest || proof < PROOF || target <= level) return false;
      move(target);
      return true;
    },
  };
}
