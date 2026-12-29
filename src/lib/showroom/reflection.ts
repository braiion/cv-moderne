import * as THREE from "three";
import { clamp } from "./stages";

/** Objects on this layer are seen by the mirrored camera. */
export const REFLECTED = 1;
/** Size of the mirrored picture next to the real one. */
const SHARP_SCALE = 0.5;
/** Rows of the blurred picture: a quarter of the real one, and no more than this. */
const SOFT_ROWS = 480;
/** Taps on each side of the middle, one and a half texels apart. */
const TAPS = 10;

/**
 * What the floor does to the mirrored world, for a point of it at a given height in metres.
 * A slightly rough floor scatters light: the further a point is from the floor, the wider and the fainter it gets.
 */
export const REFLECTION_GLSL = `
uniform sampler2D uSharp, uDepth;
uniform vec4 uHeightRow, uScaleRow;
uniform float uEyeHeight;
float heightAt(vec2 uv) {
  vec4 clip = vec4(vec3(uv, texture2D(uDepth, uv).r) * 2. - 1., 1.);
  return max(0., dot(uHeightRow, clip) / dot(uScaleRow, clip));
}
/** The same without the steps of the depth picture along the outlines. */
float softHeightAt(vec2 uv) {
  vec2 texel = 1. / vec2(textureSize(uDepth, 0));
  vec2 near = texel * vec2(1., -1.);
  return (heightAt(uv) * 2. + heightAt(uv + texel) + heightAt(uv - texel) + heightAt(uv + near) + heightAt(uv - near)) / 6.;
}
float fade(float height) { return exp(-height * (1.25 + .17 * height)); }
/** Width of the blur, as a share of the height of the picture. */
float spread(float height) { return .024 * height / (height + uEyeHeight); }`;

/** Covers the picture up to the horizon: there is no floor above it. */
const VERTEX = `
varying vec2 vUv;
uniform float uHorizon;
void main() { vUv = vec2(uv.x, uv.y * uHorizon); gl_Position = vec4(vUv * 2. - 1., 0., 1.); }`;

/**
 * Every tap is spread by its own height, so that what is close to the floor stays clean next to what is far from it.
 * The first pass goes across, the second one down. The latter reads the height back from how faint the first one left the
 * tap, and goes further: at a grazing angle, reflections stretch towards the viewer.
 */
const BLUR = `
varying vec2 vUv;
uniform vec2 uStep;
uniform float uRows;
uniform bool uDown;
${REFLECTION_GLSL}
void main() {
  vec4 sum = vec4(0.);
  float total = 0.;
  for (int tap = -${TAPS}; tap <= ${TAPS}; tap++) {
    vec2 uv = vUv + uStep * float(tap);
    vec4 color = texture2D(uSharp, uv);
    float height;
    if (uDown) {
      height = (sqrt(1.5625 - .68 * log(max(color.a, .004))) - 1.25) / .34;
    } else {
      height = heightAt(uv);
      color *= fade(height);
    }
    float width = max(.75, spread(height) * uRows * (uDown ? 1.5 : 1.));
    float offset = float(tap) * 1.5 / width;
    float weight = exp(-.5 * offset * offset) / width;
    sum += color * weight;
    total += weight;
  }
  gl_FragColor = sum / total;
}`;

/**
 * Mirrors the world in the floor: a camera below the floor looks at the same objects, once per image, in a small picture
 * that is then blurred. The floor of the room reads it. Runs before every image of the scene, whoever asks for it.
 */
export function createReflection(scene: THREE.Scene, world: THREE.Object3D, unreflected: ReadonlySet<THREE.Object3D>) {
  world.traverse((object) => { if (!unreflected.has(object)) object.layers.enable(REFLECTED); });
  for (const child of scene.children) if (child instanceof THREE.Light) child.layers.enable(REFLECTED);

  const camera = new THREE.PerspectiveCamera();
  camera.layers.set(REFLECTED);
  camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
  const upsideDown = new THREE.Matrix4().makeScale(1, -1, 1);
  /** Without it, the mirrored camera would be left-handed and see the objects inside out: its picture is flipped sideways. */
  const sideways = new THREE.Matrix4().makeScale(-1, 1, 1);

  const flat = new THREE.Camera();
  // Drawn exactly as on screen, encoded colours included: three then reuses the materials compiled for the screen
  // instead of compiling each of them a second time. That is what it does for headsets, hence the flag.
  const sharp = new THREE.WebGLRenderTarget(1, 1, {
    samples: 4, depthTexture: new THREE.DepthTexture(1, 1), colorSpace: THREE.SRGBColorSpace, internalFormat: "RGBA8",
  });
  Object.assign(sharp, { isXRRenderTarget: true });
  const half = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const soft = half.clone();

  const mirror = {
    uSharp: { value: sharp.texture },
    uDepth: { value: sharp.depthTexture },
    uSoft: { value: soft.texture },
    /** Turn a place in the mirrored picture and its depth into a height above the floor. */
    uHeightRow: { value: new THREE.Vector4() },
    uScaleRow: { value: new THREE.Vector4() },
    uEyeHeight: { value: 1 },
    uRows: { value: 1 },
    uPicture: { value: new THREE.Vector2() },
    uHorizon: { value: 1 },
  };
  const blur = (source: THREE.Texture, isDown: boolean) => {
    const uniforms = { ...mirror, uSharp: { value: source }, uStep: { value: new THREE.Vector2() }, uDown: { value: isDown } };
    const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: BLUR, depthTest: false, depthWrite: false, toneMapped: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    return { quad, step: uniforms.uStep.value };
  };
  const across = blur(sharp.texture, false);
  const down = blur(half.texture, true);

  const size = mirror.uPicture.value;
  const pixels = new THREE.Matrix4();
  const horizon = new THREE.Vector4();
  scene.onBeforeRender = (renderer, _scene, viewer) => {
    if (viewer === camera || !(viewer instanceof THREE.PerspectiveCamera)) return;
    renderer.getDrawingBufferSize(size);
    const rows = Math.min(SOFT_ROWS, Math.ceil(size.y / 4));
    const columns = Math.max(1, Math.round((rows * size.x) / size.y));
    sharp.setSize(Math.ceil(size.x * SHARP_SCALE), Math.ceil(size.y * SHARP_SCALE));
    half.setSize(columns, rows);
    soft.setSize(columns, rows);
    mirror.uRows.value = rows;
    across.step.set(1.5 / columns, 0);
    down.step.set(0, 1.5 / rows);

    camera.matrixWorld.multiplyMatrices(upsideDown, viewer.matrixWorld).multiply(sideways);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.projectionMatrix.multiplyMatrices(sideways, viewer.projectionMatrix).multiply(sideways);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const { elements } = pixels.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    mirror.uHeightRow.value.set(elements[1], elements[5], elements[9], elements[13]);
    mirror.uScaleRow.value.set(elements[3], elements[7], elements[11], elements[15]);
    const eye = viewer.matrixWorld.elements;
    mirror.uEyeHeight.value = Math.max(0.1, eye[13]);
    horizon.set(-eye[8], 0, -eye[10], 0).applyMatrix4(viewer.matrixWorldInverse).applyMatrix4(viewer.projectionMatrix);
    mirror.uHorizon.value = clamp(horizon.y / horizon.w / 2 + 0.52);

    const screen = renderer.getRenderTarget();
    const updatesWorld = scene.matrixWorldAutoUpdate;
    scene.matrixWorldAutoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(sharp);
    renderer.render(scene, camera);
    renderer.setRenderTarget(half);
    renderer.render(across.quad, flat);
    renderer.setRenderTarget(soft);
    renderer.render(down.quad, flat);
    renderer.setRenderTarget(screen);
    scene.matrixWorldAutoUpdate = updatesWorld;
  };

  return {
    uniforms: mirror,
    dispose() {
      for (const target of [sharp, half, soft]) target.dispose();
      for (const { quad } of [across, down]) {
        quad.geometry.dispose();
        quad.material.dispose();
      }
    },
  };
}
