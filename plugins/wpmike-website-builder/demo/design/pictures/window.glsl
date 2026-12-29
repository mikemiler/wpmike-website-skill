#include "parts.glsl"
// Old box window with one inner wing open, next to a panel door
#define EYE vec3(-.55, 1.62, 5.2)
#define LOOK vec3(.12, 1.42, 0)
#define FOV 33.
#define SUN_DIR vec3(-.80, .55, .36)
#define SUN vec3(1.6, 1.4, 1.1)
#define SKY vec3(.56, .62, .72)
#define BACKDROP vec4(.72, .80, .88, 1)
float wing(vec3 p, float w, float h) { // hinge at x = 0
  vec3 c = vec3(w * .5, h * .5, 0);
  float d = cut(rbox(p, c, vec3(w * .5, h * .5, .022), .006), box(p, c, vec3(w * .5 - .055, h * .5 - .055, .1)));
  d = min(d, box(p, vec3(w * .5, h * .36, 0), vec3(w * .5 - .03, .013, .014)));
  return min(d, box(p, vec3(w * .5, h * .68, 0), vec3(w * .5 - .03, .013, .014)));
}
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  vec3 q = p - vec3(-.72, .72, 0);
  add(r, cut(box(p, vec3(0, 1.6, -.2), vec3(4., 1.9, .2)), box(q, vec3(0, 1.05, 0), vec3(.66, 1.05, .6))), 1.);
  add(r, box(p, vec3(0, -.05, 2.), vec3(4., .05, 2.6)), 2.);
  add(r, max(cut(skirting(p), box(p, vec3(1.32, 1., 0), vec3(.62, 2., 1.))), .0 * p.x - .1), 3.);
  // box of the window
  float d = cut(box(q, vec3(0, 1.05, -.18), vec3(.66, 1.05, .19)), box(q, vec3(0, 1.05, -.18), vec3(.60, .99, .5)));
  d = min(d, cut(box(q, vec3(0, 1.05, .015), vec3(.79, 1.18, .022)), box(q, vec3(0, 1.05, 0), vec3(.66, 1.05, .2))));
  d = min(d, rbox(q, vec3(0, 2.27, .04), vec3(.86, .035, .07), .01));
  d = min(d, rbox(q, vec3(0, -.03, .10), vec3(.86, .025, .15), .012));
  d = min(d, box(q, vec3(0, 1.46, -.05), vec3(.62, .035, .035)));
  d = min(d, box(q, vec3(0, 1.75, -.05), vec3(.03, .28, .03)));
  d = min(d, box(q, vec3(0, 1.05, -.34), vec3(.03, 1.0, .02)));
  d = min(d, box(q, vec3(0, 1.46, -.34), vec3(.62, .03, .02)));
  d = min(d, box(vec3(abs(q.x), q.yz), vec3(.57, 1.05, -.34), vec3(.03, 1.0, .02)));
  d = min(d, cut(box(q, vec3(0, 1.75, -.05), vec3(.6, .29, .02)), box(vec3(abs(q.x), q.yz), vec3(.30, 1.75, 0), vec3(.24, .22, .2))));
  vec3 a = q - vec3(-.60, .06, -.04); d = min(d, wing(a, .595, 1.37));
  vec3 b = q - vec3(.60, .06, -.03); b.x = -b.x; b.xz = turn(1.12) * b.xz; d = min(d, wing(b, .595, 1.37));
  add(r, d, 3.);
  add(r, min(rod(b, vec3(.565, .70, -.03), vec3(.565, .70, -.075), .008), rod(b, vec3(.565, .70, -.075), vec3(.565, .61, -.075), .009)), 4.);
  // door
  vec3 e = p - vec3(1.32, 0, 0);
  add(r, leaf(e - vec3(0, .01, .03), .46, 1.08), 5.);
  float g = cut(box(e, vec3(0, 1.16, .02), vec3(.60, 1.16, .035)), box(e, vec3(0, 1.09, 0), vec3(.47, 1.09, .3)));
  add(r, min(g, rbox(e, vec3(0, 2.36, .05), vec3(.66, .04, .08), .01)), 3.);
  add(r, min(rod(e, vec3(-.40, 1.06, .03), vec3(-.40, 1.06, .09), .011), rod(e, vec3(-.40, 1.06, .09), vec3(-.28, 1.06, .09), .010)), 4.);
  add(r, rbox(e, vec3(-.40, 1.02, .034), vec3(.022, .11, .006), .004), 4.);
  // plant on the sill
  vec3 k = q - vec3(-.40, 0, .13);
  add(r, max(length(k.xz) - .062 - .10 * k.y, abs(k.y - .065) - .065) * .95, 6.);
  float l = 9.; for (int i = 0; i < 9; i++) { float s = float(i), t = s * 2.4, h = .20 + .11 * hash(s); vec3 tip = vec3(cos(t) * .13, .12 + h, sin(t) * .07); l = min(l, rod(k, vec3(0, .11, 0), tip, .004));
    vec3 m = k - tip; m.xz = turn(t) * m.xz; m.xy = turn(.5) * m.xy; l = min(l, (length(m / vec3(.062, .012, .036)) - 1.) * .011); }
  add(r, l, 7.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) return matte(ACCENT * (.96 + .08 * noise(vec2(p.x * 24., p.y * 1.4))));
  if (id < 2.5) return Mat(boards(p.xz, .17, OAK), .05, .35, vec3(0));
  if (id < 3.5) return paint(WHITE);
  if (id < 4.5) return metal(vec3(.80, .58, .28));
  if (id < 5.5) return paint(PRIMARY);
  if (id < 6.5) return matte(DEEP * 1.6);
  return matte(vec3(.10, .23, .11));
}
