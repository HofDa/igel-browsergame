import {
  bakeBeutezugTerrainOverlay,
  BZ_TERRAIN_CHUNK_WIDTH
} from './BeutezugTerrainBake';
import { BZ_WORLD_HEIGHT, type BeutezugWorldData } from './BeutezugWorld';

const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

/**
 * 1:1 Studio Pixel-Art WebGL2 Fragment Shader for South Tyrol Beutezug terrain chunks.
 * Executes the exact integer-multiply hash, 8-octave noise-warped biomes, Bayer 4x4 twilight sky,
 * 3 layered alpine mountain ridges, stars, Reschensee full moon, regional ground pads, Catmull-Rom trails,
 * and source-over micro-flora/water overlay in a single <1ms GPU draw call (zero readPixels stall!).
 */
const FRAG_SRC = `#version 300 es
precision highp float;
precision highp int;

uniform float u_x0;
uniform float u_cw;
uniform float u_height;
uniform int u_padCount;
uniform vec4 u_padRect[8];
uniform vec4 u_padMeta[8]; // (kind, margin, sharp, 0)
uniform sampler2D u_trailTex;
uniform sampler2D u_overlayTex;

out vec4 outColor;

const float SKY_BOTTOM = 162.0;
const float INV_U32 = 2.3283064370807974e-10;

float hashInt(int x, int y, int seed) {
  uint n = uint(x) * 374761393u + uint(y) * 668265263u + uint(seed) * 1442695041u;
  n = (n ^ (n >> 13u)) * 1274126177u;
  return float(n ^ (n >> 16u)) * INV_U32;
}

float sstep(float t) {
  return t * t * (3.0 - 2.0 * t);
}

float valueNoise(vec2 p, int seed) {
  vec2 fl = floor(p);
  int xi = int(fl.x);
  int yi = int(fl.y);
  float xf = sstep(p.x - fl.x);
  float yf = sstep(p.y - fl.y);
  float v00 = hashInt(xi, yi, seed);
  float v10 = hashInt(xi + 1, yi, seed);
  float v01 = hashInt(xi, yi + 1, seed);
  float v11 = hashInt(xi + 1, yi + 1, seed);
  return mix(mix(v00, v10, xf), mix(v01, v11, xf), yf);
}

float fbm3(vec2 p, float scale, int seed) {
  vec2 q = p * scale;
  return valueNoise(q, seed) * 0.62
       + valueNoise(q * 2.13, seed + 17) * 0.27
       + valueNoise(q * 4.31, seed + 37) * 0.11;
}

float fbm2(vec2 p, float scale, int seed) {
  vec2 q = p * scale;
  return valueNoise(q, seed) * 0.68
       + valueNoise(q * 2.13, seed + 17) * 0.32;
}

vec3 rgb(int hex) {
  return vec3(float((hex >> 16) & 255), float((hex >> 8) & 255), float(hex & 255)) / 255.0;
}

const float SKY_X[7] = float[7](900.0, 3300.0, 5850.0, 8300.0, 10700.0, 13100.0, 15600.0);
const int SKY_TOP[7] = int[7](0x091524, 0x1a201a, 0x14212c, 0x12222f, 0x181b25, 0x122224, 0x111c2b);
const int SKY_MID[7] = int[7](0x183450, 0x49442e, 0x453b54, 0x3b3d54, 0x3e3942, 0x2c4a48, 0x46344c);
const int SKY_HOR[7] = int[7](0x497ea6, 0xebb15c, 0xdd7c90, 0xd97d8e, 0xd68e56, 0xa6a86a, 0xd97588);
const int MTN_FAR[7] = int[7](0x1a344c, 0x3e3a30, 0x343044, 0x2e3545, 0x312e36, 0x253c3d, 0x3c3244);
const int MTN_NEAR[7] = int[7](0x102130, 0x21241c, 0x1a202a, 0x16222c, 0x1a1e22, 0x142423, 0x18212b);

const float BAYER4[16] = float[16](
  0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0,
  3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0
);

vec3 sampleSkyAndMountains(float wx, float wy) {
  int seg = 0;
  float st = 0.0;
  if (wx <= SKY_X[0]) {
    seg = 0; st = 0.0;
  } else if (wx >= SKY_X[6]) {
    seg = 5; st = 1.0;
  } else {
    for (int i = 1; i < 7; i++) {
      if (wx <= SKY_X[i]) {
        seg = i - 1;
        st = sstep((wx - SKY_X[i - 1]) / (SKY_X[i] - SKY_X[i - 1]));
        break;
      }
    }
  }
  vec3 cTop = mix(rgb(SKY_TOP[seg]), rgb(SKY_TOP[seg + 1]), st);
  vec3 cMid = mix(rgb(SKY_MID[seg]), rgb(SKY_MID[seg + 1]), st);
  vec3 cHor = mix(rgb(SKY_HOR[seg]), rgb(SKY_HOR[seg + 1]), st);
  vec3 cFar = mix(rgb(MTN_FAR[seg]), rgb(MTN_FAR[seg + 1]), st);
  vec3 cNear = mix(rgb(MTN_NEAR[seg]), rgb(MTN_NEAR[seg + 1]), st);

  float farPeak = abs(sin(wx * 0.0021 + 0.7) * 44.0 + cos(wx * 0.0063) * 20.0 + sin(wx * 0.0155) * 9.0) + 26.0;
  float midPeak = abs(sin(wx * 0.0036 + 2.1) * 32.0 + cos(wx * 0.0094) * 14.0 + sin(wx * 0.023) * 6.0) + 16.0;
  float nearPeak = abs(sin(wx * 0.0052 + 4.3) * 20.0 + cos(wx * 0.014) * 9.0) + 8.0;
  float yFar = floor(SKY_BOTTOM - farPeak + 0.5);
  float yMid = floor(SKY_BOTTOM - midPeak + 0.5);
  float yNear = floor(SKY_BOTTOM - nearPeak + 0.5);

  vec3 col;
  if (wy >= yNear) {
    float tn = hashInt(int(wx) >> 1, int(wy) >> 1, 991);
    col = (wy - yNear < 3.0 && tn > 0.48) ? mix(cNear, rgb(0x263d2d), 0.38) : cNear;
  } else if (wy >= yMid) {
    bool ridge = (wy - yMid < 3.0) && (((int(wx) + int(wy)) & 1) == 0);
    col = ridge ? mix(cFar, cHor, 0.28) : mix(cFar, cNear, 0.56);
  } else if (wy >= yFar) {
    bool lit = (cos(wx * 0.0021 + 0.7) * 0.6 + sin(wx * 0.0155) * 0.4) > 0.12;
    bool snow = (wy - yFar < 11.0) && lit && valueNoise(vec2(wx * 0.045, wy * 0.08), 733) > 0.54;
    col = snow ? mix(rgb(0xdfe8f0), cHor, 0.25) : (lit ? mix(cFar, cHor, 0.28) : cFar);
  } else {
    float t = wy / SKY_BOTTOM;
    float bayer = BAYER4[((int(wy) & 3) << 2) | (int(wx) & 3)] * 0.0625;
    if (t < 0.56) {
      float q = clamp(floor((t / 0.56) * 10.0 + bayer) * 0.1, 0.0, 1.0);
      col = mix(cTop, cMid, q);
    } else {
      float q = clamp(floor(((t - 0.56) / 0.44) * 10.0 + bayer) * 0.1, 0.0, 1.0);
      col = mix(cMid, cHor, q);
    }
    // Crisp 1 px alpine stars
    int cell = int(floor(wx / 48.0));
    float sx = float(cell) * 48.0 + floor(hashInt(cell, 1, 611) * 44.0);
    float sy = 6.0 + floor(hashInt(cell, 2, 613) * 86.0);
    float bright = hashInt(cell, 3, 617);
    if (bright >= 0.35) {
      float dx = abs(wx - sx);
      float dy = abs(wy - sy);
      if (dx < 0.5 && dy < 0.5) {
        vec3 sc = bright > 0.8 ? rgb(0xfff7d8) : (bright > 0.58 ? vec3(1.0, 244.0/255.0, 210.0/255.0) : vec3(218.0/255.0, 236.0/255.0, 1.0));
        float sa = bright > 0.8 ? 1.0 : (bright > 0.58 ? 0.78 : 0.48);
        col = mix(col, sc, sa);
      } else if (bright > 0.82 && ((dx < 1.5 && dy < 0.5) || (dy < 1.5 && dx < 0.5))) {
        col = mix(col, vec3(1.0, 245.0/255.0, 214.0/255.0), 0.42);
      }
    }
  }

  // Full moon hovering over Reschensee (x = 540, y = 52)
  if (wx > 480.0 && wx < 600.0 && wy < 110.0) {
    vec2 dm = vec2(wx - 540.0, wy - 52.0);
    float d46 = dot(dm, dm) / (46.0 * 46.0);
    if (d46 <= 1.0) {
      float a = d46 > 0.82 ? 0.15 * (1.0 - d46) * 5.55 : 0.15;
      col = mix(col, vec3(138.0, 205.0, 238.0) / 255.0, clamp(a, 0.0, 1.0));
    }
    float d30 = dot(dm, dm) / (30.0 * 30.0);
    if (d30 <= 1.0) {
      float a = d30 > 0.82 ? 0.22 * (1.0 - d30) * 5.55 : 0.22;
      col = mix(col, vec3(196.0, 232.0, 248.0) / 255.0, clamp(a, 0.0, 1.0));
    }
    float d18 = dot(dm, dm) / (18.0 * 18.0);
    if (d18 <= 1.0) {
      float a = d18 > 0.82 ? (1.0 - d18) * 5.55 : 1.0;
      col = mix(col, vec3(255.0, 245.0, 207.0) / 255.0, clamp(a, 0.0, 1.0));
      vec2 c1 = (vec2(wx - 534.0, wy - 48.0)) / vec2(4.0, 3.0);
      vec2 c2 = (vec2(wx - 546.0, wy - 56.0)) / vec2(5.0, 4.0);
      vec2 c3 = (vec2(wx - 543.0, wy - 44.0)) / vec2(3.0, 2.0);
      if (dot(c1, c1) <= 1.0 || dot(c2, c2) <= 1.0 || dot(c3, c3) <= 1.0) {
        col = mix(col, vec3(194.0, 186.0, 154.0) / 255.0, 0.42);
      }
    }
  }
  return col;
}

const int BIOME_TONES[35] = int[35](
  0x1c2b26, 0x25382e, 0x324735, 0x46593b, 0x5d6d46,
  0x45452c, 0x5a5732, 0x716a3a, 0x8a7f45, 0xa39352,
  0x24452e, 0x2e5634, 0x3a6638, 0x4a763c, 0x5b8541,
  0x364428, 0x48562d, 0x5d6733, 0x74773b, 0x8d8946,
  0x223328, 0x2d4332, 0x384f34, 0x4a5a30, 0x626a38,
  0x21462f, 0x2a5734, 0x356a3a, 0x437c3f, 0x548e45,
  0x223d2e, 0x2c4e33, 0x395e37, 0x496d3b, 0x5c7f41
);
const int LARCH_TONES[5] = int[5](0x3d4427, 0x51542b, 0x686432, 0x7f753a, 0x99884a);
const int HAY_TONES[5] = int[5](0x36472a, 0x4b5c2c, 0x626e31, 0x78803e, 0x9a934c);
const int SEEP_TONES[5] = int[5](0x23472d, 0x2f5a34, 0x3d6d3a, 0x4e7f40, 0x649147);
const int SOIL_TONES[4] = int[4](0x2a1d16, 0x3a2a1e, 0x4b3626, 0x5f4630);

vec3 sampleMacroGround(float px, float py, ivec2 halfCoord) {
  vec2 p = vec2(px, py);
  float nMacro = fbm3(p, 0.018, 101);
  float nDetail = valueNoise(p * 0.095, 211);
  float nWarpRaw = fbm2(p, 0.042, 307);
  float dither = hashInt(int(px) >> 1, int(py) >> 1, 419);
  float nWarp = (nWarpRaw - 0.5) * 0.66 + (dither - 0.5) * 0.08;
  float relief = nMacro * 0.58 + nDetail * 0.42 + (dither - 0.5) * 0.09;

  float bx = px + (nWarpRaw - 0.5) * 190.0 + (dither - 0.5) * 26.0;
  int biome = bx < 2000.0 ? 0 : bx < 4600.0 ? 1 : bx < 7100.0 ? 2 : bx < 9500.0 ? 3 : bx < 11900.0 ? 4 : bx < 14300.0 ? 5 : 6;

  int padKind = 0;
  float padWeight = 0.0;
  float padEdgeDist = 99.0;
  for (int i = 0; i < 8; i++) {
    if (i >= u_padCount) break;
    vec4 r = u_padRect[i];
    vec4 m = u_padMeta[i];
    if (px < r.x - m.y || px > r.z + m.y || py < r.y - m.y || py > r.w + m.y) continue;
    float dx = min(px - r.x, r.z - px);
    float dy = min(py - r.y, r.w - py);
    float d = min(dx, dy);
    float w = m.z > 0.5 ? (d >= 0.0 ? 1.0 : 0.0) : (clamp((d + 16.0) / 34.0, 0.0, 1.0) + nWarp * 0.65);
    if (w > padWeight) {
      padWeight = w;
      padKind = int(m.x + 0.5);
      padEdgeDist = d;
    }
  }

  float trail = texelFetch(u_trailTex, halfCoord, 0).r;
  float pathW = trail + nWarp;
  int hex = 0x2c4e33;

  if (padKind == 1 && padWeight > 0.52) {
    int ipx = int(px);
    int ipy = int(py);
    int row = ipy >> 3;
    int u = (ipx + row * 4) % 9;
    int v = ipy & 7;
    float stone = hashInt(ipx - u, row, 87);
    bool corner = (u == 1 || u == 8) && (v == 1 || v == 7);
    if (padEdgeDist < 3.0) hex = dither > 0.55 ? 0x4a463d : 0x6c675f;
    else if (u == 0 || v == 0 || corner) hex = (padEdgeDist < 12.0 || relief < 0.24) && dither > 0.5 ? 0x3c5f36 : 0x4d463e;
    else if (u == 8 || v == 7) hex = 0x5f544c;
    else if (v == 1 && stone > 0.3) hex = 0x8e7d6e;
    else hex = stone < 0.4 ? 0x7a655b : (stone < 0.62 ? 0x736d64 : (stone < 0.84 ? 0x6e6060 : 0x847259));
  } else if (padKind == 2 && padWeight > 0.5) {
    float grit = relief * 0.68 + dither * 0.32;
    hex = grit > 0.66 ? 0x9ca4a8 : (grit < 0.35 ? 0x636c72 : 0x7e878c);
  } else if (padKind == 5 && padWeight > 0.52 && pathW < 0.42) {
    int furrow = (int(py) + int(floor(sin(px / 57.0) * 2.0 + 0.5))) % 10;
    float crumb = relief * 0.6 + dither * 0.4;
    if (padWeight < 0.6) hex = SOIL_TONES[1];
    else if (furrow < 2) hex = SOIL_TONES[0];
    else if (furrow < 4) hex = crumb > 0.6 ? SOIL_TONES[2] : SOIL_TONES[1];
    else hex = crumb > 0.55 ? SOIL_TONES[3] : SOIL_TONES[2];
  } else if (pathW > 0.53) {
    float dust = relief - max(0.0, 0.86 - pathW) * 0.85;
    hex = dust < 0.19 ? 0x4e3c29 : dust < 0.37 ? 0x5d4430 : dust < 0.5 ? 0x6b4f39 : dust < 0.64 ? 0x785a41 : 0x88684b;
  } else if (pathW > 0.41) {
    hex = dither > 0.48 ? 0x4e3c29 : 0x355031;
  } else if (padKind == 6 && padWeight > 0.56) {
    float yard = relief * 0.66 + dither * 0.34;
    if (padWeight < 0.72 && dither > 0.55) hex = 0x355031;
    else hex = yard > 0.68 ? 0x766248 : yard > 0.44 ? 0x65543e : yard > 0.24 ? 0x534534 : 0x453a2d;
  } else if (padKind == 7 && padWeight > 0.52) {
    float fest = relief * 0.65 + dither * 0.35;
    hex = fest > 0.66 ? 0x69673c : fest > 0.42 ? 0x585934 : fest > 0.22 ? 0x474a2c : 0x3a3e27;
  } else if (padKind == 8 && padWeight > 0.4 + dither * 0.22) {
    if (nDetail > 0.66 && relief < 0.52) hex = dither > 0.55 ? 0x8a5f28 : 0x6b4a22;
    else hex = LARCH_TONES[clamp(int(floor(relief * 6.0 - 0.5)), 0, 4)];
  } else if (padKind == 4 && padWeight > 0.48) {
    float moss = relief - max(0.0, 0.8 - padWeight) * 0.42;
    hex = moss > 0.62 ? 0x638445 : moss > 0.36 ? 0x51723b : 0x3c5f36;
  } else if (padKind == 3 && padWeight > 0.6) {
    hex = relief > 0.62 ? 0x61462d : relief < 0.36 ? 0x3e2d1d : 0x4e3925;
  } else if (padKind == 3 && padWeight > 0.34) {
    hex = (relief + (dither - 0.5) * 0.25) > 0.48 ? 0x464d31 : 0x4a3a29;
  } else {
    float bareNoise = fbm2(p, 0.036, 557);
    if (bareNoise > 0.78 && biome != 5) {
      hex = nDetail > 0.5 ? 0x594632 : 0x4a3a29;
    } else if (bareNoise > 0.73 && biome != 5) {
      hex = dither > 0.5 ? 0x464d31 : 0x365634;
    } else {
      int idx = clamp(int(floor(relief * 6.0 - 0.5)), 0, 4);
      if (biome == 1) {
        float wy = 622.0 + floor(sin(px * 0.0055) * 4.0 + cos(px * 0.013) * 2.0 + 0.5);
        bool seep = py > wy + 10.0 && py < wy + 74.0 + floor((nWarp - 0.1) * 28.0);
        hex = seep ? SEEP_TONES[idx] : BIOME_TONES[biome * 5 + idx];
      } else if (biome == 5 && py > 240.0 && py < 1080.0 && mod(py + px * 0.14 + 14.0 * sin(px / 96.0), 98.0) < 54.0) {
        hex = HAY_TONES[idx];
      } else {
        hex = BIOME_TONES[biome * 5 + idx];
      }
    }
  }
  return rgb(hex);
}

void main() {
  int lx = int(gl_FragCoord.x);
  // Flip Y so texture row 0 = world top (y = 0) matching Phaser's canvas coordinate system!
  int ly = int(u_height) - 1 - int(gl_FragCoord.y);
  float wx = u_x0 + float(lx);
  float wy = float(ly);

  vec3 baseCol;
  if (wy < SKY_BOTTOM) {
    baseCol = sampleSkyAndMountains(wx, wy);
  } else {
    float px = u_x0 + float((lx >> 1) << 1);
    float py = float((ly >> 1) << 1);
    baseCol = sampleMacroGround(px, py, ivec2(lx >> 1, ly >> 1));
  }

  vec4 over = texelFetch(u_overlayTex, ivec2(lx, ly), 0);
  outColor = vec4(mix(baseCol, over.rgb, over.a), 1.0);
}
`;

/**
 * Dedicated offscreen WebGL2 GPU Terrain Synthesizer.
 * Renders a full 512×1280 1:1 pixel-art South Tyrol chunk in a single fragment pass (<2ms GPU)
 * without touching Phaser's internal WebGL state, then blits straight to a Phaser WebGL texture!
 */
class GpuTerrainSynthesizer {
  public readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly trailTex: WebGLTexture;
  private readonly overlayTex: WebGLTexture;
  private readonly uX0: WebGLUniformLocation | null;
  private readonly uCw: WebGLUniformLocation | null;
  private readonly uHeight: WebGLUniformLocation | null;
  private readonly uPadCount: WebGLUniformLocation | null;
  private readonly uPadRect: WebGLUniformLocation | null;
  private readonly uPadMeta: WebGLUniformLocation | null;
  private readonly padRectData = new Float32Array(32);
  private readonly padMetaData = new Float32Array(32);

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = BZ_TERRAIN_CHUNK_WIDTH;
    canvas.height = BZ_WORLD_HEIGHT;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true
    });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.canvas = canvas;
    this.gl = gl;

    const compile = (type: number, src: string): WebGLShader => {
      const sh = gl.createShader(type);
      if (!sh) throw new Error('Shader alloc failed');
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh) ?? 'compile error';
        gl.deleteShader(sh);
        throw new Error(log);
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog) ?? 'link error');
    }
    this.program = prog;
    gl.useProgram(prog);

    this.uX0 = gl.getUniformLocation(prog, 'u_x0');
    this.uCw = gl.getUniformLocation(prog, 'u_cw');
    this.uHeight = gl.getUniformLocation(prog, 'u_height');
    this.uPadCount = gl.getUniformLocation(prog, 'u_padCount');
    this.uPadRect = gl.getUniformLocation(prog, 'u_padRect');
    this.uPadMeta = gl.getUniformLocation(prog, 'u_padMeta');
    gl.uniform1i(gl.getUniformLocation(prog, 'u_trailTex'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'u_overlayTex'), 1);

    const makeTex = (): WebGLTexture => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    this.trailTex = makeTex();
    this.overlayTex = makeTex();
  }

  public renderChunk(chunkIdx: number, world: BeutezugWorldData): { canvas: HTMLCanvasElement; width: number; height: number } {
    const { width, height, x0, trailMask, trailCols, halfRows, overlayPixels, pads } =
      bakeBeutezugTerrainOverlay(chunkIdx, world);
    const gl = this.gl;

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    gl.viewport(0, 0, width, height);
    gl.useProgram(this.program);
    gl.uniform1f(this.uX0, x0);
    gl.uniform1f(this.uCw, width);
    gl.uniform1f(this.uHeight, height);

    const nPads = Math.min(8, pads.length);
    gl.uniform1i(this.uPadCount, nPads);
    for (let i = 0; i < nPads; i++) {
      const p = pads[i]!;
      const o = i * 4;
      this.padRectData[o] = p.x0;
      this.padRectData[o + 1] = p.y0;
      this.padRectData[o + 2] = p.x1;
      this.padRectData[o + 3] = p.y1;
      this.padMetaData[o] = p.kind;
      this.padMetaData[o + 1] = p.margin;
      this.padMetaData[o + 2] = p.sharp;
      this.padMetaData[o + 3] = 0;
    }
    gl.uniform4fv(this.uPadRect, this.padRectData);
    gl.uniform4fv(this.uPadMeta, this.padMetaData);

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.trailTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, trailCols, halfRows, 0, gl.RED, gl.UNSIGNED_BYTE, trailMask);

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.overlayTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, overlayPixels);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return { canvas: this.canvas, width, height };
  }
}

let gpuSynth: GpuTerrainSynthesizer | null | undefined;

/**
 * Attempts GPU-accelerated chunk synthesis via WebGL2 shader.
 * Returns null cleanly if WebGL2 is unavailable (automatically falling back to CPU worker baking).
 */
export function renderBeutezugChunkOnGpu(
  chunkIdx: number,
  world: BeutezugWorldData
): { canvas: HTMLCanvasElement; width: number; height: number } | null {
  if (gpuSynth === undefined) {
    try {
      gpuSynth = typeof document !== 'undefined' ? new GpuTerrainSynthesizer() : null;
    } catch (error) {
      console.warn('[BZ-TERRAIN-GPU] WebGL2 Shader Fallback auf CPU:', error);
      gpuSynth = null;
    }
  }
  if (!gpuSynth) return null;
  try {
    return gpuSynth.renderChunk(chunkIdx, world);
  } catch (error) {
    console.warn('[BZ-TERRAIN-GPU] Shader-Render-Fallback:', error);
    gpuSynth = null;
    return null;
  }
}
