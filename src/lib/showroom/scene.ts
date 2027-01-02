import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createAvatar } from "./avatar";
import type { Activity } from "./avatar-motion";
import { createCar } from "./car";
import { composeFrames, placeAt } from "./framing";
import { modelDecoder } from "./meshopt";
import { createReflection } from "./reflection";
import { createRoom, createStudioEnvironment, disposeTree } from "./room";
import { createSharpness } from "./sharpness";
import { clamp, COMPACT_WIDTH, LAST_STAGE, type Layout, lerp, MIRRORED_STAGES, RAD, smooth, STAGES } from "./stages";

/** A screenshot shown by the page, with the size of its file. */
interface Shot { image: HTMLImageElement; width: number; height: number }
interface ProjectScreens { desktop: Shot; mobile: Shot }

export interface ShowroomOptions {
  canvas: HTMLCanvasElement;
  /** One section per stage, in page order. */
  sections: readonly HTMLElement[];
  /** Opaque part of the page: the scene stops rendering while it is hidden below it. */
  cover: HTMLElement;
  /** Real screenshots of the projects, in page order. */
  screens: readonly ProjectScreens[];
  carUrl: string;
  figureUrl: string;
  /** Poses of the figure. */
  posesUrl: string;
  /** Aborting stops the scene and frees everything it holds. */
  signal: AbortSignal;
  /** Called while the scene gets ready, once its files are there, with a share of the way from 0 to 1. */
  onProgress: (ratio: number) => void;
  /** Called once the first frame can be drawn; the page switches from its flat layout here. */
  onReady: () => void;
  onLost: () => void;
}

/** Screens slide this far below the floor when their project leaves. */
const SCREEN_DROP = 4.5;
/** Screens stand this far behind the car. */
const SCREEN_DEPTH = 3.9;
/** Size of the screens beside a window full of text, then in the band of narrow windows. */
const SCREEN_SCALE = [0.9, 0.8] as const;
const FIELD_OF_VIEW = 30;
/** Half the height of the picture, one metre away from the camera. */
const HALF_VIEW = Math.tan((FIELD_OF_VIEW / 2) * RAD);
/** Share of the picture that always stays free around the figure, and around the car while the camera travels. */
const FIGURE_EDGE = 0.04;
const CAR_EDGE = 0.008;
/** Height of the navigation, in pixels: in narrow windows it lies over the top of the scene. */
const NAVIGATION = 36;
/** Half the width and length of the car, and its height, in metres. */
const CAR_SIZE = [0.93, 2.24, 1.36] as const;
/** Most stages per second, and metres per second for the place of the figure: the page moves on as fast as it walks. */
const PACE = 0.5;
const STROLL = 1.35;

/** Lets the page answer the visitor between two pieces of work. */
const pause = () => new Promise<void>((resolve) => {
  if (!document.hidden) {
    setTimeout(resolve);
    return;
  }
  // In a tab that nobody sees, each timer would take a second.
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => {
    port1.close();
    resolve();
  };
  port2.postMessage(null);
});

/** The models are gzip files. A server that says so in its headers has them unpacked by the browser already. */
async function unpack(file: Blob) {
  const [first, second] = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  const isPacked = first === 0x1f && second === 0x8b;
  return (isPacked ? new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))) : file).arrayBuffer();
}

/** The page has already asked for these files (see SceneStart). */
async function loadModel(url: string, signal: AbortSignal) {
  const asked = window.showroomFiles?.requests;
  const request = asked?.get(url) ?? fetch(url, { signal });
  asked?.delete(url);
  const response = await request;
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const content = await unpack(await response.blob());
  await pause();
  return new GLTFLoader().setMeshoptDecoder(modelDecoder).parseAsync(content, "");
}

/** Stands an object behind the car, facing the camera of a given stage. */
function placeBehindCar(object: THREE.Object3D, azimuth: number, distance: number) {
  object.position.set(-Math.sin(azimuth * RAD) * distance, 0, -Math.cos(azimuth * RAD) * distance);
  object.rotation.set(0, azimuth * RAD, 0);
}

/** A plate with rounded corners, standing. A flat one is covered by its picture from edge to edge. */
function createPlate(width: number, height: number, radius: number, thickness = 0) {
  const [x, y] = [width / 2 - radius, height / 2 - radius];
  const outline = new THREE.Shape();
  for (const [turn, side, end] of [[0, 1, 1], [1, -1, 1], [2, -1, -1], [3, 1, -1]]) {
    outline.absarc(side * x, end * y, radius, (turn * Math.PI) / 2, ((turn + 1) * Math.PI) / 2);
  }
  if (thickness) return new THREE.ExtrudeGeometry(outline, { depth: thickness, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -thickness / 2);
  const plate = new THREE.ShapeGeometry(outline, 8);
  const { position, uv } = plate.attributes;
  for (let index = 0; index < uv.count; index++) uv.setXY(index, position.getX(index) / width + 0.5, position.getY(index) / height + 0.5);
  return plate;
}

/** A desktop and a phone screenshot on two standing panels, clipped at floor level. Their corners are those of the page's own pictures (see globals.css). */
function createScreens(desktop: THREE.Texture, mobile: THREE.Texture, phoneRatio: number, mirrored: boolean, aboveFloor: THREE.Plane) {
  const group = new THREE.Group();
  const addPanel = (map: THREE.Texture, width: number, height: number, x: number, y: number, z: number, frame: number, radius: number) => {
    const back = new THREE.Mesh(
      createPlate(width + frame, height + frame, radius + frame / 2, 0.1),
      new THREE.MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.3, clippingPlanes: [aboveFloor] }),
    );
    const front = new THREE.Mesh(
      createPlate(width, height, radius),
      new THREE.MeshBasicMaterial({ map, toneMapped: false, clippingPlanes: [aboveFloor] }),
    );
    back.position.set(x, y + height / 2, z);
    front.position.set(x, y + height / 2, z + 0.052);
    group.add(back, front);
  };
  addPanel(desktop, 5.6, 3.5, mirrored ? 0.4 : -0.35, 0.75, 0, 0.12, 0.11);
  addPanel(mobile, 2.75 * phoneRatio, 2.75, mirrored ? -3 : 3.05, 0.42, 0.9, 0.1, 0.16);
  return group;
}

/**
 * Runs the showroom: one car, one camera that turns around it as the page scrolls.
 * The value driving everything is `position`: 0 to LAST_STAGE when a stage is settled, in between while travelling.
 */
export async function startShowroom(options: ShowroomOptions) {
  const { canvas, sections, cover, signal } = options;
  if (signal.aborted) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isCompact = () => window.innerWidth < COMPACT_WIDTH;
  const upright = window.matchMedia("(orientation: portrait)");
  const layout = (): Layout => (isCompact() ? (upright.matches ? "tall" : "band") : "wide");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 120);

  canvas.addEventListener("webglcontextlost", options.onLost, { signal });
  let frameId = 0;
  signal.addEventListener("abort", () => {
    cancelAnimationFrame(frameId);
    scene.environment?.dispose();
    disposeTree(scene);
    // Last of all: it forgets what the listeners below still have to free.
    queueMicrotask(() => renderer.dispose());
  }, { once: true });

  // --- loading
  const createPicture = () => {
    const texture = new THREE.Texture();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };
  const textures = options.screens.map(() => [createPicture(), createPicture()]);
  /**
   * The file that the browser chose for an image of the page, at the size of this window: it is not downloaded twice.
   * The browser changes its mind when the window does, for instance when a phone is turned: decoding fails, then works again.
   */
  const readFile = async (image: HTMLImageElement, attempts = 5): Promise<HTMLImageElement | null> => {
    try {
      image.loading = "eager";
      await image.decode();
      // The image of the page gives its size in the page: only the file itself has the size that the graphics card expects.
      const file = new Image();
      file.src = image.currentSrc;
      await file.decode();
      return file;
    } catch {
      if (attempts <= 1 || signal.aborted) return null;
      await new Promise((resolve) => { setTimeout(resolve, 300); });
      return readFile(image, attempts - 1);
    }
  };
  /** Without its image, a screen stays dark. */
  const loadPicture = async ({ image }: Shot, texture: THREE.Texture) => {
    const file = await readFile(image);
    if (!file || signal.aborted) return;
    // The graphics card keeps room for one size only.
    texture.dispose();
    texture.image = file;
    texture.needsUpdate = true;
    renderer.initTexture(texture);
    await pause();
  };
  const loadPair = async ({ desktop, mobile }: ProjectScreens, [onDesktop, onMobile]: readonly THREE.Texture[]) => {
    await loadPicture(desktop, onDesktop);
    await loadPicture(mobile, onMobile);
  };
  const screensLoaded: Promise<void>[] = [];
  const loadScreens = (project: number) => (screensLoaded[project] ??= loadPair(options.screens[project], textures[project]));
  // One project after the other, while the models are on their way: the scene will only wait for the screens around the visitor.
  void (async () => {
    for (const project of textures.keys()) await loadScreens(project);
  })();
  // Decoding may overlap the downloads. Leave progress to the byte counter until all
  // three files have arrived, even when the small pose file finishes first.
  const [carModel, figureModel, poses] = await Promise.all([
    loadModel(options.carUrl, signal),
    loadModel(options.figureUrl, signal),
    loadModel(options.posesUrl, signal),
  ]);
  if (signal.aborted) return;
  options.onProgress(0.76);

  // --- world
  scene.environment = createStudioEnvironment(renderer);
  const skyLight = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.5);
  const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
  keyLight.position.set(4, 7, 5);
  const carInverse = { value: new THREE.Matrix4() };
  const aboveFloor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const figure = createAvatar(figureModel.scene, poses.animations, aboveFloor);
  const car = createCar(carModel.scene, carInverse, figure.shade);
  const screens = textures.map(([desktop, mobile], index) => {
    const stage = index + 1;
    const { width, height } = options.screens[index].mobile;
    return { stage, group: createScreens(desktop, mobile, width / height, MIRRORED_STAGES.has(stage), aboveFloor) };
  });
  const world = new THREE.Group();
  world.add(car.group, figure.group, ...screens.map(({ group }) => group));
  world.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    // Seen at a grazing angle, their pictures would turn to mush.
    for (const value of Object.values(object.material)) if (value instanceof THREE.Texture) value.anisotropy = 8;
  });
  scene.add(skyLight, keyLight, world);
  // The reflection has faded out below head height: the face, heaviest part of the figure, is left out of it.
  const head = ["visage", "globeL", "globeR"].flatMap((name) => figure.group.getObjectByName(name) ?? []);
  const reflection = createReflection(scene, world, new Set([...car.unreflected, ...figure.shadows, ...head]));
  const room = createRoom(carInverse, reflection.uniforms);
  scene.add(room.group);
  signal.addEventListener("abort", reflection.dispose, { once: true });

  // --- scroll: where each stage starts and stops being settled
  let settled: { from: number; to: number }[] = [];
  const measure = () => {
    const y = window.scrollY;
    // Where the text scrolls below a band, a stage is reached once its text touches the band.
    const isBand = layout() === "band";
    const band = isBand ? canvas.clientHeight : 0;
    settled = sections.map((section) => {
      const from = section.getBoundingClientRect().top + y - band;
      return { from, to: Math.max(from, from + band + section.offsetHeight - window.innerHeight) };
    });
    // The compact band remains visible above the résumé. Walk to contact as its heading comes up.
    if (isBand) {
      settled[LAST_STAGE - 1].to = settled[LAST_STAGE].from - band;
      return;
    }
    // Elsewhere the résumé covers the set while the lights change.
    const { top, bottom } = cover.getBoundingClientRect();
    settled[LAST_STAGE - 1].to = top + y;
    settled[LAST_STAGE] = { from: bottom + y - canvas.clientHeight, to: Infinity };
  };
  const readPosition = () => {
    const y = window.scrollY;
    for (let index = 0; index < LAST_STAGE; index++) {
      const start = settled[index].to;
      const end = settled[index + 1].from;
      if (y <= start) return index;
      if (y < end) return index + (y - start) / (end - start);
    }
    return LAST_STAGE;
  };
  const targetPosition = () => (reducedMotion.matches ? Math.round(readPosition()) : readPosition());

  const sharpness = createSharpness(renderer.getContext() as WebGL2RenderingContext);
  let dirty = true;
  let frames = composeFrames(layout(), 1);
  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    const density = sharpness.fit(width, height, isCompact(), reducedMotion.matches);
    // Either call clears the canvas. Phones send this event whenever their address bar moves: nothing changes then.
    if (density !== renderer.getPixelRatio()) renderer.setPixelRatio(density);
    if (canvas.width !== Math.floor(width * density) || canvas.height !== Math.floor(height * density)) renderer.setSize(width, height, false);
    camera.aspect = width / height;
    frames = composeFrames(layout(), camera.aspect);
    measure();
    dirty = true;
  };

  let orbit = 0;
  let dragging: { id: number; x: number; start: number } | null = null;
  const inStudio = () => position < 0.05;
  const setOrbit = (angle: number) => {
    orbit = clamp(angle, -12, 12);
    dirty = true;
  };

  // --- hand: the car follows the pointer, then keeps its momentum
  let yaw = 0;
  let spinSpeed = 0;
  let turnedAt = 0;
  let grab: { x: number; id: number; time: number } | null = null;
  let position = 0;
  /** Stages per second. */
  let pace = 0;
  /** The car stays put while the figure leans on it. */
  const canTurn = () => position > 0.6;
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    if (inStudio()) {
      dragging = { id: event.pointerId, x: event.clientX, start: orbit };
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = "grabbing";
      return;
    }
    if (!canTurn()) return;
    grab = { x: event.clientX, id: event.pointerId, time: performance.now() };
    spinSpeed = 0;
    turnedAt = position;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  }, { signal });
  canvas.addEventListener("pointermove", (event) => {
    if (dragging?.id === event.pointerId) {
      setOrbit(dragging.start - (event.clientX - dragging.x) * 55 / canvas.clientWidth);
      return;
    }
    if (grab?.id !== event.pointerId) return;
    const now = performance.now();
    const turn = (event.clientX - grab.x) * 0.0085;
    yaw += turn;
    spinSpeed = lerp(spinSpeed, (turn / Math.max(8, now - grab.time)) * 1000, 0.5);
    grab.x = event.clientX;
    grab.time = now;
    dirty = true;
  }, { signal });
  const release = (event: PointerEvent) => {
    if (dragging?.id === event.pointerId) {
      dragging = null;
      canvas.style.cursor = "";
    }
    if (grab?.id !== event.pointerId) return;
    if (performance.now() - grab.time > 80) spinSpeed = 0;
    grab = null;
    canvas.style.cursor = "";
  };
  canvas.addEventListener("pointerup", release, { signal });
  canvas.addEventListener("pointercancel", release, { signal });
  canvas.addEventListener("keydown", (event) => {
    const direction = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (direction && inStudio()) {
      event.preventDefault();
      setOrbit(orbit - direction * 5);
      return;
    }
    if (!direction || !canTurn()) return;
    event.preventDefault();
    turnedAt = position;
    if (reducedMotion.matches) yaw += direction * 0.3;
    else spinSpeed += direction * 2.2;
    dirty = true;
  }, { signal });

  // --- drawing
  let ignition = 0;
  const floorColor = new THREE.Color();
  const nextFloorColor = new THREE.Color();
  const lookAt = new THREE.Vector3();
  const panels = sections.map((section) => section.querySelector<HTMLElement>("[data-panel]"));

  const headlightLevel = () => {
    if (reducedMotion.matches) return position > LAST_STAGE - 0.5 ? 1 : 0;
    // A short strike, a dip, then full light.
    if (ignition < 0.1) return ignition * 4;
    return ignition < 0.28 ? 0.08 : clamp((ignition - 0.28) / 0.35);
  };

  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const seen = new THREE.Vector3();
  type Box = { left: number; right: number; top: number; bottom: number };
  const figureBox: Box = { left: 0, right: 0, top: 0, bottom: 0 };
  const carBox: Box = { left: 0, right: 0, top: 0, bottom: 0 };
  /** Share of the picture taken by a set of points, from a camera at this distance. */
  const project = (box: Box, points: readonly THREE.Vector3[], distance: number, screenX: number, screenY: number) => {
    box.left = box.top = Infinity;
    box.right = box.bottom = -Infinity;
    for (const point of points) {
      seen.copy(point).sub(lookAt);
      const depth = Math.max(0.5, distance + seen.dot(ahead)) * HALF_VIEW * 2;
      const x = screenX + seen.dot(right) / depth / camera.aspect;
      const y = screenY - seen.dot(up) / depth;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
    }
  };
  const figurePoints = Array.from({ length: 6 }, () => new THREE.Vector3());
  const carPoints = Array.from({ length: 8 }, () => new THREE.Vector3());
  const outline = () => {
    const { group, reach, height } = figure;
    figurePoints.forEach((point, index) => {
      // Two at the head, four around the feet.
      const nearer = index < 2 ? 0 : index < 4 ? 0.65 : -0.4;
      point.copy(group.position).addScaledVector(right, index % 2 ? reach.right : -reach.left);
      point.x -= ahead.x * nearer;
      point.z -= ahead.z * nearer;
      point.y = index < 2 ? height : 0;
    });
    const [halfWidth, halfLength, roof] = CAR_SIZE;
    carPoints.forEach((point, index) => {
      point.set(index & 1 ? halfWidth : -halfWidth, index & 2 ? roof : 0, index & 4 ? halfLength : -halfLength).applyMatrix4(car.group.matrixWorld);
    });
  };

  const placeCamera = (from: number, travel: number) => {
    const progress = smooth(travel);
    const start = frames.shots[from];
    const end = frames.shots[from + 1];
    const value = (key: "elevation" | "distance" | "screenX" | "screenY") => lerp(start[key], end[key], progress);
    const studio = room.uniforms.uClose.value;
    const azimuth = lerp(lerp(STAGES[from].azimuth, STAGES[from + 1].azimuth, progress), 60 + orbit, studio) * RAD;
    const elevation = value("elevation") * RAD;
    lookAt.set(0, lerp(STAGES[from].lookY, STAGES[from + 1].lookY, progress), 0);
    // Pivot around Bryan's hip, so his silhouette holds its place during a drag.
    lookAt.x = 1.017 * studio;
    lookAt.z = 1.15 * studio;
    ahead.set(-Math.sin(azimuth) * Math.cos(elevation), -Math.sin(elevation), -Math.cos(azimuth) * Math.cos(elevation));
    right.set(Math.cos(azimuth), 0, -Math.sin(azimuth));
    up.crossVectors(right, ahead);
    // The camera steps back a little halfway through each move.
    let distance = value("distance") + Math.sin(travel * Math.PI) * 0.8;
    let screenX = value("screenX");
    let screenY = value("screenY");

    const compact = isCompact();
    const tall = layout() === "tall";
    distance = lerp(distance, tall ? 6.1 : compact ? 4.85 : 4.65 * Math.max(1, 1.44 / camera.aspect), studio);
    screenX = lerp(screenX, compact ? 0.50 : 0.75, studio);
    screenY = lerp(screenY, tall ? 0.4 : compact ? 0.495 : 0.485, studio);

    // Wherever the figure is on its way, the picture holds it from head to toe; the car too, once the welcome is over.
    outline();
    const withCar = smooth(clamp(position * 3)) * (1 - studio);
    const above = isCompact() ? NAVIGATION / canvas.clientHeight : FIGURE_EDGE;
    for (let pass = 0; pass < 8; pass++) {
      project(figureBox, figurePoints, distance, screenX, screenY);
      project(carBox, carPoints, distance, screenX, screenY);
      const together = Math.max(figureBox.right, carBox.right) - Math.min(figureBox.left, carBox.left);
      const excess = Math.max(
        1, (figureBox.right - figureBox.left) / (1 - 2 * FIGURE_EDGE), (figureBox.bottom - figureBox.top) / (1 - above - FIGURE_EDGE),
        lerp(1, together / (1 - FIGURE_EDGE - CAR_EDGE), withCar),
      );
      if (excess < 1.0005) break;
      distance *= excess;
    }
    /** Smallest shift that brings a span inside the picture. */
    const bringIn = (low: number, high: number, before: number, after = before) => Math.max(0, before - low) + Math.min(0, 1 - after - high);
    const least = FIGURE_EDGE - figureBox.left;
    const most = Math.max(least, 1 - FIGURE_EDGE - figureBox.right);
    const shift = clamp(bringIn(carBox.left, carBox.right, CAR_EDGE) * withCar, least, most);
    const lift = bringIn(figureBox.top, figureBox.bottom, above, FIGURE_EDGE);
    screenX += shift;
    screenY += lift;
    figureBox.left += shift;
    figureBox.right += shift;
    figureBox.top += lift;
    figureBox.bottom += lift;

    camera.position.copy(lookAt).addScaledVector(ahead, -distance);
    camera.lookAt(lookAt);
    const { clientWidth: width, clientHeight: height } = canvas;
    camera.setViewOffset(width, height, (0.5 - screenX) * width, (0.5 - screenY) * height, width, height);
  };

  const sun = new THREE.Vector3(6, 4, -2);
  const sunset = new THREE.Color("#ffd3a3");
  const white = new THREE.Color(0xffffff);
  const bounce = new THREE.Color("#392b28");
  const cues = STAGES.map(stage => ({ ...stage, tint: new THREE.Color(...stage.tint) }));
  const paintRoom = (from: number, travel: number) => {
    const current = cues[from];
    const next = cues[from + 1];
    const studio = 1 - smooth(clamp((position - 0.08) / 0.55));
    const shift = smooth(clamp((travel - .08) / .84));
    const accent = room.uniforms.uAccent.value;
    accent.copy(current.tint).lerp(next.tint, shift);
    room.uniforms.uCue.value = from + shift;
    room.uniforms.uClose.value = studio;
    figure.studio.value.copy(accent).multiplyScalar(lerp(.55, 1, studio));
    car.windowLight.value.copy(accent);
    car.setPaint(current.paint, next.paint, shift);
    const light = lerp(current.light, next.light, shift);
    scene.environmentIntensity = light * lerp(.75, .45, studio);
    scene.environmentRotation.y = position * 1.1 + yaw * 0.15;
    skyLight.intensity = .5 * light;
    keyLight.intensity = (1.1 + .3 * studio) * light;
    keyLight.color.copy(white).lerp(sunset, studio);
    const angle = lerp(current.azimuth, next.azimuth, smooth(travel)) * RAD;
    keyLight.position.set(6 * Math.sin(angle + .72), 5, 6 * Math.cos(angle + .72)).lerp(sun, studio);
    skyLight.groundColor.copy(floorColor.set(current.room).lerp(nextFloorColor.set(next.room), shift)).lerp(bounce, studio);
    car.setShadow(lerp(0.92, 0.55, clamp(position - LAST_STAGE + 1)));
  };

  const placeCar = () => {
    // Whatever the visitor did to it, the car is straight again before the figure leans on it.
    car.group.rotation.y = yaw * smooth(clamp((position - 0.15) / 0.45));
    room.uniforms.uHeadlights.value = headlightLevel();
    car.group.updateMatrixWorld();
    carInverse.value.copy(car.group.matrixWorld).invert();
  };

  const placeScreens = () => {
    const scale = SCREEN_SCALE[isCompact() ? 1 : 0];
    for (const { stage, group } of screens) {
      const presence = clamp(1 - Math.abs(position - stage) / 0.52);
      placeBehindCar(group, STAGES[stage].azimuth, SCREEN_DEPTH);
      group.scale.setScalar(scale);
      // Let the displays unfold from behind the roof, with the mobile display closer to the visitor.
      const rise = smooth(clamp((presence - 0.12) / 0.78));
      group.position.y = -SCREEN_DROP * (1 - rise);
      group.rotateX(-0.2 * (1 - rise));
      group.scale.multiplyScalar(0.9 + 0.1 * rise);
      group.visible = presence > 0;
    }
  };

  let activity: Activity = "still";
  /** True after frames were skipped: the figure is then found in place instead of catching up. */
  let unseen = true;
  const draw = (seconds = 0) => {
    const from = Math.min(LAST_STAGE - 1, Math.floor(position));
    const travel = position - from;
    paintRoom(from, travel);
    placeCar();
    placeScreens();
    const place = placeAt(position, frames.contact);
    if (unseen || reducedMotion.matches) {
      // The figure is about to be found in place: the camera goes first, so that it looks the right way at once.
      figure.group.position.set(place.x, 0, place.z);
      placeCamera(from, travel);
    }
    activity = figure.update({
      position, seconds, unseen, eye: camera.position, still: reducedMotion.matches, idle: true,
      greet: ignition > 0.3 || isCompact() || reducedMotion.matches,
    }, place, !isCompact());
    // The camera follows: it keeps the figure in the picture.
    placeCamera(from, travel);
    car.setHeadlights(room.uniforms.uHeadlights.value, camera.position);
    unseen = false;
    renderer.render(scene, camera);
  };

  /** Beside the scene, a text shows while its stage is near and never on top of the figure. Under the scene of a narrow window it has its own place. */
  const fadePanels = () => {
    const place = layout();
    const { clientWidth: width, clientHeight: height } = canvas;
    panels.forEach((panel, stage) => {
      if (!panel) return;
      const near = smooth(clamp(1.5 - Math.abs(position - stage) * 4));
      if (place !== "wide" || near === 0) {
        // Over a tall scene, the text is gone before the page carries it up to the figure.
        const { from, to } = settled[stage];
        const away = reducedMotion.matches ? 0 : Math.max(0, window.scrollY - to, from - window.scrollY) / height;
        panel.style.opacity = place === "band" ? "" : String(near * clamp(1 - away * 6));
        return;
      }
      const { left, right, top, bottom } = panel.getBoundingClientRect();
      const overlap = Math.min(
        figureBox.right * width - left, right - figureBox.left * width, figureBox.bottom * height - top, bottom - figureBox.top * height,
      );
      panel.style.opacity = String(near * clamp(-overlap / 24));
    });
  };
  signal.addEventListener("abort", () => panels.forEach((panel) => panel?.style.removeProperty("opacity")), { once: true });

  const advance = (seconds: number) => {
    const target = targetPosition();
    if (reducedMotion.matches) {
      // A plain cut: fading the canvas would hide the figure and let the text show through the band.
      position = target;
    } else {
      const gap = target - position;
      // The place of the figure travels at the pace of a walk.
      const here = placeAt(position, frames.contact);
      const next = placeAt(clamp(position + Math.sign(gap) * 0.01, 0, LAST_STAGE), frames.contact);
      const perStage = Math.hypot(next.x - here.x, next.z - here.z) * 100;
      const walked = perStage > 30 ? PACE : Math.min(PACE, STROLL / Math.max(perStage, 0.01));
      // The camera waits for the figure, and hurries when several stages are skipped at once.
      const limit = walked * (1 - 0.75 * smooth(clamp((figure.lag - 0.9) / 1.6))) + Math.max(0, Math.abs(gap) - 1) * 1.2;
      pace = lerp(pace, clamp(gap * 6, -limit, limit), 1 - Math.exp(-seconds * 14));
      position += pace * seconds;
      // Coming back from under the résumé, the scene is found in place instead of catching up in full view.
      if (unseen || Math.abs(target - position) < 0.0006 || (target - position) * gap < 0) {
        position = target;
        pace = 0;
      }
    }
    if (!grab) {
      yaw += spinSpeed * seconds;
      spinSpeed *= Math.exp(-seconds * 2.2);
      if (Math.abs(position - turnedAt) > 0.12) {
        // Once the visitor scrolls on, the car returns to its pose by the shortest way.
        yaw -= Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
        yaw = lerp(yaw, 0, 1 - Math.exp(-seconds * 5));
        spinSpeed = 0;
      }
    }
    const lit = position > LAST_STAGE - 0.3 && window.scrollY > settled[LAST_STAGE].from + canvas.clientHeight * 0.35;
    ignition = clamp(ignition + (lit ? seconds : -seconds * 3), 0, 1.2);
    draw(seconds);
    fadePanels();
  };

  // --- warm-up: every material and texture reaches the graphics card before the page switches over, a little at a time.
  // The card also draws the page: it is never handed more than it can finish between two images.
  resize();
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const inLots = async <Item>(items: Iterable<Item>, size: number, work: (lot: Item[]) => void) => {
    const rest = [...items];
    while (rest.length && !signal.aborted) {
      work(rest.splice(0, size));
      const done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      do await pause(); while (done && !signal.aborted && gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED);
      gl.deleteSync(done);
    }
  };

  type Part = (THREE.Mesh | THREE.Sprite) & { material: THREE.Material };
  const parts: Part[] = [];
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) parts.push(object as Part);
  });
  const maps = new Set(parts.flatMap(({ material }) => Object.values(material).filter((value) => value instanceof THREE.Texture)));
  // The screenshots come at their own pace.
  for (const texture of textures.flat()) maps.delete(texture);
  const uploads = inLots(maps, 1, ([texture]) => renderer.initTexture(texture));

  // Programs are compiled beside the page: only drawing with one would wait for it.
  const isClipped = ({ material }: Part) => Boolean(material.clippingPlanes?.length);
  const samples = [...new Map(parts.map((part) => [`${part.material.uuid} ${part.type}`, part])).values()];
  const compilations: Promise<unknown>[] = [];
  const compile = (children: Part[]) => {
    compilations.push(renderer.compileAsync(Object.assign(new THREE.Group(), { children }), camera, scene));
  };
  await inLots(samples.filter((part) => !isClipped(part)), 4, compile);
  options.onProgress(0.82);
  if (signal.aborted) return;
  // three compiles for as many clipping planes as were last in use: none so far. An empty image with one plane changes that.
  renderer.clippingPlanes = [aboveFloor];
  renderer.render(new THREE.Scene(), camera);
  renderer.clippingPlanes = [];
  await inLots(samples.filter(isClipped), 4, compile);
  await Promise.all([uploads, ...compilations]);
  let warmth = 0.88;
  options.onProgress(warmth);
  if (signal.aborted) return;

  // The first image drawn with a program takes the longest: one program at a time, with all the parts that use it.
  const programOf = ({ material }: Part) => (renderer.properties.get(material) as { currentProgram?: object }).currentProgram;
  const isShown = (object: THREE.Object3D | null): boolean => !object || (object.visible && isShown(object.parent));
  const layers = parts.map((part) => part.layers.mask);
  const drawOnly = (shown: (part: Part) => boolean) => {
    parts.forEach((part, index) => { part.layers.mask = shown(part) ? layers[index] : 0; });
    draw();
  };
  const drawn = new Set<object | undefined>();
  // The car, the figure and the screens, then the colour transition, then the headlights.
  for (const stage of [1, 0.3, LAST_STAGE]) {
    position = stage;
    drawOnly(() => false);
    const programs = new Set(parts.filter(isShown).map(programOf).filter((program) => !drawn.has(program)));
    await inLots(programs, 1, ([program]) => {
      drawn.add(program);
      drawOnly((part) => programOf(part) === program);
    });
    if (signal.aborted) return;
    options.onProgress(warmth += 0.035);
  }
  parts.forEach((part, index) => { part.layers.mask = layers[index]; });

  position = targetPosition();
  await Promise.all([...textures.keys()].filter((project) => Math.abs(project + 1 - position) <= 1).map(loadScreens));
  if (signal.aborted) return;
  if (gl.isContextLost()) throw new Error("WebGL context lost");

  // The window may have changed since the warm-up began.
  resize();
  position = targetPosition();
  turnedAt = position;
  unseen = true;
  advance(0);
  options.onReady();
  // The screenshots of distant stages may come after the scene: when nothing moves, only this draws them.
  for (const project of textures.keys()) void loadScreens(project).then(() => { dirty = true; });

  // In a larger window, the browser chooses larger files for the page: the screens take them too.
  options.screens.forEach(({ desktop, mobile }, project) => [desktop, mobile].forEach((shot, index) => {
    const texture = textures[project][index];
    shot.image.addEventListener("load", () => {
      const shown = texture.image as HTMLImageElement | null;
      if (shown && shown.src !== shot.image.currentSrc) void loadPicture(shot, texture).then(() => { dirty = true; });
    }, { signal });
  }));
  window.addEventListener("resize", resize, { signal });
  reducedMotion.addEventListener("change", () => { dirty = true; }, { signal });
  const resizeObserver = new ResizeObserver(() => { measure(); dirty = true; });
  resizeObserver.observe(document.body);
  signal.addEventListener("abort", () => resizeObserver.disconnect(), { once: true });

  // --- loop: idle when nothing moves or the résumé covers the scene; the density follows what the device can do
  let previous = performance.now();
  /** The first images say nothing about the device: the page is still settling. */
  const measuredFrom = previous + 2000;
  let drawnAt = 0;
  const isCovered = () => {
    if (layout() === "band") return false;
    const { top, bottom } = cover.getBoundingClientRect();
    return top <= 0 && bottom >= canvas.clientHeight;
  };
  const isMoving = () =>
    dirty || activity === "moving" || grab !== null || Math.abs(spinSpeed) > 0.002 || position !== targetPosition()
    || (ignition > 0 && ignition < 1.2) || (Math.abs(yaw) > 0.001 && Math.abs(position - turnedAt) > 0.12);
  const frame = (now: number) => {
    frameId = requestAnimationFrame(frame);
    const elapsed = now - previous;
    previous = now;
    if (document.hidden || isCovered()) {
      unseen = true;
      return;
    }
    const moving = isMoving();
    // Hold the frame while reading the long résumé on a phone. Keep drags and resize events live.
    if (!moving && layout() === "band" && position === LAST_STAGE - 1
      && cover.getBoundingClientRect().top < canvas.clientHeight) return;
    // Idle movement alone needs no more than 30 images a second.
    if (!moving && (activity === "still" || now - drawnAt < 30)) return;
    const sinceDrawn = now - drawnAt;
    drawnAt = now;
    // Resizing clears the canvas: only right before drawing, or an empty image would flash.
    if (sharpness.settle(now, !moving)) resize();
    dirty = false;
    advance(clamp((moving ? elapsed : sinceDrawn) / 1000, 0, 0.05));
    sharpness.watch(moving && now > measuredFrom ? elapsed : 0);
  };
  frameId = requestAnimationFrame(frame);
}
