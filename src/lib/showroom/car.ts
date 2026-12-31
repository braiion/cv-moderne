import * as THREE from "three";
import { REFLECTED } from "./reflection";
import { SHADE_ON_CAR } from "./shade";
import { clamp, smooth } from "./stages";

/** Half the length swept by the light gate that repaints the car. */
const SWEEP = 2.75;
/** Outer and inner headlights, left to right. */
const HEADLIGHTS = [{ x: -0.6, size: 1.5 }, { x: -0.42, size: 1.1 }, { x: 0.42, size: 1.1 }, { x: 0.6, size: 1.5 }];
/** Metres between a headlight and its halo, towards the visitor: right on the lamp, the front of the car would cut the halo along a hard line. */
const HALO_AHEAD = 0.6;

function canvasTexture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) draw(context);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Where the relief of a normal map is finer than a pixel, the surface gets rougher instead of sparkling. */
const smoothRelief: THREE.Material["onBeforeCompile"] = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  #ifdef USE_NORMALMAP_TANGENTSPACE
    roughnessFactor = pow(min(1., pow(roughnessFactor, 4.) + max(0., 2. / clamp(length(mapN), .3, 1.) - 2.06)), .25);
  #endif`);
};

/**
 * The seams between the panels only exist in the smoothed normals of strips a few millimetres wide. Where such a strip is
 * thinner than a pixel, the seam would break up into dots: the plain surface takes over, a little darker.
 */
const FINE_FOLDS = `#include <normal_fragment_begin>
  vec3 plain = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  float fold = smoothstep(.1, .45, length(fwidth(vNormal)));
  normal = nonPerturbedNormal = normalize(mix(normal, plain, fold));
  diffuseColor.rgb *= 1. - .55 * fold;`;

/** Soft contact shadow. Uses canvas shadows, because Safari does not support the canvas `filter` property by default. */
const shadowTexture = () => canvasTexture(340, 600, (context) => {
  // The shapes are drawn outside the canvas; only their blurred shadows land on it.
  const offscreen = 2000;
  context.shadowOffsetX = offscreen;
  context.shadowColor = "rgba(0,0,0,.8)";
  context.shadowBlur = 32;
  context.beginPath();
  context.roundRect(88 - offscreen, 88, 164, 424, 34);
  context.fill();
  context.shadowColor = "rgba(0,0,0,.95)";
  context.shadowBlur = 12;
  for (const [x, y] of [[84, 128], [230, 128], [84, 392], [230, 392]]) context.fillRect(x - offscreen, y, 26, 66);
});

const glowTexture = () => canvasTexture(128, 128, (context) => {
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.12, "rgba(255,255,255,.75)");
  gradient.addColorStop(0.35, "rgba(255,255,255,.18)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
});

/** Replaces the downloaded materials, wires the paint shader and prepares the shadow and the headlights. */
export function createCar(model: THREE.Group, carInverse: THREE.IUniform<THREE.Matrix4>, shade: Record<string, THREE.IUniform>) {
  const group = new THREE.Group();
  group.add(model);

  const paint = {
    uPaintFrom: { value: new THREE.Color() },
    uPaintTo: { value: new THREE.Color() },
    uFront: { value: -99 },
    uGlow: { value: 0 },
    uCarInverse: carInverse,
  };
  const bodywork = new THREE.MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.025, envMapIntensity: 1.05 });
  bodywork.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paint, shade);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uCarInverse; varying float vCarZ;" + SHADE_ON_CAR.vertex)
      .replace("#include <project_vertex>", "#include <project_vertex>\nvCarZ = (uCarInverse * modelMatrix * vec4(transformed, 1.)).z;" + SHADE_ON_CAR.place);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uPaintFrom, uPaintTo; uniform float uFront, uGlow; varying float vCarZ;" + SHADE_ON_CAR.fragment)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = mix(uPaintFrom, uPaintTo, 1. - smoothstep(-.02, .02, vCarZ - uFront));")
      .replace("#include <normal_fragment_begin>", FINE_FOLDS)
      .replace("#include <opaque_fragment>", SHADE_ON_CAR.light + "float fromGate = (vCarZ - uFront) / .1; outgoingLight += vec3(uGlow * exp(-fromGate * fromGate));\n#include <opaque_fragment>");
  };
  const reflector = new THREE.MeshStandardMaterial({ color: "#d9dcdf", roughness: 0.2, metalness: 1, emissive: "#fff1d6", emissiveIntensity: 0 });
  // Image of the high windows in the tinted side glass, in reflection space.
  const windowLight = { value: 0 };
  const glass = new THREE.MeshPhysicalMaterial({ color: "#050607", roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.2 });
  glass.onBeforeCompile = (shader) => {
    shader.uniforms.uWindowLight = windowLight;
    shader.fragmentShader = "uniform float uWindowLight;\n" + shader.fragmentShader.replace("#include <opaque_fragment>", `
      vec3 r = reflect(-normalize(vViewPosition),normal) * mat3(viewMatrix);
      vec2 uv = vec2(r.z, r.y) / max(.1,r.x);
      float rim = smoothstep(.02,.15,uv.y)*(1.-smoothstep(.72,.79,uv.y));
      float grid = smoothstep(.02,.09,abs(fract(uv.x*6.)-.5))*smoothstep(.02,.09,abs(fract(uv.y*5.)-.5));
      outgoingLight += vec3(.24,.125,.055) * (grid*.75+.25) * rim * uWindowLight;
      #include <opaque_fragment>
    `);
  };
  const materials: Record<string, THREE.Material> = {
    M3_PAINT: bodywork,
    M3_PLASTIC: new THREE.MeshStandardMaterial({ color: "#0c0c0d", roughness: 0.55 }),
    M3_CHROME: new THREE.MeshStandardMaterial({ color: "#b9bcc0", roughness: 0.16, metalness: 1 }),
    M3_WINDOWS: glass,
    M3_BLACKOUT: new THREE.MeshStandardMaterial({ color: "#030303", roughness: 1 }),
    M3_SIDE_MIRROR: new THREE.MeshStandardMaterial({ color: "#dfe3e6", roughness: 0.05, metalness: 1 }),
    M3_HEADLIGHT_REFLECTOR: reflector,
  };

  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const original = object.material as THREE.MeshStandardMaterial;
    const replacement = Object.keys(materials).find((name) => original.name.endsWith(name));
    if (replacement) {
      object.material = materials[replacement];
    } else if (original.name.endsWith("RIM")) {
      // Silver paint: a bare metal would only mirror the dark floor of the studio. The shade between the spokes is in the file.
      original.color.setScalar(1.3);
      original.metalness = 0.75;
      original.roughness = 0.9;
      original.envMapIntensity = 1.25;
      original.onBeforeCompile = smoothRelief;
    } else if (original.name === "Brake_Disc") {
      original.color.setScalar(0.4);
    } else if (original.name.includes("LENS")) {
      original.transparent = true;
      original.depthWrite = false;
      original.metalness = 0;
    } else if (original.name.includes("TAILLIGHT")) {
      original.color.set("#5a0a08");
      original.emissive.set("#ff1408");
      original.emissiveIntensity = 0.5;
    }
  });

  // Seen from the floor, hair cracks run between the sills and the chassis: they would sparkle in the reflection.
  const underside = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.06, 1.9), materials.M3_BLACKOUT);
  underside.position.y = 0.18;
  underside.layers.set(REFLECTED);
  group.add(underside);

  // The light gate that sweeps over the car while the paint changes.
  const gate = new THREE.Group();
  const neon = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false });
  for (const [width, height, x, y] of [[2.5, 0.045, 0, 1.72], [0.045, 1.72, -1.25, 0.86], [0.045, 1.72, 1.25, 0.86]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.045), neon);
    bar.position.set(x, y, 0);
    gate.add(bar);
  }
  group.add(gate);

  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  shadow.renderOrder = -4;
  group.add(shadow);

  const glow = glowTexture();
  const flares = HEADLIGHTS.map(({ x, size }) => {
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: "#fff0d2", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
    }));
    flare.renderOrder = 5;
    group.add(flare);
    return { flare, size, lamp: new THREE.Vector3(x, 0.6, 2.12) };
  });
  const toEye = new THREE.Vector3();

  return {
    group,
    windowLight,
    /** Parts that must not appear in the floor reflection. */
    unreflected: new Set<THREE.Object3D>([shadow, ...flares.map(({ flare }) => flare)]),
    setPaint(from: string, to: string, progress: number) {
      paint.uPaintFrom.value.set(from);
      paint.uPaintTo.value.set(to);
      const z = -SWEEP + 2 * SWEEP * progress;
      const active = clamp(Math.min(progress, 1 - progress) * 14);
      paint.uFront.value = progress >= 1 ? 99 : progress <= 0 ? -99 : z;
      paint.uGlow.value = active * 2.2;
      gate.position.z = z;
      gate.visible = active > 0.01;
      neon.opacity = active;
    },
    setShadow(opacity: number) {
      shadowMaterial.opacity = opacity;
    },
    /** `eye` is the place of the camera in the scene: a halo keeps its size on screen, and fades as its headlight looks away. */
    setHeadlights(level: number, eye: THREE.Vector3) {
      reflector.emissiveIntensity = level * 6;
      for (const { flare, size, lamp } of flares) {
        const distance = group.worldToLocal(toEye.copy(eye)).sub(lamp).length();
        toEye.divideScalar(distance);
        flare.position.copy(lamp).addScaledVector(toEye, HALO_AHEAD);
        flare.scale.setScalar(size * (0.2 + level * 0.8) * (1 - HALO_AHEAD / distance));
        flare.material.opacity = level * 0.85 * smooth(clamp(toEye.z / 0.55));
        flare.visible = flare.material.opacity > 0.01;
      }
    },
  };
}
