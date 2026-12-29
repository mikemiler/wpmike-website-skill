#include "parts.glsl"
// Staircase of an old house: painted wall with a coloured lower part, turned balusters
#define EYE vec3(-1.5, 2.15, 6.6)
#define LOOK vec3(.12, 1.62, 0)
#define FOV 31.
#define SUN_DIR vec3(-.62, .66, .52)
#define SUN vec3(2.4, 2.05, 1.6)
#define SKY vec3(.66, .72, .83)
const float RUN = .29; const float RISE = .178; const float N = 14.;
float baluster(vec3 p, float h) { // foot at y = 0
  float y = p.y, r = .013 + .012 * exp(-sq((y - .26) / .10)) + .007 * exp(-sq((y - .55) / .05)) + .008 * exp(-sq((y - .09) / .018)) + .006 * exp(-sq((y - .42) / .014));
  return max(length(p.xz) - r, abs(y - h * .5) - h * .5) * .8;
}
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  add(r, p.z + .02, 1.);
  add(r, p.y, 2.);
  vec3 q = p - vec3(-1.75, 0, 0); float i = clamp(floor(q.x / RUN), 0., N);
  float steps = 9., treads = 9., rails = 9.;
  for (float k = -1.; k < 2.; k++) { float s = clamp(i + k, 0., N); vec3 c = vec3((s + .5) * RUN, (s + 1.) * RISE, 0);
    steps = min(steps, box(q, vec3(c.x, c.y * .5 - .02, .58), vec3(RUN * .5, c.y * .5 - .02, .58)));
    treads = min(treads, rbox(q, vec3(c.x - .015, c.y - .018, .60), vec3(RUN * .5 + .018, .020, .625), .010));
    for (float e = 0.; e < 2.; e++) rails = min(rails, baluster(q - vec3(c.x - .07 + .145 * e, c.y, 1.12), .81 + .07 * e)); }
  add(r, steps, 3.); add(r, treads, 4.); add(r, rails, 3.);
  vec3 a = vec3(-.10, .868, 1.12), b = vec3(4.35, .929 + 4.35 * RISE / RUN, 1.12);
  add(r, rod(q, a, b, .032), 4.);
  vec3 post = q - vec3(-.10, 0, 1.12);
  float n = rbox(post, vec3(0, .16, 0), vec3(.062, .16, .062), .006); n = min(n, max(length(post.xz) - (.040 + .016 * sin(post.y * 11. + .6)), abs(post.y - .66) - .36) * .7); n = min(n, rbox(post, vec3(0, 1.02, 0), vec3(.058, .05, .058), .01)); n = min(n, ball(post, vec3(0, 1.13, 0), .066));
  add(r, n, 4.);
  // moulding between the two colours, follows the stairs
  float slope = RISE / RUN, y = q.y - max(q.x, 0.) * slope - 1.28; vec2 m = vec2(y / sqrt(1. + slope * slope * step(0., q.x)), q.z + .02);
  add(r, (length(m) - .024) * .9, 5.);
  // window high on the left, only its light is seen
  vec3 w = p - vec3(-4.2, 4.2, 3.6);
  add(r, cut(box(w, vec3(0), vec3(.05, 4., 4.)), box(vec3(w.x, w.y, abs(w.z)), vec3(0, 0, .55), vec3(.2, 1.3, .48))), 5.);
  add(r, min(box(w, vec3(0, .5, 0), vec3(.04, .04, 1.2)), box(w, vec3(0, -.4, 0), vec3(.04, .03, 1.2))), 5.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) { float x = p.x + 1.75, y = p.y - max(x, 0.) * RISE / RUN - 1.28; if (y < 0.) return Mat(PRIMARY * (.97 + .06 * noise(p.xy * vec2(20., 1.5))), .03, .3, vec3(0)); return matte(WALL); }
  if (id < 2.5) { vec2 g = floor(p.xz / .16); vec3 c = mod(g.x + g.y, 2.) < 1. ? DEEP * 1.2 : vec3(.66, .66, .65); return Mat(c, .05, .2, vec3(0)); }
  if (id < 3.5) return paint(WHITE);
  if (id < 4.5) return Mat(OAK * vec3(.62, .52, .46) * (.8 + .4 * fbm(vec2(p.x * 3. + p.y * 3., p.z * 30.))), .05, .2, vec3(0));
  return paint(WHITE);
}
