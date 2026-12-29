#include "parts.glsl"
// Walls and ceilings: the blue goes up to the tape, the floor is covered
#define EYE vec3(.9, 1.7, 6.2)
#define LOOK vec3(-.05, 1.30, 0)
#define FOV 33.
#define SUN_DIR vec3(-.72, .50, .62)
#define SUN vec3(2.7, 2.3, 1.8)
#define SKY vec3(.60, .66, .76)
const float EDGE = 1.92;
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  add(r, p.z, 1.);
  float folds = .010 * fbm(p.xz * vec2(2.6, 3.4)) + .012 * pow(noise(p.xz * vec2(1.1, 5.) + 4.), 3.);
  add(r, (p.y - folds) * .9, 2.);
  add(r, cornice(p - vec3(0, 3.0, 0)), 3.);
  add(r, box(p, vec3(0, 3.1, 1.5), vec3(9, .1, 1.6)), 3.);
  add(r, skirting(p), 3.);
  add(r, box(p, vec3(p.x, EDGE + .024, .001), vec3(1, .024, .0025)), 4.);
  add(r, max(max(length((p - vec3(.62, .05, 1.25)).xz) - .07, abs(p.y - .035) - .024), .045 - length((p - vec3(.62, .05, 1.25)).xz)), 4.); // roll of tape
  vec3 b = p - vec3(-.28, .015, 1.0); float in_;
  add(r, bucket(b, in_), 5.); add(r, in_, 6.);
  vec3 l = p - vec3(-1.32, 0, .85); l.xz = turn(-.5) * l.xz;
  add(r, ladder(l, 1.62, .42), 7.);
  // frame of a window somewhere on the left, only its shadow is seen
  vec3 w = p - vec3(-3.6, 2.3, 2.6);
  add(r, cut(box(w, vec3(0), vec3(.05, 3.2, 3.2)), box(vec3(w.x, w.y, abs(w.z)), vec3(0, 0, .44), vec3(.2, .95, .38))), 3.);
  add(r, box(w, vec3(0, .35, 0), vec3(.04, .035, 1.2)), 3.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) { float wet = smoothstep(.35, .7, fbm(p.xy * vec2(1.3, .8))); vec3 c = PRIMARY * mix(.92, 1.06, noise(vec2(p.x * 22., p.y * 1.2))); if (p.y > EDGE) return matte(WALL); return Mat(c, .02 + .02 * wet, .5, vec3(0)); }
  if (id < 2.5) return matte(vec3(.77, .75, .71));
  if (id < 3.5) return paint(WHITE);
  if (id < 4.5) return matte(ACCENT);
  if (id < 5.5) return metal(vec3(.7, .72, .74));
  if (id < 6.5) return Mat(PRIMARY, .05, .1, vec3(0));
  return matte(vec3(.66, .47, .30));
}
