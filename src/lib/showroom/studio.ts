/**
 * The soundstage is traced from the real camera ray in the room shader.
 * Dimensions are in metres, with the origin at the front wing. No panorama,
 * extra render pass or texture download. All colours here are display RGB.
 */
export const STUDIO = `
uniform float uStudio;
float strip(float x, float halfWidth, float blur) {
  return 1. - smoothstep(halfWidth - blur, halfWidth + blur, abs(x));
}
float rail(float x, float period, float width, float blur) {
  return strip(mod(x + period * .5, period) - .5 * period, width, blur);
}
vec3 stageSpace(vec3 p) {
  return vec3(.5*p.x - .8660254*p.z, p.y, .8660254*p.x + .5*p.z);
}
vec3 soundstage(vec3 world) {
  vec3 ray = stageSpace(normalize(world - cameraPosition));
  vec3 eye = stageSpace(cameraPosition - vec3(1.017,0.,1.15));
  // Keep the eye on this side of the glass as the camera leaves for the next stage.
  eye.x = min(eye.x, .98);
  float back = (eye.z + 7.) / max(.05, -ray.z);
  float side = max(.01, 1.53 - eye.x) / max(.001, ray.x);
  float ground = eye.y / max(.001,-ray.y);
  float travel = min(ground,min(back,side));
  vec3 p = eye + ray * travel;
  vec3 gold = vec3(1.,.58,.22);
  vec3 tungsten = vec3(1.,.76,.46);
  vec3 result;
  if (travel == ground) {
    // Tall panes cast slanted bars of light on the matte concrete.
    float x = p.x;
    float z = p.z + .9*x;
    float seam = rail(x, 2.4,.006,.008) + rail(p.z,2.4,.006,.008);
    float lit = smoothstep(-4.,2.,x) * (1.-smoothstep(2.5,4.7,z));
    float bars = (1.-.86*rail(z,1.2,.19,.075)) * (1.-.65*rail(x+.15,2.3,.12,.1));
    float grain = fract(52.9829 * fract(dot(floor(p.xz*230.),vec2(.06711,.005837))));
    float shade = smoothstep(.5,1.45,length((p.xz-vec2(.4,-1.))*vec2(.65,1.15)));
    float pool = exp(-.38*dot(p.xz,p.xz));
    result = vec3(.11,.105,.11) + pool * vec3(.14,.11,.08)
      + tungsten * (.08 + .62 * bars) * lit * (.22+.78*shade);
    result *= 1. + .11*(grain-.5) - .24*seam;
  } else if (travel == side) {
    // Steel frames, crossbars and slightly diffused glass.
    float z = p.z + 6.6;
    float y = p.y - .54;
    float glass = smoothstep(0.,.04,y)*smoothstep(0.,.04,z)*(1.-smoothstep(6.,6.05,z));
    float frame = max(rail(z,1.5,.075,.025),rail(y,2.1,.055,.02));
    frame = max(frame,max(rail(z,.5,.022,.018),rail(y,.7,.021,.015)));
    float sky = .66 + .33*smoothstep(0.,2.8,y);
    result = vec3(.13,.095,.07) + glass * (1.-.91*frame) * vec3(1.,.84,.63) * sky;
  } else {
    // Black theatre curtains, columns and practical lamps in the distance.
    float fold = .5+.5*sin(p.x*11.+sin(p.x*4.));
    float post = rail(p.x-.4,2.8,.12,.035);
    result = mix(vec3(.054,.065,.085),vec3(.18,.125,.095),smoothstep(-6.,2.,p.x));
    result *= (.7+.36*fold)*(1.-.6*post);
    float bar = strip(p.y-2.82,.048,.025)*strip(p.x+1.98,.74,.03);
    float lamp = exp(-3.*length(vec2(max(0.,abs(p.x+1.98)-.65),p.y-2.82)));
    result += tungsten * (.55*bar + .26*lamp);
    result += gold * .15 * exp(-2.*abs(p.x-1.95));
  }
  // Diffusion around the window and sunlight through suspended dust.
  vec2 a = ray.xy + eye.xy / 9. - vec2(.24,.35);
  float glow = exp(-3.9*length(a));
  float beam = a.x - 1.32*a.y - .10;
  float haze = .08 + .26*strip(beam,.043,.033) + .16*strip(beam+.135,.022,.019)
    + .06*strip(beam-.09,.02,.018);
  result += gold * glow * (.45 + haze*2.15) * smoothstep(3.,7.,travel);
  return min(result,vec3(1.));
}
`;
