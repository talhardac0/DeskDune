// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 talhardac0
// Tepedeki Fremen. Gövde, uzaklık alanı olarak tarif edilir ve açılışta bir kez üçgen ağa çevrilir;
// pelerin, omuzlardan asılı gerçek bir kumaş gibi her karede hesaplanır.
// Yerel eksenler (metre): y yukarı, +z yüzünün baktığı yön, +x sol eli.
const FIG_SDF = `
float h3(vec3 p) {
  uvec3 q = uvec3(ivec3(p)+512)*uvec3(1597334677u, 3812015801u, 2798796415u);
  uint n = q.x^q.y^q.z;
  n = (n^(n>>15u))*2246822519u;
  return float(n^(n>>13u))*(1./4294967295.);
}

float n3(vec3 p) {
  vec3 i = floor(p), f = p-i;
  f = f*f*(3.-2.*f);
  vec2 e = vec2(1, 0);
  return mix(mix(mix(h3(i), h3(i+e.xyy), f.x), mix(h3(i+e.yxy), h3(i+e.xxy), f.x), f.y),
    mix(mix(h3(i+e.yyx), h3(i+e.xyx), f.x), mix(h3(i+e.yxx), h3(i+e.xxx), f.x), f.y), f.z)*2.-1.;
}

float sm(float a, float b, float k) {
  float h = max(k-abs(a-b), 0.)/k;
  return min(a, b)-h*h*k*.25;
}

float sM(float a, float b, float k) {
  return -sm(-a, -b, k);
}

// ucu incelen boru; hh: eksen boyunca 0..1
float hh;
float rc(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 pa = p-a, ba = b-a;
  hh = clamp(dot(pa, ba)/dot(ba, ba), 0., 1.);
  return length(pa-ba*hh)-mix(r1, r2, hh);
}

float el(vec3 p, vec3 r) {
  float k0 = length(p/r), k1 = length(p/(r*r));
  return k0*(k0-1.)/max(k1, 1e-4);
}

vec3 don(vec3 p, float a) { // y çevresinde
  float c = cos(a), s = sin(a);
  return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z);
}

// kumaş kıvrımı: dar sırt, geniş oluk
float kv(float x) {
  float a = .5+.5*sin(x);
  return a*a*(1.6-.6*a);
}

int mt;
uniform vec3 uBas; // kumun ayak ve değnek altındaki yüksekliği: sağ, sol, değnek
void U(inout float d, float e, int m) {
  if(e<d) {
    d = e;
    mt = m;
  }
}

const vec3 kH = vec3(-.012, 1.650, .045);
const vec3 sR = vec3(-.180, 1.405, .000), eR = vec3(-.318, 1.170, .110), wR = vec3(-.318, 1.245, .345);
const vec3 cB = vec3(-.325, 1.985, .360);

float map(vec3 p) {
  float f = 9.;
  mt = 0;
  float w = n3(p*9.), w2 = n3(p*23.);
  float an = atan(p.x, -p.z);
  // ---- içteki uzun giysi: belden aşağı açılan kıvrımlı etek ----
  if(p.y<1.56) {
    float t = el(p-vec3(0, 1.240, .000), vec3(.172, .240, .125));
    t = sm(t, el(p-vec3(.012, .960, -.005), vec3(.168, .150, .132)), .10);
    float lo = 1.-smoothstep(.20, 1.02, p.y);
    vec3 q = p-vec3(.030*lo*lo, 0, -.035*lo*lo);
    float R = mix(.138, .182, pow(lo, .8));
    float fo = kv(an*6.+1.8*lo+w*1.6)*.022+kv(an*11.-1.2*lo+w*2.4)*.012;
    float e = length(q.xz*vec2(.88, 1.06))-R-fo*lo+.012*lo;
    e = max(e*.80, max(p.y-1.03, .13+.05*sin(an*2.+1.)-p.y+min(uBas.x, uBas.y)));
    t = sm(t, e, .05);
    t -= .004*w+.0025*w2;
    U(f, t, 0);
    // kuşak
    float ky = p.y-1.015-.016*sin(an+.6);
    e = el(p-vec3(.004, 1.015, .0), vec3(.170, .30, .134))-.004*sin(ky*190.+w*3.)-.004*w;
    U(f, sM(e, abs(ky)-.034, .012), 2);
  }
  // ---- çizmeler: bileğe kadar kumda ----
  if(p.y<.50) {
    for(int i = 0; i<2; i++) {
      vec3 a = i == 0?vec3(-.115, uBas.x, .055):vec3(.120, uBas.y, -.060);
      vec3 q = don(p-a, i == 0?.30:-.35);
      float e = rc(q, vec3(0, .42, -.02), vec3(0, .06, -.01), .066, .054);
      e = sm(e, rc(q, vec3(0, .012, -.03), vec3(0, .000, .125), .048, .040), .06);
      U(f, e-.003*sin(q.y*70.+w*6.), 1);
    }
  }
  // ---- değneği tutan kol: bol yen ----
  if(p.x<-.10 && p.y>.95 && p.y<1.55) {
    float e = rc(p, sR, eR, .072, .058);
    vec3 en = mix(eR, wR, .78);
    float g = rc(p, eR, en, .052, .056);
    float h = hh;
    vec3 v = p-mix(eR, en, h);
    g = sm(g, rc(p, eR+vec3(0, -.030, .02), en+vec3(0, -.105, -.030), .034, .026), .09);
    e = sm(e, g, .05);
    e -= .010*kv(h*15.+v.y*36.+w*4.)+.012*kv(p.y*60.+p.x*30.+w*5.)*(1.-smoothstep(.0, .25, h))+.004*w2;
    vec3 u = normalize(wR-eR);
    e = sM(e, dot(p-en, u)-.004, .010);
    e = sM(e, -(rc(p, en-u*.05, en+u*.06, .036, .044)), .008);
    U(f, e, 0);
    // el
    vec3 cA = vec3(-.300, uBas.z-.10, .400);
    vec3 cu = normalize(cB-cA), gc = cA+cu*dot(wR-cA, cu), in1 = normalize(wR-gc-vec3(.0, .0, .02));
    e = rc(p, mix(eR, wR, .62), gc+in1*.055, .034, .030);
    e = sm(e, el(p-gc-in1*.034, vec3(.030, .043, .034)), .02);
    for(int i = 0; i<4; i++) {
      vec3 a = gc+cu*(float(i)*.0205-.031)-p;
      float y = dot(a, cu);
      e = sm(e, length(vec2(length(a-cu*y)-.0215, y))-.0105, .008);
    }
    U(f, e, 1);
  }
  // ---- kukuleta ve omuzluk: tek parça kalın kumaş ----
  if(p.y>1.18) {
    vec3 h = don(p-kH, -.38); // baş hafif sağa dönük
    // kafa ve sargılı yüz
    float e = el(h, vec3(.074, .104, .092));
    e = sm(e, el(h-vec3(0, -.058, .040), vec3(.052, .056, .058)), .04);
    e = sm(e, rc(h, vec3(0, .012, .086), vec3(0, -.022, .108), .009, .015), .02);
    U(f, e-.003*sin(h.y*120.+h.x*20.+w*4.), 3);
    // kukuleta: başın üstünde sivrilip enseye düşer
    float hy = h.y;
    e = el(h-vec3(0, .012, -.012), vec3(.110, .132, .130));
    e = sm(e, rc(h, vec3(0, .074, -.060), vec3(.016, -.010, -.158), .066, .044), .08);
    e = sm(e, rc(p, kH+vec3(0, -.07, -.045), vec3(0, 1.455, -.035), .100, .118), .10);
    e += .012*n3(p*6.5+3.)*smoothstep(1.42, 1.52, p.y);
    // omuzluk: omuzlardan aşağı süzülür
    float o = el(p-vec3(0, 1.392, -.012), vec3(.246, .130, .158));
    o = sm(o, rc(vec3(abs(p.x), p.yz), vec3(.150, 1.405, -.012), vec3(.205, 1.340, -.015), .078, .082), .06);
    e = sm(e, o, .10);
    // kıvrımlar: boyunda halka halka, omuzda ışınsal, başta arkaya doğru
    float bo = smoothstep(-.02, -.11, hy)*smoothstep(1.36, 1.46, p.y);
    e -= .020*bo*kv(p.y*56.+2.8*sin(an+.5)+w*4.)+.006*bo*kv(p.y*118.-3.*sin(an-.4)+w*5.);
    float om = 1.-smoothstep(1.38, 1.50, p.y);
    e -= .017*om*kv(an*7.+w*3.4+p.y*6.)+.008*om*kv(an*15.+p.y*16.+w*4.);
    float ba = smoothstep(-.09, .0, hy);
    e -= .0130*ba*kv(h.z*27.+h.y*24.+w*4.5+2.*abs(h.x)*9.)*smoothstep(.08, -.03, h.z)+.0045*ba*kv(h.z*61.-h.y*40.+w*5.)+.005*w*ba;
    e -= .0020*w2;
    // yüz açıklığı
    float ac = el(h-vec3(0, -.012, .150), vec3(.063, .096, .125));
    e = sM(e, -ac, .016);
    // iç boşluk
    e = sM(e, -(el(h-vec3(0, .0, .012), vec3(.084, .114, .108))), .010);
    float al = 1.300+.040*sin(an*2.-.6)+.022*sin(an*5.+1.)+.012*w;
    e = sM(e, (al-p.y)*.8, .040);
    U(f, e*.85, 0);
  }
  // ---- değnek ----
  {
    vec3 cA = vec3(-.300, uBas.z-.10, .400);
    float y = dot(p-cA, normalize(cB-cA));
    float e = rc(p, cA, cB, .0125, .0105)-.0008*sin(y*31.+w*4.);
    U(f, e, 4);
    U(f, max(e-.0045+.002*sin(y*300.), abs(y-1.40)-.10), 2);
    vec3 m = cB+vec3(-.004, .050, .022), n = cB+vec3(-.006, .060, .078), v = cB+vec3(-.006, .000, .112);
    e = min(rc(p, cB, m, .0105, .010), min(rc(p, m, n, .010, .0085), rc(p, n, v, .0085, .0025)));
    U(f, e, 4);
  }
  return f;
}
`;
const FIG_GRID = { o: [-0.43, -0.2, -0.36], s: 0.0104, n: [78, 221, 82], tx: 10 };
// uzaklık alanı -> doku: her piksel üst üste dört örnek taşır
const FIG_ALAN =
  HEAD +
  FIG_SDF +
  `out vec4 o;
uniform vec3 uO;
uniform float uS;
uniform ivec4 uG;
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  int t = q.x/uG.x+(q.y/uG.z)*uG.w;
  vec3 c = vec3(q.x%uG.x, t*4, q.y%uG.z);
  if(t*4 >= uG.y) {
    o = vec4(1);
    return;
  }
  vec4 r;
  for(int i = 0; i<4; i++) r[i] = map(uO+uS*(c+vec3(0, i, 0)));
  o = r;
}
`;
// köşe -> yüzeye oturtma, normal, kuytuluk, renk
const FIG_KOSE =
  HEAD +
  FIG_SDF +
  `layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
uniform sampler2D uTex;
vec3 gr(vec3 p, float h) {
  vec2 e = vec2(h, -h);
  return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)+1e-7);
}

void main() {
  vec3 p = texelFetch(uTex, ivec2(gl_FragCoord.xy), 0).xyz;
  for(int i = 0; i<2; i++) p -= gr(p, .0025)*clamp(map(p), -.006, .006)*.8;
  vec3 n = gr(p, .0022);
  float a = 0., w = .55;
  for(int i = 1; i<6; i++) {
    float h = .006+.022*float(i*i)*.45;
    a += clamp(h-map(p+n*h), 0., h)/h*w;
    w *= .78;
  }
  map(p-n*.001);
  int m = mt;
  float k = n3(p*34.)*.5+n3(p*90.)*.5;
  vec4 c = vec4(.092, .070, .053, .0); // rgb, parlaklık
  if(m == 1)c = vec4(.060, .046, .036, .25);
  else if(m == 2)c = vec4(.150, .112, .078, .0);
  else if(m == 3)c = vec4(.075, .060, .050, .0);
  else if(m == 4)c = vec4(.105, .086, .066, .30);
  c.rgb *= 1.+.20*k;
  // güneşte solmuş kıvrım sırtları
  float ed = clamp((map(p-n*.010)+.010)*130., 0., 1.);
  if(m == 0)c.rgb *= mix(.92, 1.22, ed);
  o0 = vec4(p, float(m));
  o1 = vec4(n, clamp(1.-a*.62, .06, 1.));
  o2 = c;
}
`;
const FIG_YER = `
uniform vec4 uFig;
uniform vec3 uYon; // yüzünün baktığı yön (dünya x, z) ve ölçek
vec3 dy(vec3 v) { // yerel -> dünya
  return vec3(uYon.y*v.x+uYon.x*v.z, v.y, -uYon.x*v.x+uYon.y*v.z);
}
`;
const FIG_KOK =
  HEAD +
  FIG_YER +
  `uniform mat4 uVP;
uniform sampler2D uK0, uK1, uK2, uPe;
uniform ivec2 uN;
uniform int uPart;
centroid out vec3 vP, vN;
centroid out vec4 vC;
centroid out vec3 vQ; // kuytuluk, dikey, yatay
// pelerin: kaba kumaş ağının üzerinden geçen pürüzsüz yüzey
void yuzey(vec2 t, out vec3 p, out vec3 du, out vec3 dv, out float eg) {
  ivec2 n = textureSize(uPe, 0);
  vec2 x = t*vec2(n-1), i = min(floor(x), vec2(n-2)), f = x-i, g = 1.-f;
  vec4 X = vec4(g.x*g.x*g.x, 4.-6.*f.x*f.x+3.*f.x*f.x*f.x, 4.-6.*g.x*g.x+3.*g.x*g.x*g.x, f.x*f.x*f.x)/6.;
  vec4 Y = vec4(g.y*g.y*g.y, 4.-6.*f.y*f.y+3.*f.y*f.y*f.y, 4.-6.*g.y*g.y+3.*g.y*g.y*g.y, f.y*f.y*f.y)/6.;
  vec4 A = vec4(-g.x*g.x, 3.*f.x*f.x-4.*f.x, -3.*g.x*g.x+4.*g.x, f.x*f.x)*.5;
  vec4 B = vec4(-g.y*g.y, 3.*f.y*f.y-4.*f.y, -3.*g.y*g.y+4.*g.y, f.y*f.y)*.5;
  p = du = dv = vec3(0);
  vec3 dd = vec3(0);
  vec4 E = vec4(g.x, 1.-3.*g.x, 1.-3.*f.x, f.x);
  for(int b = 0; b<4; b++) for(int a = 0; a<4; a++) {
    ivec2 k = ivec2(i)+ivec2(a, b)-1, c = clamp(k, ivec2(0), n-1);
    vec3 q = texelFetch(uPe, c, 0).xyz;
    if(k.x != c.x)q = 2.*q-texelFetch(uPe, ivec2(2*c.x-k.x, c.y), 0).xyz;
    p += q*X[a]*Y[b];
    du += q*A[a]*Y[b];
    dv += q*X[a]*B[b];
    dd += q*E[a]*Y[b];
  }
  eg = dot(dd, normalize(cross(du, dv)))/max(dot(du, du), 1e-6);
}

void main() {
  vec3 p, n;
  if(uPart == 0) {
    ivec2 i = ivec2(gl_VertexID%1024, gl_VertexID/1024);
    vec4 b = texelFetch(uK1, i, 0);
    p = texelFetch(uK0, i, 0).xyz;
    n = b.xyz;
    vC = texelFetch(uK2, i, 0);
    vQ = vec3(b.w, p.y, 0.);
  } else {
    vec2 t = vec2(float(gl_VertexID%uN.x)/float(uN.x-1), float(gl_VertexID/uN.x)/float(uN.y-1));
    vec3 du, dv;
    float eg;
    yuzey(t, p, du, dv, eg);
    n = normalize(cross(du, dv)+1e-9);
    vC = vec4(vec3(.092, .070, .053)*mix(1., .86, t.y), clamp(.5-eg*.014, 0., 1.));
    vQ = vec3(mix(.45, 1., smoothstep(.02, .22, t.y)), t.y, t.x);
  }
  vP = dy(p)*uYon.z+vec3(uFig.x, uFig.z, uFig.y);
  vN = dy(n);
  gl_Position = uVP*vec4(vP, 1.);
}
`;
const FIG_BOYA =
  HEAD +
  SKY +
  NOISE +
  `centroid in vec3 vP, vN;
centroid in vec4 vC;
centroid in vec3 vQ;
out vec4 o;
uniform int uPart;
uniform vec3 uAlb;
uniform highp sampler2DShadow uFsm;
uniform mat4 uFvp;
void main() {
  vec3 V = normalize(uEye-vP), N = normalize(vN+V*1e-3);
  vec4 C = clamp(vC, 0., 1.);
  bool ku = uPart != 0, ic = false;
  float ao = clamp(vQ.x, 0., 1.), ke = 1.;
  if(ku) {
    float v = vQ.y;
    // yıpranmış etek ucu
    if(v>.992-.022*abs(gn(vec2(vQ.z*60., 3.)))-.010*abs(gn(vec2(vQ.z*190., 7.))))discard;
    ic = dot(N, V)<0.;
    // kıvrım dipleri koyulaşır, sırtları solar
    ke = ic?1.-C.a:C.a;
    if(ic)N = -N;
    ao *= mix(.42, 1.08, smoothstep(.10, .75, ke))*(ic?.55:1.);
    C.rgb *= mix(.82, 1.18, ke);
    vec2 k = vec2(vQ.z*2.4, v*1.4);
    vec2 g = vec2(gn(k*vec2(19., 5.)+3.), gn(k*vec2(7., 15.)+9.))+.5*vec2(gn(k*vec2(43., 13.)), gn(k*vec2(17., 37.)+5.));
    N = normalize(N+cross(N, vec3(g.x, .3*g.y, g.y))*.34);
    C.rgb *= 1.+.22*gn(k*vec2(5., 3.)+20.)+.14*gn(k*vec2(60., 9.));
    C.a = 0.;
  }
  vec4 q = uFvp*vec4(vP+N*.018, 1.);
  vec3 s = q.xyz*.5+.5;
  s.z -= .0014;
  float sh = 0.;
  for(int i = 0; i<9; i++) sh += textureLod(uFsm, s+vec3(vec2(i%3-1, i/3-1)*.0022, 0), 0.);
  sh /= 9.;
  vec3 al = C.rgb;
  // etek uçlarına ve çizmelere sinmiş kum
  float yy = ku?smoothstep(.62, 1., vQ.y)*.45:1.-smoothstep(.02, .60, vQ.y);
  al = mix(al, uAlb*.60, clamp(yy*(.45+.35*max(N.y, 0.))+.10*max(N.y, 0.), 0., .8));
  float nl = dot(N, uSun), d = mix(max(nl, 0.), max(nl*.8+.2, 0.), .30);
  // ışığı geçiren ince kumaş
  float tr = ku?max(-nl, 0.)*.15*(.35+.65*sh)+.035*pow(max(dot(-V, uSun), 0.), 4.):0.;
  float nv = clamp(dot(N, V), 0., 1.), fr = pow(1.-nv, 4.);
  vec3 c = al*(uSunC*(d*sh+tr)+(uAmb*(.62+.38*N.y)+uBounce*(.9-.5*N.y))*ao*1.10);
  // kumaş tüyü ve arkadan vuran ışık
  c += al*uSunC*fr*max(nl+.4, 0.)*.55*mix(.25, 1., sh);
  if(C.a>0.) {
    vec3 H = normalize(uSun+V);
    c += uSunC*pow(clamp(dot(N, H), 0., 1.), 22.)*.05*C.a*sh*step(0., nl);
  }
  c = fog(clamp(c, 0., 12.), vP);
  o = vec4(c.r >= 0.?c:al, 1.);
}
`;
const FIG_GOLGE = HEAD + 'void main() {}\n';

// omuzlardan asılı kumaş: noktalar, gergin iplikler, rüzgâr, gövdeye ve kuma çarpma
function kumasKur(zemin) {
  const U = 44,
    W = 31,
    N = U * W,
    L = 1.36,
    A0 = -1.74,
    A1 = 2.45,
    P = new Float64Array(N * 3),
    O = new Float64Array(N * 3),
    D = new Float32Array(N * 4),
    ip = [];
  const RUZ = [0.61, 0, -0.792];
  // üst kenar omuzlukta sabit; kumaş ondan bol olduğu için kendiliğinden pilelenir
  const FAN = 1.75,
    R0 = 1.12 / FAN;
  const dz = (i, j) => {
    const a = FAN * (i / (U - 1) - 0.5),
      q = R0 + (L * j) / (W - 1);
    return [q * Math.sin(a), q * Math.cos(a)];
  };
  for (let j = 0; j < W; j++)
    for (let i = 0; i < U; i++) {
      const a = A0 + ((A1 - A0) * i) / (U - 1),
        v = j / (W - 1),
        k = (j * U + i) * 3,
        e = 1 + 1.15 * v + 0.1 * v * Math.sin(a * 9);
      P[k] = Math.sin(a) * 0.236 * e + 0.1 * v;
      P[k + 1] = 1.375 - 0.02 * Math.sin(a) ** 2 - v * L * 0.93;
      P[k + 2] = -0.012 - Math.cos(a) * 0.158 * e - 0.16 * v;
    }
  O.set(P);
  const bag = (i, j, m, n, s) => {
    if (m < 0 || n < 0 || m >= U || n >= W) return;
    const a = dz(i, j),
      b = dz(m, n);
    ip.push(j * U + i, n * U + m, Math.hypot(a[0] - b[0], a[1] - b[1]), s);
  };
  for (let j = 0; j < W; j++)
    for (let i = 0; i < U; i++) {
      bag(i, j, i, j + 1, 1);
      bag(i, j, i + 1, j, 1);
      bag(i, j, i + 1, j + 1, 0.35);
      bag(i, j, i - 1, j + 1, 0.35);
      bag(i, j, i + 2, j, 0.1);
      bag(i, j, i, j + 2, 0.22);
    }
  const I = new Int32Array(ip.length / 2),
    R = new Float64Array(ip.length / 2);
  for (let k = 0, m = ip.length / 4; k < m; k++) {
    I[k * 2] = ip[k * 4] * 3;
    I[k * 2 + 1] = ip[k * 4 + 1] * 3;
    R[k * 2] = ip[k * 4 + 2];
    R[k * 2 + 1] = ip[k * 4 + 3];
  }
  // gövde: uçları yuvarlak borular
  const GV = [
    [-0.06, 0.95, 0, -0.07, 1.33, 0, 0.142, 0.13],
    [0.06, 0.95, 0, 0.07, 1.33, 0, 0.142, 0.13],
    [-0.18, 1.37, -0.012, 0.18, 1.37, -0.012, 0.1, 0.1],
    [-0.05, 0.98, -0.005, -0.05, 0.1, -0.045, 0.15, 0.19],
    [0.05, 0.98, -0.005, 0.09, 0.1, -0.045, 0.15, 0.19],
    [-0.18, 1.38, 0, -0.318, 1.17, 0.11, 0.096, 0.092],
    [-0.318, 1.17, 0.11, -0.318, 1.23, 0.29, 0.09, 0.09],
    [0.18, 1.36, 0, 0.255, 1.13, 0.03, 0.085, 0.07],
    [0.255, 1.13, 0.03, 0.17, 1.02, 0.17, 0.07, 0.06],
  ].flatMap(g => {
    const x = g[3] - g[0],
      y = g[4] - g[1],
      z = g[5] - g[2],
      q = Math.max(g[6], g[7]) + 0.012;
    return [...g, x, y, z, 1 / (x * x + y * y + z * z), Math.min(g[1], g[4]) - q, Math.max(g[1], g[4]) + q];
  });
  const GD = new Float64Array(GV),
    GN = GD.length;
  let t = 0,
    ho = 1 / 60;
  function adim(h) {
    t += h;
    const es = 0.62 + 0.26 * Math.sin(t * 0.61) + 0.2 * Math.sin(t * 1.37 + 1) + 0.12 * Math.sin(t * 3.1 + 2),
      hz = 5.4 * Math.max(es, 0.24),
      yn = 0.16 * Math.sin(t * 0.43),
      wx = (RUZ[0] + yn) * hz,
      wz = (RUZ[2] + yn * 0.7) * hz,
      h2 = h * h,
      so = Math.pow(0.32, h);
    for (let j = 1; j < W; j++)
      for (let i = 0; i < U; i++) {
        const k = (j * U + i) * 3,
          a = (j * U + Math.max(i - 1, 0)) * 3,
          b = (j * U + Math.min(i + 1, U - 1)) * 3,
          c = k - U * 3,
          d = j < W - 1 ? k + U * 3 : k;
        const ux = P[b] - P[a],
          uy = P[b + 1] - P[a + 1],
          uz = P[b + 2] - P[a + 2],
          vx = P[d] - P[c],
          vy = P[d + 1] - P[c + 1],
          vz = P[d + 2] - P[c + 2];
        let x = uy * vz - uz * vy,
          y = uz * vx - ux * vz,
          z = ux * vy - uy * vx;
        const l = 1 / (Math.hypot(x, y, z) + 1e-9);
        x *= l;
        y *= l;
        z *= l;
        // yerden yükseldikçe rüzgâr artar, kumaş boyunca küçük girdaplar gezer
        const X = P[k],
          Y = P[k + 1],
          Z = P[k + 2],
          yk = 0.45 + 0.55 * Math.min(Math.max(Y, 0) / 1.1, 1),
          gx = Math.sin(X * 5.1 - t * 4.3 + Y * 3.7) + Math.sin(Z * 6.3 + t * 3.1 + Y * 2.1),
          gy = Math.sin(Y * 5.9 + t * 3.7 - X * 4.1) + Math.sin(Z * 4.7 - t * 5.3),
          qx = (P[k] - O[k]) / ho,
          qy = (P[k + 1] - O[k + 1]) / ho,
          qz = (P[k + 2] - O[k + 2]) / ho,
          rx = wx * yk + gx * 0.55 - qx,
          ry = gy * 0.45 + 0.35 - qy,
          rz = wz * yk + gy * 0.4 - qz,
          nr = x * rx + y * ry + z * rz,
          ku = Math.max(Math.min(1.25 * nr * Math.abs(nr) + 0.6 * nr, 60), -60),
          sx = 0.5;
        const fx = x * ku + rx * sx,
          fy = y * ku + ry * sx - 9.81,
          fz = z * ku + rz * sx;
        O[k] = X;
        O[k + 1] = Y;
        O[k + 2] = Z;
        P[k] = X + qx * h * so + fx * h2;
        P[k + 1] = Y + qy * h * so + fy * h2;
        P[k + 2] = Z + qz * h * so + fz * h2;
      }
    ho = h;
    const m = R.length / 2,
      sb = U * 3;
    for (let n = 0; n < 5; n++) {
      for (let k = 0; k < m; k++) {
        const a = I[k * 2],
          b = I[k * 2 + 1],
          x = P[b] - P[a],
          y = P[b + 1] - P[a + 1],
          z = P[b + 2] - P[a + 2],
          l = Math.sqrt(x * x + y * y + z * z) + 1e-9,
          c = ((l - R[k * 2]) / l) * R[k * 2 + 1],
          p = a < sb ? 0 : b < sb ? 1 : 0.5,
          q = b < sb ? 0 : a < sb ? 1 : 0.5;
        P[a] += x * c * p;
        P[a + 1] += y * c * p;
        P[a + 2] += z * c * p;
        P[b] -= x * c * q;
        P[b + 1] -= y * c * q;
        P[b + 2] -= z * c * q;
      }
      // hiçbir nokta askısından kumaşın boyundan uzağa düşemez: esnemeyi keser
      for (let j = 2; j < W; j++) {
        const u = (L * j) / (W - 1);
        for (let i = 0; i < U; i++) {
          const k = (j * U + i) * 3,
            x = P[k] - P[i * 3],
            y = P[k + 1] - P[i * 3 + 1],
            z = P[k + 2] - P[i * 3 + 2],
            l = x * x + y * y + z * z;
          if (l > u * u) {
            const e = u / Math.sqrt(l);
            P[k] = P[i * 3] + x * e;
            P[k + 1] = P[i * 3 + 1] + y * e;
            P[k + 2] = P[i * 3 + 2] + z * e;
          }
        }
      }
      if (n === 2 || n === 4) carp();
    }
  }
  function carp() {
    for (let k = U * 3; k < N * 3; k += 3) {
      let x = P[k],
        y = P[k + 1],
        z = P[k + 2],
        su = 0;
      for (let g = 0; g < GN; g += 14) {
        if (y < GD[g + 12] || y > GD[g + 13]) continue;
        const X = x - GD[g],
          Y = y - GD[g + 1],
          Z = z - GD[g + 2];
        let h = (X * GD[g + 8] + Y * GD[g + 9] + Z * GD[g + 10]) * GD[g + 11];
        h = h < 0 ? 0 : h > 1 ? 1 : h;
        const a = X - GD[g + 8] * h,
          b = Y - GD[g + 9] * h,
          c = Z - GD[g + 10] * h,
          q = GD[g + 6] + (GD[g + 7] - GD[g + 6]) * h + 0.012,
          l = a * a + b * b + c * c;
        if (l < q * q) {
          const e = q / Math.sqrt(l + 1e-9) - 1;
          x += a * e;
          y += b * e;
          z += c * e;
          su = 0.35;
        }
      }
      if (y < 0.4) {
        const e = zemin(x, z) + 0.012;
        if (y < e) {
          y = e;
          su = 0.6;
        }
      }
      P[k] = x;
      P[k + 1] = y;
      P[k + 2] = z;
      if (su) {
        O[k] += (x - O[k]) * su;
        O[k + 1] += (y - O[k + 1]) * su;
        O[k + 2] += (z - O[k + 2]) * su;
      }
    }
  }
  for (let i = 0; i < 150; i++) adim(1 / 60);
  const es = new Float64Array(P);
  let bk = 0;
  return {
    s: [U, W],
    D,
    P,
    // tam hızda kumaş iki karede bir hesaplanır, aradaki kare iki hâlin ortasıdır
    ilerle(dt) {
      let k = 1;
      if (dt > 0 && dt < 0.022) {
        if (bk > 0) bk = 0;
        else {
          bk = dt;
          es.set(P);
          adim(Math.max(dt * 2, 0.012));
          k = 0.5;
        }
      } else if (dt > 0) {
        bk = 0;
        // seyrek karede kumaş ağır çekime girmesin
        const n = dt > 0.036 ? 2 : 1;
        for (let i = 0; i < n; i++) adim(Math.min(dt / n, 0.034));
      }
      for (let i = 0; i < N; i++)
        for (let c = 0; c < 3; c++) {
          const v = P[i * 3 + c];
          D[i * 4 + c] = k < 1 ? (v + es[i * 3 + c]) * 0.5 : v;
        }
    },
  };
}

function figurKur(K, FIG, yon, boy, bas, zemin) {
  const { gl, prog, use, tex, fbo, grid, quad, look, mm, ortho } = K;
  const { TEXTURE_2D: T2, FRAMEBUFFER: FB, NEAREST, TRIANGLES, RGBA, FLOAT, RGBA32F } = gl;
  const G = FIG_GRID,
    [nx, ny, nz] = G.n;
  const pr = {
    alan: prog(FSQ, FIG_ALAN),
    kose: prog(FSQ, FIG_KOSE),
    boya: prog(FIG_KOK, FIG_BOYA),
    golge: prog(FIG_KOK, FIG_GOLGE),
  };
  for (const k in pr) pr[k].chk();
  // 1. alanı ekran kartında örnekle
  const w = nx * G.tx,
    h = nz * Math.ceil(ny / 4 / G.tx),
    al = tex(w, h, RGBA32F, { f: NEAREST }),
    fa = fbo(al);
  quad(pr.alan, fa, { uBas: bas, uO: G.o, uS: G.s, uG: [nx, ny, nz, G.tx] });
  const b = new Float32Array(w * h * 4);
  gl.readPixels(0, 0, w, h, RGBA, FLOAT, b);
  gl.deleteTexture(al);
  gl.deleteFramebuffer(fa);
  const D = new Float32Array(nx * ny * nz);
  for (let j = 0; j < ny; j++) {
    const t = j >> 2,
      ox = (t % G.tx) * nx,
      oy = Math.floor(t / G.tx) * nz;
    for (let k = 0; k < nz; k++)
      for (let i = 0; i < nx; i++) D[(k * ny + j) * nx + i] = b[((oy + k) * w + ox + i) * 4 + (j & 3)];
  }
  // 2. yüzey ağı: işaret değiştiren her hücreye bir köşe
  const V = [],
    I = [],
    no = new Int32Array(nx * ny * nz).fill(-1),
    sy = nx,
    sz = nx * ny,
    ko = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1],
    ke = [];
  for (let a = 0; a < 8; a++) for (const m of [1, 2, 4]) if (!(a & m)) ke.push([a, a | m]);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const c = (k * ny + j) * nx + i;
        let m = 0;
        for (let a = 0; a < 8; a++) if (D[c + ko[a]] < 0) m |= 1 << a;
        if (m === 0 || m === 255) continue;
        let x = 0,
          y = 0,
          z = 0,
          n = 0;
        for (const [p, q] of ke) {
          if (((m >> p) & 1) === ((m >> q) & 1)) continue;
          const u = D[c + ko[p]],
            t = u / (u - D[c + ko[q]]);
          x += (p & 1) + t * ((q & 1) - (p & 1));
          y += ((p >> 1) & 1) + t * (((q >> 1) & 1) - ((p >> 1) & 1));
          z += (p >> 2) + t * ((q >> 2) - (p >> 2));
          n++;
        }
        no[c] = V.length / 4;
        V.push(G.o[0] + G.s * (i + x / n), G.o[1] + G.s * (j + y / n), G.o[2] + G.s * (k + z / n), 1);
        // kenar başına dörtgen
        const s0 = m & 1;
        for (const [e, u, v] of [
          [1, sy, sz],
          [sy, sz, 1],
          [sz, 1, sy],
        ]) {
          if (D[c + e] < 0 === !!s0) continue;
          const p = no[c],
            q = no[c - u],
            r = no[c - u - v],
            t = no[c - v];
          if (q < 0 || r < 0 || t < 0 || q === undefined || r === undefined || t === undefined) continue;
          I.push(p, q, r, p, r, t);
        }
      }
  // 3. köşeleri yüzeye oturt; konum, normal, renk dokularda kalır
  const say = V.length / 4,
    hv = Math.ceil(say / 1024),
    vd = new Float32Array(1024 * hv * 4);
  vd.set(V);
  const t0 = tex(1024, hv, RGBA32F, { f: NEAREST });
  gl.bindTexture(T2, t0);
  gl.texSubImage2D(T2, 0, 0, 0, 1024, hv, RGBA, FLOAT, vd);
  const kt = [0, 1, 2].map(() => tex(1024, hv, RGBA32F, { f: NEAREST })),
    fk = fbo(kt[0]);
  for (const i of [1, 2]) gl.framebufferTexture2D(FB, gl.COLOR_ATTACHMENT0 + i, T2, kt[i], 0);
  gl.drawBuffers([0, 1, 2].map(i => gl.COLOR_ATTACHMENT0 + i));
  quad(pr.kose, fk, { uBas: bas, uTex: t0 });
  gl.deleteTexture(t0);
  gl.deleteFramebuffer(fk);
  const gB = { v: gl.createVertexArray(), n: I.length, s: [1, 1] };
  gl.bindVertexArray(gB.v);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const par = [gB, grid(132, 76)];
  const km = kumasKur(zemin),
    pe = [0, 1, 2].map(() => tex(km.s[0], km.s[1], RGBA32F, { f: NEAREST }));
  let pn = 0;
  const yukle = () => {
    pn = (pn + 1) % 3;
    YR.uPe = pe[pn];
    gl.bindTexture(T2, pe[pn]);
    gl.texSubImage2D(T2, 0, 0, 0, km.s[0], km.s[1], RGBA, FLOAT, km.D);
  };
  // gölge haritaları: biri kuma düşen (durağan), biri kendi üstüne düşen (canlı)
  const harita = n => {
    const t = tex(n, n, gl.DEPTH_COMPONENT24);
    gl.texParameteri(T2, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(T2, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    return fbo(null, t);
  };
  const hr = [harita(1024), harita(768)];
  const YR = { uFig: FIG, uYon: [...yon, boy], uK0: kt[0], uK1: kt[1], uK2: kt[2], uPe: pe[0] };
  km.ilerle(0);
  yukle();
  const ciz = (p, ...o) =>
    par.forEach((g, i) => {
      use(p, [YR, ...o, { uPart: i, uN: g.s }]);
      gl.bindVertexArray(g.v);
      gl.drawElements(TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
    });
  const isik = sun => {
    const c = [FIG[0] - 0.25 * boy, FIG[2] + boy, FIG[1]],
      l = look(
        c.map((x, i) => x + sun[i] * 20),
        sun.map(x => -x),
        [0, 1, 0],
      );
    return mm(ortho(1.65 * boy, 1.65 * boy, 2, 40), l.m);
  };
  return {
    ucgen: I.length / 3,
    kose: say,
    km,
    ilerle(dt) {
      km.ilerle(dt);
      yukle();
    },
    golge(i, sun) {
      const vp = isik(sun),
        f = hr[i];
      gl.bindFramebuffer(FB, f);
      gl.viewport(0, 0, f.w, f.h);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      ciz(pr.golge, { uVP: vp });
      return { uFsm: f.t, uFvp: vp };
    },
    ciz: (C, g) => ciz(pr.boya, C, g),
  };
}
