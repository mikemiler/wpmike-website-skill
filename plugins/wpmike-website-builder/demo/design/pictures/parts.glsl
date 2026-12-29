// Parts of an old Hamburg flat, shared by all pictures. Back wall: z = 0, the room is in front of it (z > 0).
const vec3 WALL = vec3(.80, .83, .85);
const vec3 WHITE = vec3(.86, .87, .87);
const vec3 OAK = vec3(.47, .27, .145);

// Stucco along x at the top of a wall, y counted from the ceiling downwards (negative), z away from the wall
float cornice(vec3 p) {
  float d = box(p, vec3(p.x, -.03, .13), vec3(1, .03, .15));
  d = min(d, box(p, vec3(p.x, -.09, .11), vec3(1, .035, .115)));
  d = min(d, max(length(p.yz - vec2(-.125, .10)) - .075, -p.y - .24));
  d = min(d, box(p, vec3(p.x, -.24, .03), vec3(1, .05, .055)));
  vec3 q = vec3(repeat(p.x, .13), p.yz);
  d = min(d, rbox(q, vec3(0, -.235, .06), vec3(.038, .045, .06), .006));
  d = min(d, length(p.yz - vec2(-.315, .02)) - .028);
  d = min(d, box(p, vec3(p.x, -.42, .0), vec3(1, .012, .02)));
  return d;
}
float skirting(vec3 p) {
  float d = box(p, vec3(p.x, .11, .012), vec3(1, .11, .014));
  d = min(d, length(p.yz - vec2(.225, .012)) - .016);
  return min(d, box(p, vec3(p.x, .03, .02), vec3(1, .03, .022)));
}
// Panel door leaf, w and h are half sizes, front face at z = 0
float leaf(vec3 p, float w, float h) {
  float d = box(p, vec3(0, h, -.02), vec3(w, h, .02));
  vec3 q = vec3(abs(p.x), p.yz); float pw = w * .66;
  float a = h * .30, b = h * .78, c = h * 1.52;
  for (int i = 0; i < 3; i++) {
    vec2 s = i == 0 ? vec2(a, h * .20) : i == 1 ? vec2(b, h * .17) : vec2(c, h * .38);
    d = cut(d, box(p, vec3(0, s.x, 0), vec3(pw, s.y, .022)));
    d = min(d, rbox(p, vec3(0, s.x, -.012), vec3(pw - .045, s.y - .045, .012), .005));
  }
  return d;
}
float bucket(vec3 p, out float inside) {
  float r = .115 + p.y * .11;
  float d = max(abs(length(p.xz) - r) - .004, abs(p.y - .13) - .13) * .95;
  d = min(d, cyl(p, vec3(0, .006, 0), .115, .006));
  d = min(d, ring(p, vec3(0, .26, 0), .1436, .006));
  inside = cyl(p, vec3(0, .19, 0), .13, .004);
  vec3 q = p - vec3(0, .235, 0); q.yz = turn(.5) * q.yz;
  return min(d, max(length(vec2(length(q.xy) - .15, q.z)) - .003, -q.y));
}
// Folding ladder, seen from the side along x
float ladder(vec3 p, float h, float spread) {
  vec3 q = vec3(p.x, p.y, abs(p.z)); float d = 9.;
  q.x = abs(q.x);
  d = rod(q, vec3(.20 + .06, 0, spread), vec3(.17, h, .02), .021);
  for (int i = 1; i < 7; i++) { float k = float(i) / 7.; d = min(d, rbox(vec3(p.x, p.y, p.z), vec3(0, h * k, spread * (1. - k) + .02 * k), vec3(.25 - .05 * k, .011, .045), .006)); }
  return min(d, rbox(p, vec3(0, h, 0), vec3(.21, .014, .11), .008));
}
// Brushed square: 1 inside, 0 outside, rough at the edges
float brushed(vec2 p, vec2 c, float half_) {
  p -= c; float e = .012 * (noise(vec2(p.y * 60., 3.)) + noise(vec2(p.x * 9., 8.)) - 1.), f = .008 * (noise(vec2(p.x * 80., 5.)) - .5);
  return step(abs(p.x) + e, half_) * step(abs(p.y) + f + .5 * e, half_);
}
