// size 1500 1000
// Close-up: corner of an old window seen from inside, worn white paint, brass handle, sunlight on the sill, blurred garden.
// For a freshly painted window let bare() return 0.
#define EYE vec3(.60, .37, .70)
#define LOOK vec3(.185, .135, .0)
#define FOV 30.
#define SUN_DIR vec3(.30, .50, -.62)
#define SUN vec3(1.9, 1.6, 1.2)
#define SUN_SIZE .05
#define SKY mix(vec3(.30, .30, .30), vec3(.95, 1.02, 1.1), smoothstep(.1, -.3, d.z))
#define BACKDROP vec4(garden(d), 1)
#define FOCUS .82
#define APERTURE .007
#define FILM 1.
#define EXPOSURE 1.25
vec3 garden(vec3 d) { // far out of focus, so only large soft spots
  vec2 q = d.xy / max(.1, -d.z); float leaves = noise(q * 9.) * .6 + noise(q * 21. + 4.) * .4;
  vec3 c = mix(vec3(.05, .09, .035), vec3(.34, .42, .16), smoothstep(.25, .8, leaves));
  return mix(c, vec3(.95, 1., .98), smoothstep(-.12, .28, q.y + .5 * noise(q * 5. + 9.)));
}
const float H = 1.2;
float bar(vec2 q, float w) { // section of a glazing bar: flat front, slanted to the glass
  q.x = abs(q.x); return max(max(q.x - w, abs(q.y) - .020), dot(q - vec2(w * .45, .020), normalize(vec2(1., .62)))); }
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  add(r, rbox(p, vec3(0, -.030, .10), vec3(3., .016, .17), .006), 1.);                                     // sill
  vec3 q = p - vec3(.42, .60, 0);                                                                       // sash, the opening is .84 wide
  float wall = cut(box(p, vec3(.42, .60, -.03), vec3(3., 1.8, .06)), box(q, vec3(0), vec3(.485, .615, .3)));
  add(r, wall, 2.);
  float sash = cut(rbox(q, vec3(0), vec3(.48, .61, .022), .004), box(q, vec3(0), vec3(.42, .54, .1)));
  sash = max(sash, -max(max(abs(q.x) - .432, abs(q.y) - .552), .010 - q.z));                             // step around the glass
  add(r, sash, 3.);
  add(r, max(bar(vec2(q.x, q.z), .013), abs(q.y) - .56), 3.);
  add(r, max(bar(vec2(q.y + .20, q.z), .013), abs(q.x) - .43), 4.);
  vec3 k = p - vec3(-.030, .235, .024);                                                                  // handle on the left stile
  float h = rbox(k, vec3(0), vec3(.013, .036, .003), .003); h = min(h, cyl(k.xzy, vec3(0, .012, 0), .0065, .014));
  h = min(h, egg(k, vec3(.0, -.012, .034), vec3(.0095, .034, .0085)) * .8);
  h = min(h, ball(vec3(k.x, abs(k.y) - .027, k.z), vec3(0, 0, .002), .0035));
  add(r, h, 5.);
  return r;
}
bool upright(float id, vec3 p) { return id > 2.5 && id < 3.5 && (p.x < .0 || p.x > .02 && p.x < .82); }
float bare(float id, vec3 p) { // 1 where the paint has come off
  float low = id < 1.5 ? .02 : .05 * smoothstep(.12, .0, p.y);
  return smoothstep(.0, .015, fbm(p * 34.) * .6 + fbm(p * 9. + 3.) * .5 - .715 + low); }
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5 || id > 2.5 && id < 4.5) {
    vec3 g = upright(id, p) ? p.yxz : p; float dirt = corners(p, n, .012), gone = max(bare(id, p), smoothstep(.55, .75, edges(p, n, .005) + .5 * fbm(p * 60.) - .1));
    vec3 white = vec3(.74, .72, .66) * (.9 + .16 * fbm(p * 14.)) * mix(1., .45, dirt);
    return Mat(mix(white, wood(g, vec3(.30, .21, .14)), gone), .04, mix(.4, .8, gone), vec3(0));
  }
  if (id < 2.5) return matte(vec3(.62, .59, .53));
  return Mat(vec3(.55, .36, .14) * (.6 + .5 * fbm(p * 90.)), .8, .3, vec3(0));
}
float relief(float id, vec3 p) {
  if (id > 4.5) return .0;
  if (id > 1.5 && id < 2.5) return .0012 * fbm(p * 40.);
  vec3 g = upright(id, p) ? p.yxz : p; float gone = bare(id, p);
  return mix(.0006 + .00012 * noise(g * vec3(6., 420., 420.)), -.0002 * grain(g), gone);                // brush marks, and the edge of the paint
}
