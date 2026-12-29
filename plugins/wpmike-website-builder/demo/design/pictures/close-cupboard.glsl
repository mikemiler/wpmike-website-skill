// size 1500 1000
// Built-in cupboard, cropped so that it fills the picture, low sun from the left. Few calm things on the shelves
#define EYE vec3(.95, 1.45, 2.35)
#define LOOK vec3(-.05, 1.12, 0)
#define FOV 30.
#define SUN_DIR vec3(-.72, .42, .50)
#define SUN vec3(3.0, 2.5, 1.9)
#define SUN_SIZE .05
#define SKY vec3(.22, .25, .30) * (1. + 2. * smoothstep(.0, 1., dot(d, normalize(vec3(-.8, .3, .5)))))
#define FOCUS 2.4
#define APERTURE .012
#define FILM 1.
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.);
  add(r, p.z + .02, 1.);
  float body = cut(rbox(p, vec3(0, 1.2, .18), vec3(1.6, 1.3, .18), .002), box(vec3(repeat(p.x, .8), p.y, p.z), vec3(0, 1.72, .3), vec3(.375, .78, .28)));
  add(r, body, 2.);
  add(r, rbox(p, vec3(0, .915, .20), vec3(1.65, .016, .215), .003), 3.);
  add(r, rbox(vec3(p.x, p.y - .34 * clamp(round((p.y - 1.26) / .34), 0., 2.), p.z), vec3(0, 1.26, .175), vec3(1.6, .011, .165), .002), 3.);
  vec3 d = vec3(repeat(p.x - .2, .4), p.yz);
  add(r, cut(rbox(d, vec3(0, .46, .37), vec3(.196, .42, .011), .002), rbox(d, vec3(0, .46, .386), vec3(.135, .355, .012), .002)), 2.);
  float side = floor(p.x / .4); vec3 k = d; k.x -= mod(side, 2.) < .5 ? .165 : -.165;
  add(r, min(rod(k, vec3(0, .72, .38), vec3(0, .72, .405), .0045), egg(k, vec3(0, .72, .408), vec3(.013, .013, .008)) * .8), 4.);
  // books with different heights, a vase and a bowl
  float shelf = floor((p.y - .93) / .34), far = box(p, vec3(-.8, 1.1, .17), vec3(.37, .17, .13)); far = min(far, box(p, vec3(0, 1.43, .17), vec3(.37, .17, .13)));
  if (far > .03) add(r, far, 5.); else {
    float i = clamp(floor(p.x / .034), -30., 9.);
    for (float j = -1.; j < 2.; j++) {
      float m = i + j, h = .105 + .045 * hash(m + shelf), w = .0125 + .004 * hash(m * 3.), x = (m + .5) * .034;
      bool low = x < -.46 && x > -1.15, high = x > -.34 && x < .12;
      if (hash(m * 7. + shelf) > .12 && (low || high)) add(r, rbox(p, vec3(x, (low ? .931 : 1.271) + h, .16 + .02 * hash(m)), vec3(w, h, .085), .003), 6. + mod(m + 40., 5.));
    }
  }
  vec3 v = p - vec3(.24, 1.271, .17); float R = .055 + .03 * sin(v.y * 16. + .3);
  add(r, max(abs(length(v.xz) - R) - .003, abs(v.y - .1) - .1) * .7, 12.);
  v = p - vec3(-.02, .931, .17); R = .03 + .55 * sqrt(max(v.y, .0) * .06); add(r, max(abs(length(v.xz) - R) - .003, abs(v.y - .035) - .035) * .5, 12.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) return matte(vec3(.6));
  if (id < 2.5) return Mat(PRIMARY * (.9 + .25 * fbm(p * 7.)) * mix(1., .55, corners(p, n, .02)), .05, .36, vec3(0));
  if (id < 3.5) return Mat(wood(p, vec3(.38, .235, .125)), .05, .4, vec3(0));
  if (id < 4.5) return Mat(vec3(.62, .40, .16), .8, .28, vec3(0));
  if (id < 11.5) {                                                                                         // book covers: linen, leather, paper
    vec3 c = id < 6.5 ? vec3(.42, .37, .29) : id < 7.5 ? vec3(.14, .11, .09) : id < 8.5 ? vec3(.55, .50, .42) : id < 9.5 ? vec3(.28, .13, .07) : vec3(.20, .23, .22);
    return Mat(c * (.8 + .4 * fbm(p * 60.)), .04, .6, vec3(0));
  }
  return Mat(vec3(.62, .58, .50) * (.85 + .3 * fbm(p * 30.)), .05, .4, vec3(0));
}
float relief(float id, vec3 p) { return id > 2.5 && id < 3.5 ? -.0001 * grain(p) : id > 1.5 && id < 2.5 ? .00008 * noise(p * vec3(300., 5., 300.)) : 0.; }
