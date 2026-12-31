/**
 * The soundstage is traced from the real camera ray in the room shader.
 * Dimensions are in metres, with the origin at the front wing. No panorama,
 * extra render pass or texture download. All colours here are display RGB.
 */
export const STUDIO = `
uniform float uClose, uCue;
uniform vec3 uAccent;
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

// A continuous circular gallery. The camera can pass through the near wall:
// only the far intersection of the ray with the glass is visible.
float cue(float stage) {
  return 1. - smoothstep(.0, 1., abs(stage - uCue));
}
float hash(float n) {
  return fract(sin(n * 45.37) * 1147.37);
}
vec3 gallery(vec3 world) {
  vec3 ray = normalize(world - cameraPosition);
  vec2 dir = normalize(ray.xz);
  float proj = dot(cameraPosition.xz, dir);
  float t = -proj + sqrt(max(.001, proj*proj + 81. - dot(cameraPosition.xz, cameraPosition.xz)));
  vec2 hit = cameraPosition.xz + dir * t;
  float y = cameraPosition.y + ray.y * t / length(ray.xz);
  float x = atan(hit.x, hit.y) * 9.167325; // 24 bays of 2.4m
  float cell = mod(x + 1.2, 2.4) - 1.2;
  float violet = cue(1.), red = cue(2.), race = cue(3.), blue = cue(4.), night = cue(5.);
  float light = 1. - .89*night;
  vec3 tint = uAccent;
  vec3 warm = mix(tint, vec3(1.), .43);
  // A skyline at dusk behind the window. Keep the centre of each bay luminous.
  float cityX = x*3.75;
  float level = hash(floor(cityX));
  float roof = .34 + .92 * level;
  float skyline = 1.-smoothstep(roof-.016, roof+.016, y);
  float horizon = exp(-.48*abs(y-1.42));
  vec3 sky = mix(vec3(.065,.068,.115), tint, .12 + .72*horizon);
  sky += warm * .43 * exp(-2.*abs(y-1.12));
  sky *= 1. - (.66-.4*blue)*skyline;
  float dots = rail(cityX,.25,.041,.025)*rail(y,.105,.015,.013);
  sky += warm * dots * skyline * .58 * step(.56,hash(floor(cityX*4.)+17.*floor(y*9.52)));
  sky = sky * light + night*vec3(.025,.037,.09);
  sky += night * skyline * dots * warm * level;
  // RevGuessr: an illuminated waveform follows the hand as the listening pose settles.
  float phase = (uCue - 2.) * 10.;
  float freq = floor(x * 12.5) * .08;
  float amp = .1 + .85*pow(abs(sin(freq*1.42+phase)),4.)*(.25+.75*abs(sin(freq*13.+phase)));
  float band = abs(abs(y) - 2.42);
  float wave = rail(x,.08,.019,.012) * (1.-smoothstep(amp-.02, amp+.02, band));
  sky = mix(sky, sky*.36 + (.6*warm+.53*tint)*wave + tint*.25*exp(-3.*band),red);
  // Pit lane shutters and twin horizontal work lights.
  float tube = strip(y-3.18,.042,.016)+strip(y-3.36,.018,.012);
  float shutter = rail(y,.135,.01,.012);
  sky = mix(sky,sky*.23 + tint*(.14-.06*shutter) + warm*(tube+.32*exp(-4.*abs(y-3.25))),race);
  // Transoms and slender steel uprights. Cross-bracing closes the final blue bays.
  float post = strip(cell,.063,.017);
  float frame = max(rail(x,.8,.013,.012), rail(y-.2,1.52,.017,.014));
  float brace = strip(abs(abs(cell)*2.45 - 1.48) - abs(y-1.76), .05,.025);
  frame=max(frame,blue*brace);
  float glass = smoothstep(.19,.225,y)*(1.-smoothstep(4.79,4.84,y));
  vec3 wall = vec3(.045,.047,.061) + tint * .046;
  vec3 back = mix(wall,sky,glass*(1.-.78*frame)*(1.-.94*post));
  back += tint * strip(cell+.047,.009,.009)*glass*.4*light;
  back += warm * strip(y-.12,.014,.014) * (.24+.48*light);
  back += tint * light * .18 * exp(-2.*abs(y-1.5));
  // Recessed overhead bays and a slim continuous lighting rail.
  float header = strip(y-4.95,.024,.016) * (1.-strip(cell,.14,.02));
  back += warm * light * (header + .19*exp(-3.*abs(y-4.95)));
  if(y > .0) return back;

  // Wet satin concrete. Light reflected from the glass is broken up by the same mullions.
  vec2 p = world.xz;
  float radius = length(p);
  float grain = fract(52.9829 * fract(dot(floor(p*210.),vec2(.06711,.005837))));
  float sheen = exp(-.24*abs(y)) * (1.-.82*strip(cell,.06,.22));
  float fill = exp(-.058*dot(p,p));
  vec3 ground = vec3(.061,.061,.084) + fill*vec3(.16,.15,.15);
  ground += tint*(.055+.29*sheen+.09*fill);
  ground += warm*.17*exp(-1.3*abs(y));
  ground *= .92 + grain*.14;
  float joint = max(rail(p.x,2.4,.004,.012),rail(p.y,2.4,.004,.012));
  ground *= 1. - .15*joint;
  // A recessed turntable for BonneOccaz, reflected sound for RevGuessr, painted pit markings for Paddock.
  float circle = strip(radius-3.38,.014,.017)+.36*strip(radius-3.5,.008,.015);
  ground += violet*(warm*circle*.82+tint*.16*exp(-5.*abs(radius-3.38)));
  ground += red*sheen*(.12*tint+.25*warm*wave)*exp(-.18*abs(y));
  float lane = strip(abs(p.x)-1.48,.036,.014);
  float dash = strip(abs(p.x)-1.64,.018,.012)*rail(p.y,.62,.18,.014);
  ground += race*warm*(lane+.78*dash)*.58;
  ground += blue*tint*.13*strip(cell,.33,.2);
  return ground * (1.-.81*night);
}
`;
