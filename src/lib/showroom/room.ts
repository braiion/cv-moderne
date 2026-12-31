import * as THREE from "three";
import { REFLECTION_GLSL } from "./reflection";
import { STUDIO } from "./studio";
import { RAD } from "./stages";

/** Share of the light that the floor sends back, right where an object touches it. */
const SHINE = 0.5;
/** Share of the headlights that the floor shows. */
const LIT = 0.54;

const VERTEX = `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const FRAGMENT = `
varying vec3 vWorld;
uniform vec3 uFrom, uTo;
uniform float uRadius, uHeadlights;
uniform mat4 uCarInverse;
#ifdef FLOOR
uniform sampler2D uSoft;
uniform vec2 uPicture;
uniform float uRows;
${REFLECTION_GLSL}
#endif

${STUDIO}
float beam(vec2 p, float x) {
  float ahead = p.y - 2.05;
  float side = (p.x - x - ahead * .05 * sign(x)) / (.22 + ahead * .26);
  return ahead < 0. ? 0. : exp(-side * side) * exp(-ahead * .17) * smoothstep(0., 1.1, ahead);
}

void main() {
  float edge = uRadius - length(vWorld);
  vec3 color = mix(uFrom, uTo, smoothstep(-.04, .04, edge));
  color *= mix(1.04, .9, smoothstep(3., 24., length(vWorld.xz)));
  color += vec3(.35) * exp(-edge * edge * 9.) * step(.05, uRadius) * step(uRadius, 39.);
  gl_FragColor = sRGBTransferOETF(vec4(color, 1.));
  if (uStudio > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, soundstage(vWorld), uStudio);
  #ifdef FLOOR
    // Light and reflection are laid over the encoded colour. The light comes on top: it is the surface that it falls on.
    vec2 p = (uCarInverse * vec4(vWorld, 1.)).xz;
    vec3 lit = color + uHeadlights * vec3(1., .93, .8) * 1.15 * (beam(p, .56) + beam(p, -.56));
    vec3 light = (min(sRGBTransferOETF(vec4(lit, 1.)).rgb, 1.) - sRGBTransferOETF(vec4(color, 1.)).rgb) * ${LIT};

    vec2 uv = vec2(1. - gl_FragCoord.x / uPicture.x, gl_FragCoord.y / uPicture.y);
    vec4 sharp = texture2D(uSharp, uv);
    float height = softHeightAt(uv);
    float blurred = max(1. - sharp.a, smoothstep(.4, 1.2, spread(height) * uRows));
    vec4 reflection = mix(sharp * fade(height), texture2D(uSoft, uv), blurred) * mix(${SHINE}, .17, uStudio);
    gl_FragColor.rgb = gl_FragColor.rgb * (1. - reflection.a) + reflection.rgb + light;
  #endif
  // Hides the steps of these very soft gradients.
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
}`;

/**
 * A dome and a floor of the same colour. The next colour floods in from under the car.
 * They are drawn after the rest, where nothing hides them: first the dome, down to just below the horizon, then the floor.
 * The floor leaves no depth, which would cut the glow of the headlights along a straight line.
 */
export function createRoom(carInverse: THREE.IUniform<THREE.Matrix4>, reflection: Record<string, THREE.IUniform>) {
  const uniforms = {
    uStudio: { value: 0 },
    uFrom: { value: new THREE.Color() },
    uTo: { value: new THREE.Color() },
    uRadius: { value: 0 },
    uHeadlights: { value: 0 },
    uCarInverse: carInverse,
  };
  const shared = { vertexShader: VERTEX, fragmentShader: FRAGMENT, toneMapped: false };
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(39.9, 64),
    new THREE.ShaderMaterial({ ...shared, uniforms: { ...uniforms, ...reflection }, defines: { FLOOR: "" }, depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = 2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 48, 16, 0, 2 * Math.PI, 0, Math.PI / 2 + 0.02), new THREE.ShaderMaterial({ ...shared, uniforms, side: THREE.BackSide }));
  dome.renderOrder = 1;
  const group = new THREE.Group();
  group.add(floor, dome);
  return { group, uniforms };
}

/** Studio light boxes, baked into an environment map: they draw the highlights on the bodywork. */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer) {
  const studio = new THREE.Scene();
  const flat = (level: number, side: THREE.Side) => new THREE.MeshBasicMaterial({ color: new THREE.Color(level, level, level), side });
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), flat(0.2, THREE.BackSide)));

  const lightBox = (level: number, width: number, height: number, x: number, y: number, z: number) => {
    const box = new THREE.Mesh(new THREE.PlaneGeometry(width, height), flat(level, THREE.DoubleSide));
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    studio.add(box);
  };
  lightBox(7, 3.2, 14, 0, 9, 0);
  for (let index = 0; index < 6; index++) {
    const angle = (index * 60 + 24) * RAD;
    lightBox(12, 8.6, 0.8, Math.sin(angle) * 10, 3.1, Math.cos(angle) * 10);
  }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(19, 32), flat(0.1, THREE.FrontSide));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.2;
  studio.add(ground);

  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(studio, 0.015);
  generator.dispose();
  disposeTree(studio);
  return texture;
}

/** Frees the GPU memory held by an object and its children. Shared resources may be disposed more than once. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh || object instanceof THREE.Sprite)) return;
    object.geometry.dispose();
    const materials: THREE.Material[] = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
}
