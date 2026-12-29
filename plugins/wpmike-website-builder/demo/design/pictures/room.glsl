#include "parts.glsl"
// Hero: cut-open room with the paint sample on the wall
#define EYE vec3(3.1, 4.0, 11.6)
#define LOOK vec3(-.14, 1.24, 1.2)
#define FOV 28.4
#define SUN_DIR vec3(-.80, .36, .40)
#define SUN vec3(3.1, 2.65, 2.05)
#define SKY vec3(.56, .62, .72)
const float H = 3.3; const float L = -2.7; const float R = 2.7; const float F = 2.9;
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  add(r, box(p, vec3(0, -.11, F * .5 - .1), vec3(R + .2, .11, F * .5 + .1)), 1.);
  float back = box(p, vec3(0, H * .5, -.1), vec3(R + .2, H * .5, .1));
  vec3 dp = p - vec3(1.72, 0, 0);
  back = cut(back, box(dp, vec3(0, 1.2, 0), vec3(.62, 1.2, .3)));
  add(r, back, 2.);
  vec3 q = p - vec3(L - .1, 0, 1.45);
  float left = box(p, vec3(L - .1, H * .5, F * .5), vec3(.1, H * .5, F * .5));
  left = cut(left, box(q, vec3(0, 1.62, 0), vec3(.3, 1.12, .72)));
  add(r, left, 2.);
  // cornice and skirting, only up to the open sides
  float c = max(cornice(p - vec3(0, H, 0)), max(p.x - R - .2, L - p.x)); c = min(c, max(cornice(vec3(p.z, p.y - H, p.x - L)), max(p.z - F, -p.z)));
  add(r, c, 3.);
  float s = max(cut(skirting(p), box(dp, vec3(0, 1, 0), vec3(.75, 2, 1))), max(p.x - R - .2, L - p.x)); s = min(s, max(skirting(vec3(p.z, p.y, p.x - L)), max(p.z - F, -p.z)));
  add(r, s, 3.);
  // window: frame, cross, sill
  float w = cut(box(q, vec3(0, 1.62, 0), vec3(.05, 1.12, .72)), box(q, vec3(0, 1.62, 0), vec3(.2, 1.05, .65)));
  w = min(w, box(q, vec3(0, 1.62, 0), vec3(.035, 1.1, .035))); w = min(w, box(q, vec3(0, 2.12, 0), vec3(.035, .03, .7)));
  w = min(w, box(vec3(q.x, q.y, abs(q.z)), vec3(0, 1.25, .34), vec3(.014, .86, .012))); w = min(w, box(q, vec3(0, 1.32, 0), vec3(.014, .012, .68)));
  w = min(w, rbox(q, vec3(.13, .49, 0), vec3(.14, .022, .82), .01));
  w = min(w, cut(box(q, vec3(.11, 1.62, 0), vec3(.02, 1.24, .84)), box(q, vec3(.1, 1.62, 0), vec3(.2, 1.12, .72))));
  add(r, w, 3.);
  // double door, one leaf open
  float d = cut(box(dp, vec3(0, 1.26, .015), vec3(.76, 1.26, .03)), box(dp, vec3(0, 1.18, 0), vec3(.62, 1.2, .3)));
  d = min(d, rbox(dp, vec3(0, 2.54, .05), vec3(.82, .04, .08), .01));
  add(r, d, 3.);
  add(r, leaf(dp - vec3(-.31, 0, -.05), .305, 1.18), 4.);
  vec3 o = dp - vec3(.615, 0, -.03); o.xz = turn(-1.95) * o.xz; o.x -= .305;
  add(r, min(leaf(o, .305, 1.18), leaf(vec3(o.x, o.y, -o.z - .04), .305, 1.18)), 4.);
  add(r, rod(dp, vec3(-.07, 1.08, .03), vec3(-.17, 1.08, .03), .010), 7.);
  // tools
  vec3 b = p - vec3(.28, .012, 1.0); float in_;
  add(r, bucket(b, in_), 7.); add(r, in_, 5.);
  vec3 l = p - vec3(-1.95, 0, .78); l.xz = turn(-.35) * l.xz;
  add(r, ladder(l, 1.75, .42), 8.);
  vec3 k = p - vec3(.2, 0, .85); k.xz = turn(.18) * k.xz;
  add(r, rbox(k, vec3(0, .006, 0), vec3(.98, .006, .5), .004), 9.);
  // hall behind the door, pictures leaning at the wall until the paint is dry
  add(r, box(dp, vec3(0, 1.3, -.9), vec3(.95, 1.3, .02)), 10.);
  add(r, box(vec3(abs(dp.x), dp.yz), vec3(.95, 1.3, -.55), vec3(.02, 1.3, .36)), 10.);
  add(r, box(dp, vec3(0, -.05, -.5), vec3(.95, .05, .42)), 1.);
  vec3 f = p - vec3(.72, .012, .24); f.yz = turn(.2) * f.yz;
  add(r, cut(box(f, vec3(0, .42, 0), vec3(.31, .42, .018)), box(f, vec3(0, .42, .02), vec3(.27, .38, .014))), 11.);
  add(r, box(f, vec3(0, .42, 0), vec3(.28, .39, .008)), 12.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) { if (n.y > .5) return Mat(boards(p.xz, .17, OAK), .05, .35, vec3(0)); return matte(WHITE * .92); }
  if (id < 2.5) {
    vec3 c = WALL;
    if (n.z > .5 && p.z > -.02) c = mix(c, ACCENT * (.93 + .14 * noise(vec2(p.x * 26., p.y * 1.5))), brushed(p.xy, vec2(-.25, 1.62), .5));
    if (n.y > .5 || p.x > R + .19 || p.z > F - .01) c = WHITE;
    return matte(c);
  }
  if (id < 3.5) return paint(WHITE);
  if (id < 4.5) return paint(WHITE);
  if (id < 5.5) return Mat(ACCENT, .05, .1, vec3(0));
  if (id < 7.5) return metal(vec3(.7, .72, .74));
  if (id < 8.5) return matte(vec3(.66, .47, .30));
  if (id < 9.5) return matte(vec3(.78, .76, .72));
  if (id < 10.5) return matte(DEEP);
  if (id < 11.5) return paint(vec3(.30, .16, .085));
  return matte(PRIMARY * (.8 + .4 * step(.0, p.y - .42 + .12 * sin(p.x * 9.))));
}
