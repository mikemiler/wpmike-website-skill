// Path tracer for one scene, runs in a headless Chrome (see ../render.mjs). Works synchronously, so that the page is only
// "loaded" when the picture is finished. The result is a WebP data URL in the attribute data-picture of <html>.
const { width, height, samples } = Object.fromEntries(Object.entries(document.documentElement.dataset).map(([k, v]) => [k, +v]));
const scene = document.getElementById('scene').textContent;
const report = (name, value) => { document.documentElement.dataset[name] = value; };

const LIBRARY = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uSize; uniform uint uPass; uniform sampler2D uLight, uSurface, uShape;
layout(location = 0) out vec4 outLight; layout(location = 1) out vec4 outSurface; layout(location = 2) out vec4 outShape;
struct Mat { vec3 color; float gloss; float rough; vec3 glow; };
Mat matte(vec3 c) { return Mat(c, 0., 1., vec3(0)); }
Mat paint(vec3 c) { return Mat(c, .04, .25, vec3(0)); }
Mat metal(vec3 c) { return Mat(c, .8, .2, vec3(0)); }
Mat lamp(vec3 c) { return Mat(vec3(0), 0., 1., c); }
uint seed;
float rnd() { seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; w = (w >> 22u) ^ w; return float(w) / 4294967295.; }
float sq(float x) { return x * x; } // pow() of a negative number is undefined, use this
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// Shapes: p is the point, c the centre, h half the size, r the radius. All lengths in metres, y is up.
float box(vec3 p, vec3 c, vec3 h) { vec3 q = abs(p - c) - h; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float rbox(vec3 p, vec3 c, vec3 h, float r) { return box(p, c, h - r) - r; }
float ball(vec3 p, vec3 c, float r) { return length(p - c) - r; }
float cyl(vec3 p, vec3 c, float r, float h) { p -= c; vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float egg(vec3 p, vec3 c, vec3 h) { return (length((p - c) / h) - 1.) * min(h.x, min(h.y, h.z)); }
float rod(vec3 p, vec3 a, vec3 b, float r) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0., 1.)) - r; }
float ring(vec3 p, vec3 c, float R, float r) { p -= c; return length(vec2(length(p.xz) - R, p.y)) - r; }
float cut(float a, float b) { return max(a, -b); }
float repeat(float x, float step_) { return x - step_ * round(x / step_); }
void add(inout vec2 a, float d, float id) { if (d < a.x) a = vec2(d, id); }
// Boards along x, for floors and wood: colour with joints and grain
vec3 boards(vec2 p, float w, vec3 c) { float row = floor(p.y / w), len = 1.9, x = p.x + hash(row) * len, col = floor(x / len);
  float tone = .82 + .3 * hash(vec2(row, col)); float grain = fbm(vec2(x * 1.6 + hash(row) * 40., p.y * 34.));
  float gap = smoothstep(.0, .004, min(abs(fract(p.y / w) - .0) * w, (1. - fract(p.y / w)) * w)) * smoothstep(.0, .004, min(fract(x / len), 1. - fract(x / len)) * len);
  return c * tone * mix(.78, 1.12, grain) * mix(.35, 1., gap); }
// Natural surfaces. Solid wood with growth rings and pores, the fibres run along x, so a cut end shows end grain. For other directions swap the axes: p.yxz, p.zyx
float noise(vec3 p) { float i = floor(p.z), f = p.z - i; f = f * f * (3. - 2. * f); return mix(noise(p.xy + i * vec2(37.2, 17.7)), noise(p.xy + (i + 1.) * vec2(37.2, 17.7)), f); }
float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s; }
float grain(vec3 p) { float r = length(p.yz + vec2(.09, .13) + .022 * (vec2(noise(vec2(p.x * 1.7, 3.)), noise(vec2(p.x * 1.3, 9.))) - .5)) + .012 * fbm(p * vec3(2.5, 9., 9.));
  float rings = r * 150. + 2.6 * noise(vec2(r * 45., 5.)), year = hash(floor(rings)), ring = fract(rings);
  ring = smoothstep(0., .8, ring) * (1. - smoothstep(.84, 1., ring)) * (.45 + .55 * year);
  return clamp(.40 * ring + .34 * noise(p * vec3(9., 520., 520.)) + .55 * smoothstep(.58, .85, noise(p * vec3(48., 1700., 1700.))), 0., 1.); } // 0 light and high, 1 dark and deep
vec3 wood(vec3 p, vec3 c) { float g = grain(p); return c * mix(vec3(1.16, 1.15, 1.11), vec3(.60, .54, .48), g) * (.86 + .28 * fbm(p * vec3(1.5, 14., 14.))); }
// Where things wear and where dirt collects, r is how far it reaches: 0 on a flat surface, 1 at an outer edge or deep in a corner
vec2 map(vec3 p);
float edges(vec3 p, vec3 n, float r) { return clamp(1. + map(p - n * r).x / r, 0., 1.); }
float corners(vec3 p, vec3 n, float r) { return clamp(1. - map(p + n * r).x / r, 0., 1.); }
#define SUN_DIR vec3(-.6, .62, .5)
#define SUN vec3(5.2, 4.7, 4.0)
#define SUN_SIZE .012
#define SKY vec3(.95, 1.02, 1.12)
#define EXPOSURE 1.
#define FOCUS 0.
#define APERTURE 0.
#define BACKDROP vec4(0)
#define LAMP vec3(0)
#define LAMP_AT vec3(0)
#define LAMP_SIZE .1
`;
const TRACER = `
// relief(id, p) of the scene is a height in metres: it only tilts the light on the surface, so fine grain costs next to nothing
vec3 tilt(float id, vec3 p, vec3 n, float t) { vec2 e = vec2(1, -1) * max(.00025, t * .0004); vec3 g = (e.xyy * relief(id, p + e.xyy) + e.yyx * relief(id, p + e.yyx) + e.yxy * relief(id, p + e.yxy) + e.xxx * relief(id, p + e.xxx)) / (4. * e.x * e.x);
  return normalize(n - g + n * dot(g, n)); }
vec3 normalAt(vec3 p) { vec2 e = vec2(1, -1) * .0006; return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }
float march(vec3 o, vec3 d, float far, out float id) { float t = .0; id = -1.;
  for (int i = 0; i < 160; i++) { vec2 h = map(o + d * t); if (h.x < .0003 + .0001 * t) { id = h.y; return t; } t += h.x * .92; if (t > far) { id = -1.; return -1.; } id = h.y; }
  return t; }
vec3 around(vec3 n, float cosMax) { float z = mix(cosMax, 1., rnd()), a = 6.2831853 * rnd(), r = sqrt(max(0., 1. - z * z));
  vec3 u = normalize(cross(n, abs(n.y) < .9 ? vec3(0, 1, 0) : vec3(1, 0, 0))); return normalize(u * cos(a) * r + cross(n, u) * sin(a) * r + n * z); }
vec3 diffuse(vec3 n) { float a = 6.2831853 * rnd(), z = rnd() * 2. - 1., r = sqrt(max(0., 1. - z * z)); return normalize(n + vec3(r * cos(a), r * sin(a), z) * .999); }
void main() {
  seed = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uPass * 26699u + 7u; rnd(); rnd();
  vec2 uv = (gl_FragCoord.xy + vec2(rnd(), rnd()) - .5 * uSize) / uSize.y;
  vec3 w = normalize(LOOK - EYE), u = normalize(cross(w, vec3(0, 1, 0))), v = cross(u, w);
  vec3 o = EYE, d = normalize(u * uv.x + v * uv.y + w / (2. * tan(radians(FOV) * .5)));
  if (APERTURE > 0.) { vec3 f = o + d * (FOCUS / dot(d, w)); float a = 6.2831853 * rnd(), r = APERTURE * sqrt(rnd()); o += u * cos(a) * r + v * sin(a) * r; d = normalize(f - o); }
  vec3 light = vec3(0), through = vec3(1), sun = normalize(SUN_DIR); float alpha = 1.; vec3 first = vec3(1), shape = vec3(0); float far = 60.;
  for (int bounce = 0; bounce < 6; bounce++) {
    float id; float t = march(o, d, 60., id);
    if (t < 0.) { if (bounce == 0) { light = BACKDROP.rgb * BACKDROP.a; alpha = BACKDROP.a; } else light += through * min(SKY, vec3(8)); break; }
    vec3 p = o + d * t, n = normalAt(p); Mat m = material(id, p, n);
    light += through * m.glow;
    if (dot(n, d) > 0.) n = -n;
    vec3 flat_ = n; n = tilt(id, p, n, t);
    if (bounce == 0) { first = max(m.color, vec3(.03)); shape = n; far = t; }
    o = p + flat_ * .0025;
    float fresnel = m.gloss + (1. - m.gloss) * .6 * pow(1. - max(0., dot(n, -d)), 5.) * step(.001, m.gloss);
    // The sun: its light on the surface and its reflection in a glossy one
    vec3 s = around(sun, 1. - SUN_SIZE * SUN_SIZE); float k = dot(n, s), hit;
    if (k > 0. && dot(flat_, s) > 0. && march(o, s, 40., hit) < 0.) { float c = .35 * m.rough * m.rough + .002, shine = m.gloss > 0. ? fresnel * exp((dot(reflect(d, n), s) - 1.) / c) / (2. * c) : 0.;
      light += min(through * SUN * ((1. - fresnel) * m.color * k + shine * mix(vec3(1), m.color, step(.5, m.gloss))), vec3(12)); }
    if (rnd() < fresnel) { d = around(reflect(d, n), 1. - .35 * m.rough * m.rough); if (dot(d, flat_) <= 0.) break; if (m.gloss > .5) through *= m.color; continue; }
    through *= m.color;
    if (LAMP != vec3(0)) { // a lamp shines from a ball around LAMP_AT; its own shade inside the ball does not block it
      vec3 to = LAMP_AT + LAMP_SIZE * .7 * around(vec3(0, 1, 0), -1.) - o; float far2 = length(to); to /= far2; k = dot(n, to);
      if (k > 0. && far2 > LAMP_SIZE && march(o, to, far2 - LAMP_SIZE, hit) < 0.) light += min(through * LAMP * k / (far2 * far2), vec3(12)); }
    d = diffuse(n); if (dot(d, flat_) <= 0.) d = reflect(d, flat_);
    if (bounce > 2) { float q = max(through.r, max(through.g, through.b)); if (rnd() > q) break; through /= q; }
  }
  if (any(isnan(light))) light = vec3(0);
  // Light and surface colour are kept apart, so that the smoothing below never blurs a pattern
  light = min(light, first * 16.); float l = dot(light, vec3(.3, .6, .1)); ivec2 at = ivec2(gl_FragCoord.xy);
  outLight = texelFetch(uLight, at, 0) + vec4(light, alpha);
  outSurface = texelFetch(uSurface, at, 0) + vec4(first, l * l);
  outShape = texelFetch(uShape, at, 0) + vec4(shape, far);
}`;
// Removes the noise: averages the light of neighbours that lie on the same surface and differ no more than the noise explains
const SMOOTH = `#version 300 es
precision highp float; uniform sampler2D uLight, uShape; uniform int uStep; out vec4 outColor;
const vec3 LUM = vec3(.3, .6, .1);
void main() { ivec2 at = ivec2(gl_FragCoord.xy), size = textureSize(uLight, 0); vec4 c = texelFetch(uLight, at, 0), g = texelFetch(uShape, at, 0);
  float noise = 0., w0 = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float k = float((2 - abs(x)) * (2 - abs(y))); noise += k * texelFetch(uLight, clamp(at + ivec2(x, y), ivec2(0), size - 1), 0).a; w0 += k; }
  float limit = 2.6 * sqrt(max(noise / w0, 0.)) + .004, l = dot(c.rgb, LUM), sum = 0.; vec4 total = vec4(0); float k[3] = float[3](.375, .25, .0625);
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { ivec2 q = at + ivec2(x, y) * uStep; if (any(lessThan(q, ivec2(0))) || any(greaterThanEqual(q, size))) continue;
    vec4 n = texelFetch(uLight, q, 0), h = texelFetch(uShape, q, 0);
    float w = k[abs(x)] * k[abs(y)] * pow(max(0., dot(g.xyz, h.xyz)), 48.) * exp(-abs(g.w - h.w) / (.02 * g.w * float(uStep) * .5 + .01)) * exp(-abs(dot(n.rgb, LUM) - l) / limit);
    if (x == 0 && y == 0) w = k[0] * k[0];
    total += vec4(n.rgb * w, n.a * w * w); sum += w; }
  outColor = vec4(total.rgb / sum, total.a / (sum * sum)); }`;
const AVERAGE = `#version 300 es
precision highp float; uniform sampler2D uLight, uSurface; uniform float uCount; out vec4 outColor;
float sq(float x) { return x * x; }
void main() { ivec2 at = ivec2(gl_FragCoord.xy); vec4 s = texelFetch(uLight, at, 0); vec4 f = texelFetch(uSurface, at, 0) / uCount; const vec3 LUM = vec3(.3, .6, .1); float l = dot(s.rgb, LUM) / uCount;
  outColor = vec4(s.rgb / uCount / max(f.rgb, .001), max(0., f.a - l * l) / uCount / sq(max(dot(f.rgb, LUM), .001))); }`;
const SHOW = `#version 300 es
precision highp float; uniform sampler2D uLight, uSurface, uSum; uniform float uCount, uExposure, uFilm; out vec4 outColor;
void main() { ivec2 at = ivec2(gl_FragCoord.xy); float a = texelFetch(uSum, at, 0).a / uCount;
  vec3 c = texelFetch(uLight, at, 0).rgb * texelFetch(uSurface, at, 0).rgb / uCount / max(a, .0001) * uExposure;
  c = mix(c, .7 + .3 * (1. - exp(-(c - .7) / .3)), step(.7, c)); // soft highlights, everything below stays exactly as chosen
  c = mix(c * 12.92, 1.055 * pow(max(c, .0001), vec3(1. / 2.4)) - .055, step(.0031308, c));
  if (uFilm > 0.) { // like a photo: more contrast, darker corners, a little film grain
    vec2 q = gl_FragCoord.xy / vec2(textureSize(uSum, 0)) - .5; c = mix(c, c * c * (3. - 2. * c), .45 * uFilm) * (1. - .45 * uFilm * dot(q, q));
    c += .022 * uFilm * (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5); }
  outColor = vec4(clamp(c, 0., 1.) * a, a); }`;

let gl;
try {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('This computer cannot render pictures (no WebGL 2).');
  const program = (source) => {
    const pr = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }'], [gl.FRAGMENT_SHADER, source]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, text); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    return pr;
  };
  // "#line 1" lets error messages count the lines of the scene file
  const defined = [...scene.matchAll(/^\s*#define\s+(\w+)/gm)].map((m) => m[1]);
  const library = LIBRARY.split('\n').filter((l) => !defined.includes(l.match(/^#define (\w+)/)?.[1])).join('\n');
  const number = (name, otherwise) => +(scene.match(new RegExp(`^\\s*#define\\s+${name}\\s+([\\d.]+)`, 'm'))?.[1] ?? otherwise);
  const flat = /\bfloat\s+relief\s*\(/.test(scene) ? '' : 'float relief(float id, vec3 p) { return 0.; }';
  const trace = program(`${library}\n${document.getElementById('colors').textContent}\n#line 1\n${scene}\n${flat}\n${TRACER}`);
  const texture = () => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  };
  const target = (count) => {
    const frame = gl.createFramebuffer(), textures = Array.from({ length: count }, texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    textures.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return { frame, textures };
  };
  /** Runs one program over the whole picture. inputs: name of the sampler to texture */
  const run = (pr, to, inputs, values = {}, tile = 0) => {
    gl.useProgram(pr);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to);
    Object.entries(inputs).forEach(([name, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(pr, name), i); });
    for (const [name, [type, ...v]] of Object.entries(values)) gl[`uniform${type}`](gl.getUniformLocation(pr, name), ...v);
    const step = tile || Math.max(width, height);
    for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) { gl.scissor(x, y, step, step); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); }
  };
  gl.viewport(0, 0, width, height);
  gl.enable(gl.SCISSOR_TEST);

  let [from, to] = [target(3), target(3)];
  for (let pass = 0; pass < samples; pass++) {
    [from, to] = [to, from];
    const [uLight, uSurface, uShape] = from.textures;
    run(trace, to.frame, { uLight, uSurface, uShape }, { uSize: ['2f', width, height], uPass: ['1ui', pass] }, 200); // small steps, so that the graphics driver does not give up
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); // wait for the graphics card
  }
  const [uSum, uSurface, shapeSum] = to.textures;
  const uCount = ['1f', samples];
  const shape = target(1);
  run(program(`#version 300 es
precision highp float; uniform sampler2D uShape; uniform float uCount; out vec4 o;
void main() { vec4 s = texelFetch(uShape, ivec2(gl_FragCoord.xy), 0) / uCount; o = vec4(normalize(s.xyz + 1e-5), s.w); }`), shape.frame, { uShape: shapeSum }, { uCount });
  let [smooth, next] = [target(1), target(1)];
  run(program(AVERAGE), smooth.frame, { uLight: uSum, uSurface }, { uCount });
  const smoothing = program(SMOOTH);
  for (const step of [1, 2, 4, 8, 16]) { run(smoothing, next.frame, { uLight: smooth.textures[0], uShape: shape.textures[0] }, { uStep: ['1i', step] }); [smooth, next] = [next, smooth]; }
  run(program(SHOW), null, { uLight: smooth.textures[0], uSurface, uSum }, { uCount, uExposure: ['1f', number('EXPOSURE', 1)], uFilm: ['1f', number('FILM', 0)] });
  if (gl.isContextLost()) throw new Error();
  report('picture', canvas.toDataURL('image/webp', 0.86));
} catch (e) { report('error', gl?.isContextLost() ? 'The graphics card gave up, the scene is too expensive. Skip groups of shapes with a box around them, see the picture guide.' : e.message); }
