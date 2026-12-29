#include "parts.glsl"
// The paint sample of one square metre. The files sample-day.glsl and sample-evening.glsl set the light.
#define EYE vec3(-.45, 1.45, 5.1)
#define LOOK vec3(.22, 1.18, 0)
#define FOV 31.
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  add(r, p.z, 1.); add(r, p.y, 2.); add(r, skirting(p), 3.);
  // lamp
  vec3 l = p - vec3(1.12, 0, .42);
  add(r, min(cyl(l, vec3(0, .012, 0), .15, .012), rod(l, vec3(0, 0, 0), vec3(0, 1.5, 0), .011)), 4.);
  float cone = .20 - .12 * (l.y - 1.42) ; add(r, max(abs(length(l.xz) - cone) - .003, abs(l.y - 1.58) - .16) * .9, 5.);
  add(r, ball(l, vec3(0, 1.56, 0), .055), 6.);
  // armchair
  vec3 c = p - vec3(-1.22, 0, .72); c.xz = turn(.5) * c.xz;
  float a = rbox(c, vec3(0, .30, .02), vec3(.34, .12, .34), .05); a = min(a, rbox(c, vec3(0, .42, .05), vec3(.27, .07, .31), .05));
  vec3 b = c - vec3(0, .62, -.30); b.yz = turn(-.18) * b.yz; a = min(a, rbox(b, vec3(0), vec3(.34, .34, .075), .07));
  a = min(a, rbox(vec3(abs(c.x), c.yz), vec3(.37, .42, .0), vec3(.07, .20, .34), .06));
  add(r, a, 7.);
  add(r, rod(vec3(abs(c.x), c.y, abs(c.z)), vec3(.30, 0, .30), vec3(.27, .2, .26), .016), 8.);
  // window on the left, only its light is seen
  vec3 w = p - vec3(-3.2, 2.95, 2.42);
  add(r, cut(box(w, vec3(0, 0, 0), vec3(.05, 4., 4.)), box(vec3(w.x, w.y, abs(w.z)), vec3(0, 0, .42), vec3(.2, .95, .37))), 3.);
  add(r, box(w, vec3(0, .35, 0), vec3(.04, .035, 1.2)), 3.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) return matte(mix(WALL, ACCENT * (.93 + .14 * noise(vec2(p.x * 26., p.y * 1.5))), brushed(p.xy, vec2(.18, 1.32), .5)));
  if (id < 2.5) return Mat(boards(p.xz, .17, OAK), .05, .35, vec3(0));
  if (id < 3.5) return paint(WHITE);
  if (id < 4.5) return metal(vec3(.80, .58, .28));
  if (id < 5.5) return Mat(vec3(.80, .74, .64), 0., 1., SHADE);
  if (id < 6.5) return Mat(vec3(.8), 0., 1., BULB);
  if (id < 7.5) return matte(PRIMARY * (.9 + .2 * noise(p.xy * 160.)));
  return paint(OAK * .5);
}
