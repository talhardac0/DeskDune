// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 talhardac0
// DeskDune: tüm görüntü bu gölgelendiricilerde üretilir, hazır resim yoktur.
const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DShadow;
#define PI 3.14159265
const float TH = 0.75, R0 = 14., R1 = 9000.;
const float LN = 6.46587;
`;

const NOISE = `
vec2 h22(ivec2 p) {
  uvec2 q = uvec2(p)*uvec2(1597334677u, 3812015801u);
  uint n = (q.x^q.y);
  q = n*uvec2(1597334677u, 3812015801u);
  q ^= q>>15u;
  q *= 2246822519u;
  return vec2(q)*(1./4294967295.);
}

float gn(vec2 p) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p-fl;
  vec2 u = f*f*f*(f*(f*6.-15.)+10.);
  vec2 a = h22(i)*2.-1., b = h22(i+ivec2(1, 0))*2.-1., c = h22(i+ivec2(0, 1))*2.-1., d = h22(i+ivec2(1, 1))*2.-1.;
  return mix(mix(dot(a, f), dot(b, f-vec2(1, 0)), u.x), mix(dot(c, f-vec2(0, 1)), dot(d, f-vec2(1, 1)), u.x), u.y)*1.25;
}
`;

// Kumul yüksekliği (metre)
const TERRAIN =
  NOISE +
  `
const vec2 W1 = vec2(-.902, .431), W2 = vec2(-.78, .626), W3 = vec2(-.968, .25);
float prof(float t) {
  const float a = .79;
  if(t<a) {
    float x = t/a;
    return mix(x*x*(3.-2.*x), x, .28);
  }
  float y = (1.-t)/(1.-a);
  return y*(.72+.28*y);
}

float layer(vec2 p, vec2 d, float L, float wa, float sd) {
  float ph = dot(p, d)/L+wa*gn(p/(L*2.2)+sd)+wa*.28*gn(p/(L*.83)+sd*1.7);
  float c = floor(ph);
  float a = .58+.95*gn(vec2(dot(p, vec2(-d.y, d.x))/(L*1.9)+c*3.17, c*1.7+sd));
  return prof(ph-c)*clamp(a, .05, 1.25);
}

float crestX(float s) {
  return 17.-.55*s+5.*sin(s*.07+.6);
}

float crestH(float s) {
  float q = (s-50.)/(s<50.?50.:44.);
  return 21.4*exp(-q*q);
}

float heroH(vec2 p) {
  float s = -p.y;
  float d = (p.x-crestX(s))*.876;
  float h = crestH(s);
  return d>0.? h-.13*d-.0032*d*d : h+.6*d+.0016*d*d;
}

float rockN(vec2 p) {
  return gn(p/1500.+vec2(3.7, 9.1))+.45*gn(p/560.+vec2(1.3, 4.))+.13*gn(p/210.)+.075*(1.-2.*abs(gn(p/120.+7.)))+.04*gn(p/52.)+.018*gn(p/23.);
}

float Hb(vec2 p) {
  float r = length(p);
  vec2 bq = p-vec2(25., -300.);
  float bas = exp(-dot(bq, bq)/30000.);
  float far = smoothstep(110., 560., r);
  float l1 = layer(p, W1, 560., .85, 2.3);
  float h = l1*54.*mix(.05, 1., far)*(1.-.72*bas);
  h += layer(p, W2, 190., .8, 7.9)*17.*(1.-.5*l1)*mix(.3, 1., far)*(1.-.42*bas);
  if(r<2600.) h += layer(p, W3, 64., .62, 5.1)*3.3*(1.-.2*bas)*(1.-smoothstep(1700., 2600., r));
  h += gn(p/110.)*1.3;
  float w = smoothstep(2300., 3300., r);
  if(w>0.) {
    float n = rockN(p);
    float m = (.30*smoothstep(-.02, .17, n)+.20*smoothstep(.085, .125, n)+.50*smoothstep(.150, .195, n))*w;
    float top = 250.+250.*gn(p/1900.+vec2(8., 2.))+30.*gn(p/140.)+14.*gn(p/50.);
    float g = 1.-abs(gn(p/85.))*1.6;
    h += max(top, 100.)*m*(1.-.20*max(g, 0.)*(1.-m));
  }
  return h;
}

float rockM(vec2 p) {
  float r = length(p);
  if(r<2300.)return 0.;
  return smoothstep(.02, .12, rockN(p))*smoothstep(2300., 3300., r);
}

float H(vec2 p) {
  float h = Hb(p);
  if(dot(p, p)<67600.) {
    float q = heroH(p);
    float k = 3.2;
    float e = max(k-abs(h-q), 0.)/k;
    h = max(h, q)+e*e*k*.25;
  }
  return h;
}
`;

const POLAR = `
vec2 w2p(vec2 p) {
  float r = max(length(p), 1e-3);
  return vec2(atan(p.x, -p.y)/(2.*TH)+.5, log(r/R0)/LN);
}

vec2 p2w(vec2 uv) {
  float a = (uv.x-.5)*2.*TH, r = R0*exp(LN*uv.y);
  return r*vec2(sin(a), -cos(a));
}
`;

const SKY = `
uniform vec3 uSun, uSunC, uZen, uMid, uHor, uGlow, uAmb, uBounce, uEye;
uniform vec4 uSkyP; // x:yıldız y:ay z:sis w:bulut
uniform float uT;
vec3 skyBase(vec3 d) {
  float y = max(d.y, 0.);
  float mu = dot(d, uSun);
  vec3 c = mix(uHor, uMid, 1.-exp(-y*8.5));
  c = mix(c, uZen, 1.-exp(-max(y-.03, 0.)*3.1));
  float s = max(mu*.5+.5, 0.);
  c += uGlow*(.55*pow(s, 6.)*exp(-y*4.5)+.35*pow(max(mu, 0.), 18.)+.8*pow(max(mu, 0.), 260.));
  return c;
}

vec3 fogC(vec3 d) {
  return skyBase(normalize(vec3(d.x, max(d.y, 0.)*.6+.012, d.z)));
}

float fogA(vec3 p) {
  vec3 v = p-uEye;
  float L = length(v);
  float b = .011;
  float k = b*v.y;
  float f = abs(k)<1e-3?1.:(1.-exp(-k))/k;
  return 1.-exp(-L*uSkyP.z*(.35+.65*f*exp(-b*max(uEye.y-20., 0.))));
}

vec3 fog(vec3 c, vec3 p) {
  float a = fogA(p);
  return mix(c, fogC(normalize(p-uEye)), a);
}
`;

const SHADOW = `
uniform sampler2DShadow uShM;
uniform mat4 uLVP;
uniform float uShOn;
const vec2 PD[16] = vec2[16](vec2(-.94, -.40), vec2(.95, -.77), vec2(-.09, -.93), vec2(.34, .29), vec2(-.92, .46), vec2(-.82, -.88), vec2(-.38, .28), vec2(.97, .76), vec2(.44, -.98), vec2(.54, -.47), vec2(-.26, -.42), vec2(.79, .19), vec2(-.24, 1.), vec2(-.81, .91), vec2(.2, .79), vec2(.14, -.14));
float wormSh(vec3 p, float rad, float bias) {
  if(uShOn<.5)return 1.;
  vec4 q = uLVP*vec4(p, 1.);
  vec3 s = q.xyz*.5+.5;
  if(any(lessThan(s, vec3(0))) || any(greaterThan(s, vec3(1))))return 1.;
  float a = 0.;
  for(int i = 0; i<16; i++) {
    a += textureLod(uShM, vec3(s.xy+PD[(i*7+5)%16]*rad/2048., s.z-bias), 0.);
    if(i == 5 && (a<.001 || a>5.999))return a/6.;
  }
  return a/16.;
}
`;

const FSQ = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2);
  vUv = p;
  gl_Position = vec4(p*2.-1., 0, 1);
}
`;

// ---- hazırlık (bir kez) ----
const BAKE_H =
  HEAD +
  TERRAIN +
  POLAR +
  `in vec2 vUv;
out vec4 o;
void main() {
  vec2 p = p2w(vUv);
  o = vec4(H(p), Hb(p), 0, 1);
}
`;
const BAKE_G =
  HEAD +
  TERRAIN +
  POLAR +
  `in vec2 vUv;
out vec4 o;
void main() {
  vec2 p = p2w(vUv);
  float e = max(.05, length(p)*.0007);
  o = vec4(vec2(Hb(p+vec2(e, 0))-Hb(p-vec2(e, 0)), Hb(p+vec2(0, e))-Hb(p-vec2(0, e)))/(2.*e), rockM(p), 1.);
}
`;
const COPY =
  HEAD +
  `in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
void main() {
  o = texture(uTex, vUv);
}
`;
const BAKE_V =
  HEAD +
  TERRAIN +
  `out vec4 o;
uniform vec4 uGrid; // yarı açı, NU, NV, göz y
float F(float a, float l) {
  float r = R0*exp(LN*l);
  return (H(r*vec2(sin(a), -cos(a)))-uGrid.w)/r;
}

float HH(float a, float l) {
  return H(R0*exp(LN*l)*vec2(sin(a), -cos(a)));
}

void main() {
  vec2 ij = floor(gl_FragCoord.xy);
  float a = mix(-uGrid.x, uGrid.x, ij.x/(uGrid.y-1.));
  float dl = 1./(uGrid.z-1.);
  float l = ij.y*dl;
  float bl = l;
  const int N = 14;
  float l0 = l;
  dl *= 1.17;
  float lo = l-.5*dl, hi = lo+dl, A = HH(a, lo), B = HH(a, hi);
  float best = -1e9;
  int bk = 0;
  for(int k = 0; k <= N; k++) {
    float t = float(k)/float(N);
    float v = HH(a, lo+dl*t)-mix(A, B, t);
    if(v>best) {
      best = v;
      bk = k;
    }
  }
  float len = R0*exp(LN*l)*LN*dl;
  if(bk>0 && bk<N && best>.012*len) {
    float x0 = float(bk-1)/float(N), x1 = float(bk+1)/float(N); // sırt çizgisine otur
    for(int k = 0; k<14; k++) {
      float m0 = mix(x0, x1, .38), m1 = mix(x0, x1, .62);
      if(HH(a, lo+dl*m0)-mix(A, B, m0)>HH(a, lo+dl*m1)-mix(A, B, m1))x1 = m1;
      else x0 = m0;
    }
    bl = lo+dl*.5*(x0+x1);
  } else {
    best = -1e9;
    bk = 0;
    for(int k = 0; k <= N; k++) {
      float v = F(a, lo+dl*float(k)/float(N));
      if(v>best) {
        best = v;
        bk = k;
      }
    }
    if(bk>0 && bk<N)bl = lo+dl*float(bk)/float(N);
  }
  float r = R0*exp(LN*bl);
  vec2 p = r*vec2(sin(a), -cos(a));
  o = vec4(p.x, H(p), p.y, bl);
}
`;
const BAKE_S =
  HEAD +
  POLAR +
  `in vec2 vUv;
out vec4 o;
uniform sampler2D uHt;
uniform vec3 uSun;
float ht(vec2 p) {
  vec2 u = w2p(p);
  u.x = clamp(u.x, .001, .999);
  u.y = clamp(u.y, .0, 1.);
  return textureLod(uHt, u, 0.).r;
}

void main() {
  vec2 p = p2w(vUv);
  float r = length(p);
  float h = textureLod(uHt, vUv, 0.).r;
  vec2 d = normalize(uSun.xz);
  float te = uSun.y/length(uSun.xz);
  float mn = 1.;
  float t = max(.5, r*.004);
  for(int i = 0; i<72; i++) {
    float y = h+t*te;
    float c = (y-ht(p+d*t))/(t*.028+.12);
    mn = min(mn, c);
    if(mn<-1. || y>620.)break;
    t *= 1.105;
  }
  float sh = smoothstep(-.9, .9, mn);
  float ao = 0.;
  for(int k = 0; k<3; k++) {
    float R = max(2., r*.012)*pow(3.4, float(k));
    for(int i = 0; i<8; i++) {
      float a = float(i)*.7854+float(k)*.4;
      float e = (ht(p+R*vec2(cos(a), sin(a)))-h)/R;
      ao += max(atan(e), 0.)/1.5708;
    }
  }
  o = vec4(sh, clamp(1.-ao/24.*2.1, 0., 1.), 0, 1);
}
`;

// tekrarlı gürültü dokuları
const PN =
  NOISE +
  `
float pg(vec2 p, ivec2 P, int sd) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p-fl;
  vec2 u = f*f*f*(f*(f*6.-15.)+10.);
#define G(o) (h22(((i+o)%P+P)%P+sd*131)*2.-1.)
  return mix(mix(dot(G(ivec2(0, 0)), f), dot(G(ivec2(1, 0)), f-vec2(1, 0)), u.x), mix(dot(G(ivec2(0, 1)), f-vec2(0, 1)), dot(G(ivec2(1, 1)), f-vec2(1, 1)), u.x), u.y)*1.25;
}

float pf(vec2 uv, ivec2 P, int sd, int oc) {
  float a = 0., w = .5;
  for(int k = 0; k<oc; k++) {
    a += w*pg(uv*vec2(P), P, sd+k);
    P *= 2;
    w *= .5;
  }
  return a;
}

vec3 pv(vec2 p, ivec2 P, int sd) {
  vec2 fl = floor(p);
  ivec2 i = ivec2(fl);
  vec2 f = p-fl;
  float a = 9., b = 9., id = 0.;
  for(int y = -1; y <= 1; y++)for(int x = -1; x <= 1; x++) {
    ivec2 c = ((i+ivec2(x, y))%P+P)%P+sd*77;
    vec2 h = h22(c);
    vec2 d = vec2(x, y)+.12+.76*h-f;
    float l = dot(d, d);
    if(l<a) {
      b = a;
      a = l;
      id = h.x;
    } else if(l<b)b = l;
  }
  return vec3(sqrt(a), sqrt(b), id);
}
`;
const BAKE_N =
  HEAD +
  PN +
  `in vec2 vUv;
out vec4 o;
void main() {
  o = vec4(pf(vUv, ivec2(8), 1, 5), pf(vUv, ivec2(8), 21, 5), pf(vUv, ivec2(8), 41, 4), pg(vUv*8., ivec2(8), 61));
}
`;
const BAKE_SKIN =
  HEAD +
  PN +
  `in vec2 vUv;
out vec4 o;
float hh(vec2 uv, out float cav) {
  vec2 w = vec2(pf(uv, ivec2(6, 8), 3, 4), pf(uv, ivec2(6, 8), 13, 4));
  vec2 q = uv+w*.045;
  vec3 a = pv(q*vec2(7, 13), ivec2(7, 13), 1);
  float c1 = smoothstep(.0, .16, a.y-a.x);
  vec3 b = pv((uv+w*.03)*vec2(26, 58), ivec2(26, 58), 2);
  float c2 = smoothstep(0., .3, b.y-b.x);
  float wr = 1.-abs(pf(uv+w*.05, ivec2(5, 34), 5, 4))*3.2;
  wr = wr*wr;
  float lw = 1.-abs(pf(uv+w*.03, ivec2(26, 5), 8, 3))*3.;
  lw = max(lw, 0.);
  lw *= lw;
  float pit = pf(uv, ivec2(110, 110), 9, 3);
  float gr = pf(uv+w*.04, ivec2(12, 90), 31, 3);
  cav = mix(.35, 1., c1)*mix(.72, 1., c2)*(1.-.55*clamp(lw, 0., 1.));
  return .24*c1*(.7+.5*a.z)+.18*(1.-a.x*a.x)+.09*c2+.23*wr-.22*lw+.12*pit+.20*gr;
}

void main() {
  float c, k;
  float e = 1./2048.;
  float h = hh(vUv, c), x = hh(vUv+vec2(e, 0), k), y = hh(vUv+vec2(0, e), k);
  o = vec4((x-h)/e, (y-h)/e, c, h);
}
`;
const BAKE_3D =
  HEAD +
  `in vec2 vUv;
out vec4 o;
uniform float uZ;
vec3 h3(ivec3 p) {
  uvec3 q = uvec3(p)*uvec3(1597334677u, 3812015801u, 2798796415u);
  uint n = q.x^q.y^q.z;
  q = n*uvec3(1597334677u, 3812015801u, 2798796415u);
  q ^= q>>15u;
  q *= 2246822519u;
  return vec3(q)/4294967295.;
}

float p3(vec3 p, int P) {
  vec3 fl = floor(p);
  ivec3 i = ivec3(fl);
  vec3 f = p-fl, u = f*f*(3.-2.*f);
  float r = 0.;
  for(int k = 0; k<8; k++) {
    ivec3 c = ivec3(k&1, (k>>1)&1, k>>2);
    vec3 g = h3((i+c)%P)*2.-1.;
    vec3 cc = vec3(c);
    vec3 w = mix(1.-u, u, cc);
    r += w.x*w.y*w.z*dot(g, f-cc);
  }
  return r;
}

float w3(vec3 p, int P) {
  vec3 fl = floor(p);
  ivec3 i = ivec3(fl);
  vec3 f = p-fl;
  float m = 9.;
  for(int z = -1; z <= 1; z++)for(int y = -1; y <= 1; y++)for(int x = -1; x <= 1; x++) {
    ivec3 c = ivec3(x, y, z);
    vec3 d = vec3(c)+h3(((i+c)%P+P)%P+17)-f;
    m = min(m, dot(d, d));
  }
  return sqrt(m);
}

void main() {
  vec3 p = vec3(vUv, uZ);
  float a = (1.-w3(p*4., 4))*.55+(1.-w3(p*8., 8))*.28+(1.-w3(p*16., 16))*.17;
  float b = .5+p3(p*4., 4)*.6+p3(p*8., 8)*.3+p3(p*16., 16)*.15;
  o = vec4(clamp(mix(a, b, .45)*1.25-.12, 0., 1.), 0, 0, 1);
}
`;

// ---- kum benzetimi: x yükseklik, y bozulma ----
const SIM =
  HEAD +
  POLAR +
  NOISE +
  `in vec2 vUv;
out vec4 o;
uniform sampler2D uSim;
uniform float uDt, uT;
uniform vec4 uBr, uBr2;
uniform vec4 uSt[18];
uniform vec4 uSk[18];
uniform vec2 uSd[18];
uniform int uNS;
void main() {
  vec2 e = 1./vec2(textureSize(uSim, 0));
  vec4 s = texture(uSim, vUv);
  vec4 a = texture(uSim, vUv+vec2(e.x, 0)), b = texture(uSim, vUv-vec2(e.x, 0)), c = texture(uSim, vUv+vec2(0, e.y)), d = texture(uSim, vUv-vec2(0, e.y));
  vec4 l = (a+b+c+d)*.25-s;
  s += l*vec2(.0018, .005).xyxy*min(uDt*60., 3.);
  s.x *= exp(-uDt/48.);
  s.y *= exp(-uDt/55.);
  vec2 p = p2w(vUv);
  if(uBr2.y>0.) {
    vec2 A = uBr.xy, B = uBr.zw, ab = B-A;
    float t0 = dot(p-A, ab)/max(dot(ab, ab), 1e-6);
    float t = clamp(t0, 0., 1.);
    float ov = max(t0-1., -t0)*length(ab)/uBr2.x;
    float q = length(p-A-ab*t)/uBr2.x;
    if(q<2.4) {
      float g = -1.*exp(-q*q*1.9)+.48*exp(-pow((q-1.32)/.34, 2.))*(1.-smoothstep(.0, .75, ov));
      float w = (1.-smoothstep(1.3, 2.3, q))*uBr2.y;
      float gz = g*uBr2.z;
      float nx = g<0.?min(s.x, gz):mix(max(s.x, gz), s.x, smoothstep(-.02, -.25, s.x/uBr2.z));
      s.x = mix(s.x, nx, w);
      s.y = max(s.y, (1.-smoothstep(1., 2.1, q))*.55);
    }
  }
  for(int i = 0; i<uNS; i++) {
    vec4 S = uSt[i], K = uSk[i];
    vec2 D = p-S.xy;
    float r = length(D);
    if(r<S.z*2.6) {
      float n = gn(D/(S.z*.55)+vec2(K.z, uT*.35+K.z))*.8+gn(D/(S.z*.22)+vec2(uT*.5, K.z))*.35;
      if(K.x>1.5) {
        vec2 q = uSd[i];
        float al = dot(D, q)/S.z, la = abs(dot(D, vec2(-q.y, q.x)))/S.z;
        float m = exp(-al*al*1.7)*smoothstep(2.3, 1.7, la);
        float tg = S.w*(exp(-pow((la-1.22)/.33, 2.))*(1.+n*K.w)-.8*exp(-la*la*2.)+.16*n*smoothstep(2.2, 1.2, la));
        s.x += (tg-s.x)*clamp(uDt*K.y, 0., 1.)*m;
        s.y = max(s.y, m*smoothstep(2.1, 1.5, la));
        continue;
      }
      float g = K.x<.5?exp(-r*r/(S.z*S.z)):exp(-pow((r-S.z)/(S.z*.42), 2.))-.3*exp(-r*r/(S.z*S.z*.5));
      float tg = S.w*g*(1.+n*K.w);
      s.x += (tg-s.x)*clamp(uDt*K.y, 0., 1.)*smoothstep(.03, .35, g+(K.x<.5?0.:.3*exp(-r*r/(S.z*S.z*.5))));
      s.y = max(s.y, smoothstep(.05, .5, g)*min(1., K.w*1.2));
    }
  }
  o = s;
}
`;

// ---- kum yüzeyi ----
const TER_VS =
  HEAD +
  POLAR +
  `uniform sampler2D uVx, uSim;
uniform mat4 uVP;
uniform ivec2 uN;
out vec3 vP;
void main() {
  vec4 v = texelFetch(uVx, ivec2(gl_VertexID%uN.x, gl_VertexID/uN.x), 0);
  vec3 p = v.xyz;
  p.y += textureLod(uSim, w2p(p.xz), 0.).x;
  vP = p;
  gl_Position = uVP*vec4(p, 1.);
}
`;
const TER_FS =
  HEAD +
  TERRAIN +
  POLAR +
  SKY +
  SHADOW +
  `in vec3 vP;
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
uniform sampler2D uSim, uShT, uNz, uGt, uHt;
uniform highp sampler2DShadow uFsm;
uniform mat4 uFvp;
uniform vec3 uAlb;
uniform vec4 uFig;
vec2 gX, gY;
// px: dalganın ekrandaki boyu (piksel). Küçük dalga erirken bir üst boy belirir; kontrast hep aynı kalır.
vec2 rip(vec2 p, vec2 w, float L, float A, float wp, float sd, float big) {
  float fw = (abs(dot(gX, w))+abs(dot(gY, w)))*6.2832/L;
  float px = 6.2832/max(fw, 1e-5);
  float fd = smoothstep(2.6, 7., px)*mix(1., big, smoothstep(16., 60., px));
  if(fd <= .004)return vec2(0);
  vec2 wn = textureLod(uNz, p/(L*46.)+sd, 3.).xy;
  vec2 wn2 = textureLod(uNz, p/(L*190.)+sd*2.3, 3.).zw;
  float ph = dot(p, w)*6.2832/L+wn.x*wp*4.2+wn2.x*wp*17.;
  float s = sin(ph), c = cos(ph);
  float d = (c+.42*cos(2.*ph+.7)*smoothstep(5., 15., px));
  return w*d*A*fd*clamp(.72+1.5*wn2.y+.5*wn.y, .05, 1.4);
}

void main() {
  vec2 p = vP.xz;
  gX = dFdx(p);
  gY = dFdy(p);
  vec3 V = uEye-vP;
  float dist = length(V);
  V /= dist;
  float r = length(p);
  vec2 uv = w2p(p);
  vec4 gt = texture(uGt, uv);
  vec2 sl = gt.xy;
  if(r<255.) {
    float hb = texture(uHt, uv).g, q = heroH(p);
    float S = -p.y, d = (p.x-crestX(S))*.876, h0 = crestH(S), e = .05;
    float dh = (crestH(S+e)-crestH(S-e))/(2.*e), dx = (crestX(S+e)-crestX(S-e))/(2.*e);
    float gw = -.13-.0064*max(d, 0.), gs = .6+.0032*min(d, 0.);
    vec2 cg0 = vec2(.876, .876*dx);
    float fw = max((abs(dot(gX, cg0))+abs(dot(gY, cg0)))*.85, .004);
    float g = mix(gs, gw, smoothstep(-fw, fw, d));
    vec2 qs = vec2(g*.876, -(dh-g*.876*dx));
    float k = 3.2;
    float w = max(k-abs(hb-q), 0.)/k*.5;
    w = q>hb?1.-w:w;
    sl = mix(sl, qs, w);
  }
  vec2 px = 1./vec2(textureSize(uSim, 0));
  vec4 sm = texture(uSim, uv);
  float su = (texture(uSim, uv+vec2(px.x, 0)).x-texture(uSim, uv-vec2(px.x, 0)).x)/(2.*px.x), sv = (texture(uSim, uv+vec2(0, px.y)).x-texture(uSim, uv-vec2(0, px.y)).x)/(2.*px.y);
  vec2 er = p/r, et = vec2(-er.y, er.x);
  vec2 slg = sl;
  sl += er*(sv/(r*LN))+et*(su/(2.*TH)/r);
  float dis = clamp(sm.y, 0., 1.);
  float rk = gt.z*smoothstep(.40, .85, length(sl)+.35*gt.z);
  float steep = smoothstep(.34, .5, length(slg));
  float flw = 0.;
  vec2 sl0 = sl;
  float keep = (1.-min(dis*1.7, .94))*(1.-rk);
  float lee = mix(1., .12, steep*step(0., -dot(sl, W1)));
  vec4 nz = textureLod(uNz, p/900., 2.), nz2 = textureLod(uNz, p/170., 2.5);
  float patchy = clamp(.70+1.3*nz2.x+.9*nz.y, .15, 1.25);
  vec2 g = vec2(0);
  const vec2 w0 = vec2(-.985, .174);
  g += rip(p, w0, .24, .25, .8, .1, 1.);
  g += rip(p, vec2(-.945, .327), .56, .20, .78, .23, .22);
  g += rip(p, W1, 1.3, .185, .75, .37, .22);
  g += rip(p, vec2(-.955, .297), 3.0, .17, .72, .59, .22);
  g += rip(p, vec2(-.925, .380), 7., .155, .7, .71, .28);
  g += rip(p, vec2(-.86, .510), 16., .14, .7, .53, .30);
  g += rip(p, W2, 36., .115, .7, .83, .30);
  g *= patchy;
  // kayma yüzü: rüzgârın yamaca paralel çizdiği dalgalar
  if(lee<.99) {
    vec2 wl = normalize(vec2(-W1.y, W1.x)*.66-W1*.75);
    vec2 l = rip(p, wl, .46, .21, .75, .44, 1.)+rip(p, wl, 1.1, .15, .75, .15, .35)+rip(p, wl, 2.8, .13, .7, .65, .35);
    sl += l*(1.-lee)*keep*clamp(.35+1.9*nz2.y+.9*nz.x, .0, 1.25);
  }
  sl += g*keep*lee;
  // kaymış kum ve bozulmuş yüzey
  float fg = 1.-smoothstep(60., 320., dist);
  if(dist<320.) {
    vec2 c0 = p/2.3;
    float cx = textureLod(uNz, c0, 0.).x;
    vec2 cr = vec2(cx-textureLod(uNz, c0+vec2(.016, 0), 0.).x, cx-textureLod(uNz, c0+vec2(0, .016), 0.).x)/.0368;
    sl += cr*(.012+dis*.018)*fg;
  }
  float dn2 = smoothstep(.55, 1., dis);
  if(dn2>.0) {
    vec2 c0 = p/34.;
    float cx = texture(uNz, c0).x;
    vec2 cg = vec2(cx-texture(uNz, c0+vec2(.012, 0)).x, cx-texture(uNz, c0+vec2(0, .012)).x)/.41;
    sl += cg*dn2*1.7*(1.-smoothstep(300., 900., dist));
  }
  {
    float ac = dot(p, vec2(-W1.y, W1.x)), al = dot(p, W1);
    float lw = smoothstep(.36, .52, length(sl))*smoothstep(0., .3, -dot(sl, W1));
    float q0 = texture(uNz, vec2(ac/19., al/150.)).x, q1 = texture(uNz, vec2(ac/19.+.012, al/150.)).x, q2 = texture(uNz, vec2(ac/5.2, al/60.)).y, q3 = texture(uNz, vec2(ac/5.2+.012, al/60.)).y;
    sl += vec2(-W1.y, W1.x)*((q0-q1)*.95+(q2-q3)*.30)*lw*(1.-rk)*(1.-smoothstep(200., 800., dist));
    flw = (q0+.5*q2)*lw*.55;
  }
  // ayak izleri
  float fd = 0.;
  if(r<75. && -p.y<uFig.w && -p.y>12.) {
    float s = -p.y;
    float d = (p.x-crestX(s)-.75)*.876;
    float al = s*1.14+.35*sin(s*.5);
    float c = floor(al/.74);
    float sd = mod(c, 2.)*2.-1.;
    vec2 q = vec2(al-(c+.5)*.74, d-sd*.15-.1*sin(s*.35));
    vec2 z = vec2(.16, .085);
    float E = exp(-dot(q/z, q/z)*1.3);
    vec2 ds = E*q/(z*z)*.075;
    vec2 ta = normalize(vec2(-.55+.35*cos(s*.07+.6), -1.)), tn = vec2(-ta.y, ta.x);
    sl += (ta*ds.x+tn*ds.y);
    fd = E;
  }
  vec3 N = normalize(vec3(-sl.x, 1., -sl.y));
  vec2 sa = texture(uShT, uv).xy;
  float ao = sa.y;
  float sh = sa.x;
  // tepedeki figürün gölgesi
  {
    vec4 q = uFvp*vec4(vP, 1.);
    vec3 c = q.xyz*.5+.5;
    if(all(lessThan(abs(q.xy), vec2(1))) && q.z>-1.) {
      float w = .0008+.0016*smoothstep(.45, .95, c.z), k = 0.;
      c.z = min(c.z, 1.)-.0008;
      for(int i = 0; i<9; i++) k += textureLod(uFsm, c+vec3(vec2(i%3-1, i/3-1)*w, 0), 0.);
      sh *= k/9.;
    }
  }
  vec3 alb = uAlb*(1.+.16*nz.x+.20*nz2.y);
  alb = mix(alb, alb*vec3(.80, .72, .66), clamp(.5*smoothstep(.0, .5, nz2.z+.4*nz.w)+.30*dis, 0., 1.));
  alb *= 1.-.35*fd+.42*flw;
  float cre = clamp(dot(sl, W1)*1.4, 0., 1.);
  alb *= 1.+.10*cre;
  // kayalar
  if(rk>0.) {
    float wv = texture(uNz, p/2600.).x*60.;
    float ly = (vP.y+wv)/46.;
    float st = texture(uNz, vec2(ly*.9, p.x*.00006)).x+.6*texture(uNz, vec2(ly*3.1, .3+p.x*.0001)).y;
    vec3 rc = mix(vec3(.185, .095, .060), vec3(.43, .255, .155), clamp(.5+st*1.7, 0., 1.));
    alb = mix(alb, rc, rk);
    vec2 dn = normalize(sl+1e-4);
    float fl = texture(uNz, vec2(dot(p, vec2(-dn.y, dn.x))/420., vP.y/2400.)).x, fl2 = texture(uNz, p/300.).y, fl3 = texture(uNz, p/300.+vec2(.012, 0)).y;
    sl += rk*smoothstep(.55, 1.5, length(sl))*(dn*(st*1.1+fl*1.5)+vec2(-dn.y, dn.x)*(fl*2.6)+(fl2-fl3)*vec2(5.));
    alb *= 1.-rk*.35*smoothstep(.0, .4, -fl);
    N = normalize(vec3(-sl.x, 1., -sl.y));
  }
  // tane parıltısı
  float gl = 0.;
  if(dist<150.) {
    for(int k = 0; k<2; k++) {
      float cs = (k == 0?.05:.15);
      float fw = length(abs(gX)+abs(gY))/cs;
      float a = (1.-smoothstep(.25, .75, fw));
      if(a>0.) {
        vec2 q = p/cs;
        vec2 c = floor(q);
        vec2 h = h22(ivec2(c)), h2 = h22(ivec2(c)+71);
        vec2 f = q-c-.3-.4*h;
        vec3 gN = normalize(N+(vec3(h2.x, h.x, h2.y)-.5)*1.1);
        vec3 hv = normalize(uSun+V);
        gl += a*pow(max(dot(gN, hv), 0.), 180.)*smoothstep(.26, .05, length(f));
      }
    }
  }
  float nl = dot(N, uSun);
  float df = max(nl, 0.);
  df = mix(df, df*.7+.3*sqrt(df)*df, .5);
  float nv = max(dot(N, V), 0.);
  vec3 hv = normalize(uSun+V);
  float fr = pow(1.-nv, 4.);
  float back = pow(max(dot(-V, uSun), 0.), 5.);
  float sp = pow(max(dot(N, hv), 0.), 18.)*.16+fr*back*.55;
  vec3 amb = uAmb*(.55+.45*N.y)+skyBase(reflect(-V, N))*.07*fr;
  {
    vec3 N0 = normalize(vec3(-slg.x, 1., -slg.y));
    vec3 Ls = normalize(vec3(-.86, .42, -.20));
    float rel = dot(N-N0, Ls);
    amb *= clamp(1.+rel*mix(1.2, 2.9, steep)*(1.-rk), .32, 2.1);
    float hn = sm.x/(.06+dist*.0029);
    amb *= 1.-.36*smoothstep(0., 1., -hn)+.30*smoothstep(.05, .5, hn);
  }
  vec3 bnc = uBounce*(.35+.65*clamp(dot(N, normalize(vec3(-uSun.x, .25, -uSun.z)))*.5+.5, 0., 1.));
  vec3 cs = alb*uSunC*sh*df+uSunC*sh*(sp*alb*step(0., nl)*(1.-rk*.8)+gl*1.1*step(0., nl));
  oA = vec4(fog(alb*(amb+bnc)*ao, vP), 1.);
  oB = vec4(cs*(1.-fogA(vP)), (1.-rk)*(steep*step(0., -dot(slg, W1))>.02?-steep*(1.-smoothstep(500., 900., dist)):(1.-steep)*smoothstep(10., 45., dist)));
}
`;

// ---- gökyüzü ----
const SKY_VS = `#version 300 es
out vec2 vN;
void main() {
  vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2)*2.-1.;
  vN = p;
  gl_Position = vec4(p, 1., 1.);
}
`;
const SKY_FS =
  HEAD +
  NOISE +
  SKY +
  `in vec2 vN;
layout(location = 0) out vec4 oA;
layout(location = 1) out vec4 oB;
uniform mat4 uIVP;
uniform sampler2D uNz;
uniform vec3 uM1, uM2;
float cr(vec2 p, float s) {
  vec2 q = p*s;
  vec2 i = floor(q);
  float a = 0.;
  for(int y = -1; y <= 1; y++)for(int x = -1; x <= 1; x++) {
    vec2 c = i+vec2(x, y);
    vec2 h = h22(ivec2(c)+300);
    float R = .12+.34*h.x*h.y;
    vec2 d = c+.2+.6*h-q;
    float l = length(d)/R;
    a += (smoothstep(1.25, .95, l)*smoothstep(.55, 1., l)*.9-smoothstep(1., .6, l)*.75)*R*2.2;
  }
  return a;
}

float mh(vec2 q, float s) {
  float ma = smoothstep(-.12, .22, gn(q*1.25+4.)+.35*gn(q*3.3));
  return (cr(q, 1.7*s)*.30+cr(q+9., 4.6*s)*.13+cr(q+4., 13.*s)*.07)*(.25+.75*ma)+gn(q*4.)*.10*ma+gn(q*11.)*.07+gn(q*27.)*.035+gn(q*60.)*.012;
}

vec4 moon(vec3 d, vec3 m, float R, float sd, vec3 tint) {
  float cs = dot(d, m);
  if(cs<cos(R*1.1))return vec4(0);
  vec3 x = normalize(cross(vec3(0, 1, 0), m)), y = cross(m, x);
  vec2 q = vec2(dot(d, x), dot(d, y))/sin(R);
  float rr = dot(q, q);
  float aa = fwidth(sqrt(rr));
  float ed = 1.-smoothstep(1.-aa*1.5, 1., sqrt(rr));
  if(ed <= 0.)return vec4(0);
  float z = sqrt(max(1.-rr, 0.));
  vec2 s = q/(1.+z*.75)*1.6+sd;
  float k = 1.;
  float e = .012;
  float h = mh(s, k), hx = mh(s+vec2(e, 0), k), hy = mh(s+vec2(0, e), k);
  vec3 n = normalize(vec3(q, z)+vec3(-(hx-h), -(hy-h), 0.)/e*.15);
  vec3 N = n.x*x+n.y*y-n.z*m;
  vec3 L = normalize(uSkyP.y>.8?normalize(vec3(.75, .22, .35)):uSun*vec3(1, 1, 1)+vec3(0, .25, .35));
  float l = smoothstep(-.06, .9, dot(N, L));
  float ma = smoothstep(-.12, .22, gn(s*1.25+4.)+.35*gn(s*3.3));
  float al = mix(.40, .86, ma)+.16*gn(s*5.)+.10*gn(s*16.)+.28*h;
  return vec4(tint*clamp(al, .18, 1.1)*l, ed);
}

void main() {
  vec4 q = uIVP*vec4(vN, 1., 1.);
  vec3 d = normalize(q.xyz/q.w-uEye);
  vec3 c = skyBase(d);
  float y = max(d.y, 0.), st = 0.;
  float hz = 1.-exp(-y*7.);
  if(uSkyP.x>.01) {
    vec3 a = d*210.;
    for(int k = 0; k<2; k++) {
      vec2 s = vec2(atan(d.x, -d.z)*(k == 0?130.:260.), asin(d.y)*(k == 0?130.:260.));
      vec2 i = floor(s);
      vec2 h = h22(ivec2(i)+k*50), h2 = h22(ivec2(i)+900+k);
      float l = length(s-i-.2-.6*h);
      float m = step(k == 0?.86:.72, h2.x);
      float q0 = uSkyP.x*m*hz*pow(h2.y, 7.)*(k == 0?1.5:.42)*smoothstep(k == 0?.10:.13, .0, l);
      st += q0;
      c += .75*q0*mix(vec3(1., .82, .66), vec3(.72, .85, 1.), h.x);
    }
    vec2 s = vec2(atan(d.x, -d.z), d.y);
    float b = exp(-pow((s.y-.33-.35*s.x)/.16, 2.));
    vec4 n = texture(uNz, s*.9);
    vec4 n2 = texture(uNz, s*2.7);
    c += uSkyP.x*b*hz*max(.22+n.x+.5*n2.y-.8*max(n2.z, 0.), 0.)*vec3(.026, .030, .044);
  }
  vec4 m = moon(d, uM1, .066, 0., vec3(1., .92, .82));
  vec4 m2 = moon(d, uM2, .0205, 7., vec3(.86, .72, .62));
  float mk = uSkyP.y;
  vec3 ml = mix(vec3(.55), vec3(.80, .80, .78), smoothstep(.3, 1., mk));
  c = mix(c, c*(1.-.75*mk*step(.8, mk))+m.rgb*ml*mk*hz, m.a);
  c = mix(c, c*(1.-.75*mk*step(.8, mk))+m2.rgb*ml*mk*hz, m2.a);
  if(mk>.8) {
    float g = acos(clamp(dot(d, uM1), -1., 1.));
    c += vec3(.10, .13, .19)*exp(-max(g-.066, 0.)*11.)*.30*mk;
  }
  // güneş kursu
  float mu = dot(d, uSun);
  float disc = smoothstep(cos(.0175), cos(.0155), mu);
  c += uSunC*disc*3.2*(1.-uSkyP.x)*smoothstep(-.012, .01, d.y);
  oA = vec4(c, 0.);
  oB = vec4(0., 0., 0., st*(1.-max(m.a, m2.a)));
}
`;

// ---- solucan ----
const WORM_LIB = `
uniform sampler2D uCv;
uniform vec4 uCi; // toplam uzunluk, baş s, yarıçap, gövde boyu
uniform float uOpen, uT, uLf;
#define CN 512.
void frame(float s, out vec3 P, out vec3 N, out vec3 T) {
  float L = uCi.x;
  float x = clamp(s/L, 0., 1.)*(CN-1.);
  float i = min(floor(x), CN-2.);
  float f = x-i;
  int k = int(i);
  P = mix(texelFetch(uCv, ivec2(k, 0), 0).xyz, texelFetch(uCv, ivec2(k+1, 0), 0).xyz, f);
  N = normalize(mix(texelFetch(uCv, ivec2(k, 1), 0).xyz, texelFetch(uCv, ivec2(k+1, 1), 0).xyz, f));
  T = normalize(mix(texelFetch(uCv, ivec2(k, 2), 0).xyz, texelFetch(uCv, ivec2(k+1, 2), 0).xyz, f));
  P += T*(s-clamp(s, 0., L));
  float d = uCi.y-s, kl = clamp(1.-d/88., 0., 1.2);
  P.y += uLf*kl*kl;
  T = normalize(T+vec3(0, uLf*2.*kl/88., 0)); // başını kaldırır
  float xk = clamp((d-uCi.w+165.)/115., 0., 1.);
  P.y -= uCi.z*2.5*xk*xk*(3.-2.*xk);
  N = normalize(N-T*dot(N, T));
} // kuyruk hep kumun içinde

vec4 yol(float s) {
  float x = clamp(s/uCi.x, 0., 1.)*(CN-1.);
  int k = int(min(floor(x), CN-2.));
  return mix(texelFetch(uCv, ivec2(k, 0), 0), texelFetch(uCv, ivec2(k+1, 0), 0), x-float(k));
}

float throat(float d) {
  float x = clamp((62.-d)/58.6, 0., 1.);
  return mix(.16, .74, pow(x, 1.15));
}

float mouthK(float d) {
  return mix(1., mix(.40, 1.10, uOpen), exp(-d*.075));
}
`;
// gövdenin biçimi karede bir kez dokuya yazılır; çizim ve gölge oradan okur
const WORM_MESH =
  HEAD +
  NOISE +
  WORM_LIB +
  `uniform ivec2 uN;
uniform sampler2D uNz;
layout(location = 0) out vec4 oP;
layout(location = 1) out vec4 oA;
layout(location = 2) out vec4 oB;
void pf(float q, out float d, out float rh, out float inn) {
  float R = uCi.z, L = uCi.w;
  if(q<.10) {
    d = mix(62., 3.4, q/.10);
    rh = R*throat(d);
    inn = 1.;
  } else if(q<.16) {
    float a = (q-.10)/.06*PI;
    d = 3.4-4.2*sin(a);
    rh = R*(.835-.095*cos(a));
    inn = 1.-smoothstep(.25, .75, (q-.10)/.06);
  } else {
    float x = (q-.16)/.84;
    d = 3.4+(L-3.4)*x;
    rh = R*(1.-.07*exp(-(d-3.4)*.16)-.13*exp(-pow((d-15.)/8., 2.))+.035*exp(-pow((d-40.)/18., 2.))+.012*sin(d*.05));
    rh *= mix(1., .42, pow(smoothstep(L-140., L, d), 1.5));
    float e = clamp((d-L+9.)/9., 0., 1.);
    rh *= sqrt(max(1.-e*e, .0004));
    inn = 0.;
  }
}

vec3 S(float q, float ph, out float d, out float inn, out float gr) {
  float rh;
  pf(q, d, rh, inn);
  float cp = cos(ph), sp = sin(ph);
  float R = uCi.z;
  rh *= mouthK(d);
  vec2 cu = vec2(ph/(2.*PI), d/96.);
  float n = textureLod(uNz, vec2(ph/(2.*PI), d/90.), 1.).x;
  float n2 = textureLod(uNz, vec2(ph/(2.*PI)*3., d/31.), 0.).y;
  gr = 1.;
  if(inn<.5) {
    float pr = mix(5.2, 8.6, smoothstep(0., 70., d));
    float k = d/pr+.13*sin(ph*2.+1.)+.05*sin(ph*5.)+n*.42;
    float f = fract(k);
    float id = floor(k);
    float b = smoothstep(0., .13, f)*(1.-.55*f*f)*(1.-smoothstep(.90, 1., f)*.6); // öne binen halka
    float f2 = fract(k*5.+n2*.8);
    float b2 = 1.-pow(abs(2.*f2-1.), 2.5);
    float kn = .5+.5*cos(ph*13.+id*2.4+n2*5.);
    float fade = smoothstep(1., 9., d);
    rh += R*fade*(.105*(b-.6)+.013*b2+.022*kn*b)+R*(.060*n+.034*n2);
    gr = mix(1., smoothstep(0., .42, b), fade)*mix(.78, 1., b2);
    float lip = exp(-pow((d-2.)/4., 2.));
    rh += R*.035*lip*sin(ph*21.+n2*5.);
    d += lip*1.1*sin(ph*9.+n*6.);
  } else {
    rh += R*.03*sin(d*1.5)*smoothstep(4., 11., d)+R*.018*sin(ph*34.+d*.4)+R*.05*n;
    d += 1.0*sin(ph*9.+n*6.)*smoothstep(8., 2., d);
    gr = .55+.45*sin(d*1.5);
  }
  vec3 P, N, T;
  frame(uCi.y-d, P, N, T);
  vec3 B = cross(T, N);
  float w = smoothstep(0., 60., d);
  P += B*sin(d*.021-uT*.55)*1.7+N*sin(d*.027-uT*.43+1.)*1.2;
  return P+(N*cp+B*sp)*rh;
}

void main() {
  ivec2 ij = ivec2(gl_FragCoord.xy);
  float q = float(ij.y)/float(uN.y-1);
  float ph = float(ij.x)/float(uN.x-1)*2.*PI;
  float d, inn, g, a, b, c;
  vec3 p = S(q, ph, d, inn, g);
  float dq = .0009, dp = .013;
  vec3 pa = S(q, ph+dp, a, b, c)-S(q, ph-dp, a, b, c);
  float q1 = min(q+dq, 1.), q0 = max(q-dq, 0.);
  if(q<.16) {
    q1 = min(q+dq*2., 1.);
    q0 = max(q-dq*2., 0.);
  }
  vec3 pb = S(q1, ph, a, b, c)-S(q0, ph, a, b, c);
  oP = vec4(p, d);
  oA = vec4(normalize(pa), inn);
  oB = vec4(normalize(pb), g);
}
`;
const WORM_VS =
  HEAD +
  `uniform mat4 uVP;
uniform ivec2 uN, uM;
uniform sampler2D uW0, uW1, uW2;
out vec3 vP, vNr, vTa, vTb;
out vec4 vD;
void main() {
  ivec2 k = ivec2(gl_VertexID%uN.x, gl_VertexID/uN.x)*(uM-1)/(uN-1);
  vec4 p = texelFetch(uW0, k, 0);
#ifndef GOLGE
  vec4 a = texelFetch(uW1, k, 0), b = texelFetch(uW2, k, 0);
  vNr = normalize(cross(a.xyz, b.xyz));
  vTa = a.xyz;
  vTb = b.xyz;
  vP = p.xyz;
  vD = vec4(float(k.x)/float(uM.x-1), p.w, a.w, b.w);
#endif
  gl_Position = uVP*vec4(p.xyz, 1.);
}
`;
const WORM_FS =
  HEAD +
  NOISE +
  SKY +
  SHADOW +
  `in vec3 vP, vNr, vTa, vTb;
in vec4 vD;
out vec4 o;
uniform sampler2D uSkin, uNz;
uniform vec3 uAlb;
uniform vec4 uCi;
uniform float uGy;
void main() {
  vec3 V = normalize(uEye-vP);
  vec3 N = normalize(vNr);
  vec2 uv = vec2(vD.x*3., vD.y/25.6);
  vec4 a = texture(uSkin, uv), b = texture(uSkin, uv*vec2(3., 3.)+.37);
  float tail = smoothstep(uCi.w-150., uCi.w-10., vD.y);
  vec2 s = (vec2(a.x/31., a.y/25.6)*.95+vec2(b.x/10.4, b.y/8.5)*.13)*mix(1., .35, tail);
  float inn = smoothstep(.3, .7, vD.z);
  s *= mix(1., .45, inn);
  N = normalize(N-vTa*s.x-vTb*s.y);
  float cav = mix(1., a.z, .62)*mix(1., b.z, .30)*mix(.20, 1., smoothstep(0., .9, vD.w));
  float n = textureLod(uNz, vec2(vD.x*2., vD.y/60.), 1.).x, n2 = texture(uNz, vec2(vD.x*5., vD.y/19.)).y;
  vec3 c1 = mix(vec3(.205, .143, .103), vec3(.425, .315, .228), clamp(.5+n*1.2+.5*(a.w-.5), 0., 1.));
  c1 *= .82+.5*n2;
  c1 = mix(c1*vec3(.55, .47, .42), c1, smoothstep(.1, .9, cav));
  // gövdeye yapışan ve akan kum
  float hg = vP.y-uGy;
  float up = N.y*.6+.35;
  float fl = texture(uNz, vec2(vD.x*9., (vD.y+uT*9.)/70.)).x*.6+texture(uNz, vec2(vD.x*23., (vD.y+uT*15.)/50.)).y*.4;
  float sd = smoothstep(.30, .75, up+fl*1.1+.42*exp(-max(hg, 0.)/20.)-.22*(1.-vD.w)*0.+.55*(1.-a.z)*clamp(up+.35, 0., 1.)+.30*(1.-smoothstep(0., .5, vD.w))*clamp(up+.2, 0., 1.))*(1.-inn);
  sd = max(sd, exp(-pow((vD.y-1.5)/4.2, 2.))*(1.-inn)*(.50+.5*n2)*.95);
  vec3 al = mix(c1, uAlb*.96, sd*.78);
  float dep = exp(-max(vD.y-3., 0.)/13.);
  vec3 fl2 = mix(vec3(.052, .034, .026), vec3(.135, .092, .068), clamp(.5+n*1.5, 0., 1.));
  al = mix(al, fl2, inn);
  float ao = cav*mix(1., dep*dep, inn);
  ao *= mix(.5, 1., smoothstep(-2., 16., hg));
  float nl = dot(N, uSun);
  float back = pow(max(dot(-V, uSun), 0.), 4.);
  float sh = nl>0. || back>.02?wormSh(vP+normalize(vNr)*.9, 2.6, .0012)*mix(1., dep, inn):0.;
  vec3 h = normalize(uSun+V);
  float nv = max(dot(N, V), 0.);
  float fr = pow(1.-nv, 4.);
  float sp = pow(max(dot(N, h), 0.), 14.)*.13*(1.-sd*.8)+pow(max(dot(N, h), 0.), 70.)*.55*inn;
  vec3 bn = uBounce*(1.05-.6*N.y)*mix(1.4, .7, smoothstep(0., 80., hg));
  vec3 c = al*(uSunC*max(nl, 0.)*sh+(uAmb*(.62+.38*N.y)+bn)*ao)+uSunC*sh*sp*cav*.28*step(0., nl)+skyBase(reflect(-V, N))*fr*.13*ao*(1.-inn)+uSunC*fr*back*.10*sh;
  c += inn*vec3(.15, .075, .04)*dep*(1.-dep)*.22*(uSunC.r*.08+uAmb.r);
  o = vec4(fog(c, vP), 1.);
}
`;
const DEPTH_FS = `#version 300 es
precision highp float;void main(){}`;
const TOOTH_VS =
  HEAD +
  NOISE +
  WORM_LIB +
  `uniform mat4 uVP;
uniform sampler2D uNz;
uniform ivec3 uTn;
out vec3 vP, vNr;
out vec3 vD;
void main() {
  int ring = gl_InstanceID/uTn.x, j = gl_InstanceID%uTn.x;
  vec2 h = h22(ivec2(gl_InstanceID, 5)), h2 = h22(ivec2(gl_InstanceID, 9));
  float R = uCi.z;
  int sg = uTn.y, hi = uTn.z;
  int v = gl_VertexID;
  int row = v/(sg+1), col = v%(sg+1);
  float t = float(row)/float(hi), a = float(col)/float(sg)*2.*PI;
  float fr = float(ring);
  float d = .6+fr*2.1+h.x*1.6;
  float ph = (float(j)+.37*fr+(h.y-.5)*.9)/float(uTn.x)*2.*PI;
  vec3 P, N, T;
  float n = textureLod(uNz, vec2(ph/(2.*PI), d/90.), 1.).x;
  frame(uCi.y-d, P, N, T);
  vec3 B = cross(T, N);
  P += B*sin(d*.021-uT*.55)*1.7+N*sin(d*.027-uT*.43+1.)*1.2;
  vec3 rad = N*cos(ph)+B*sin(ph), tn = -N*sin(ph)+B*cos(ph);
  float len = R*(.50-.022*fr)*(.72+.42*h2.x);
  float rb = R*(throat(max(d, 3.4))+.05*smoothstep(4., 0., d))*mouthK(d)*1.03;
  float sw = sin(uT*1.3+ph*3.+fr)*.05;
  vec3 base = P+rad*rb;
  vec3 dir = normalize(-rad-T*(.30+.10*fr+sw)+tn*((h2.y-.5)*.20));
  vec3 cu = normalize(-T-rad*.15);
  float w = R*.0125*(1.-.86*t)*(.75+.6*h.y);
  vec3 ax = normalize(dir+cu*t*.5);
  vec3 e1 = normalize(cross(ax, tn)), e2 = cross(ax, e1);
  vec3 c = base+dir*len*t+cu*len*t*t*.42;
  vec3 rn = e1*cos(a)+e2*sin(a);
  vP = c+rn*w;
  vNr = normalize(rn);
  vD = vec3(t, d, h.x);
  gl_Position = uVP*vec4(vP, 1.);
}
`;
const TOOTH_FS =
  HEAD +
  SKY +
  SHADOW +
  `in vec3 vP, vNr, vD;
out vec4 o;
void main() {
  vec3 N = normalize(vNr), V = normalize(uEye-vP);
  float dep = exp(-max(vD.y-3., 0.)/9.)*(1.-.45*vD.x);
  vec3 al = mix(vec3(.13, .092, .066), mix(vec3(.40, .315, .235), vec3(.58, .485, .375), vD.z), smoothstep(.0, .45, vD.x)*(1.-.35*smoothstep(.7, 1., vD.x)));
  float sh = wormSh(vP+N*.4, 2., .0012);
  float nl = max(dot(N, uSun), 0.);
  vec3 h = normalize(uSun+V);
  vec3 c = al*(uSunC*(nl*.85+.08)*sh+(uAmb*1.1+uBounce*.9)*mix(.45, .8, vD.x)*dep)+uSunC*sh*pow(max(dot(N, h), 0.), 30.)*.06;
  o = vec4(fog(c, vP), 1.);
}
`;

// ---- toz bulutları ----
const EV = `uniform vec4 uE0, uE1, uE2, uE3; // E,tE | D,tD | tE son, tD son, tBaş, tohum | yön xz, hız, evre
`;
const PUFF_VS =
  HEAD +
  NOISE +
  WORM_LIB +
  EV +
  `uniform mat4 uVP;
uniform vec3 uR, uU, uEye2;
uniform int uMode;
uniform vec2 uWind;
uniform vec4 uCu[48];
layout(location = 0) in vec4 aP;
out vec2 vQ;
out vec4 vC;
out vec3 vW;
out float vS;
flat out vec3 vSd;
flat out float vL;
void main() {
  vec2 k = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.;
  vec2 h = h22(ivec2(gl_InstanceID, 3)), g = h22(ivec2(gl_InstanceID, 17)), m = h22(ivec2(gl_InstanceID, 29));
  vec3 P = vec3(0);
  float al = 0., sz = 1., age = 0., as = 1.;
  vec2 ax = vec2(1, 0);
  float R = uCi.z;
  gl_Position = vec4(2, 2, 2, 1);
  vQ = k;
  vC = vec4(0);
  vW = vec3(0);
  vS = 1.;
  vSd = vec3(h, g.x);
  vL = 1.;
  if(uMode == 0) { // patlama ve dalış
    bool D = gl_InstanceID%2 == 1;
    vec3 B = D?uE1.xyz:uE0.xyz;
    float t0 = D?uE1.w:uE0.w, t1 = D?uE2.y:uE2.x;
    bool bu = h.x<.42;
    float ts = bu?t0-.5+h.y*1.5:mix(t0, t1+.5, h.y);
    age = uT-ts;
    float life = 6.+6.5*g.x;
    if(age<0. || age>life)return;
    float an = g.y*2.*PI;
    vec3 dr = vec3(cos(an), 0, sin(an));
    vec3 v = dr*(6.+13.*m.x)+vec3(0, bu?5.+13.*m.y:3.+7.*m.y, 0);
    float kk = .75;
    P = B+dr*R*(.75+.5*m.y)+v*(1.-exp(-kk*age))/kk+vec3(uWind.x, 0, uWind.y)*age*age/(age+2.)*.9;
    P.y -= .10*age*age;
    sz = mix(4., bu?30.:21., 1.-exp(-age*.55))*(.65+.7*m.x);
    P.y = max(P.y, B.y+sz*.18);
    al = smoothstep(0., .5, age)*pow(1.-age/life, 1.4)*(bu?.78:.62);
  } else if(uMode == 5) { // gövdeden dökülen kum
    float d = 10.+(uCi.w-110.)*h.x;
    float ph = h.y*2.*PI;
    float tm = uE0.w+d/uE3.z;
    float ts = tm+.3+g.x*g.x*7.;
    age = uT-ts;
    float life = 2.4+2.2*g.y;
    if(age<0. || age>life)return;
    float dt = ts-uE0.w;
    float s = uE3.w+uE3.z*dt-d;
    vec3 C, N, T;
    frame(s, C, N, T);
    if(C.y<yol(s).w+R*.05 || N.y*cos(ph)+cross(T, N).y*sin(ph)<-.25)return;
    vec3 rd = N*cos(ph)+cross(T, N)*sin(ph);
    P = C+rd*R*.98+T*uE3.z*.35*age*(1.-.12*age)-vec3(0, 3.1*age*age, 0)+vec3(uWind.x, 0, uWind.y)*age*age*.16;
    sz = mix(1.3, 4.6, age/life)*(.6+.8*m.y);
    as = 4.2;
    vL = .42;
    ax = normalize(vec2(.12*uR.x*uWind.x*.1, 1.));
    al = smoothstep(0., .5, age)*pow(1.-age/life, 1.2)*.17*smoothstep(yol(s).w-2., yol(s).w+6., P.y);
  } else if(uMode == 6) { // gövdenin yardığı kum
    float span = uE1.w-uE0.w;
    float s0 = uE3.w+uE3.z*span*h.x;
    float ts = uE0.w+span*h.x+g.x*g.x*(uCi.w-150.)/uE3.z-.35;
    age = uT-ts;
    float life = 3.6+4.2*g.y;
    if(age<0. || age>life)return;
    vec4 c = yol(s0);
    if(c.y<c.w-R*.8)return;
    vec3 dT = yol(s0+3.).xyz-c.xyz;
    vec3 pr = normalize(vec3(-dT.z, 0., dT.x));
    float sd = h.y<.5?-1.:1.;
    float fr = exp(-g.x*3.);
    P = vec3(c.x, c.w, c.z)+pr*sd*R*(.92+.35*m.x)+(pr*sd*(3.+8.*m.y)*(.4+fr)+vec3(0, 2.5+8.*m.x*fr, 0))*(1.-exp(-.8*age))/.8+vec3(uWind.x, 0, uWind.y)*age*age/(age+2.5)*.8;
    sz = mix(2.6, mix(8., 21., fr), 1.-exp(-age*.7))*(.55+.9*m.x*m.x);
    P.y = max(P.y-.06*age*age, c.w+sz*.12);
    al = smoothstep(0., .35, age)*pow(1.-age/life, 1.4)*mix(.13, .34, fr);
  } else if(uMode == 1) { // yaklaşırken
    float ts = mix(uE2.z, uE0.w, h.x);
    age = uT-ts;
    float life = 4.5+4.*g.x;
    if(age<0. || age>life)return;
    float pr = (ts-uE2.z)/(uE0.w-uE2.z);
    vec3 B = uE0.xyz-vec3(uE3.x, 0, uE3.y)*210.*(1.-pr);
    float sd = g.y<.5?-1.:1.;
    P = B+vec3(-uE3.y, 0, uE3.x)*sd*(5.+13.*m.x+age*2.5)+vec3(uWind.x, 0, uWind.y)*age*.5;
    sz = mix(3., 17., 1.-exp(-age*.5))*(.6+.7*m.y);
    P.y += sz*.15+age*.8;
    al = smoothstep(0., .5, age)*pow(1.-age/life, 1.5)*.30*smoothstep(0., .4, pr);
  } else if(uMode == 2) { // tepelerden savrulan kum
    float life = 3.5+3.5*h.x;
    float x = fract(uT/life+h.y);
    age = x*life;
    float ds = length(aP.xyz-uEye2);
    float sc = aP.w;
    P = aP.xyz+vec3(uWind.x, 0, uWind.y)*sc*(x*.95+.05)*.62+vec3(0, sc*(.10+.16*sin(x*2.2))*(.5+g.x), 0);
    float gu = .35+.65*smoothstep(-.3, .6, sin(uT*.31+aP.x*.01+g.y*2.)+.3*sin(uT*.83+aP.z*.02));
    sz = sc*mix(.18, .55, x);
    as = ds<130.?6.:4.;
    vec3 wd = normalize(vec3(uWind.x, .05, uWind.y));
    ax = normalize(vec2(dot(wd, uR), dot(wd, uU))+1e-4);
    al = smoothstep(0., .2, x)*pow(1.-x, 1.3)*(ds<130.?.075:.19)*gu;
  } else if(uMode == 3) { // alçak toz örtüsü
    float life = 46.;
    float x = fract(uT/life+h.x);
    age = x*life+h.y*40.;
    P = aP.xyz+vec3(uWind.x, 0, uWind.y)*(x-.5)*life*.55;
    sz = aP.w;
    as = 2.6;
    al = sin(x*PI)*.10;
    P.y += sz*.12;
  } else { // imleç tozu
    vec4 c = uCu[gl_InstanceID/4%48];
    age = uT-c.w;
    float life = 1.1+1.3*h.x;
    if(age<0. || age>life)return;
    float sc = length(c.xyz-uEye2)*.012+.12;
    P = c.xyz+vec3(g.x-.5, .35+m.x*.7, g.y-.5)*sc*2.6*(1.-exp(-2.*age))+vec3(uWind.x, 0, uWind.y)*age*sc*.35;
    sz = sc*mix(.7, 3.1, age/life)*(.6+.8*m.y);
    al = smoothstep(0., .12, age)*pow(1.-age/life, 1.6)*.17;
  }
  float rt = (g.y-.5)*.5*age*.2+m.x*6.28;
  vec2 q = k;
  vec3 W;
  if(as>1.01) {
    vec2 pq = vec2(-ax.y, ax.x);
    vec2 s = ax*k.x*sz*as+pq*k.y*sz;
    W = P+uR*s.x+uU*s.y;
  } else W = P+(uR*k.x+uU*k.y)*sz;
  vW = W;
  vS = sz;
  vC = vec4(age, al, as, rt);
  gl_Position = uVP*vec4(W, 1.);
}
`;
const PUFF_FS =
  HEAD +
  SKY +
  `in vec2 vQ;
in vec4 vC;
in vec3 vW;
in float vS;
flat in vec3 vSd;
flat in float vL;
out vec4 o;
uniform sampler3D uN3;
uniform sampler2D uDp;
uniform vec4 uPr;
uniform vec3 uAlb, uR, uU, uFw;
void main() {
  float r2 = dot(vQ, vQ);
  if(r2>1.)discard;
  vec2 q = vQ;
  float ca = cos(vC.w), sa = sin(vC.w);
  if(vC.z<1.01)q = mat2(ca, sa, -sa, ca)*q;
  vec3 u = vec3(q*.21*vec2(vC.z>1.01?1.5:1., 1.), 0.)+vSd*vec3(7., 5., 3.)+vec3(vC.z>1.01?-vC.x*.05:0., 0., vC.x*.022);
  float n = texture(uN3, u).r, n2 = texture(uN3, u*2.7+.3).r, n3 = texture(uN3, u*6.1+.6).r;
  float nn = n*.58+n2*.28+n3*.14;
  float b = 1.-r2;
  float de = b*b*1.35-(1.-b*.35)*(1.-nn)*1.02+.06;
  de = smoothstep(0., .75, de);
  if(de<.002)discard;
  float dz = texelFetch(uDp, ivec2(gl_FragCoord.xy)*2, 0).r; // toz tamponu yarı boyda
  float zs = uPr.x/(dz*2.-1.+uPr.y);
  float zp = dot(vW-uEye, uFw);
  float so = clamp((zs-zp)/(vS*.75)+.05, 0., 1.);
  so *= smoothstep(4., 16., zp);
  vec3 lv = vec3(dot(uSun, uR), dot(uSun, uU), -dot(uSun, uFw));
  vec3 e = vec3(lv.xy, 0.)*.05;
  float gd = nn-(texture(uN3, u+e).r*.58+texture(uN3, (u+e)*2.7+.3).r*.28+.14*n3);
  vec3 N = normalize(vec3(vQ*.9, sqrt(max(b, 0.))*.9));
  float li = clamp(dot(N, lv)*.42+.46+gd*2.6, .03, 1.25);
  vec3 V = normalize(uEye-vW);
  float mu = max(dot(-V, uSun), 0.);
  float ph = .62+1.6*pow(mu, 6.)*(1.-de*.5);
  vec3 c = uAlb*1.18*(uSunC*li*ph*.42*vL+uAmb*.95+uBounce*.7);
  float a = de*vC.y*so*1.55;
  a = clamp(a, 0., .96);
  o = vec4(fog(c, vW)*a, a);
}
`;

// ---- kum taneleri ----
const GRAIN_VS =
  HEAD +
  NOISE +
  WORM_LIB +
  EV +
  `uniform mat4 uVP;
uniform vec3 uEye2, uFw;
uniform vec2 uWind;
uniform vec2 uHv; // sapma, periyot
out vec2 vQ;
out float vA;
out vec3 vW;
float hs(float t) {
  float dt = t-uE0.w;
  return uE3.w+uE3.z*dt+uHv.x*sin(6.28318*dt/uHv.y);
}

void main() {
  vec2 k = vec2(gl_VertexID&1, gl_VertexID>>1)*2.-1.;
  int id = gl_InstanceID;
  vec2 h = h22(ivec2(id, 103)), g = h22(ivec2(id, 117)), m = h22(ivec2(id, 129)), w = h22(ivec2(id, 141));
  float R = uCi.z;
  gl_Position = vec4(2, 2, 2, 1);
  vQ = k;
  vA = 0.;
  vW = vec3(0);
  vec3 P, v;
  float sz, age;
  if(id%20<9) {
    bool D = (id/20)%2 == 1;
    vec3 B = D?uE1.xyz:uE0.xyz;
    float t0 = D?uE1.w:uE0.w, t1 = D?uE2.y:uE2.x;
    bool bu = h.x<.5;
    float ts = bu?t0-.35+h.y*1.3:mix(t0, t1, h.y);
    age = uT-ts;
    float life = 2.6+2.6*g.x;
    if(age<0. || age>life)return;
    float an = g.y*6.28318;
    vec3 dr = vec3(cos(an), 0, sin(an));
    vec3 v0 = dr*(2.+15.*w.x*w.x)+vec3(0, (bu?7.+19.*m.y*m.y:4.+10.*m.y), 0);
    P = B+dr*R*(.92+.35*m.x)+v0*age-vec3(0, 4.9*age*age, 0)+vec3(uWind.x, 0, uWind.y)*age*age*.18;
    v = v0-vec3(0, 9.8*age, 0);
    if(P.y<B.y-3.)return;
    sz = mix(.05, .19, w.y*w.y);
    vA = (1.-age/life)*.75;
  } else {
    float d = 6.+(uCi.w-90.)*h.x*h.x;
    float ph = h.y*6.28318;
    float sE = uE3.w; // sE: E noktasının s değeri
    float tm = uE0.w+d/uE3.z;
    float ts = tm+.2+g.x*g.x*8.;
    age = uT-ts;
    float life = 2.2+2.6*g.y;
    if(age<0. || age>life)return;
    float s = hs(ts)-d;
    vec3 C, N, T;
    frame(s, C, N, T);
    if(C.y<yol(s).w+1.)return;
    vec3 B = cross(T, N);
    vec3 rd = N*cos(ph)+B*sin(ph);
    vec3 v0 = T*uE3.z*.45+rd*(1.+2.5*m.x);
    P = C+rd*R*1.03+v0*age*(1.-.09*age)-vec3(0, 4.4*age*age, 0)+vec3(uWind.x, 0, uWind.y)*age*age*.25;
    v = v0-vec3(0, 8.8*age, 0);
    if(P.y<yol(s).w-3.)return;
    sz = mix(.05, .17, m.y*m.y);
    vA = smoothstep(0., .3, age)*(1.-age/life)*.5;
  }
  vec3 vd = normalize(P-uEye2);
  vec3 sd = normalize(cross(v, vd)+1e-4);
  vec3 up = normalize(v);
  float px = length(P-uEye2)*.00042;
  float s2 = max(sz, px);
  vA *= min(1., sz*sz/(s2*s2)*1.0+.25);
  float ln = s2+length(v)*.013;
  vW = P;
  gl_Position = uVP*vec4(P+sd*k.x*s2+up*k.y*ln, 1.);
}
`;
const GRAIN_FS =
  HEAD +
  SKY +
  `in vec2 vQ;
in float vA;
in vec3 vW;
out vec4 o;
uniform vec3 uAlb, uFw;
uniform sampler2D uDp;
uniform vec4 uPr;
void main() {
  float r = dot(vQ, vQ);
  if(r>1.)discard;
  float dz = texelFetch(uDp, ivec2(gl_FragCoord.xy), 0).r;
  float zs = uPr.x/(dz*2.-1.+uPr.y);
  float zp = dot(vW-uEye, uFw);
  if(zp>zs+.4)discard;
  vec3 c = uAlb*(uSunC*.26+uAmb+uBounce*.6);
  float a = vA*(1.-r)*(1.-r*.5);
  o = vec4(fog(c, vW)*a, a);
}
`;

// ---- son işlem ----
const DOWN =
  HEAD +
  `in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform float uFirst;
void main() {
  vec2 e = 1./vec2(textureSize(uTex, 0));
  vec3 a = texture(uTex, vUv).rgb*4.;
  a += texture(uTex, vUv+e*vec2(1, 1)).rgb+texture(uTex, vUv+e*vec2(-1, 1)).rgb+texture(uTex, vUv+e*vec2(1, -1)).rgb+texture(uTex, vUv+e*vec2(-1, -1)).rgb;
  a /= 8.;
  if(uFirst>.5)a = min(a, vec3(14.));
  o = vec4(a, 1);
}
`;
const UP =
  HEAD +
  `in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform float uK;
void main() {
  vec2 e = 1./vec2(textureSize(uTex, 0));
  vec3 a = vec3(0);
  a += texture(uTex, vUv+e*vec2(-1, -1)).rgb+texture(uTex, vUv+e*vec2(1, -1)).rgb+texture(uTex, vUv+e*vec2(-1, 1)).rgb+texture(uTex, vUv+e*vec2(1, 1)).rgb;
  a += 2.*(texture(uTex, vUv+e*vec2(-1, 0)).rgb+texture(uTex, vUv+e*vec2(1, 0)).rgb+texture(uTex, vUv+e*vec2(0, 1)).rgb+texture(uTex, vUv+e*vec2(0, -1)).rgb)+4.*texture(uTex, vUv).rgb;
  o = vec4(a/16.*uK, 1);
}
`;
const FINAL =
  HEAD +
  NOISE +
  `in vec2 vUv;
out vec4 o;
uniform sampler2D uTex, uBl;
uniform float uExp, uFade, uT, uSat, uAsp;
uniform vec3 uTint;
vec3 aces(vec3 v) {
  v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777)*v;
  vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081;
  return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602)*(a/b), 0., 1.);
}

void main() {
  vec3 c = texture(uTex, vUv).rgb;
  vec3 b = texture(uBl, vUv).rgb;
  c = mix(c, b, .085);
  vec2 q = (vUv-.5)*vec2(min(uAsp, 1.9)/1.6, 1.);
  c *= 1.-.42*smoothstep(.18, .95, length(q)*1.12);
  c *= uExp*uTint;
  c = aces(c*1.25);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat);
  c = pow(c, vec3(1./2.2));
  c = mix(c, c*c*(3.-2.*c), .16);
  vec2 n = h22(ivec2(gl_FragCoord.xy)+ivec2(int(fract(uT)*977.)*7, 3));
  c += (n.x+n.y-1.)*.0105;
  o = vec4(c*uFade, 1.);
}
`;

// ---- birleştirme: saklanan manzara + hareketli örtü ----
const COMP =
  HEAD +
  TERRAIN +
  POLAR +
  SKY +
  SHADOW +
  `in vec2 vUv;
out vec4 o;
uniform sampler2D uA, uB, uD, uShT, uNz, uSim;
uniform vec3 uR, uU, uFw, uAlb;
uniform vec4 uPr, uTh, uPl[6];
uniform vec2 uTan;
void main() {
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec4 A = texelFetch(uA, ip, 0), B = texelFetch(uB, ip, 0);
  float dz = texelFetch(uD, ip, 0).r;
  vec3 rd = uFw+uR*((vUv.x*2.-1.)*uTan.x)+uU*((vUv.y*2.-1.)*uTan.y);
  vec3 d = normalize(rd);
  float zs = uPr.x/(dz*2.-1.+uPr.y);
  vec3 P = uEye+rd*zs;
  vec2 p = P.xz;
  vec2 gx = dFdx(p), gy = dFdy(p);
  vec2 u = mat2(.93, .36, -.36, .93)*(vec2(d.x, -d.z)/(max(d.y, 0.)+.16));
  vec2 ux = dFdx(u), uy = dFdy(u);
  float mu = dot(d, uSun);
  vec3 c = A.rgb;
  if(A.a>.002 && dz<.999999) {
    float sw = wormSh(P+vec3(0, .6, 0), 7., .0006);
    float f = 1.;
    for(int k = 0; k<6; k++) {
      vec4 q = uPl[k];
      float t = uT-q.z;
      if(t>0. && t<4.) {
        float r = length(p-q.xy);
        float x = r-t*26.*q.w;
        float a = exp(-x*x/(13.*q.w*q.w))*exp(-t*1.0)*smoothstep(0., 2.*q.w, r);
        vec2 sl = (p-q.xy)/max(r, .1)*a*cos(x*1.9/q.w)*.42;
        f -= dot(sl, uSun.xz)/(uSun.y+.22);
      }
    }
    if(uTh.w>0.) {
      vec2 q = uTh.xy-p, Ls = uSun.xz;
      float t = dot(q, Ls)/dot(Ls, Ls);
      if(t>0.) {
        float y = (P.y+uSun.y*t-uTh.z)/uTh.w, pr = length(q-Ls*t)/uTh.w;
        float rr = y<.19?.065:y<.43?.12:y<.50?.15:y<.60?.035:.115;
        float e = .012+t*.010/uTh.w;
        f *= 1.-(1.-smoothstep(rr-e, rr+e, pr))*smoothstep(-.03, .01, y)*(1.-smoothstep(.96, 1.02, y));
      }
      float ao = exp(-dot(q, q)/(uTh.w*uTh.w*.022));
      c *= 1.-.45*ao;
      f *= 1.-.35*ao;
    }
    c += B.rgb*sw*clamp(f, .0, 2.6);
    if(B.a>.004) {
      vec2 w = vec2(-W3.y, W3.x);
      float al = dot(p, W3), ac = dot(p, w);
      vec2 dl = vec2(dot(gx, W3), dot(gy, W3)), da = vec2(dot(gx, w), dot(gy, w));
      float gu = smoothstep(-.12, .3, textureGrad(uNz, vec2(al*.0011-uT*.017, ac*.0016), vec2(dl.x*.0011, da.x*.0016), vec2(dl.y*.0011, da.y*.0016)).x);
      if(gu>.004) {
        float nx = textureLod(uNz, p/900., 2.).x;
        float ve = textureGrad(uNz, vec2(al*.0075-uT*.085, ac*.047+.15*nx), vec2(dl.x*.0075, da.x*.047), vec2(dl.y*.0075, da.y*.047)).x*.6+textureGrad(uNz, vec2(al*.017-uT*.17, ac*.12), vec2(dl.x*.017, da.x*.12), vec2(dl.y*.017, da.y*.12)).y*.5;
        if(zs<150.) {
          float nr = 1.-smoothstep(60., 150., zs);
          float vn = textureGrad(uNz, vec2(al*.060-uT*.42, ac*.42+.3*nx), vec2(dl.x*.060, da.x*.42), vec2(dl.y*.060, da.y*.42)).x*.7+textureGrad(uNz, vec2(al*.15-uT*.80, ac*1.1), vec2(dl.x*.15, da.x*1.1), vec2(dl.y*.15, da.y*1.1)).y*.6;
          ve = mix(ve, vn+.25*ve, nr);
        }
        ve = smoothstep(.05, .55, ve)*gu;
        if(ve>.004) {
          float sh = textureLod(uShT, w2p(p), 0.).x*sw;
          float back = pow(max(mu, 0.), 5.);
          vec3 dc = uAlb*1.25*(uSunC*(.16+.34*sh*max(uSun.y+.15, 0.)+.5*back*sh)+uAmb+uBounce*.6);
          c = mix(c, fog(dc, P)*A.a, ve*B.a*.30);
        }
      }
    } else if(B.a<-.02) { // kayma yüzünden aşağı süzülen kum: rüzgârla ara ara, dokunulan yerin altında hemen
      vec2 w = vec2(-W1.y, W1.x);
      float al = dot(p, W1), ac = dot(p, w);
      vec2 dl = vec2(dot(gx, W1), dot(gy, W1)), da = vec2(dot(gx, w), dot(gy, w));
      float ga = smoothstep(.10, .42, textureLod(uNz, vec2(ac*.021+uT*.006, al*.006-uT*.020), 0.).x+.5*textureLod(uNz, vec2(ac*.09, uT*.03), 0.).y);
      float k = clamp(zs*.035, .5, 6.);
      float ds = 0.;
      for(int i = 1; i<4; i++)ds = max(ds, texture(uSim, w2p(p-W1*k*(float(i)*1.4-.6))).y*(1.15-.25*float(i)));
      ga = max(ga, smoothstep(.16, .42, ds));
      if(ga>.01) {
        float th = textureGrad(uNz, vec2(ac*.52, al*.050-uT*.20), vec2(da.x*.52, dl.x*.050), vec2(da.y*.52, dl.y*.050)).x*.8+textureGrad(uNz, vec2(ac*1.7, al*.13-uT*.46), vec2(da.x*1.7, dl.x*.13), vec2(da.y*1.7, dl.y*.13)).y*.7;
        c *= 1.+ga*-B.a*(smoothstep(.02, .45, th)*.62-smoothstep(.02, .45, -th)*.22);
      }
    }
  } else c += B.rgb;
  if(A.a<.998 && d.y>0.) {
    if(A.a<.01)c += B.a*.25*sin(uT*1.9+d.x*1100.+d.y*1700.)*vec3(.88, .84, .84);
    vec2 w = textureGrad(uNz, u*.05+uT*.0004, ux*.05, uy*.05).xy;
    float n = textureGrad(uNz, u*vec2(.022, .10)+w*.10+vec2(uT*.0008, 0), ux*vec2(.022, .10), uy*vec2(.022, .10)).x+.55*textureGrad(uNz, u*vec2(.06, .27)+w*.16+vec2(uT*.0014, .3), ux*vec2(.06, .27), uy*vec2(.06, .27)).y+.25*textureGrad(uNz, u*vec2(.2, .8)+w*.2, ux*vec2(.2, .8), uy*vec2(.2, .8)).z;
    float a = smoothstep(.02, .62, n)*smoothstep(.0, .10, d.y)*uSkyP.w*(1.-A.a);
    if(a>.001) {
      vec3 cc = skyBase(normalize(vec3(d.x, .02, d.z)))*1.03+uSunC*(.02+.14*pow(max(mu, 0.), 6.));
      c = mix(c, cc, a*.55);
    }
  }
  o = vec4(c, 1.);
}
`;
const DEPCP =
  HEAD +
  `uniform sampler2D uD;
uniform ivec2 uOf;
void main() {
  gl_FragDepth = texelFetch(uD, ivec2(gl_FragCoord.xy)+uOf, 0).r;
}
`;
const OVER =
  HEAD +
  `uniform sampler2D uTex, uDe;
uniform ivec2 uOf;
out vec4 o;
void main() {
  o = texelFetch(uTex, ivec2(gl_FragCoord.xy)-uOf, 0);
  if(o.a <= 0.)discard;
  gl_FragDepth = texelFetch(uDe, ivec2(gl_FragCoord.xy)-uOf, 0).r;
}
`;

const SER =
  HEAD +
  `uniform sampler2D uTex;
out vec4 o;
void main() {
  o = texture(uTex, gl_FragCoord.xy*.5/vec2(textureSize(uTex, 0)));
  if(o.a<.0005)discard;
}
`;

// ---- binici: kancalara asılan Fremen ----
const RIDER_VS =
  HEAD +
  `uniform mat4 uVP;
uniform ivec2 uN, uAn, uAh[2];
uniform sampler2D uW0;
uniform vec3 uBx, uBy, uBz, uEye2;
uniform vec4 uJa[22], uJb[22];
uniform float uSc, uT;
uniform int uPart;
out vec3 vP, vN;
flat out int vK;
out float vV;
vec3 W(vec3 q) {
  return uBx*q.x+uBy*q.y+uBz*q.z;
}

vec3 cape(float v, float a) {
  float x = a-.5;
  vec3 p = vec3(x*mix(.40, .98, v), 1.16-.30*v-.22*v*v, -.66-1.65*v);
  float A = .03+.20*v;
  p.y += A*(sin(v*6.5-uT*8.+a*2.5)*.8+.4*sin(v*13.-uT*13.+a*6.));
  p.x += A*.7*sin(v*5.-uT*6.3+1.);
  p.z += .10*v*sin(a*8.+uT*5.);
  float ro = 1.05*smoothstep(0., .45, v)+.25*sin(uT*2.3+v*3.)*v;
  vec2 m = vec2(0., 1.16-.30*v-.22*v*v);
  vec2 q = p.xy-m;
  p.xy = m+vec2(q.x*cos(ro)-q.y*sin(ro), q.x*sin(ro)+q.y*cos(ro));
  return p;
}

void main() {
  int i = gl_VertexID%uN.x, j = gl_VertexID/uN.x;
  float u = float(i)/float(uN.x-1), v = float(j)/float(uN.y-1);
  vec3 O = texelFetch(uW0, uAn, 0).xyz-uBy*.10;
  vK = gl_InstanceID;
  vV = v;
  if(uPart == 1) {
    vec3 p = cape(v, u), a = cape(v, u+.02)-p, b = cape(v+.02, u)-p;
    vP = O+W(p)*uSc;
    vN = normalize(W(cross(a, b)));
    vK = 99;
    gl_Position = uVP*vec4(vP, 1.);
    return;
  }
  vec4 A = uJa[gl_InstanceID], B = uJb[gl_InstanceID];
  vec3 a = O+W(A.xyz)*uSc, b = O+W(B.xyz)*uSc;
  float ra = A.w*uSc, rb = B.w*uSc;
  if(gl_InstanceID<2) {
    b = texelFetch(uW0, uAh[gl_InstanceID], 0).xyz+uBy*.25;
    float m = length(a-uEye2)*.00033;
    ra = max(ra, m);
    rb = ra;
  }
  vec3 ax = normalize(b-a);
  vec3 e1 = normalize(cross(ax, abs(ax.y)<.8?vec3(0, 1, 0):vec3(1, 0, 0))), e2 = cross(ax, e1);
  float an = u*2.*PI;
  vec3 rd = e1*cos(an)+e2*sin(an);
  float s = clamp((v-.22)/.56, 0., 1.);
  float h = v<.22?-(1.-v/.22):v>.78?(v-.78)/.22:0.;
  float ca = cos(h*PI*.5), sa = sin(h*PI*.5);
  float r = mix(ra, rb, s);
  vP = mix(a, b, s)+rd*r*ca+ax*r*sa;
  vN = normalize(rd*ca+ax*sa);
  gl_Position = uVP*vec4(vP, 1.);
}
`;
const RIDER_FS =
  HEAD +
  SKY +
  `in vec3 vP, vN;
flat in int vK;
in float vV;
out vec4 o;
uniform vec3 uAlb;
void main() {
  vec3 N = normalize(vN), V = normalize(uEye-vP);
  if(vK == 99 && dot(N, V)<0.)N = -N;
  vec3 al = vK == 99?mix(vec3(.150, .100, .068), vec3(.115, .074, .050), vV):vK<2?vec3(.17, .125, .085):vK<4?vec3(.11, .10, .09):vK<6?vec3(.165, .118, .082):vec3(.088, .068, .054);
  float nl = dot(N, uSun);
  float tr = vK == 99?max(-nl, 0.)*.35:0.;
  float fr = pow(1.-max(dot(N, V), 0.), 3.);
  vec3 c = al*(uSunC*(max(nl, 0.)+tr)+uAmb*(.6+.4*N.y)+uBounce*.9)+uSunC*fr*max(nl+.25, 0.)*.05;
  o = vec4(fog(c, vP), 1.);
}
`;

// ---- çağırma aleti ----
const TH_VS =
  HEAD +
  `uniform mat4 uVP;
uniform ivec2 uN;
uniform vec4 uTh;
uniform float uH;
uniform int uPart;
out vec3 vP, vN;
out vec3 vL;
vec2 pr(float v) {
  float y, r;
  if(uPart == 0) {
    if(v<.18) {
      float t = v/.18;
      y = mix(-.42, .06, t);
      r = mix(.004, .040, t);
    } else if(v<.40) {
      float t = (v-.18)/.22;
      y = mix(.06, .19, t);
      r = .060+.008*cos(t*2.*PI*5.)*smoothstep(0., .08, t);
    } else if(v<.66) {
      float t = (v-.40)/.26;
      y = mix(.19, .435, t);
      r = mix(.070, .128, pow(sin(t*PI*.5), .8));
    } else if(v<.72) {
      float t = (v-.66)/.06;
      y = mix(.435, .44, t);
      r = mix(.128, .152, t);
    } else if(v<.82) {
      float t = (v-.72)/.10;
      y = mix(.44, .482, t);
      r = .152;
    } else {
      float t = (v-.82)/.18;
      y = .482+.02*sin(t*PI*.5);
      r = mix(.150, .030, t);
    }
  } else {
    if(v<.14) {
      float t = v/.14;
      y = mix(.40-uH, .585, t);
      r = .030;
    } else if(v<.24) {
      float t = (v-.14)/.10;
      y = mix(.585, .60, t);
      r = mix(.030, .092, t);
    } else if(v<.30) {
      float t = (v-.24)/.06;
      y = mix(.60, .62, t);
      r = mix(.092, .112, t);
    } else if(v<.74) {
      float t = (v-.30)/.44;
      y = mix(.62, .90, t);
      r = .112;
    } else {
      float t = (v-.74)/.26;
      y = .90+.075*sin(t*PI*.5);
      r = .112*cos(t*PI*.5)+.0005;
    }
    y += uH;
  }
  return vec2(r, y);
}

void main() {
  int i = gl_VertexID%uN.x, j = gl_VertexID/uN.x;
  float a = float(i)/float(uN.x-1)*2.*PI, v = float(j)/float(uN.y-1);
  vec2 q = pr(v), q2 = pr(min(v+.004, 1.)), q1 = pr(max(v-.004, 0.));
  float g = uPart == 0 && v>.70 && v<.835?1.-.055*smoothstep(-.2, .2, cos(a*26.)):1.;
  vec2 t = normalize(q2-q1+1e-6);
  vec3 rd = vec3(cos(a), 0, sin(a));
  vec3 p = rd*q.x*g+vec3(0, q.y, 0);
  p.x += .035*p.y;
  vN = normalize(rd*t.y-vec3(0, 1, 0)*t.x);
  vL = vec3(a, q.y-(uPart == 1?uH:0.), q.x);
  vP = vec3(uTh.x, uTh.z, uTh.y)+p*uTh.w;
  gl_Position = uVP*vec4(vP, 1.);
}
`;
const TH_FS =
  HEAD +
  NOISE +
  SKY +
  `in vec3 vP, vN, vL;
out vec4 o;
uniform int uPart;
uniform vec3 uAlb;
uniform vec4 uTh;
void main() {
  vec3 N = normalize(vN), V = normalize(uEye-vP);
  float a = vL.x, y = vL.y;
  float n = gn(vec2(a*6., y*40.))*.5+gn(vec2(a*20., y*130.))*.35;
  float sl = 0.;
  if(uPart == 1) {
    float k = abs(fract(a/(2.*PI)*8.)-.5);
    sl = (1.-smoothstep(.10, .13, k))*smoothstep(.655, .665, y)*(1.-smoothstep(.855, .865, y));
  } else {
    float k = abs(fract(a/(2.*PI)*9.)-.5);
    sl = (1.-smoothstep(.13, .17, k))*smoothstep(.265, .275, y)*(1.-smoothstep(.385, .395, y));
    float gr = smoothstep(-.2, .2, cos(a*26.))*smoothstep(.439, .442, y)*(1.-smoothstep(.478, .483, y));
    sl = max(sl, gr*.55);
  }
  vec3 al = mix(vec3(.085, .080, .072), vec3(.050, .047, .043), clamp(.5+n, 0., 1.));
  al *= 1.-.82*sl;
  float du = smoothstep(.15, .9, N.y*.6+n*.7+.75*exp(-max(y, 0.)*7.));
  al = mix(al, uAlb*.8, du*.62*(1.-sl*.7));
  float nl = dot(N, uSun), sh = 1.;
  if(uPart == 0)sh = 1.-.75*smoothstep(.40, .50, y)*step(.0, uSun.y);
  vec3 h = normalize(uSun+V);
  float nv = max(dot(N, V), 0.), fr = pow(1.-nv, 5.);
  float m = (1.-du*.8)*(1.-sl);
  vec3 c = al*(uSunC*max(nl, 0.)*sh+uAmb*(.62+.38*N.y)+uBounce*(1.1-.7*N.y))+uSunC*sh*step(0., nl)*(pow(max(dot(N, h), 0.), 42.)*.42+pow(max(dot(N, h), 0.), 9.)*.05)*m+skyBase(reflect(-V, N))*(.045+.35*fr)*m*(1.-.6*sl);
  c *= .45+.55*smoothstep(-.02, .16, y);
  o = vec4(fog(c, vP), 1.);
}
`;
