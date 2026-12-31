import * as THREE from "three";
import { createMotion, type MotionInput, type MotionStage } from "./avatar-motion";
import type { Place } from "./framing";
import { createShade, markCloth, SHADE_ON_CLOTHES } from "./shade";
import { clamp, LAST_STAGE, lerp, MIRRORED_STAGES, smooth } from "./stages";

/** Pose and gaze of each stage; the smile comes with the pose. The places are in framing.ts. */
const FIGURE: readonly Omit<MotionStage, "azimuth" | "spot">[] = [
  { pose: "adosse", look: "visitor", lean: 2 },
  { pose: "bonneoccaz", look: "visitor", lean: 3 },
  { pose: "revguessr", look: "visitor", lean: 18 },
  // The car stands behind the figure: a small share of the way is enough to look over the shoulder.
  { pose: "paddock", look: "car", glance: 0.3 },
  { pose: "normandie", look: "visitor", lean: 3 },
  { pose: "contact", look: "visitor", lean: 4 },
];
/** Room for an outstretched arm around the resting pose, in metres, so that the figure is never culled while it moves. */
const REACH = 0.8;
/** How far the eyes turn on their own, in radians: sideways, then up and down. */
const EYE_TURN = [0.32, 0.18] as const;

function shadowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 62);
    gradient.addColorStop(0, "rgba(0,0,0,.85)");
    gradient.addColorStop(0.45, "rgba(0,0,0,.38)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
}

/**
 * Light that only the figure receives; the car never sees it. A soft one stands by the visitor, at eye level: it opens
 * the hollows of the eyes and leaves the clothes alone. On the black stage, a back light also draws the outline, so that
 * dark clothes stay readable.
 * It sees the head partly as one smooth volume around its bone, so that the nose and the ears catch no bright line.
 */
const OWN_LIGHT = `#include <emissivemap_fragment>
{
  vec3 toEye = normalize(vViewPosition);
  // Place in the room, the reflection brought back above the floor, then in metres from the bone of the head.
  vec3 place = cameraPosition - vViewPosition * mat3(viewMatrix);
  vec3 upright = vec3(1., sign(place.y), 1.);
  vec3 spot = (uToHead * vec4(place * upright, 1.)).xyz;
  float head = uSkin * smoothstep(-.02, .03, spot.y + .6 * spot.z) * (1. - smoothstep(.2, .24, length(spot.xz)));
  vec3 volume = normalize(mat3(viewMatrix) * (vec3(spot.x, max(.001, spot.y - .15), spot.z - .02) * mat3(uToHead) * upright));
  normal = normalize(mix(normal, volume, head * .2));
  // Only the eyes are glossy. Their fine relief would crackle in the light: they keep the plain surface and one glint.
  float iris = head * (1. - smoothstep(.2, .5, roughnessFactor));
  normal = normalize(mix(normal, nonPerturbedNormal, iris));
  roughnessFactor = mix(roughnessFactor, .9, iris);
  vec2 eye = spot.x > 0. ? uEyes[0] : uEyes[1];
  vec2 lid = (spot.xy - eye) * vec2(70., 120.);
  float socket = head * step(.05, spot.z) * exp(-dot(lid, lid)) * (1. - iris);
  // The glint sits at the edge of the pupil, on the same side of both eyes, and is about four millimetres wide.
  // Where that is less than a pixel it spreads and fades, so as not to flicker.
  vec2 aside = spot.xy - eye - vec2(-.0056, .0056);
  float size = max(.0021, length(fwidth(spot.xy)));
  float glint = iris * exp(-pow(dot(aside, aside) / (size * size), 2.)) * pow(.0021 / size, 2.);

  // Where a sleeve is stretched, the smooth normals lag behind the cloth: the true surface has the last word.
  vec3 surface = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
  float outline = pow(1. - clamp(max(dot(normal, toEye), dot(surface, toEye)), 0., 1.), 3.);
  // On the head, only the edge of the whole volume counts, never a crease inside the face.
  float edge = max(0., 1. - abs(dot(nonPerturbedNormal, toEye))) * pow(max(0., 1. - abs(dot(volume, toEye))), 4.);
  outline = mix(outline, edge * .9, head);
  float behind = clamp(dot(mix(normal, volume, head), normalize(vec3(uSide, .75, -.35))) + .25, 0., 1.);
  float front = clamp(dot(normalize(mix(normal, volume, head * .35)), normalize(vec3(-uSide * .15, -.1, 1.))) * .85 + .15, 0., 1.);
  // Clothes only catch it from the chest up. The hands always do, or they would turn darker than the face.
  float lit = max(smoothstep(1.15, 1.6, abs(place.y)), uSkin * smoothstep(.3, .45, length(spot)));
  front = front * lit + socket * .4 + iris * .3;
  totalEmissiveRadiance += vec3(1., .95, .88) * outline * behind * uNight * .8
    + diffuseColor.rgb * (uNight * .066 + vec3(1., .96, .91) * front * uFill * mix(uCloth, 1., uSkin))
    + glint * 1.6;
  float rim = clamp(dot(normalize(vec3(.85,.58,-.52)),mix(normal,volume,head*.7)),0.,1.);
  totalEmissiveRadiance += uStudio * (rim*rim*.76 + outline*behind*.8);
}`;
/** Strength of the light at eye level: in the studio, then on the black stage. */
const FILL = [0.62, 0.74] as const;
/** Materials that receive all of it: the head and the hands. The clothes only get some on the black stage. */
const SKIN = /^(Peau|Ongles|Oeil|Sourcils|Cheveux)/;
/** Materials that the hands shade. The hem of the first one also shades the second one. */
const CLOTHES = ["sweat", "pantalon"];

/** The eyes sit on two pivots tied to the head. They meet the visitor when the neck stops a little short. */
function createGaze(model: THREE.Object3D) {
  const eyes = ["oeilL", "oeilR"].flatMap((name) => {
    const pivot = model.getObjectByName(name);
    return pivot?.parent ? [{ pivot, head: pivot.parent, rest: pivot.quaternion.clone() }] : [];
  });
  const inverse = new THREE.Quaternion();
  const direction = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const angles = new THREE.Euler(0, 0, 0, "YXZ");
  return (visitor: THREE.Vector3, follows: boolean) => {
    for (const { pivot, head, rest } of eyes) {
      head.updateWorldMatrix(true, false);
      head.worldToLocal(direction.copy(visitor)).sub(pivot.position).applyQuaternion(inverse.copy(rest).invert());
      const yaw = Math.atan2(direction.x, direction.z);
      const pitch = -Math.atan2(direction.y, Math.hypot(direction.x, direction.z));
      // Far to the side, the eyes give up and look straight ahead.
      const share = follows ? 1 - smooth(clamp((Math.abs(yaw) - 0.6) / 0.5)) : 0;
      angles.set(clamp(pitch, -EYE_TURN[1], EYE_TURN[1]) * share, clamp(yaw, -EYE_TURN[0], EYE_TURN[0]) * share, 0);
      pivot.quaternion.copy(rest).multiply(turn.setFromEuler(angles));
    }
  };
}

/** Room kept around the figure, in metres: hair, soles and hands go a little further than the bones. */
const HEIGHT = 1.95;
const HAND = 0.13;
const SHOULDERS = 0.36;
/** Room the greeting takes on each side while the arm swings up. It is kept for the whole stage, so that the picture stays still. */
const GREETING = { left: 0.63, right: 0.87 } as const;

export function createAvatar(model: THREE.Object3D, clips: readonly THREE.AnimationClip[], aboveFloor: THREE.Plane) {
  const group = new THREE.Group();
  const shade = createShade(model);
  const uniforms = {
    ...shade.uniforms,
    uStudio: { value: new THREE.Color() },
    uNight: { value: 0 },
    uFill: { value: 0 },
    uCloth: { value: 0 },
    uSide: { value: 1 },
    uToHead: { value: new THREE.Matrix4() },
    /** Middle of the left eye, then of the right one, sideways and up from the bone of the head. */
    uEyes: { value: ["oeilL", "oeilR"].map((name, side) => {
      const pivot = model.getObjectByName(name);
      return pivot ? new THREE.Vector2(pivot.position.x, pivot.position.y) : new THREE.Vector2(side ? -0.0467 : 0.0467, 0.114);
    }) },
  };
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85), shadowMaterial);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  shadow.renderOrder = -4;
  // The figure still stands as it was modelled: the height of the clothes is read now.
  model.updateMatrixWorld(true);
  model.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const material = object.material as THREE.MeshStandardMaterial;
    const worn = CLOTHES.findIndex((name) => material.name.startsWith(name)) + 1;
    if (worn && object instanceof THREE.SkinnedMesh) markCloth(object);
    for (const map of [material.map, material.normalMap]) if (map) map.anisotropy = 8;
    material.clippingPlanes = [aboveFloor];
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms, { uSkin: { value: SKIN.test(material.name) ? 1 : 0 }, uWorn: { value: worn } });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${SHADE_ON_CLOTHES.vertex}`)
        .replace("#include <project_vertex>", `#include <project_vertex>\n${SHADE_ON_CLOTHES.place}`);
      shader.fragmentShader = `uniform vec3 uStudio; uniform float uNight, uFill, uCloth, uSide, uSkin;\nuniform mat4 uToHead;\nuniform vec2 uEyes[2];\n${shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${SHADE_ON_CLOTHES.fragment}`)
        .replace("#include <emissivemap_fragment>", OWN_LIGHT)
        .replace("#include <opaque_fragment>", `${SHADE_ON_CLOTHES.light}\n#include <opaque_fragment>`)}`;
    };
    material.customProgramCacheKey = () => "avatar";
  });
  model.updateMatrixWorld(true);
  model.traverse((object) => {
    if (!(object instanceof THREE.SkinnedMesh)) return;
    object.computeBoundingSphere();
    object.boundingSphere.radius += REACH;
  });
  group.add(model, shadow);
  // Under each shoe, a small shadow that fades as the foot leaves the floor.
  const steps = ["L", "R"].flatMap((side) => {
    const [heel, toes] = [model.getObjectByName(`pied${side}`), model.getObjectByName(`orteils${side}`)];
    if (!heel || !toes) return [];
    const material = new THREE.MeshBasicMaterial({ map: shadowMaterial.map, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.5).rotateX(-Math.PI / 2), material);
    mesh.renderOrder = -3;
    group.add(mesh);
    return [{ heel, toes, mesh, material, rest: [heel, toes].map((bone) => bone.getWorldPosition(new THREE.Vector3()).y) }];
  });
  const [heelAt, toesAt] = [new THREE.Vector3(), new THREE.Vector3()];
  const placeSteps = (strength: number) => {
    for (const { heel, toes, mesh, material, rest } of steps) {
      group.worldToLocal(heelAt.setFromMatrixPosition(heel.matrixWorld));
      group.worldToLocal(toesAt.setFromMatrixPosition(toes.matrixWorld));
      const lifted = Math.max(0, Math.min(heelAt.y - rest[0], toesAt.y - rest[1]));
      mesh.position.set(lerp(heelAt.x, toesAt.x, 0.55), 0.006, lerp(heelAt.z, toesAt.z, 0.55));
      mesh.rotation.y = Math.atan2(toesAt.x - heelAt.x, toesAt.z - heelAt.z);
      material.opacity = strength * Math.exp(-lifted * 28);
    }
  };

  // The motion reads its destination again at every call. It is the same for every stage and moves with the scroll.
  const spot = { towards: 0, right: 0, turn: 0 };
  const stages: readonly MotionStage[] = FIGURE.map((figure) => ({ ...figure, azimuth: 0, spot }));
  const motion = createMotion(group, model, clips, () => stages);
  const aimEyes = createGaze(model);
  const head = model.getObjectByName("tete");
  const limbs = ["mainL", "mainR", "doigtsL", "doigtsR", "majeur3L", "majeur3R", "piedL", "piedR"]
    .flatMap((name) => model.getObjectByName(name) ?? []);
  const limb = new THREE.Vector3();
  /** Room taken on each side of the figure, seen from the camera. It opens at once and closes slowly, so that the camera does not sway with the arms. */
  const reach = { left: SHOULDERS, right: SHOULDERS };
  return {
    group,
    /** Contact shadows on the floor. */
    shadows: [shadow, ...steps.map(({ mesh }) => mesh)],
    /** What the car needs to know of the figure that leans on it. */
    shade: shade.uniforms,
    studio: uniforms.uStudio,
    height: HEIGHT,
    reach,
    /** Metres left between the figure and its destination. */
    lag: 0,
    /** Places and poses the figure; says whether the scene has to go on drawing. `greets`: the greeting plays in full view. */
    update(input: MotionInput, place: Place, greets: boolean) {
      const { position, eye, seconds } = input;
      Object.assign(spot, { towards: place.z, right: place.x, turn: place.yaw });
      const activity = motion.update(input);
      this.lag = Math.hypot(place.x - group.position.x, place.z - group.position.z);
      const stage = Math.round(position);
      group.updateMatrixWorld(true);
      shade.update();
      if (group.visible) aimEyes(motion.sightOf(eye), FIGURE[stage].look !== "car");
      if (head) uniforms.uToHead.value.copy(head.matrixWorld).invert();

      const distance = Math.hypot(eye.x - group.position.x, eye.z - group.position.z) || 1;
      const alongX = (eye.z - group.position.z) / distance;
      const alongZ = -(eye.x - group.position.x) / distance;
      let { left, right } = greets && stage === LAST_STAGE ? GREETING : { left: SHOULDERS, right: SHOULDERS };
      for (const bone of limbs) {
        limb.setFromMatrixPosition(bone.matrixWorld).sub(group.position);
        const aside = limb.x * alongX + limb.z * alongZ;
        left = Math.max(left, HAND - aside);
        right = Math.max(right, HAND + aside);
      }
      const closing = input.still || input.unseen ? 9 : activity === "moving" ? seconds * 0.5 : 0;
      reach.left = Math.max(left, reach.left - closing);
      reach.right = Math.max(right, reach.right - closing);

      shadowMaterial.opacity = smooth(motion.lift) * 0.8;
      placeSteps(smooth(motion.lift) * 0.85);
      uniforms.uNight.value = clamp(position - LAST_STAGE + 1);
      uniforms.uFill.value = lerp(FILL[0], FILL[1], uniforms.uNight.value);
      uniforms.uCloth.value = uniforms.uNight.value * 0.6;
      // The back light stands on the side away from the text, the other one towards the middle.
      uniforms.uSide.value = MIRRORED_STAGES.has(stage) ? -1 : 1;
      return activity;
    },
  };
}
