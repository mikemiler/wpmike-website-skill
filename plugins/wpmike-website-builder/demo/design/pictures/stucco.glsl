#include "parts.glsl"
// Ceiling rose, seen from below, in light that falls in from the side
#define EYE vec3(.55, -1.35, 3.3)
#define LOOK vec3(.10, .02, 0)
#define FOV 28.
#define SUN_DIR vec3(-.80, .42, .36)
#define SUN vec3(2.9, 2.5, 2.0)
#define SKY vec3(.42, .47, .56)
float petals(vec2 p, float count, float shift, float R, vec2 size, float high, float z) {
  float a = atan(p.y, p.x) + shift, s = 6.2831853 / count; a = repeat(a, s); vec2 q = length(p) * vec2(cos(a), sin(a)) - vec2(R, 0);
  float along = q.x / size.x, wide = size.y * (1. - .45 * along) ; vec3 e = vec3(q.x / size.x, q.y / wide, (z - .0) / high);
  float d = (length(e) - 1.) * min(size.y * .55, high) ;
  float vein = .006 * exp(-sq(q.y / .008)) * step(abs(along), .85);
  return d * .45 + vein;
}
vec2 map(vec3 p) {
  vec2 r = vec2(9., 0.); float R = length(p.xy); vec3 q = p.xzy;
  add(r, p.z, 1.);
  float d = max(abs(R - .98) - .055, p.z - .035);
  d = min(d, ring(q, vec3(0, .035, 0), 1.0, .028));
  d = min(d, ring(q, vec3(0, .03, 0), .90, .016));
  d = min(d, max(R - .86, p.z - .018));
  d = min(d, petals(p.xy, 20., 0., .70, vec2(.165, .088), .075, p.z - .02));
  d = min(d, petals(p.xy, 20., .157, .74, vec2(.13, .05), .045, p.z - .02));
  d = min(d, ring(q, vec3(0, .04, 0), .50, .030));
  float a = repeat(atan(p.y, p.x), 6.2831853 / 40.); d = min(d, ball(vec3(R * cos(a), R * sin(a), p.z), vec3(.435, 0, .045), .027));
  d = min(d, ring(q, vec3(0, .035, 0), .375, .020));
  d = min(d, petals(p.xy, 10., 0., .235, vec2(.125, .072), .085, p.z - .03));
  d = min(d, petals(p.xy, 10., .314, .20, vec2(.09, .05), .11, p.z - .04));
  d = min(d, ball(p, vec3(0, 0, .05), .085));
  float b = repeat(atan(p.y, p.x), 6.2831853 / 60.); d = min(d, max(box(vec3(R * cos(b), R * sin(b), p.z), vec3(1.10, 0, .0), vec3(.03, .035, .03)), 0.) + step(9., R));
  add(r, d, 2.);
  float o = max(abs(R - 1.42) - .03, p.z - .025); o = min(o, ring(q, vec3(0, .02, 0), 1.48, .02));
  add(r, o, 2.);
  return r;
}
Mat material(float id, vec3 p, vec3 n) {
  if (id < 1.5) return matte(length(p.xy) < 1.42 ? PRIMARY * (.96 + .08 * fbm(p.xy * 9.)) : WHITE);
  return matte(WHITE);
}
