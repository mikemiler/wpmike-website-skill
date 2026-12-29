// size 1500 1000
// Quiet picture for any trade: light of a window on a plastered wall, an oak shelf with a bowl in front
#define EYE vec3(.25, .30, 1.35)
#define LOOK vec3(.0, .24, 0)
#define FOV 30.
#define SUN_DIR vec3(-.80, .42, .46)
#define SUN vec3(2.9, 2.4, 1.8)
#define SUN_SIZE .035
#define SKY vec3(.22, .25, .30)
#define FOCUS 1.28
#define APERTURE .008
#define FILM 1.
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  add(r, p.z, 1.);
  add(r, rbox(p, vec3(0, -.02, .12), vec3(2., .02, .12), .003), 2.);
  vec3 v = p - vec3(.20, .0, .12); float R = .035 + .05 * smoothstep(-.02, .09, v.y);                    // bowl
  add(r, max(abs(length(v.xz) - R) - .0025, abs(v.y - .04) - .04) * .7 - .001, 3.);
  add(r, cyl(v, vec3(0, .004, 0), .036, .004), 3.);
  // the window is outside of the picture and only throws its shadow
  vec3 w = p - vec3(-1.6, 1.12, 1.0); w.xz = turn(-1.05) * w.xz;
  float f = cut(box(w, vec3(0), vec3(1.4, 1.4, .02)), box(vec3(abs(w.x) - .19, abs(w.y) - .21, w.z), vec3(0), vec3(.17, .19, .2)));
  add(r, f, 4.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) return matte(vec3(.60, .56, .49) * (.88 + .2 * fbm(p.xy * 3.)) * (.94 + .1 * fbm(p.xy * 40.)));
  if (id < 2.5) return Mat(wood(p, vec3(.36, .22, .12)), .05, .4, vec3(0));
  if (id < 3.5) return Mat(PRIMARY * (.8 + .5 * fbm(p * 40.)), .06, .3, vec3(0));
  return matte(vec3(.3));
}
float relief(float id, vec3 p) {
  if (id < 1.5) return .0035 * fbm(vec2(p.x * 9. + 4. * noise(p.xy * 3.), p.y * 14.)) + .0006 * fbm(p.xy * 160.);   // trowel marks and sand
  if (id < 2.5) return -.00015 * grain(p);
  return .0004 * noise(vec2(p.y * 260., 1.));
}
