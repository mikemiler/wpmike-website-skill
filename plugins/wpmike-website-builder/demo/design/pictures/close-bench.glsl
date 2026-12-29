// size 1500 1000
// Close-up: chisel and fresh shavings on an oak bench, low light from a window at the back left
#define EYE vec3(-.12, .125, .33)
#define LOOK vec3(-.062, .010, -.005)
#define FOV 26.
#define SUN_DIR vec3(-.80, .36, -.42)
#define SUN vec3(3.6, 3.1, 2.5)
#define SUN_SIZE .13
#define SKY vec3(.16, .19, .24) * (.35 + 1.5 * noise(d.xy * 5.)) * (1. + 2.5 * smoothstep(.2, 1., dot(d, normalize(vec3(-.8, .4, -.4)))))
#define FOCUS .325
#define APERTURE .0055
#define FILM 1.
const vec3 OAK = vec3(.36, .235, .135);
const vec3 BEECH = vec3(.52, .30, .15);
// A curled shaving: a thin spiral in x and y, w is half its width along z
float curl(vec3 p, float R, float w) { p.x *= .86;
  float r = length(p.xy) + p.z * .15, a = atan(p.y, p.x), pitch = R * .36;
  float s = abs(repeat(r - pitch * a / 6.2832, pitch)) - .00020;
  return max(max(s, abs(p.z + .0006 * sin(a * 3.)) - w), max(r - R, R * .30 - r)) * .6;
}
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  float row = p.z + .055;                                              // boards along x, 14 cm wide
  add(r, rbox(vec3(p.x, p.y, repeat(row, .14)), vec3(p.x, -.02, 0), vec3(1., .02, .0693), .0015), 1.);
  add(r, p.y + .012, 6.);
  vec3 c = p - vec3(.02, .0, .025); c.xz = turn(-.42) * c.xz;            // chisel along x, cutting edge at the left
  float near = box(c, vec3(.0, .015, 0), vec3(.20, .025, .03));
  if (near > .03) add(r, near, 2.); else {
    vec3 b = c - vec3(-.095, .0038, 0);
    float w = mix(.0125, .0045, smoothstep(.046, .064, b.x));                                               // blade, narrow at the neck
    float blade = box(b, vec3(.010, 0, 0), vec3(.075, .0018, w));
    blade = max(blade, dot(b - vec3(-.065, -.0018, 0), normalize(vec3(-.30, 1., 0))));                    // ground bevel
    blade = max(blade, dot(vec3(b.x, b.y, abs(b.z)) - vec3(0, -.0002, w), normalize(vec3(0, 1., .7))));     // slanted sides
    vec3 h = c; h.y -= .0118;
    float neck = rod(h, vec3(-.036, -.0075, 0), vec3(-.010, .0, 0), .0042), mixed = clamp(.5 + .5 * (neck - blade) / .006, 0., 1.);
    add(r, mix(neck, blade, mixed) - .006 * mixed * (1. - mixed), 2.);
    float x = h.x, l = length(h.yz);
    add(r, max(l - .0094 + .0010 * smoothstep(-.012, .0, x), max(-.012 - x, x - .008)) - .0004, 3.);    // brass ring
    w = .0092 + .0050 * smoothstep(.005, .05, x) - .0022 * smoothstep(.05, .085, x) + .0030 * smoothstep(.085, .12, x);
    add(r, (max(l - w, max(.008 - x, x - .128)) - .002) * .8, 4.);                                          // turned handle
  }
  float heap = box(p, vec3(-.045, .02, -.085), vec3(.135, .022, .062));                                    // shavings
  if (heap > .02) add(r, heap, 5.); else for (int i = 0; i < 6; i++) {
    float k = float(i), R = .010 + .009 * hash(k + 3.);
    vec3 q = p - vec3(-.150 + .031 * k + .014 * hash(k + 9.), R * .93, -.080 + .07 * (mod(k, 2.) - .5) * (.4 + hash(k + 7.)));
    q.xz = turn(1.5 * hash(k + 1.) - .4) * q.xz; q.xy = turn(k * 1.7) * q.xy;
    add(r, curl(q, R, .010 + .008 * hash(k + 5.)), 5.);
  }
  return r;
}
vec3 plank(vec3 p) { float row = floor((p.z + .125) / .14); return p + vec3(hash(row) * 7., 0, row * .043); }
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) { float stain = smoothstep(.45, .75, fbm(p.xz * 9.));
    return Mat(wood(plank(p), OAK) * mix(1., .72, stain) * mix(1., .5, corners(p, n, .004)), .04, .55, vec3(0)); }
  if (id < 2.5) return Mat(vec3(.42, .42, .42) * (.7 + .5 * fbm(p.xz * 70.)), .8, .36, vec3(0));
  if (id < 3.5) return Mat(vec3(.66, .43, .17), .8, .28, vec3(0));
  if (id < 4.5) { vec3 c = p - vec3(.02, .0125, .025); c.xz = turn(-.42) * c.xz; return Mat(wood(c * vec3(1, 1.5, 1.5), BEECH), .05, .3, vec3(0)); }
  if (id < 5.5) { vec3 c = vec3(.66, .46, .27) * (.75 + .5 * noise(p * 260.)); return Mat(c, 0., 1., c * .05); }
  return matte(vec3(.02));
}
float relief(float id, vec3 p) {
  if (id < 1.5) return -.00022 * grain(plank(p)) - .0003 * smoothstep(.72, .76, noise(p.xz * vec2(14., 90.)));
  if (id < 2.5) return .000025 * noise((p.xz * turn(.42)) * vec2(90., 2600.));
  return 0.;
}
