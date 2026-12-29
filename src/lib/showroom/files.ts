import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** The address changes with the content: browsers may keep these files for good (see next.config.ts). */
const versioned = (url: string, content: Buffer) => `${url}?v=${createHash("sha256").update(content).digest("hex").slice(0, 10)}`;

const model = (name: string) => {
  const url = `/showroom/${name}.glb.gz`;
  const content = readFileSync(join(process.cwd(), "public", url));
  return { url: versioned(url, content), size: content.length };
};
const car = model("car");
const figure = model("avatar-anim");
const poses = model("clips");

/** Addresses of the 3D files, worked out once when the page is built. */
export const MODELS = { carUrl: car.url, figureUrl: figure.url, posesUrl: poses.url };
/** The same files for SceneStart: their sizes tell how much of them has arrived. */
export const MODEL_FILES = [car, figure, poses];
