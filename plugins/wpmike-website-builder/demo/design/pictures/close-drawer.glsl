// size 1500 1000
// Close-up: dovetailed corner of a drawer, pulled out of a painted cupboard
#define EYE vec3(.34, .29, .44)
#define LOOK vec3(-.05, .085, -.085)
#define FOV 27.
#define SUN_DIR vec3(.60, .60, .32)
#define SUN vec3(2.9, 2.5, 2.05)
#define SUN_SIZE .10
#define SKY vec3(.20, .22, .26) * (1. + 2.5 * smoothstep(.2, 1., dot(d, normalize(vec3(-.5, .5, .7)))))
#define FOCUS .58
#define APERTURE .005
#define FILM 1.
const vec3 OAK = vec3(.40, .235, .115);
const vec3 ASH = vec3(.56, .41, .26);
const float T = .021;                                                    // thickness of the front, the side is .013
// The corner of the drawer is at x = 0, z = 0. Tails of the side board sit in the front: greater 0 inside a tail
float tail(vec3 p) { return .0100 + .17 * (p.z + T) - abs(repeat(p.y - .0165, .033)); }
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  float d = cut(rbox(p, vec3(-.25, .066, -.25), vec3(.25, .066, .25), .0012), box(p, vec3(-.25, .10, -.25), vec3(.237, .088, .229)));
  add(r, d, 1.);
  vec3 q = p - vec3(-.25, .072, 0);                                       // brass knob
  float l = length(q.xy); add(r, max(l - .0055, abs(q.z - .008) - .010), 2.);
  add(r, min(max(l - .011, abs(q.z) - .0022), egg(q, vec3(0, 0, .021), vec3(.0145, .0145, .009)) * .8), 2.);
  // cupboard: painted frame with an opening, the front of the next drawer above
  float c = cut(rbox(p, vec3(-.55, .10, -.55), vec3(.615, 1., .24), .002), box(p, vec3(-.25, .066, -.30), vec3(.2535, .0695, .6)));
  add(r, c, 3.);
  vec3 u = vec3(repeat(p.x + .25, .57), p.y - .255, p.z + .305); add(r, cut(rbox(u, vec3(0), vec3(.25, .085, .010), .002), rbox(u, vec3(0, 0, .012), vec3(.205, .045, .008), .002)), 3.);
  add(r, min(rod(u, vec3(0), vec3(0, 0, .025), .006), egg(u, vec3(0, 0, .03), vec3(.0145, .0145, .009)) * .8), 2.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) {
    bool side = p.x > -.013 && (p.z < -T || tail(p) > 0.) ;
    float seam = p.x > -.0135 && p.z > -T - .0006 ? min(abs(tail(p)), 9.) : 9.; if (p.x > -.0135 && p.z < -T + .0006) seam = min(seam, abs(p.z + T)); if (n.z > .5) seam = min(seam, abs(p.x + .013) + step(tail(p), 0.));
    if (n.y > .5) { side = p.x > -.013; seam = abs(p.x + .013) + step(p.z, -T); }
    vec3 c = side ? wood(p.zyx * vec3(1., 1., .6) + vec3(3., .0, .0), ASH) : wood(p + vec3(5., .02, 0), OAK);
    if (p.x < -.0132 && p.z < -T) c = wood(p.zyx + 1., ASH) * .9;
    if (abs(n.x) > .5 && !side || n.z > .5 && side) c *= .72;                                             // end grain drinks more oil
    return Mat(c * mix(.28, 1., smoothstep(.0001, .0005, seam)), .05, .42, vec3(0));
  }
  if (id < 2.5) return Mat(vec3(.62, .40, .16) * (.7 + .4 * fbm(p * 80.)), .8, .28, vec3(0));
  return Mat(PRIMARY * (.9 + .25 * fbm(p * 20.)) * mix(1., .6, corners(p, n, .01)), .05, .38, vec3(0));
}
float relief(float id, vec3 p) {
  if (id < 1.5) return -.00012 * (p.x > -.0132 && p.z < -T ? grain(p.zyx + vec3(3., 0., 0.)) : grain(p + vec3(5., .02, 0)));
  if (id < 2.5) return 0.;
  return .00006 * noise(p * vec3(8., 500., 500.));
}
