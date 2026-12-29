// size 1500 1000
// Close-up: stacked oak boards with their end grain, low light from the left. Only boxes, the material does the work
#define EYE vec3(-.55, .40, .92)
#define LOOK vec3(.12, .31, .0)
#define FOV 26.
#define SUN_DIR vec3(-.80, .50, .42)
#define SUN vec3(2.7, 2.3, 1.8)
#define SUN_SIZE .08
#define SKY vec3(.17, .19, .23) * (1. + 2. * smoothstep(.2, 1., dot(d, normalize(vec3(-.6, .6, .4)))))
#define FOCUS 1.0
#define APERTURE .009
#define FILM 1.
const vec3 OAK = vec3(.43, .275, .15);
const float STEP = .062;                                                  // a board and the lath below it
float layerAt(vec3 p) { return clamp(floor((p.y - .009) / STEP), 0., 11.); }
float rowAt(vec3 p) { return round((p.x + .05 * hash(layerAt(p) + 3.)) / .185); }
// p seen from the middle of a board, which runs along z and ends near z = 0. n is the number of the board
vec3 inBoard(vec3 p, float row, out float n) {
  float layer = layerAt(p); n = layer * 11. + row;
  vec3 q = vec3(p.x + .05 * hash(layer + 3.) - row * .185, p.y - layer * STEP - .0395, p.z + .030 * hash(n) + 1.);
  q.xy = turn(.012 * (hash(n * 3.) - .5)) * q.xy; return q;
}
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.); add(r, p.y, 3.);
  float far = box(p, vec3(.6, .37, -1.), vec3(.75, .39, 1.02)); if (far > .05) { add(r, far, 1.); return r; }
  float row = rowAt(p), n;
  for (float i = max(row - 1., 0.); i <= row + 1.; i++) {
    vec3 q = inBoard(p, i, n); float d = rbox(q, vec3(0), vec3(.082 + .008 * hash(n * 5.), .0205, 1.), .002);
    if (hash(n * 13.) > .5 && abs(d) < .02) d = max(d, .0010 * smoothstep(.90, 1., q.z) - abs(q.x - .05 * (hash(n * 9.) - .5) - .01 * noise(vec2(q.y * 90., n))));   // a drying crack
    add(r, d * .8, 1.);
  }
  add(r, rbox(vec3(p.x, p.y - layerAt(p + vec3(0, .018, 0)) * STEP, p.z), vec3(.6, .0095, -.13), vec3(.70, .0092, .014), .001), 2.);
  return r;
}
vec3 fibre(vec3 p, out float n) { vec3 q = inBoard(p, max(rowAt(p), 0.), n); return vec3(q.z + hash(n) * 9., q.y + .10 * hash(n * 2.) - .06, q.x + .16 * hash(n * 7.) - .16); }
Mat material(float id, vec3 p, vec3 n) {
  if (id > 2.5) return matte(vec3(.16, .15, .14));
  if (id > 1.5) return matte(wood(p, OAK * .8));
  float b; vec3 f = fibre(p, b), c = OAK * mix(vec3(.62, .60, .58), vec3(1.2), hash(b * 17.));
  c = wood(f, mix(c, vec3(.30, .27, .23), .5 * fbm(f * vec3(4., 20., 20.)))) * mix(1., .6, corners(p, n, .008));
  if (n.z > .5) c *= .85 * (.8 + .4 * noise(vec2(p.y * 500., b + p.x * 4.)));                            // end grain with saw marks
  return Mat(c, .03, .65, vec3(0));
}
float relief(float id, vec3 p) { if (id > 1.5) return 0.; float b; vec3 f = fibre(p, b); return -.0003 * grain(f) + .00025 * noise(vec2(p.x * 25. + p.y * 420., b)); }
