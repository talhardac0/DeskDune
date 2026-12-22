// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 talhardac0
(() => {
  'use strict';
  const $ = s => document.querySelector(s),
    cv = $('#c'),
    Q = new URLSearchParams(location.search);
  const gl = cv.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  const fail = m => {
    $('#load').textContent = m;
    throw new Error(m);
  };
  if (!gl || !gl.getExtension('EXT_color_buffer_float'))
    fail('Bu tarayıcı sahnenin ihtiyaç duyduğu WebGL 2 özelliklerini desteklemiyor.');
  gl.getExtension('OES_texture_float_linear');
  const AN = gl.getExtension('EXT_texture_filter_anisotropic');
  const {
    FLOAT,
    HALF_FLOAT,
    RGBA,
    RGBA16F,
    RGBA32F,
    R32F,
    RED,
    TEXTURE_2D: T2,
    FRAMEBUFFER: FB,
    TRIANGLES,
    LINEAR,
    NEAREST,
    CLAMP_TO_EDGE: CL,
    REPEAT,
  } = gl;
  // ---------- yardımcılar ----------
  function prog(vs, fs) {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      gl.attachShader(p, h);
      p[t] = h;
    }
    gl.linkProgram(p);
    p.chk = () => {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        const e =
          (gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) || '') +
          (gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || '') +
          gl.getProgramInfoLog(p);
        console.error(e);
        fail('Gölgelendirici hatası: ' + e.slice(0, 400));
      }
      p.u = {};
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveUniform(p, i);
        const k = a.name.replace('[0]', '');
        p.u[k] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size };
      }
    };
    return p;
  }
  let cur = null,
    unit = 0;
  function use(p, o) {
    if (cur !== p) {
      gl.useProgram(p);
      cur = p;
    }
    unit = 0;
    for (const s of o) set(s);
  }
  function set(o) {
    for (const k in o) {
      const u = cur.u[k];
      if (!u) continue;
      const v = o[k];
      switch (u.t) {
        case gl.FLOAT:
          gl.uniform1f(u.l, v);
          break;
        case gl.INT:
          gl.uniform1i(u.l, v);
          break;
        case gl.FLOAT_VEC2:
          gl.uniform2fv(u.l, v);
          break;
        case gl.FLOAT_VEC3:
          gl.uniform3fv(u.l, v);
          break;
        case gl.FLOAT_VEC4:
          gl.uniform4fv(u.l, v);
          break;
        case gl.INT_VEC2:
          gl.uniform2iv(u.l, v);
          break;
        case gl.INT_VEC3:
          gl.uniform3iv(u.l, v);
          break;
        case gl.INT_VEC4:
          gl.uniform4iv(u.l, v);
          break;
        case gl.FLOAT_MAT4:
          gl.uniformMatrix4fv(u.l, false, v);
          break;
        default:
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(u.t === gl.SAMPLER_3D ? gl.TEXTURE_3D : T2, v);
          gl.uniform1i(u.l, unit++);
      }
    }
  }
  function tex(w, h, f, o = {}) {
    const t = gl.createTexture();
    gl.bindTexture(T2, t);
    gl.texStorage2D(T2, o.mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, f, w, h);
    gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : o.f || LINEAR);
    gl.texParameteri(T2, gl.TEXTURE_MAG_FILTER, o.f || LINEAR);
    gl.texParameteri(T2, gl.TEXTURE_WRAP_S, o.w || CL);
    gl.texParameteri(T2, gl.TEXTURE_WRAP_T, o.w || CL);
    if (o.an && AN) gl.texParameterf(T2, AN.TEXTURE_MAX_ANISOTROPY_EXT, o.an);
    t.w = w;
    t.h = h;
    return t;
  }
  function fbo(t, d) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(FB, f);
    if (t) gl.framebufferTexture2D(FB, gl.COLOR_ATTACHMENT0, T2, t, 0);
    if (d) gl.framebufferTexture2D(FB, gl.DEPTH_ATTACHMENT, T2, d, 0);
    f.t = t || d;
    f.w = (t || d).w;
    f.h = (t || d).h;
    return f;
  }
  const vao0 = gl.createVertexArray();
  function to(f) {
    gl.bindFramebuffer(FB, f);
    gl.viewport(0, 0, f ? f.w : cv.width, f ? f.h : cv.height);
  }
  function quad(p, f, ...o) {
    to(f);
    gl.bindVertexArray(vao0);
    use(p, o);
    gl.drawArrays(TRIANGLES, 0, 3);
  }
  // ---------- matematik ----------
  const V = (a, b, c) => [a, b, c],
    sub = (a, b) => a.map((x, i) => x - b[i]),
    add = (a, b) => a.map((x, i) => x + b[i]),
    mul = (a, k) => a.map(x => x * k),
    dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
    len = a => Math.hypot(...a),
    nrm = a => mul(a, 1 / len(a)),
    crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    mix = (a, b, t) => a + (b - a) * t,
    clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
    ss = (a, b, x) => {
      x = clamp((x - a) / (b - a), 0, 1);
      return x * x * (3 - 2 * x);
    };
  function mm(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
    return o;
  }
  function look(e, f, u) {
    const r = nrm(crs(f, u)),
      v = crs(r, f);
    return {
      m: [
        r[0],
        v[0],
        -f[0],
        0,
        r[1],
        v[1],
        -f[1],
        0,
        r[2],
        v[2],
        -f[2],
        0,
        -dot(r, e),
        -dot(v, e),
        dot(f, e),
        1,
      ],
      r,
      u: v,
      f,
    };
  }
  const persp = (fy, as, n, f) => {
    const t = 1 / Math.tan(fy / 2);
    return [t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
  };
  const ortho = (w, h, n, f) => [
    1 / w,
    0,
    0,
    0,
    0,
    1 / h,
    0,
    0,
    0,
    0,
    -2 / (f - n),
    0,
    0,
    0,
    -(f + n) / (f - n),
    1,
  ];
  function inv(m) {
    const a = [];
    for (let i = 0; i < 4; i++) {
      a.push([m[i], m[4 + i], m[8 + i], m[12 + i], +(i == 0), +(i == 1), +(i == 2), +(i == 3)]);
    }
    for (let i = 0; i < 4; i++) {
      let p = i;
      for (let j = i; j < 4; j++) if (Math.abs(a[j][i]) > Math.abs(a[p][i])) p = j;
      [a[i], a[p]] = [a[p], a[i]];
      const d = a[i][i];
      a[i] = a[i].map(x => x / d);
      for (let j = 0; j < 4; j++)
        if (j != i) {
          const k = a[j][i];
          a[j] = a[j].map((x, q) => x - k * a[i][q]);
        }
    }
    const o = new Float32Array(16);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r][4 + c];
    return o;
  }
  const azel = (a, e) => {
    a *= Math.PI / 180;
    e *= Math.PI / 180;
    return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
  };
  let seed = 7;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // ---------- ışık düzenleri ----------
  const P = {
    safak: {
      sun: azel(66, 8.5),
      uSunC: [5.6, 3.05, 2.15],
      uZen: [0.17, 0.24, 0.36],
      uMid: [0.5, 0.44, 0.47],
      uHor: [0.92, 0.6, 0.5],
      uGlow: [0.62, 0.3, 0.2],
      uAmb: [0.31, 0.35, 0.47],
      uBounce: [0.18, 0.1, 0.08],
      uAlb: [0.6, 0.405, 0.275],
      sky: [0.05, 0.42, 0.00034, 0.9],
      exp: 0.79,
      sat: 1.08,
      tint: [1, 1, 1.02],
    },
    altin: {
      sun: azel(80, 15),
      uSunC: [7.2, 4.35, 2.45],
      uZen: [0.12, 0.21, 0.28],
      uMid: [0.5, 0.46, 0.4],
      uHor: [1.02, 0.71, 0.47],
      uGlow: [0.62, 0.34, 0.15],
      uAmb: [0.33, 0.38, 0.45],
      uBounce: [0.24, 0.135, 0.075],
      uAlb: [0.585, 0.375, 0.228],
      sky: [0, 0.4, 0.00027, 0.85],
      exp: 0.66,
      sat: 1.03,
      tint: [1, 1, 1],
    },
    alaca: {
      sun: azel(13.5, 3.4),
      uSunC: [6.6, 2.15, 0.72],
      uZen: [0.085, 0.08, 0.135],
      uMid: [0.4, 0.2, 0.17],
      uHor: [1.0, 0.42, 0.17],
      uGlow: [1.05, 0.36, 0.09],
      uAmb: [0.27, 0.2, 0.24],
      uBounce: [0.14, 0.06, 0.034],
      uAlb: [0.62, 0.375, 0.215],
      sky: [0.1, 0.16, 0.00025, 1],
      exp: 0.86,
      sat: 1.05,
      tint: [1, 1, 1],
    },
    gece: {
      sun: azel(58, 27),
      uSunC: [0.4, 0.66, 1.02],
      uZen: [0.0055, 0.011, 0.026],
      uMid: [0.013, 0.027, 0.05],
      uHor: [0.038, 0.066, 0.098],
      uGlow: [0.018, 0.032, 0.05],
      uAmb: [0.026, 0.044, 0.082],
      uBounce: [0.009, 0.013, 0.019],
      uAlb: [0.56, 0.45, 0.35],
      sky: [1, 1, 0.00026, 0.45],
      exp: 1.55,
      sat: 1.06,
      tint: [1, 1, 1],
    },
  };
  const flat = p => ({ ...p, sun: [...p.sun] });
  let L = flat(P[P[Q.get('p')] ? Q.get('p') : 'altin']),
    Lto = null,
    preset = P[Q.get('p')] ? Q.get('p') : 'altin';
  const lerpL = (a, b, t) => {
    for (const k in a)
      a[k] = Array.isArray(a[k]) ? a[k].map((x, i) => mix(x, b[k][i], t)) : mix(a[k], b[k], t);
    a.sun = nrm(a.sun);
  };
  // ---------- programlar ----------
  const pr = {
    bh: prog(FSQ, BAKE_H),
    cp: prog(FSQ, COPY),
    bg: prog(FSQ, BAKE_G),
    bv: prog(FSQ, BAKE_V),
    bs: prog(FSQ, BAKE_S),
    bn: prog(FSQ, BAKE_N),
    bk: prog(FSQ, BAKE_SKIN),
    b3: prog(FSQ, BAKE_3D),
    sim: prog(FSQ, SIM),
    ter: prog(TER_VS, TER_FS),
    sky: prog(SKY_VS, SKY_FS),
    worm: prog(WORM_VS, WORM_FS),
    wd: prog(WORM_VS.replace('precision highp float;', '#define GOLGE\nprecision highp float;'), DEPTH_FS),
    tooth: prog(TOOTH_VS, TOOTH_FS),
    puff: prog(PUFF_VS, PUFF_FS),
    gr: prog(GRAIN_VS, GRAIN_FS),
    dn: prog(FSQ, DOWN),
    up: prog(FSQ, UP),
    fin: prog(FSQ, FINAL),
    wm: prog(FSQ, WORM_MESH),
    rid: prog(RIDER_VS, RIDER_FS),
    th: prog(TH_VS, TH_FS),
    comp: prog(FSQ, COMP),
    dcp: prog(FSQ, DEPCP),
    over: prog(FSQ, OVER),
    ser: prog(FSQ, SER),
  };
  for (const k in pr)
    try {
      pr[k].chk();
    } catch (e) {
      console.error('program:', k);
      throw e;
    }
  // ---------- sabit dokular ----------
  const strips = (p, f, n, ...o) => {
    gl.enable(gl.SCISSOR_TEST);
    for (let i = 0; i < n; i++) {
      const y = Math.floor((f.h * i) / n);
      gl.scissor(0, y, f.w, Math.ceil(f.h / n) + 1);
      quad(p, f, ...o);
    }
    gl.disable(gl.SCISSOR_TEST);
  };
  const HT = tex(2048, 2048, gl.RG32F),
    fHT = fbo(HT);
  strips(pr.bh, fHT, 8, {});
  const GT = tex(4096, 4096, RGBA16F, { an: 4 });
  strips(pr.bg, fbo(GT), 24, {});
  const NZ = tex(512, 512, RGBA16F, { mip: 1, w: REPEAT, an: 8 });
  quad(pr.bn, fbo(NZ), {});
  gl.bindTexture(T2, NZ);
  gl.generateMipmap(T2);
  const SK = tex(2048, 2048, RGBA16F, { mip: 1, w: REPEAT, an: 12 });
  quad(pr.bk, fbo(SK), {});
  gl.bindTexture(T2, SK);
  gl.generateMipmap(T2);
  const N3 = gl.createTexture(),
    N3S = 96;
  {
    gl.bindTexture(gl.TEXTURE_3D, N3);
    gl.texStorage3D(gl.TEXTURE_3D, 1, gl.R8, N3S, N3S, N3S);
    for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_' + k], LINEAR);
    for (const k of 'STR') gl.texParameteri(gl.TEXTURE_3D, gl['TEXTURE_WRAP_' + k], REPEAT);
    const f = gl.createFramebuffer();
    f.w = f.h = N3S;
    for (let z = 0; z < N3S; z++) {
      gl.bindFramebuffer(FB, f);
      gl.framebufferTextureLayer(FB, gl.COLOR_ATTACHMENT0, N3, 0, z);
      quad(pr.b3, f, { uZ: (z + 0.5) / N3S });
    }
  }
  // işlemcideki yükseklik kopyası (imleç ve yerleşim için)
  const CW = 1024,
    CH = 1024,
    LN = Math.log(9000 / 14),
    TH = 0.75;
  let HC;
  {
    const t = tex(CW, CH, RGBA32F, { f: NEAREST }),
      f = fbo(t);
    quad(pr.cp, f, { uTex: HT });
    const b = new Float32Array(CW * CH * 4);
    gl.readPixels(0, 0, CW, CH, RGBA, FLOAT, b);
    HC = new Float32Array(CW * CH);
    for (let i = 0; i < HC.length; i++) HC[i] = b[i * 4];
    gl.deleteTexture(t);
  }
  const w2p = (x, z) => [
    Math.atan2(x, -z) / (2 * TH) + 0.5,
    Math.log(Math.max(Math.hypot(x, z), 14.01) / 14) / LN,
  ];
  function hgt(x, z) {
    let [u, v] = w2p(x, z);
    u = clamp(u * CW - 0.5, 0, CW - 1.01);
    v = clamp(v * CH - 0.5, 0, CH - 1.01);
    const i = u | 0,
      j = v | 0,
      f = u - i,
      g = v - j,
      k = j * CW + i;
    return mix(mix(HC[k], HC[k + 1], f), mix(HC[k + CW], HC[k + CW + 1], f), g);
  }
  const crestX = s => 17 - 0.55 * s + 5 * Math.sin(s * 0.07 + 0.6);
  const FIG = (() => {
    const s = 46,
      x = crestX(s) + 0.25,
      z = -s;
    return [x, z, hgt(x, z), s];
  })();
  // tepe noktaları: savrulan kum
  let crestB,
    crestN = 0,
    bankB,
    bankN = 0;
  {
    seed = 11;
    const a = [];
    const W = [-0.902, 0.431];
    for (let i = 0; i < 34; i++) {
      const s = 17 + rnd() * rnd() * 95,
        x = crestX(s);
      if (Math.abs(Math.atan2(x, s)) < 0.72) a.push(x, hgt(x, -s) + 0.05, -s, 1.5 + rnd() * 1.7);
    }
    for (let i = 0; i < 90000 && a.length < 4 * 250; i++) {
      const an = (rnd() - 0.5) * 1.3,
        r = Math.exp(mix(Math.log(90), Math.log(2300), rnd())),
        x = Math.sin(an) * r,
        z = -Math.cos(an) * r,
        e = r * 0.012 + 1,
        h = hgt(x, z),
        d = (h - hgt(x + W[0] * e, z + W[1] * e)) / e,
        u = (h - hgt(x - W[0] * e, z - W[1] * e)) / e;
      if (d > 0.36 && u > -0.05 && h > 7 + r * 0.006)
        a.push(x, h, z, clamp(r * 0.045, 4, 34) * (0.6 + rnd() * 0.7));
    }
    const mk = d => {
      const v = gl.createVertexArray(),
        b = gl.createBuffer();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 1);
      return v;
    };
    crestB = mk(a);
    crestN = a.length / 4;
    const b = [];
    for (let i = 0; i < 20; i++) {
      const an = (rnd() - 0.5) * 1.2,
        r = mix(380, 1500, rnd()),
        x = Math.sin(an) * r,
        z = -Math.cos(an) * r;
      b.push(x, hgt(x, z), z, mix(26, 70, rnd()) * (r / 900 + 0.4));
    }
    bankB = mk(b);
    bankN = b.length / 4;
  }
  // ızgara dizinleri
  function grid(w, h) {
    const a = new Uint32Array((w - 1) * (h - 1) * 6);
    let k = 0;
    for (let j = 0; j < h - 1; j++)
      for (let i = 0; i < w - 1; i++) {
        const p = j * w + i;
        a[k++] = p;
        a[k++] = p + 1;
        a[k++] = p + w;
        a[k++] = p + 1;
        a[k++] = p + w + 1;
        a[k++] = p + w;
      }
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { v, n: k, s: [w, h] };
  }
  // figür: boyu, yönü ve ayaklarının bastığı kum
  const BOY = 1.4,
    YA = (34 * Math.PI) / 180,
    YON = [Math.sin(YA), -Math.cos(YA)],
    altim = (a, b) => {
      const x = FIG[0] + (YON[1] * a + YON[0] * b) * BOY,
        z = FIG[1] + (YON[1] * b - YON[0] * a) * BOY;
      return (hgt(x, z) - FIG[2]) / BOY;
    },
    BAS = [altim(-0.115, 0.09), altim(0.12, -0.02), altim(-0.3, 0.4)],
    FR = figurKur({ gl, prog, use, tex, fbo, grid, quad, look, mm, ortho }, FIG, YON, BOY, BAS, altim);
  let frG = null,
    frS = '',
    frL = null,
    frN = 0;
  const draw = (g, n) => {
    gl.bindVertexArray(g.v);
    n
      ? gl.drawElementsInstanced(TRIANGLES, g.n, gl.UNSIGNED_INT, 0, n)
      : gl.drawElements(TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
  };
  const CN = 512;
  const slots = [0, 1].map(() => ({ on: false, cv: tex(CN, 3, RGBA32F, { f: NEAREST }) }));
  const TN = [1500, 1000],
    gW = grid(168, 1040),
    gWm = grid(120, 742),
    gWs = grid(56, 300),
    gTo = grid(6, 9),
    gCap = grid(11, 12),
    gCape = grid(22, 30),
    gTh = grid(105, 140);
  for (const s of slots) {
    s.m = [RGBA32F, RGBA16F, RGBA16F].map(f => tex(gW.s[0], gW.s[1], f, { f: NEAREST }));
    s.fm = fbo(s.m[0]);
    for (const i of [1, 2]) gl.framebufferTexture2D(FB, gl.COLOR_ATTACHMENT0 + i, T2, s.m[i], 0);
    gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i));
  }
  const meshU = s => ({ uW0: s.m[0], uW1: s.m[1], uW2: s.m[2], uM: gW.s });
  // ---------- kamera ve hedefler ----------
  const MS = +(Q.get('ms') || 4);
  const EY = 24.2;
  let W = 0,
    Hh = 0,
    fy = (34 * Math.PI) / 180,
    as = 1.6,
    VX = null,
    fVX = null,
    R = {},
    rs = 1,
    cam = {};
  // çok örneklemeli çalışma alanları: büyük (yarım ekran) ve küçük (bölge)
  const TX = 4,
    TY = 6,
    tiles = Array.from({ length: TX * TY }, () => ({ a: -1e9, r: -1e9 }));
  let SB = null,
    SS = null,
    SO = null,
    full = 1,
    depD = [],
    kuy = [],
    hed = null,
    yer = null,
    act = [];
  const msFree = o => {
    for (const k in o || {}) {
      const v = o[k];
      if (v instanceof WebGLTexture) gl.deleteTexture(v);
      else if (v instanceof WebGLFramebuffer) gl.deleteFramebuffer(v);
      else if (v instanceof WebGLRenderbuffer) gl.deleteRenderbuffer(v);
    }
  };
  function msSet(w, h, two = true, ms = MS) {
    const rb = f => {
      const r = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, r);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, f, w, h);
      return r;
    };
    const S = { w, h, c0: rb(RGBA16F), c1: two ? rb(RGBA16F) : null, d: rb(gl.DEPTH_COMPONENT24) };
    const at = (f, p, r) => gl.framebufferRenderbuffer(FB, p, gl.RENDERBUFFER, r);
    S.ms = gl.createFramebuffer();
    gl.bindFramebuffer(FB, S.ms);
    at(0, gl.COLOR_ATTACHMENT0, S.c0);
    at(0, gl.DEPTH_ATTACHMENT, S.d);
    if (two) {
      S.mb = gl.createFramebuffer();
      gl.bindFramebuffer(FB, S.mb);
      at(0, gl.COLOR_ATTACHMENT0, S.c0);
      at(0, gl.COLOR_ATTACHMENT1, S.c1);
      at(0, gl.DEPTH_ATTACHMENT, S.d);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      S.B = tex(w, h, RGBA16F, { f: NEAREST });
      S.fB = fbo(S.B);
    }
    S.A = tex(w, h, RGBA16F, { f: NEAREST });
    S.D = tex(w, h, gl.DEPTH_COMPONENT24, { f: NEAREST });
    S.fA = fbo(S.A, S.D);
    return S;
  }
  // solucan tamponu: bütün yolunu saracak boyda, bir kez ayrılır
  function wormBuf(s) {
    const b = [0, 0, 0, 0],
      T0 = T;
    for (let q = 0; q < 14; q++) {
      T = s.tE + ((s.tDe - s.tE) * q) / 13;
      const a = spine(s, 5),
        c = a.length && box(wormPts(s, a));
      if (c) {
        b[2] = Math.max(b[2], c[2]);
        b[3] = Math.max(b[3], c[3]);
      }
    }
    T = T0;
    if (!b[2]) return;
    const up = x => Math.ceil(x / 64) * 64,
      w = Math.min(up(b[2] + 16), Math.ceil(W * 0.62)),
      h = Math.min(up(b[3] + 16), Hh);
    if (SO && SO.w >= w && SO.h >= h) return;
    const n = [Math.max(w, SO ? SO.w : 0), Math.max(h, SO ? SO.h : 0)];
    msFree(SO);
    SO = msSet(n[0], n[1], false, Math.min(MS, 2));
  }
  function sceneTargets(w, h) {
    for (const k in R) {
      const o = R[k];
      if (o instanceof WebGLTexture) gl.deleteTexture(o);
      else if (o instanceof WebGLFramebuffer) gl.deleteFramebuffer(o);
      else if (o instanceof WebGLRenderbuffer) gl.deleteRenderbuffer(o);
    }
    for (const f of R.bl || []) {
      gl.deleteTexture(f.t);
      gl.deleteFramebuffer(f);
    }
    const eski = R.bk;
    R = {};
    W = w;
    Hh = h;
    cv.width = w;
    cv.height = h;
    R.col = tex(w, h, RGBA16F);
    R.dep = tex(w, h, gl.DEPTH_COMPONENT24, { f: NEAREST });
    R.res = fbo(R.col, R.dep);
    R.fc = fbo(R.col);
    R.toz = fbo(tex(Math.ceil(w / 2), Math.ceil(h / 2), RGBA16F));
    R.A = tex(w, h, RGBA16F, { f: NEAREST });
    R.B = tex(w, h, RGBA16F, { f: NEAREST });
    R.D = tex(w, h, gl.DEPTH_COMPONENT24, { f: NEAREST });
    R.fA = fbo(R.A, R.D);
    R.fB = fbo(R.B);
    [SB, SS, SO, eski].forEach(msFree);
    {
      const w2 = Math.ceil(w * 0.6),
        h2 = Math.ceil(h * 0.5),
        A = tex(w2, h2, RGBA16F, { f: NEAREST }),
        B = tex(w2, h2, RGBA16F, { f: NEAREST }),
        D = tex(w2, h2, gl.DEPTH_COMPONENT24, { f: NEAREST });
      R.bk = { w: w2, h: h2, A, B, D, fA: fbo(A, D), fB: fbo(B) };
    }
    SB = msSet(Math.ceil(w / 3), h);
    SS = msSet(Math.ceil(w / TX), Math.ceil(h / TY));
    SO = null;
    full = 1;
    depD = [];
    act = [];
    kuy = [];
    queueMicrotask(() => slots.forEach(s => s.on && wormBuf(s)));
    R.bl = [];
    let a = w,
      b = h;
    for (let i = 0; i < 7 && Math.min(a, b) > 16; i++) {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      R.bl.push(fbo(tex(a, b, RGBA16F)));
    }
  }
  // yalnız görünebilen üçgenler, tepe çizgisine uyan köşegenlerle
  const NBL = 25;
  let gT = null;
  function terrainIndex() {
    const [w, h] = TN,
      b = new Float32Array(w * h * 4);
    gl.bindFramebuffer(FB, fVX);
    gl.readPixels(0, 0, w, h, RGBA, FLOAT, b);
    const A = new Float32Array(w * h),
      Rr = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      Rr[i] = Math.hypot(b[i * 4], b[i * 4 + 2]);
      A[i] = (b[i * 4 + 1] - EY) / Rr[i];
    }
    const mxA = new Float32Array(w).fill(-9),
      lo = Math.tan((4.1 * Math.PI) / 180 - fy / 2) * 1.12 - 0.03,
      o = new Uint32Array((w - 1) * (h - 1) * 6);
    let k = 0;
    const bs = [0];
    for (let q = 0; q < NBL; q++) {
      const i0 = Math.floor(((w - 1) * q) / NBL),
        i1 = Math.floor(((w - 1) * (q + 1)) / NBL);
      mxA.fill(-9);
      for (let j = 0; j < h - 1; j++) {
        for (let i = i0; i < i1; i++) {
          const p = j * w + i,
            a = A[p],
            c = A[p + 1],
            d = A[p + w],
            e = A[p + w + 1],
            m = Math.max(a, c, d, e),
            mg = 0.005 + 8 / Rr[p];
          if (m < lo - 1 / Rr[p] || m < Math.min(mxA[i], mxA[i + 1]) - mg) continue;
          if (b[p * 4 + 1] + b[(p + w + 1) * 4 + 1] > b[(p + 1) * 4 + 1] + b[(p + w) * 4 + 1]) {
            o[k++] = p;
            o[k++] = p + 1;
            o[k++] = p + w + 1;
            o[k++] = p;
            o[k++] = p + w + 1;
            o[k++] = p + w;
          } else {
            o[k++] = p;
            o[k++] = p + 1;
            o[k++] = p + w;
            o[k++] = p + 1;
            o[k++] = p + w + 1;
            o[k++] = p + w;
          }
        }
        for (let i = i0; i <= i1; i++) if (A[j * w + i] > mxA[i]) mxA[i] = A[j * w + i];
      }
      bs.push(k);
    }
    if (!gT) {
      gT = { v: gl.createVertexArray(), b: gl.createBuffer(), s: TN };
    }
    gl.bindVertexArray(gT.v);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gT.b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, o.subarray(0, k), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gT.n = k;
    gT.bs = bs;
  }
  let lastAs = 0;
  function resize(w, h) {
    sceneTargets(w, h);
    as = w / h;
    fy = (34 * Math.PI) / 180;
    const hf = 2 * Math.atan(Math.tan(fy / 2) * as);
    if (hf < 0.72) fy = 2 * Math.atan(Math.tan(0.36) / as);
    if (hf > 1.36) fy = 2 * Math.atan(Math.tan(0.68) / as);
    if (Math.abs(as - lastAs) > 1e-3) {
      lastAs = as;
      if (!VX) {
        VX = tex(TN[0], TN[1], RGBA32F, { f: NEAREST });
        fVX = fbo(VX);
      }
      cam.ha = Math.min(TH - 0.005, Math.atan(Math.tan(fy / 2) * as) + 0.045);
      to(fVX);
      gl.bindVertexArray(vao0);
      gl.enable(gl.SCISSOR_TEST);
      for (let y = 0; y < TN[1]; y += 100) {
        gl.scissor(0, y, TN[0], 100);
        use(pr.bv, [{ uGrid: [cam.ha, TN[0], TN[1], EY] }]);
        gl.drawArrays(TRIANGLES, 0, 3);
      }
      gl.disable(gl.SCISSOR_TEST);
      terrainIndex();
    }
  }
  const DPR = () => Math.max(devicePixelRatio || 1, 1.5);
  function fit() {
    const d = DPR() * rs;
    resize(Math.max(2, Math.round(innerWidth * d)), Math.max(2, Math.round(innerHeight * d)));
  }
  let mx = 0,
    my = 0,
    sx = 0,
    sy = 0;
  function camera(t) {
    const e = [0, EY, 0];
    const pit = (4.1 * Math.PI) / 180,
      yaw = 0;
    const f = nrm([Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)]);
    const vw = look(e, f, [0, 1, 0]),
      p = persp(fy, as, 8, 16000);
    cam = { ...cam, e, f, r: vw.r, u: vw.u, vp: mm(p, vw.m), pr: [p[14], p[10], 0, 0] };
    cam.iv = inv(cam.vp);
  }
  // ---------- kum benzetimi ----------
  const SW = 1536,
    SH = 1792,
    simT = [0, 1].map(() => fbo(tex(SW, SH, gl.RGBA16F)));
  let si = 0;
  function clearSim() {
    for (const f of simT) {
      to(f);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }
  clearSim();
  const SHT = tex(1536, 1024, gl.RG16F),
    fSH = fbo(SHT);
  let shDirty = 1;
  const SMS = 2048,
    smD = tex(SMS, SMS, gl.DEPTH_COMPONENT24);
  gl.texParameteri(T2, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(T2, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const fSM = fbo(null, smD);
  // ---------- solucan olayları ----------
  const RAD = 15.5,
    LEN = 390;
  let T = 0,
    nextAuto = 11,
    autoI = 0;
  const liftK = (s, d) => {
    const k = clamp(1 - d / 88, 0, 1.2);
    return liftOf(s) * k * k - RAD * 2.5 * ss(LEN - 165, LEN - 50, d);
  };
  const liftOf = s => {
    const x = (T - s.tE) / s.per;
    return s.ride
      ? s.L * (0.75 + 0.25 * Math.sin(T * 0.37))
      : s.L * ss(-0.02, 0.3, x) * (1 - ss(0.55, 0.98, x));
  };
  // yol: yatay düzlemde xz(t), gövde ekseninin kuma göre yüksekliği c(t); 0 = çıkış, 1 = dalış
  function path(s, xz, c, a, b) {
    const M = 2200,
      pts = [],
      g = [],
      S = [0];
    let l = 0,
      prev;
    for (let i = 0; i <= M; i++) {
      const t = a + ((b - a) * i) / M;
      pts.push([t, ...xz(t)]);
      g.push(hgt(pts[i][1], pts[i][2]));
    }
    const step = Math.hypot(pts[1101][1] - pts[1100][1], pts[1101][2] - pts[1100][2]),
      w = Math.max(1, Math.round(48 / step)),
      C0 = [0];
    for (const v of g) C0.push(C0.at(-1) + v);
    const gs = i => {
      const p = clamp(i - w, 0, M),
        q = clamp(i + w, 0, M);
      return (C0[q + 1] - C0[p]) / (q - p + 1);
    };
    const P3 = pts.map((p, i) => [p[1], mix(gs(i), g[i], 0.25) + c(p[0]), p[2]]);
    for (let i = 1; i <= M; i++) {
      l += len(sub(P3[i], P3[i - 1]));
      S.push(l);
      if (pts[i][0] <= 0) s.sE = l;
      if (pts[i][0] <= 1) s.sD = l;
    }
    let j = 0;
    const C = [],
      G = [];
    for (let i = 0; i < CN; i++) {
      const x = (l * i) / (CN - 1);
      while (j < M - 1 && S[j + 1] < x) j++;
      const f = (x - S[j]) / Math.max(1e-6, S[j + 1] - S[j]);
      C.push(P3[j].map((q, k) => mix(q, P3[j + 1][k], f)));
      G.push(mix(g[j], g[j + 1], f));
    }
    const o = new Float32Array(CN * 12);
    let N = null;
    s.F = [];
    for (let i = 0; i < CN; i++) {
      const t = nrm(sub(C[Math.min(CN - 1, i + 1)], C[Math.max(0, i - 1)]));
      if (!N) N = nrm(crs(nrm(crs(t, [0, 1, 0])), t));
      N = nrm(sub(N, mul(t, dot(N, t))));
      o.set([...C[i], G[i]], i * 4);
      o.set([...N, 0], (CN + i) * 4);
      o.set([...t, 0], (2 * CN + i) * 4);
      s.F.push([N, t]);
    }
    gl.bindTexture(T2, s.cv);
    gl.texSubImage2D(T2, 0, 0, 0, CN, 3, RGBA, FLOAT, o);
    s.C = C;
    s.G = G;
    s.l = l;
    const at = x => C[clamp(Math.round((x / l) * (CN - 1)), 0, CN - 1)];
    s.at = at;
    const e = at(s.sE),
      d = at(s.sD),
      e2 = at(s.sE + 6);
    s.E = [e[0], hgt(e[0], e[2]) - 1, e[2]];
    s.D = [d[0], hgt(d[0], d[2]) - 1, d[2]];
    const h = Math.hypot(e2[0] - e[0], e2[2] - e[2]);
    s.dir = [(e2[0] - e[0]) / h, (e2[2] - e[2]) / h];
  }
  function start(s, lead) {
    s.tS = T + 0.2;
    s.tE = T + lead;
    s.seed = rnd() * 50;
    s.per = (s.sD - s.sE) / s.v;
    s.tD = s.tE + s.per;
    s.tEe = s.tE + LEN / s.v;
    s.tDe = s.tD + (LEN - 60) / s.v;
    s.end = s.tDe + 12;
    s.on = true;
    if (!cam.vp) camera(T);
    wormBuf(s);
    return s;
  }
  // yüzeye çıkış: başını kaldırır, gövdesi kumdan ayrılmaz, dalıp gider
  function breach(x, z, o = {}) {
    const s = slots.find(s => !s.on);
    if (!s) return null;
    const r = clamp(Math.hypot(x, z), 205, 620),
      an = clamp(Math.atan2(x, -z), -cam.ha + 0.1, cam.ha - 0.1);
    x = Math.sin(an) * r;
    z = -Math.cos(an) * r;
    const hd = o.head ?? (an > 0.05 ? -1 : 1) * (0.85 + 0.35 * rnd()),
      ch = o.ch || clamp(r * 0.62, 200, 290);
    let ex = x + Math.sin(hd) * ch,
      ez = z + Math.cos(hd) * ch;
    const m = Math.hypot(ex, ez);
    if (m < 200) {
      ex *= 200 / m;
      ez *= 200 / m;
    }
    const dx = ex - x,
      dz = ez - z,
      L = Math.hypot(dx, dz),
      px = -dz / L,
      pz = dx / L,
      sd = rnd() < 0.5 ? -1 : 1,
      A = o.A || RAD * 0.62;
    s.ride = false;
    s.v = 29;
    s.L = o.L || 23;
    path(
      s,
      t => {
        const w = Math.sin(clamp(t, 0, 1) * Math.PI * 2) * L * 0.05 * sd;
        return [x + dx * t + px * w, z + dz * t + pz * w];
      },
      t => A * (1 - Math.pow(Math.abs(2 * t - 1), 2.7)) - 1,
      -0.45,
      1.45,
    );
    return start(s, o.lead ?? 4.8);
  }
  // yolculuk: bir Fremen'le ekranın bir ucundan öbürüne, hep yüzeyde
  const RIDES = [
    [-1, 470, -0.02, 262, 1, 205],
    [1, 235, 0.1, 285, -1, 520],
    [1, 520, 0.1, 300, -1, 300],
  ];
  function ride(k = 0, o = {}) {
    const s = slots.find(s => !s.on);
    if (!s) return null;
    const q = RIDES[k % RIDES.length],
      pt = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r],
      e = r => cam.ha + 0.02 + 20 / r,
      a = pt(q[0] * e(q[1]), q[1]),
      m = pt(q[2], q[3]),
      b = pt(q[4] * e(q[5]), q[5]),
      c = [0, 1].map(i => 2 * m[i] - (a[i] + b[i]) / 2);
    s.ride = true;
    s.v = 25;
    s.L = 7.5;
    path(
      s,
      t => {
        const u = clamp(t, 0, 1),
          p = [0, 1].map(i => (1 - u) * (1 - u) * a[i] + 2 * u * (1 - u) * c[i] + u * u * b[i]);
        if (t < 0) return p.map((v, i) => v + 2 * (c[i] - a[i]) * t);
        if (t > 1) return p.map((v, i) => v + 2 * (b[i] - c[i]) * (t - 1));
        return p;
      },
      t => RAD * (0.4 + 0.14 * Math.sin(t * 11 + 1)),
      -0.25,
      1.6,
    );
    start(s, o.lead ?? 1.5);
    return s;
  }
  const summon = breach,
    headS = (s, t) =>
      s.sE +
      s.v * (t - s.tE) +
      (s.ride ? 0 : Math.min(7, s.per * 0.7) * Math.sin((2 * Math.PI * (t - s.tE)) / s.per));
  // üç olaydan ikisi binicili geçiş
  const AUTO = [
    () => ride(0),
    () => ride(1),
    () => breach(-95, -470, { head: 0.95, ch: 270 }),
    () => ride(2),
    () => ride(0),
    () => breach(150, -430, { head: -1.0, ch: 260 }),
    () => ride(1),
    () => ride(2),
    () => breach(40, -330, { head: 1.1, ch: 220 }),
  ];
  function events() {
    for (const s of slots) if (s.on && T > s.end) s.on = false;
    if (T >= nextAuto) {
      if (slots.some(s => s.on) || thump.st > 0) nextAuto = T + 4;
      else {
        const s = AUTO[autoI++ % AUTO.length]();
        nextAuto = s.end + 8 + 10 * rnd();
      }
    }
  }
  const evU = s => ({
    uE0: [...s.E, s.tE],
    uE1: [...s.D, s.tD],
    uE2: [s.tEe, s.tDe, s.tS, s.seed],
    uE3: [s.dir[0], s.dir[1], s.v, s.sE],
    uCv: s.cv,
    uCi: [s.l, headS(s, T), RAD, LEN],
    uLf: liftOf(s),
    uOpen: s.ride
      ? 0.62 + 0.14 * Math.sin(T * 0.5)
      : 0.15 + 0.85 * ss(-0.3, 1.8, T - s.tE) * (1 - 0.4 * ss(s.tD - 1.4, s.tD + 0.6, T)),
    uHv: [s.ride ? 0 : Math.min(7, s.per * 0.7), s.per],
  });
  const wormVis = s => s.on && T > s.tE - 1.2 && T < s.tDe + 1.5;
  // binici: gövdeye dokudan bağlanır, geriye yaslanıp iki halata asılır
  function rider(s, C) {
    const h = headS(s, T),
      k = (CN - 1) / s.l,
      D = 33,
      i = clamp(Math.round((h - D) * k), 1, CN - 2),
      [N0, t0] = s.F[i],
      kl = clamp(1 - D / 88, 0, 1.2),
      F = nrm(add(t0, [0, (liftOf(s) * 2 * kl) / 88, 0])),
      N = nrm(sub(N0, mul(F, dot(N0, F)))),
      B = crs(F, N),
      Us = nrm(sub([0, 1, 0], mul(F, F[1]))),
      U = nrm(add(mul(Us, 0.6), [0, 0.4, 0])),
      X = nrm(crs(F, U));
    const ph = (Math.atan2(dot(B, Us), dot(N, Us)) / (2 * Math.PI) + 1) % 1,
      at = (d, a) => [
        Math.round(((((ph + a) % 1) + 1) % 1) * (gW.s[0] - 1)),
        Math.round((0.16 + (0.84 * (d - 3.4)) / (LEN - 3.4)) * (gW.s[1] - 1)),
      ];
    const w = Math.sin(T * 1.7) * 0.05 + Math.sin(T * 2.9) * 0.025,
      q = Math.sin(T * 1.1) * 0.07,
      hp = [q * 0.6, 0.6 + w * 0.5, -0.3],
      ch = [q, 1.1 + w, -0.62 - w * 0.4],
      hd = [q * 1.1, 1.46 + w, -0.6 - w * 0.3],
      J = [];
    const c = (a, b, ra, rb) =>
        J.push([
          [...a, ra],
          [...b, rb],
        ]),
      HL = [-0.25 + q * 0.5, 1.16 + w, 0.1],
      HR = [0.25 + q * 0.5, 1.12 + w, 0.14],
      Z = [0, 0, 0];
    c(HL, Z, 0.016, 0.016);
    c(HR, Z, 0.016, 0.016);
    c([HL[0], HL[1] - 0.03, -0.05], [HL[0] * 0.95, HL[1] + 0.1, 0.62], 0.021, 0.014);
    c([HR[0], HR[1] - 0.03, -0.02], [HR[0] * 0.95, HR[1] + 0.1, 0.66], 0.021, 0.014); // halatlar, kancalar
    c(hd, add(hd, [0, 0.075, 0.02]), 0.128, 0.108);
    c(add(ch, [0, 0.16, 0]), add(hd, [0, -0.07, -0.03]), 0.125, 0.105); // baş ve sargı
    c(hp, ch, 0.155, 0.185);
    c([-0.06 + hp[0], hp[1], hp[2]], [-0.27, 0.63, 0.2], 0.105, 0.082);
    c([0.06 + hp[0], hp[1], hp[2]], [0.27, 0.6, 0.1], 0.105, 0.082);
    c([-0.27, 0.63, 0.2], [-0.25, 0.08, 0.46], 0.08, 0.055);
    c([0.27, 0.6, 0.1], [0.27, 0.08, 0.24], 0.08, 0.055);
    c([-0.25, 0.05, 0.44], [-0.27, 0.05, 0.66], 0.06, 0.048);
    c([0.27, 0.05, 0.22], [0.3, 0.05, 0.44], 0.06, 0.048);
    const sl = add(ch, [-0.2, 0.09, 0.04]),
      sr = add(ch, [0.2, 0.09, 0.04]),
      el = mul(add(sl, HL), 0.5),
      er = mul(add(sr, HR), 0.5);
    el[1] -= 0.05;
    er[1] -= 0.05;
    c(sl, el, 0.075, 0.056);
    c(sr, er, 0.075, 0.056);
    c(el, HL, 0.054, 0.04);
    c(er, HR, 0.054, 0.04);
    c(add(ch, [0, -0.18, -0.19]), add(ch, [0, 0.08, -0.2]), 0.105, 0.095);
    const n = J.length;
    while (J.length < 22) J.push(J[0]);
    const M = [
      C,
      meshU(s),
      {
        uAn: at(D, 0),
        uAh: [...at(D - 13, -0.028), ...at(D - 13, 0.028)],
        uBx: X,
        uBy: U,
        uBz: nrm(crs(U, X)),
        uSc: 2.6,
        uJa: J.flatMap(j => j[0]),
        uJb: J.flatMap(j => j[1]),
      },
    ];
    use(pr.rid, [...M, { uPart: 0, uN: gCap.s }]);
    draw(gCap, n);
    use(pr.rid, [...M, { uPart: 1, uN: gCape.s }]);
    draw(gCape, 1);
  }
  // çağırma aleti: 0 köşede, 1 elde, 2 kumda, 3 vuruyor, 4 yutuluyor
  const BEAT = 0.92,
    thump = { st: 0, busy: false, show: false, p: [0, 0, 0], sc: 1, sink: 0, h: 0, t: 0, n: 0, w: null };
  function plant(p) {
    const d = Math.hypot(p[0], p[2]);
    Object.assign(thump, {
      st: 2,
      show: true,
      p: p.slice(0, 3),
      d,
      sc: clamp(d * 0.042, 1, 13),
      t: T,
      n: 0,
      w: null,
      sink: 0.35,
      h: 0,
      hitT: -9,
    });
    for (let k = 0; k < 6; k++) dustAt(0.05 * k);
  }
  const dustAt = (dl = 0, a = 1) => {
    const p = thump.p,
      s = thump.sc * 0.16 * a;
    CU.set(
      [p[0] + (Math.random() - 0.5) * s * 2, p[1], p[2] + (Math.random() - 0.5) * s, T + dl],
      (cuI++ % 48) * 4,
    );
  };
  function thumpStep() {
    const t = thump;
    if (t.st < 2) return;
    t.busy = t.st >= 3;
    const a = T - t.t;
    if (t.st === 2) {
      t.sink = 0.35 * (1 - ss(0, 0.22, a));
      return;
    }
    if (t.st === 3) {
      t.sink = 0;
      const x = (T - t.t) / BEAT,
        f = x - Math.floor(x);
      t.h = 0.19 * (f < 0.74 ? ss(0, 0.7, f) : 1 - Math.pow((f - 0.74) / 0.26, 2));
      if (Math.floor(x) > t.n) {
        t.n = Math.floor(x);
        t.hitT = T;
        pulse(t.p[0], t.p[2], clamp(t.d * 0.0065, 0.22, 3));
        for (let k = 0; k < 5; k++) dustAt(k * 0.02);
        if (t.n >= 3 && !t.w && (t.n >= 11 || !slots.some(s => s.on && T < s.tDe - 9))) {
          const far = t.d >= 205,
            side = t.p[0] > 0 ? -1 : 1;
          t.w = breach(t.p[0], t.p[2], {
            lead: 6.4,
            head: t.d > 430 ? side * (0.35 + 0.5 * rnd()) : undefined,
          });
          if (t.w) t.eat = far;
        }
      }
      if (t.w && T > t.w.tE - 0.5) {
        t.t = T;
        t.st = t.eat ? 4 : 2;
        t.h = 0;
        if (!t.eat) {
          t.t = T - 9;
          t.w = null;
          t.busy = false;
        }
      }
      return;
    }
    t.sink = 1.1 * ss(0, 0.8, a);
    if (a > 0.9) t.show = false;
    if (a > 5) {
      t.st = 0;
      t.busy = false;
      dock();
    }
  }
  // gövdenin o an görünen eksen noktaları: [i, d, y]
  function spine(s, st = 2, t = T) {
    const h = headS(s, t),
      k = (CN - 1) / s.l,
      o = [];
    for (
      let i = Math.max(0, Math.floor((h - LEN) * k) - 2);
      i <= Math.min(CN - 1, Math.ceil(h * k) + 2);
      i += st
    ) {
      const d = h - i / k,
        y = s.C[i][1] + liftK(s, d);
      if (y + RAD * 1.25 > s.G[i] - 1) o.push([i, d, y]);
    }
    return o;
  }
  const wormPts = (s, a) => a.map(([i, d, y]) => [s.C[i][0], y, s.C[i][2], RAD * 1.6]);
  // ---------- imleç ----------
  let br = null,
    brush = null,
    cuI = 0;
  const CU = new Float32Array(48 * 4).fill(-99);
  const PL = new Float32Array(24).fill(-99);
  let plI = 0;
  function ray(px, py) {
    if (!cam.iv) camera(T);
    const x = (px / innerWidth) * 2 - 1,
      y = 1 - (py / innerHeight) * 2,
      m = cam.iv,
      q = [0, 1, 2, 3].map(i => m[i] * x + m[4 + i] * y + m[8 + i] * 0.5 + m[12 + i]);
    const p = q.slice(0, 3).map(v => v / q[3]);
    const d = nrm(sub(p, cam.e));
    if (d[1] > 0.09) return null;
    let t = 12,
      pt = t;
    while (t < 3200) {
      const a = [cam.e[0] + d[0] * t, cam.e[1] + d[1] * t, cam.e[2] + d[2] * t];
      if (a[1] < hgt(a[0], a[2])) {
        let lo = pt,
          hi = t;
        for (let i = 0; i < 14; i++) {
          const m = (lo + hi) / 2;
          cam.e[1] + d[1] * m < hgt(cam.e[0] + d[0] * m, cam.e[2] + d[2] * m) ? (hi = m) : (lo = m);
        }
        return [cam.e[0] + d[0] * hi, cam.e[1] + d[1] * hi, cam.e[2] + d[2] * hi, hi];
      }
      pt = t;
      t *= 1.012;
    }
    return null;
  }
  function strokeTo(px, py) {
    const p = ray(px, py);
    if (!p) {
      br = null;
      return;
    }
    const rad = 0.14 + p[3] * 0.0068;
    if (br && Math.hypot(p[0] - br[0], p[2] - br[2]) < p[3] * 0.8) {
      const d = Math.hypot(p[0] - br[0], p[2] - br[2]);
      if (d < rad * 0.12) return;
      brush = {
        a: [brush ? brush.a[0] : br[0], brush ? brush.a[1] : br[2], p[0], p[2]],
        b: [rad, 1, rad * 0.42, 0],
      };
      if (br.t === undefined || T - br.t > 0.035) {
        CU.set([p[0], p[1], p[2], T], (cuI++ % 48) * 4);
        p.t = T;
      } else p.t = br.t;
    }
    br = p;
  }
  function pulse(x, z, w) {
    PL.set([x, z, T, w], (plI++ % 6) * 4);
  }
  // ---------- adım ----------
  let lt = 0;
  function step(dt) {
    T += dt;
    FR.ilerle(dt);
    events();
    thumpStep();
    simAcc += dt;
    if (brush || (!kuy.length && simAcc > (T - lastD < 1.5 ? 0.04 : 0.066))) {
      if (brush || slots.some(s => s.on) || T - lastD < 260) simPass(simAcc);
      simAcc = 0;
    }
    if (Lto) {
      lerpL(L, Lto, 1 - Math.exp(-dt * 1.5));
      shDirty = 1;
      trans = 1;
      if (len(sub(L.sun, Lto.sun)) < 0.0006 && Math.abs(L.exp - Lto.exp) < 0.002) {
        L = flat(Lto);
        Lto = null;
        trans = 2;
      }
    }
  }
  let simAcc = 0,
    lastD = -1e9,
    trans = 0;
  // ekrandaki dikdörtgenler
  function box(ps) {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    const m = cam.vp,
      k = Hh / 2 / Math.tan(fy / 2);
    for (const [x, y, z, r] of ps) {
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (w < 6) continue;
      const X = (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5) * W,
        Y = (((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 + 0.5) * Hh,
        q = (r * k) / w + 4;
      x0 = Math.min(x0, X - q);
      x1 = Math.max(x1, X + q);
      y0 = Math.min(y0, Y - q);
      y1 = Math.max(y1, Y + q);
    }
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(W, Math.ceil(x1));
    y1 = Math.min(Hh, Math.ceil(y1));
    return x1 > x0 && y1 > y0 ? [x0, y0, x1 - x0, y1 - y0] : null;
  }
  const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3],
    uni = (a, b) => {
      const x = Math.min(a[0], b[0]),
        y = Math.min(a[1], b[1]);
      return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y];
    };
  const tileR = i => {
    const x = (i % TX) * SS.w,
      y = ((i / TX) | 0) * SS.h;
    return [x, y, Math.min(SS.w, W - x), Math.min(SS.h, Hh - y)];
  };
  function mark(r, live) {
    if (!r) return;
    for (let i = 0; i < tiles.length; i++) if (hit(r, tileR(i))) tiles[i].a = T;
    if (!live) return;
    lastD = T;
    for (let i = 0; i < act.length; i++)
      if (hit(act[i], r)) {
        r = uni(r, act[i]);
        act.splice(i, 1);
        i = -1;
      }
    act.push(r);
  }
  const disk = (x, z, r, a) => {
    const o = [];
    for (let i = 0; i < 12; i++) {
      const q = (i * Math.PI) / 6,
        X = x + Math.cos(q) * r,
        Z = z + Math.sin(q) * r,
        y = hgt(X, Z);
      o.push([X, y - a * 0.4, Z, 0], [X, y + a * 0.3, Z, 0]);
    }
    const y = hgt(x, z);
    o.push(
      [x, y + a * 1.7, z, 0],
      [x - r * 0.5, hgt(x - r * 0.5, z) + a * 1.7, z, 0],
      [x + r * 0.5, hgt(x + r * 0.5, z) + a * 1.7, z, 0],
    );
    return box(o);
  };
  function simPass(dt) {
    if (!cam.vp) camera(T);
    if (brush) {
      const [a, b, c, d] = brush.a,
        r = brush.b[0] * 2.5;
      mark(
        box([
          [a, hgt(a, b), b, r],
          [c, hgt(c, d), d, r],
        ]),
        1,
      );
    }
    const NST = 18, // gölgelendiricideki uSt dizisinin boyu
      st = [],
      sk = [],
      sd = [];
    for (const s of slots)
      if (s.on) {
        const q = (x, z, r, h, k, dx = 1, dz = 0) => {
          if (st.length < NST) {
            st.push([x, z, r, h]);
            sk.push(k);
            sd.push([dx, dz]);
          }
        };
        if (!s.ride && T > s.tS && T < s.tE + 0.4) {
          const k = clamp((T - s.tS) / (s.tE - s.tS), 0, 1),
            b = 210 * (1 - k);
          q(s.E[0] - s.dir[0] * b, s.E[2] - s.dir[1] * b, 17, 7.2 * ss(0, 0.25, k), [0, 3.8, s.seed, 0.34]);
        }
        if (T > s.tE - 0.3 && T < s.tD + 0.6) {
          const h = headS(s, T) - 9,
            i = clamp(Math.round((h / s.l) * (CN - 1)), 1, CN - 2),
            a = s.C[i - 1],
            c = s.C[i + 1],
            l = Math.hypot(c[0] - a[0], c[2] - a[2]);
          q(s.C[i][0], s.C[i][2], RAD, 4.4, [2, 7, s.seed, 0.45], (c[0] - a[0]) / l, (c[2] - a[2]) / l);
        }
        if (!s.ride && T > s.tE - 0.2 && T < s.tEe - 3)
          q(s.E[0], s.E[2], RAD * 1.3, 3, [1, 0.8, s.seed, 0.42]);
        if (!s.ride && T > s.tD - 0.2 && T < s.tDe + 0.6)
          q(s.D[0], s.D[2], RAD * 1.35, 3.6, [1, 1, s.seed + 9, 0.42]);
      }
    if ((thump.st === 2 && T - thump.t < 0.7) || (thump.st === 3 && T - thump.hitT < 0.3))
      if (st.length < NST) {
        st.push([thump.p[0], thump.p[2], thump.sc * 0.17, thump.sc * 0.03]);
        sk.push([1, 6, 1, 0.35]);
        sd.push([1, 0]);
      }
    const n = st.length;
    for (let i = 0; i < n; i++) {
      const S = st[i];
      mark(disk(S[0], S[1], S[2] * 2.6, S[3]), 1);
    }
    while (st.length < NST) {
      st.push([0, 0, 1, 0]);
      sk.push([0, 0, 0, 0]);
      sd.push([1, 0]);
    }
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    quad(pr.sim, simT[1 - si], {
      uSim: simT[si].t,
      uDt: dt,
      uT: T,
      uBr: brush ? brush.a : [0, 0, 0, 0],
      uBr2: brush ? brush.b : [1, 0, 0, 0],
      uSt: st.flat(),
      uSk: sk.flat(),
      uSd: sd.flat(),
      uNS: n,
    });
    si = 1 - si;
    brush = null;
  }
  let fade = window.KUMAPP ? 1 : 0;
  const off = {};
  const st = { px: 0, odd: false };
  function render() {
    camera(T);
    const live = slots.filter(wormVis);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    let gol = 1;
    if (trans === 3) {
      full = 1;
      trans = 0;
    } else if (trans === 2) trans = 3;
    else if (trans === 1) {
      st.odd = !st.odd;
      if (st.odd) {
        full = 1;
        gol = 0;
      }
      trans = 0;
    }
    if (shDirty && gol) {
      quad(pr.bs, fSH, { uHt: HT, uSun: L.sun });
      shDirty = 0;
    }
    const C = {
      uSun: L.sun,
      uSunC: L.uSunC,
      uZen: L.uZen,
      uMid: L.uMid,
      uHor: L.uHor,
      uGlow: L.uGlow,
      uAmb: L.uAmb,
      uBounce: L.uBounce,
      uAlb: L.uAlb,
      uSkyP: L.sky,
      uEye: cam.e,
      uEye2: cam.e,
      uT: T,
      uVP: cam.vp,
      uNz: NZ,
      uR: cam.r,
      uU: cam.u,
      uFw: cam.f,
      uPr: cam.pr,
      uFig: FIG,
      uWind: [-9.7, 2.5],
    };
    // figürün gölgesi: kuma düşen yalnız ışık değişince, kendi üstündeki dört karede bir
    if (frS !== L.sun.join()) {
      frS = L.sun.join();
      frG = FR.golge(0, L.sun);
      frN = 0;
    }
    if (frN++ % 4 === 0) frL = FR.golge(1, L.sun);
    Object.assign(C, { uFsm: frG.uFsm, uFvp: frG.uFvp });
    for (const s of live) quad(pr.wm, s.fm, evU(s), { uN: gW.s, uT: T, uNz: NZ });
    let S = { uShOn: 0, uShM: smD, uLVP: cam.vp };
    if (live.length) {
      const sp = live.flatMap(s => wormPts(s, spine(s, 8)));
      if (!sp.length) sp.push([...live[0].E, 1]);
      let c = [0, 0, 0];
      for (const p of sp) c = add(c, mul(p.slice(0, 3), 1 / sp.length));
      let r = 40;
      for (const p of sp) r = Math.max(r, len(sub(p.slice(0, 3), c)) + 32);
      const l = look(add(c, mul(L.sun, 900)), mul(L.sun, -1), [0, 1, 0]);
      const lv = mm(ortho(r, r, 100, 1800), l.m);
      gl.bindFramebuffer(FB, fSM);
      gl.viewport(0, 0, SMS, SMS);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      for (const s of live) {
        use(pr.wd, [{ uVP: lv, uN: gWs.s }, meshU(s)]);
        draw(gWs);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      S = { uShOn: 1, uShM: smD, uLVP: lv };
    }
    gl.depthFunc(gl.LEQUAL);
    const SKU = { uIVP: cam.iv, uM1: azel(-13.5, 14.2), uM2: azel(-5.4, 18.6) },
      TU = { uVx: VX, uGt: GT, uHt: HT, uSim: simT[si].t, uN: TN, uShT: SHT };
    // sabit manzara: yalnız değişen bölgeler tazelenir
    const bake = (M, x, y, w, h) => {
      gl.bindFramebuffer(FB, M.mb);
      gl.viewport(-x, -y, W, Hh);
      gl.disable(gl.SCISSOR_TEST);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, w, h);
      let a0 = 9,
        a1 = -9;
      for (const X of [x, x + w])
        for (const Y of [y, y + h]) {
          const u = ((X / W) * 2 - 1) * tn * as,
            v = ((Y / Hh) * 2 - 1) * tn,
            dx = cam.f[0] + cam.r[0] * u + cam.u[0] * v,
            dz = cam.f[2] + cam.r[2] * u + cam.u[2] * v,
            a = Math.atan2(dx, -dz);
          a0 = Math.min(a0, a);
          a1 = Math.max(a1, a);
        }
      const bl = a => ((a / cam.ha) * 0.5 + 0.5) * NBL,
        b0 = clamp(Math.floor(bl(a0) - 0.25), 0, NBL - 1),
        b1 = clamp(Math.ceil(bl(a1) + 0.25), b0 + 1, NBL);
      if (!off.ter) {
        use(pr.ter, [C, TU]);
        gl.bindVertexArray(gT.v);
        gl.drawElements(TRIANGLES, gT.bs[b1] - gT.bs[b0], gl.UNSIGNED_INT, gT.bs[b0] * 4);
      }
      use(pr.sky, [C, SKU]);
      gl.bindVertexArray(vao0);
      gl.drawArrays(TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      const cp = (a, b, rb, m, X, Y) => {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a);
          gl.readBuffer(rb);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b);
          gl.blitFramebuffer(0, 0, w, h, X, Y, X + w, Y + h, m, NEAREST);
        },
        c0 = gl.COLOR_ATTACHMENT0,
        cb = gl.COLOR_BUFFER_BIT,
        db = gl.DEPTH_BUFFER_BIT;
      cp(M.mb, M.fA, c0, cb | db, 0, 0);
      cp(M.mb, M.fB, gl.COLOR_ATTACHMENT1, cb, 0, 0);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, M.mb);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [c0, gl.COLOR_ATTACHMENT1, gl.DEPTH_ATTACHMENT]);
      if (yer) {
        cp(M.fA, yer.a, c0, cb | db, x - yer.x, y - yer.y);
        cp(M.fB, yer.b, c0, cb, x - yer.x, y - yer.y);
      } else {
        cp(M.fA, R.fA, c0, cb | db, x, y);
        cp(M.fB, R.fB, c0, cb, x, y);
        depD.push([x, y, w, h]);
      }
      st.px += w * h;
    };
    const split = (M, [x, y, w, h], f) => {
      for (let a = 0; a < w; a += M.w)
        for (let b = 0; b < h; b += M.h) f(M, x + a, y + b, Math.min(M.w, w - a), Math.min(M.h, h - b));
    };
    const tn = Math.tan(fy / 2);
    st.px = st.pas = 0;
    if (full) {
      split(SB, [0, 0, W, Hh], bake);
      full = 0;
      act = [];
      kuy = [];
      for (const t of tiles) t.r = T;
    } else {
      // değişen kum: küçük bölge hemen, büyük bölge karelere yayılıp bekletme alanında birikir,
      // bitince tek seferde yerine konur (yarısı eski yarısı yeni kum görünmez)
      const bos = !kuy.length && !act.length;
      for (let p = 0; p < 3e5 && (kuy.length || act.length);) {
        if (!kuy.length) {
          const t = act.shift(),
            [x, y, w, h] = t,
            n = w <= R.bk.w && h <= R.bk.h ? Math.ceil((w * h) / 3e5) : 1;
          if (n < 2) {
            if (p && p + w * h > 3e5) {
              act.unshift(t);
              break;
            }
            split(w * h > SS.w * SS.h * 4 ? SB : SS, t, bake);
            p += w * h;
            continue;
          }
          hed = t;
          for (let i = 0; i < n; i++) {
            const a = Math.round((w * i) / n),
              c = Math.round((w * (i + 1)) / n);
            kuy.push([x + a, y, c - a, h]);
          }
        }
        if (p) break;
        const q = kuy.shift();
        p += q[2] * q[3];
        yer = { a: R.bk.fA, b: R.bk.fB, x: hed[0], y: hed[1] };
        split(SB, q, bake);
        yer = null;
        if (kuy.length) break;
        const [x, y, w, h] = hed;
        for (const [a, b, m] of [
          [R.bk.fA, R.fA, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT],
          [R.bk.fB, R.fB, gl.COLOR_BUFFER_BIT],
        ]) {
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b);
          gl.blitFramebuffer(0, 0, w, h, x, y, x + w, y + h, m, NEAREST);
        }
        depD.push(hed);
      }
      let b = -1;
      tiles.forEach((t, i) => {
        const g = T - t.a;
        if (g < 240 && T - t.r > (g < 60 ? 0.4 : 1.5) && (b < 0 || t.r < tiles[b].r)) b = i;
      });
      if (b >= 0 && (bos || T - tiles[b].r > 2)) {
        tiles[b].r = T;
        split(SS, tileR(b), bake);
      }
    }
    gl.disable(gl.DEPTH_TEST);
    if (depD.length) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.fA);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, R.res);
      for (const [x, y, w, h] of depD)
        gl.blitFramebuffer(x, y, x + w, y + h, x, y, x + w, y + h, gl.DEPTH_BUFFER_BIT, NEAREST);
      depD = [];
    }
    quad(pr.comp, R.fc, C, S, {
      uA: R.A,
      uB: R.B,
      uD: R.D,
      uSim: simT[si].t,
      uShT: SHT,
      uPl: PL,
      uTh: thump.show ? [thump.p[0], thump.p[2], thump.p[1] - thump.sink * thump.sc, thump.sc] : [0, 0, 0, 0],
      uTan: [tn * as, tn],
    });
    // hareketli nesneler: yalnız kapladıkları dikdörtgende
    const fr = box([[FIG[0] - 0.45 * BOY, FIG[2] + 1.02 * BOY, FIG[1], 1.5 * BOY]]) || [-9, -9, 1, 1];
    let ob = [
      [
        fr,
        [
          q =>
            hit(q, fr) &&
            (() => {
              FR.ciz(C, frL);
            }),
        ],
      ],
    ];
    if (!off.worm)
      for (const s of live) {
        const sp = spine(s),
          r = sp.length && box(wormPts(s, sp));
        if (r)
          ob.push([
            r,
            [
              q => {
                // yalnız bu dikdörtgende görünen halkalar
                let d0 = 1e9,
                  d1 = -1e9;
                for (const [i, d, y] of sp) {
                  const b = box([[s.C[i][0], y, s.C[i][2], RAD * 1.6]]);
                  if (b && hit(b, q)) {
                    d0 = Math.min(d0, d);
                    d1 = Math.max(d1, d);
                  }
                }
                if (d1 < d0) return 0;
                return () => {
                  const G = gWm,
                    e = evU(s),
                    n = G.s[1] - 1,
                    row = (G.s[0] - 1) * 6,
                    j = d => (0.16 + (0.84 * (d - 3.4)) / (LEN - 3.4)) * n;
                  use(pr.worm, [C, S, e, meshU(s), { uN: G.s, uSkin: SK, uGy: Math.min(s.E[1], s.D[1]) }]);
                  gl.bindVertexArray(G.v);
                  gl.enable(gl.CULL_FACE);
                  gl.cullFace(gl.FRONT);
                  const jh = Math.ceil(0.165 * n),
                    a = clamp(Math.floor(j(d0 - 6)), jh, n),
                    b = clamp(Math.ceil(j(d1 + 6)), a, n);
                  if (d0 < 66) gl.drawElements(TRIANGLES, jh * row, gl.UNSIGNED_INT, 0);
                  if (b > a) gl.drawElements(TRIANGLES, (b - a) * row, gl.UNSIGNED_INT, a * row * 4);
                  gl.disable(gl.CULL_FACE);
                  if (d0 < 30) {
                    use(pr.tooth, [C, S, e, { uTn: [190, 5, 8] }]);
                    draw(gTo, 190 * 6);
                  }
                  if (s.ride && d0 < 48 && d1 > 18) rider(s, C);
                };
              },
            ],
          ]);
      }
    if (thump.show) {
      const r = box([[thump.p[0], thump.p[1] + (0.45 - thump.sink) * thump.sc, thump.p[2], 0.72 * thump.sc]]);
      if (r)
        ob.push([
          r,
          [
            q =>
              hit(q, r) &&
              (() => {
                const o = {
                  uTh: [thump.p[0], thump.p[2], thump.p[1] - thump.sink * thump.sc, thump.sc],
                  uH: thump.h,
                  uN: gTh.s,
                };
                for (const part of [0, 1]) {
                  use(pr.th, [C, o, { uPart: part }]);
                  draw(gTh);
                }
              }),
          ],
        ]);
    }
    ob = ob.filter(o => o[0]);
    for (let i = 0; i < ob.length; i++)
      for (let j = i + 1; j < ob.length; j++)
        if (hit(ob[i][0], ob[j][0])) {
          ob[i] = [uni(ob[i][0], ob[j][0]), [...ob[i][1], ...ob[j][1]]];
          ob.splice(j, 1);
          i = -1;
          break;
        }
    if (!off.obj)
      for (const [r, fn] of ob)
        split(r[2] <= SS.w && r[3] <= SS.h ? SS : SO || SB, r, (M, x, y, w, h) => {
          const dr = fn.map(f => f([x, y, w, h])).filter(Boolean);
          if (!dr.length) return;
          st.pas++;
          gl.bindFramebuffer(FB, M.ms);
          gl.viewport(-x, -y, W, Hh);
          gl.enable(gl.DEPTH_TEST);
          gl.depthMask(true);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, 0, w, h);
          gl.colorMask(false, false, false, false);
          gl.depthFunc(gl.ALWAYS);
          use(pr.dcp, [{ uD: R.D, uOf: [x, y] }]);
          gl.bindVertexArray(vao0);
          gl.drawArrays(TRIANGLES, 0, 3);
          gl.colorMask(true, true, true, true);
          gl.depthFunc(gl.LEQUAL);
          for (const f of dr) f();
          gl.disable(gl.SCISSOR_TEST);
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, M.ms);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, M.fA);
          gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, NEAREST);
          gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
          depD.push([x, y, w, h]);
          // renk ve derinlik sahneye tek geçişte yazılır
          gl.bindFramebuffer(FB, R.res);
          gl.viewport(x, y, w, h);
          gl.depthFunc(gl.ALWAYS);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          use(pr.over, [{ uTex: M.A, uDe: M.D, uOf: [x, y] }]);
          gl.bindVertexArray(vao0);
          gl.drawArrays(TRIANGLES, 0, 3);
          gl.disable(gl.BLEND);
          gl.disable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LEQUAL);
        });
    // toz yumuşaktır: yarı çözünürlükte toplanıp sahneye serilir
    to(R.toz);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const D = { uDp: R.dep, uN3: N3 };
    const inst = (v, n) => {
      if (off.fx) return;
      gl.bindVertexArray(v);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    };
    use(pr.puff, [C, D, { uMode: 3 }]);
    inst(bankB, bankN);
    use(pr.puff, [C, D, { uMode: 2 }]);
    inst(crestB, crestN);
    for (const s of slots.filter(s => s.on).sort((a, b) => a.E[2] - b.E[2])) {
      const e = evU(s);
      if (T < s.tE + 9) {
        use(pr.puff, [C, D, e, { uMode: 1 }]);
        inst(vao0, 150);
      }
      if (T > s.tE - 0.5) {
        use(pr.puff, [C, D, e, { uMode: 0 }]);
        inst(vao0, s.ride ? 0 : 300);
        use(pr.puff, [C, D, e, { uMode: 6 }]);
        inst(vao0, 1500);
        if (T < s.tDe) {
          use(pr.puff, [C, D, e, { uMode: 5 }]);
          inst(vao0, 420);
        }
      }
    }
    use(pr.puff, [C, D, { uMode: 4, uCu: CU }]);
    inst(vao0, 192);
    to(R.fc);
    use(pr.ser, [{ uTex: R.toz.t }]);
    gl.bindVertexArray(vao0);
    gl.drawArrays(TRIANGLES, 0, 3);
    for (const s of slots)
      if (s.on && T > s.tE - 0.5 && T < s.tDe + 5) {
        use(pr.gr, [C, D, evU(s)]);
        inst(vao0, 40000);
      }
    gl.disable(gl.BLEND);
    // parlama
    if (!off.bl) {
      let src = R.col;
      R.bl.forEach((f, i) => {
        quad(pr.dn, f, { uTex: src, uFirst: +(i == 0) });
        src = f.t;
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = R.bl.length - 1; i > 0; i--) quad(pr.up, R.bl[i - 1], { uTex: R.bl[i].t, uK: 0.92 });
      gl.disable(gl.BLEND);
    }
    quad(pr.fin, null, {
      uTex: R.col,
      uBl: R.bl[0].t,
      uExp: L.exp * (R.bl ? 1 : 1),
      uFade: fade,
      uT: T,
      uSat: L.sat,
      uTint: L.tint,
      uAsp: as,
    });
  }
  // ---------- döngü ----------
  const APP = window.KUMAPP || null;
  let eko = 0; // 0 prizde, 1 pilde, 2 pil az
  let dur = false; // Mac uygulamasının ayarları (tarayıcıda yok)
  let rsT = 0,
    rsB = 6e4,
    yeniBoy = false,
    hold = false,
    last = 0,
    avg = 16,
    slow = 0,
    frames = 0;
  const fps = [],
    run = [];
  // 60 kareye yetişmeyen durum (0 sakin, 1 hareketli) bir süre düzenli 30'da kalır, sonra yeniden denenir
  const lock = [0, 0],
    ara = [4e3, 9e3];
  let sonB = 0,
    lastIn = -1e9;
  function loop(n) {
    requestAnimationFrame(loop);
    // duraklatılmış açılsa da ilk kare çizilir
    if (hold || (dur && !yeniBoy && frames)) return;
    const raw = n - last;
    if (raw <= 0) return;
    // 60 kare; pilde sakinken 30, pil azken daha da az
    const busy = Lto || n - lastIn < 1500 || thump.st > 1 || slots.some(s => s.on && T < s.tDe + 7);
    const b = +!!busy,
      tam = n > lock[b] && (eko ? eko < 2 && b : 1);
    if (!yeniBoy && raw < (tam ? 14 : eko > 1 && !b ? 45 : 29)) return;
    last = n;
    const dt = Math.min(raw / 1000, 0.05);
    if (b !== sonB) {
      sonB = b;
      fps.length = run.length = 0;
    }
    if (eko < 2 && raw < 120 && (APP || document.hasFocus())) {
      fps.push(raw);
      if (fps.length > 90) fps.shift();
      if (tam) {
        run.push(raw);
        if (run.length >= 40) {
          // karelerin çoğu bir tazelemeyi kaçırıyorsa
          if (run.sort((a, b) => a - b)[22] > 24) {
            lock[b] = n + ara[b];
            ara[b] = Math.min(ara[b] * 2, 12e4);
          } else ara[b] = b ? 9e3 : 4e3;
          run.length = 0;
        }
      }
    }
    sx += (mx - sx) * Math.min(1, dt * 1.6);
    sy += (my - sy) * Math.min(1, dt * 1.6);
    fade = Math.min(1, fade + dt / 1.8);
    if (yeniBoy) {
      yeniBoy = false;
      fit();
      fps.length = 0;
    }
    step(dt);
    render();
    frames++;
    if (Lto) fps.length = 0; // ışık geçişi hızı ölçmez
    // çözünürlük yalnız sakinken değişir, olay ortasında takılma olmaz
    if (!Q.has('sabit') && !b && fps.length >= 90 && frames % 90 == 0) {
      const m = fps.reduce((a, b) => a + b) / fps.length;
      if (m > 39 && rs > 0.85) {
        rs = Math.max(0.85, rs - 0.08);
        rsT = n;
        rsB = Math.min(rsB * 2, 18e5);
        yeniBoy = true;
      } else if (rs < 1 && m < 36 && n - rsT > rsB) {
        rs = 1;
        yeniBoy = true;
      }
    }
    thumpPos();
    if (APP) APP.bildir();
  }
  // ---------- arayüz ----------
  let idleT;
  const wake = () => {
    document.body.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add('idle'), 3800);
  };
  addEventListener('pointermove', e => {
    mx = (e.clientX / innerWidth) * 2 - 1;
    my = 1 - (e.clientY / innerHeight) * 2;
    wake();
    if (e.target === cv) {
      lastIn = performance.now();
      const l = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      strokeTo((l.at(-1) || e).clientX, (l.at(-1) || e).clientY);
    } else br = null;
  });
  // çağırma aletinin tutulan hali: köşeden sürüklenir, kumdayken görünmez bir tutamak olur
  const tb = $('#th');
  let g0 = null;
  const HK = 29; // tutulan noktadan sivri uca
  const dock = () => {
    thump.st = 0;
    thump.show = false;
    thump.busy = false;
    tb.className = '';
    tb.style.cssText = '';
    tb.setAttribute('aria-label', 'Çağırma aleti: kuma sürükle, sonra üstüne tıkla');
  };
  const thumpPos = () => {
    if (thump.st < 2 || !cam.vp) return;
    const m = cam.vp,
      p = thump.p,
      f = y => {
        const w = m[3] * p[0] + m[7] * y + m[11] * p[2] + m[15];
        return [
          (((m[0] * p[0] + m[4] * y + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5) * innerWidth,
          (0.5 - ((m[1] * p[0] + m[5] * y + m[9] * p[2] + m[13]) / w) * 0.5) * innerHeight,
        ];
      },
      a = f(p[1]),
      b = f(p[1] + thump.sc * 1.1);
    tb.style.cssText = `left:${a[0] - 26}px;top:${b[1] - 8}px;width:52px;height:${Math.max(44, a[1] - b[1] + 16)}px;right:auto;bottom:auto`;
  };
  const knock = () => {
    if (thump.st !== 2) return;
    thump.st = 3;
    thump.t = T;
    thump.n = 0;
    thump.w = null;
    for (const s of slots) if (s.on && T < s.tE + 1) s.on = false;
    lastIn = performance.now();
    tb.className = 'on';
  };
  tb.onpointerdown = e => {
    if (thump.st > 2 || e.button) return;
    g0 = { x: e.clientX, y: e.clientY, m: false };
    e.pointerId && tb.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  tb.onpointermove = e => {
    if (!g0) return;
    lastIn = performance.now();
    if (!g0.m && Math.hypot(e.clientX - g0.x, e.clientY - g0.y) < 6) return;
    if (!g0.m) {
      g0.m = true;
      thump.st = 1;
      thump.show = false;
      tb.className = 'held';
      tb.style.cssText = '';
    }
    tb.style.cssText = `left:${e.clientX - 23}px;top:${e.clientY - 32}px;right:auto;bottom:auto`;
  };
  tb.onpointerup = e => {
    if (!g0) return;
    const m = g0.m;
    g0 = null;
    if (!m) {
      if (thump.st === 2) knock();
      return;
    }
    const p = ray(e.clientX, e.clientY + HK);
    if (!p || p[3] > 900 || e.clientY < 0) {
      dock();
      return;
    }
    plant(p);
    tb.className = 'on';
    thumpPos();
    tb.setAttribute('aria-label', 'Çağırma aleti kumda: çalıştırmak için tıkla');
    lastIn = performance.now();
  };
  tb.onpointercancel = () => {
    g0 = null;
    dock();
  };
  tb.onkeydown = e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (thump.st === 0) {
      plant([60, hgt(60, -330), -330]);
      thumpPos();
      tb.className = 'on';
    } else knock();
  };
  function setP(k) {
    preset = k;
    Lto = flat(P[k]);
    document.querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === k));
  }
  document.querySelectorAll('[data-p]').forEach(b => {
    b.onclick = () => setP(b.dataset.p);
    b.setAttribute('aria-pressed', b.dataset.p === preset);
  });
  $('#fs').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  addEventListener('resize', () => {
    clearTimeout(lt);
    lt = setTimeout(() => (yeniBoy = true), 120);
  });
  // inceleme aracı: tarayıcı konsolundan durumu okur, olayları tetikler
  window.KD = {
    off,
    st,
    ride,
    breach,
    plant,
    knock,
    thump,
    dock,
    get kilit() {
      return lock;
    },
    get full() {
      return full;
    },
    set full(v) {
      full = v;
    },
    FR,
    BAS,
    get tri() {
      return gT.n / 3;
    },
    get T() {
      return T;
    },
    get fps() {
      return 1000 / (fps.reduce((a, b) => a + b, 0) / fps.length);
    },
    get rs() {
      return rs;
    },
    set rs(v) {
      rs = v;
      yeniBoy = true;
    },
    P,
    L: () => L,
    setP,
    summon,
    ray,
    slots,
    CU,
    async gpu(n = 20) {
      const t = performance.now(),
        px = new Uint8Array(4);
      for (let i = 0; i < n; i++) {
        step(1 / 60);
        render();
        gl.readPixels(0, 0, 1, 1, RGBA, gl.UNSIGNED_BYTE, px);
      }
      return (performance.now() - t) / n;
    },
  };
  // Mac uygulaması köprüsü: fare, alet, ışık ve duraklatma buradan gelir
  if (APP) {
    const yolla = m => window.webkit?.messageHandlers.kum.postMessage(m);
    let son = '';
    document.body.classList.add('app');
    const kenar = (a, g) => {
      document.body.style.setProperty('--alt', a + 'px');
      document.body.style.setProperty('--sag', g + 'px');
    };
    kenar(APP.alt || 0, APP.sag || 0);
    const ev = (x, y) => ({ clientX: x, clientY: y, button: 0, pointerId: 0, preventDefault() {} });
    Object.assign(APP, {
      kenar,
      bildir() {
        if (thump.st === 1) return;
        const b = APP.alet && (thump.st === 0 || thump.st === 2) ? tb.getBoundingClientRect() : null,
          k = b ? [b.x, b.y, b.width, b.height].map(Math.round) : [];
        if (k.join() !== son) {
          son = k.join();
          yolla({ alet: k });
        }
      },
      gez(x, y) {
        lastIn = performance.now();
        wake();
        strokeTo(x, y);
      },
      cik() {
        br = null;
      },
      tut(x, y) {
        tb.onpointerdown(ev(x, y));
      },
      cek(x, y) {
        tb.onpointermove(ev(x, y));
      },
      birak(x, y) {
        tb.onpointerup(ev(x, y));
      },
      isik(k) {
        setP(k);
      },
      aletGoster(v) {
        APP.alet = v;
        if (!v && thump.st < 3) dock();
        tb.style.display = v ? '' : 'none';
        APP.bildir();
      },
      tasarruf(v) {
        eko = v;
        fps.length = run.length = 0;
      },
      duraklat(v) {
        if (dur === v) return;
        dur = v;
        br = null;
      },
      cagir() {
        if (thump.st > 2) return;
        if (thump.st === 0) {
          const x = -40 + 130 * Math.random(),
            z = -300 - 60 * Math.random();
          plant([x, hgt(x, z), z]);
          thumpPos();
          tb.className = 'on';
        }
        setTimeout(knock, 900);
      },
      gecir() {
        if (thump.st > 2 || slots.some(s => s.on && T < s.tDe - 4)) return;
        const s = ride(Math.floor(Math.random() * 3));
        if (s) nextAuto = Math.max(nextAuto, s.end + 8 + 10 * rnd());
      },
    });
    cv.addEventListener('webglcontextlost', () => yolla({ koptu: 1 }));
    if (APP.isikAdi && P[APP.isikAdi]) {
      preset = APP.isikAdi;
      L = flat(P[preset]);
      shDirty = 1;
      full = 1;
    }
    tb.style.display = APP.alet ? '' : 'none';
    APP.hazir = () => yolla({ hazir: 1 });
  }
  fit();
  gl.finish();
  $('#load').classList.add('off');
  wake();
  if (APP) APP.hazir();
  requestAnimationFrame(t => {
    last = t;
    loop(t + 1);
  });
})();
