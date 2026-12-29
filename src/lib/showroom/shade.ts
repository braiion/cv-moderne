import * as THREE from "three";

/**
 * Soft shade where things touch: the figure on the car, its hands on its clothes.
 * The figure is reduced to a few rounded segments that follow its bones. Each one hides a part of the light from the surfaces
 * around it, less and less with the distance: the shade comes and goes by itself as the figure leans, breathes and walks away.
 */
interface Part {
  from: string;
  to: string;
  /** Goes past the last bone, by a share of the way from this one. */
  past?: readonly [before: string, share: number];
  /** At both ends, in metres. */
  radius: readonly [number, number];
}

/** The hand that rests on the bonnet comes finger by finger, after its sleeve; the other one as a whole. */
const PARTS: readonly Part[] = [
  { from: "avantbrasR", to: "mainR", radius: [0.075, 0.052] },
  { from: "mainR", to: "index1R", radius: [0.03, 0.024] },
  { from: "mainR", to: "auriculaire1R", radius: [0.03, 0.02] },
  { from: "index1R", to: "index3R", past: ["index2R", 0.27], radius: [0.018, 0.0165] },
  { from: "majeur1R", to: "majeur3R", past: ["majeur2R", 0.29], radius: [0.018, 0.0155] },
  { from: "annulaire1R", to: "annulaire3R", past: ["annulaire2R", 0.37], radius: [0.017, 0.0145] },
  { from: "auriculaire1R", to: "auriculaire3R", past: ["auriculaire2R", 0.4], radius: [0.015, 0.012] },
  { from: "pouce1R", to: "pouce2R", past: ["pouce1R", 0.79], radius: [0.024, 0.017] },
  { from: "mainL", to: "majeur1L", radius: [0.035, 0.035] },
  { from: "majeur1L", to: "majeur3L", past: ["majeur2L", 0.29], radius: [0.034, 0.026] },
  { from: "avantbrasL", to: "mainL", radius: [0.075, 0.052] },
  { from: "bassin", to: "poitrine", radius: [0.18, 0.17] },
  { from: "cuisseR", to: "jambeR", radius: [0.12, 0.11] },
  { from: "cuisseL", to: "jambeL", radius: [0.12, 0.11] },
  { from: "jambeR", to: "piedR", radius: [0.1, 0.095] },
  { from: "jambeL", to: "piedL", radius: [0.1, 0.095] },
];
/** Places in the list above: right sleeve and hand, left hand and sleeve, body. */
const [RIGHT, LEFT_HAND, LEFT_SLEEVE, BODY] = [0, 8, 10, 11];

const SHARED = `
uniform vec4 uShadeFrom[${PARTS.length}], uShadeTo[${PARTS.length}];
/** Light that some of the parts leave to a surface. The shade spreads over \`reach\` radii, then fades to nothing. */
float openTo(int first, int end, float reach, vec3 place, vec3 upright) {
  float open = 1.;
  for (int i = first; i < end; i++) {
    vec3 away = place - uShadeFrom[i].xyz;
    vec3 along = uShadeTo[i].xyz - uShadeFrom[i].xyz;
    float share = clamp(dot(away, along) / dot(along, along), 0., 1.);
    vec3 gap = along * share - away;
    float distant = max(length(gap), 1e-4);
    float near = clamp((reach * mix(uShadeFrom[i].w, uShadeTo[i].w, share) / distant - .3) / .7, 0., 1.);
    open *= 1. - near * near * clamp((dot(gap, upright) / distant + .35) / 1.35, 0., 1.);
  }
  return open;
}`;

/** The varnish shows the hand instead of the lights that stand behind it: how much of a mirrored ray it stops. */
const MIRROR = `
float mirrorsHand(vec3 place, vec3 ray) {
  float hidden = 0.;
  for (int i = ${RIGHT}; i < ${LEFT_HAND}; i++) {
    vec3 along = uShadeTo[i].xyz - uShadeFrom[i].xyz;
    vec3 away = place - uShadeFrom[i].xyz;
    // Where the ray and the segment pass closest to each other.
    float slant = dot(along, ray);
    float size = dot(along, along);
    float share = clamp((dot(away, along) - dot(away, ray) * slant) / max(size - slant * slant, 1e-6), 0., 1.);
    float reach = max(0., dot(along * share - away, ray));
    share = clamp((dot(away, along) + reach * slant) / size, 0., 1.);
    float radius = mix(uShadeFrom[i].w, uShadeTo[i].w, share);
    float blur = .004 + reach * .1;
    hidden = max(hidden, 1. - smoothstep(radius - blur, radius + blur, distance(away + ray * reach, along * share)));
  }
  return hidden;
}`;

/** Shade of the figure on the paint of the car. Away from the figure, nothing is computed. */
export const SHADE_ON_CAR = {
  vertex: "varying vec3 vPlace;",
  place: "vPlace = (modelMatrix * vec4(transformed, 1.)).xyz;",
  fragment: `varying vec3 vPlace;\n${SHARED}\n${MIRROR}`,
  light: `
  float fromHand = distance(vPlace, uShadeTo[${RIGHT}].xyz);
  bool byHand = fromHand < .55;
  bool byBody = distance(vPlace.xz, uShadeFrom[${BODY}].xz) < .85;
  if (byHand || byBody) {
    vec3 upright = inverseTransformDirection(normal, viewMatrix);
    float open = 1.;
    // The body stays discreet: the eye goes to the hand.
    if (byBody) open = mix(1., openTo(${LEFT_SLEEVE}, ${PARTS.length}, 1.4, vPlace, upright), .65);
    if (byHand) {
      float strength = 1. - smoothstep(.4, .55, fromHand);
      open *= mix(1., openTo(${RIGHT}, ${LEFT_HAND}, 2.3, vPlace, upright), strength);
      // Only in the bonnet: in the doors, the body would hide the hand.
      strength *= smoothstep(.3, .6, upright.y);
      if (strength > 0.) {
        float hidden = mirrorsHand(vPlace, reflect(normalize(vPlace - cameraPosition), upright));
        outgoingLight = mix(outgoingLight, totalDiffuse + vec3(.05, .03, .02), hidden * .95 * strength);
      }
    }
    outgoingLight *= mix(vec3(.34, .29, .27), vec3(1.), open);
  }`,
};

/** Shade of the hands on the clothes, and of the hem of the sweatshirt on the trousers. */
export const SHADE_ON_CLOTHES = {
  /** Share of the arms in the pull on each point of the cloth, then its height when the figure stands still. */
  vertex: "attribute vec2 worn; varying vec2 vWorn;",
  place: "vWorn = worn;",
  fragment: `varying vec2 vWorn;\nuniform float uWorn;\n${SHARED}`,
  light: `
  if (uWorn > 0. && vWorn.x < 1.) {
    vec3 place = cameraPosition - vViewPosition * mat3(viewMatrix);
    vec3 upright = inverseTransformDirection(normal, viewMatrix);
    float open = 1.;
    if (distance(place, uShadeTo[${RIGHT}].xyz) < .5) open *= openTo(${RIGHT}, ${LEFT_HAND}, 1.4, place, upright);
    if (distance(place, uShadeTo[${LEFT_SLEEVE}].xyz) < .5) open *= openTo(${LEFT_HAND}, ${BODY}, 1.4, place, upright);
    open = mix(open, 1., vWorn.x);
    open *= 1. - .8 * step(1.5, uWorn) * smoothstep(.8, .905, vWorn.y);
    outgoingLight *= mix(vec3(.45, .42, .42), vec3(1.), open);
  }`,
};

/** Arms, hands and fingers: a sleeve does not shade itself. */
const ARM = /^(bras|avantbras|torsion|main|index|majeur|annulaire|auriculaire|pouce)/;

/** Tells the points of a garment apart: see SHADE_ON_CLOTHES. The matrices of the figure must be up to date. */
export function markCloth(mesh: THREE.SkinnedMesh) {
  const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
  const isArm = mesh.skeleton.bones.map(({ name }) => ARM.test(name));
  const worn = new Float32Array(position.count * 2);
  const place = new THREE.Vector3();
  for (let index = 0; index < position.count; index++) {
    for (let slot = 0; slot < 4; slot++) if (isArm[skinIndex.getComponent(index, slot)]) worn[index * 2] += skinWeight.getComponent(index, slot);
    worn[index * 2 + 1] = mesh.getVertexPosition(index, place).applyMatrix4(mesh.matrixWorld).y;
  }
  mesh.geometry.setAttribute("worn", new THREE.BufferAttribute(worn, 2));
}

export function createShade(model: THREE.Object3D) {
  const parts = PARTS.map(({ from, to, past, radius }) => ({
    bones: [from, to, past?.[0] ?? to].map((name) => model.getObjectByName(name)), share: past?.[1] ?? 0, radius,
  }));
  const uniforms = {
    uShadeFrom: { value: parts.map(({ radius }) => new THREE.Vector4(0, -9, 0, radius[0])) },
    uShadeTo: { value: parts.map(({ radius }) => new THREE.Vector4(0, -10, 0, radius[1])) },
  };
  const [start, end, before] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    uniforms,
    /** Once the figure has its pose. */
    update() {
      parts.forEach(({ bones: [from, to, last], share }, index) => {
        if (!from || !to || !last) return;
        start.setFromMatrixPosition(from.matrixWorld);
        end.setFromMatrixPosition(to.matrixWorld);
        end.addScaledVector(before.setFromMatrixPosition(last.matrixWorld).sub(end), -share);
        Object.assign(uniforms.uShadeFrom.value[index], { x: start.x, y: start.y, z: start.z });
        Object.assign(uniforms.uShadeTo.value[index], { x: end.x, y: end.y, z: end.z });
      });
    },
  };
}
