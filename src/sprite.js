// GPverse — DaZero · disegni in pixel art della città, creati dal codice una volta sola e poi riusati.
// Regole in docs/STILE.md: isometria 2:1, sole da sinistra in alto, ombre corte verso destra in basso.
'use strict';

(function () {
const TW = 32, TH = 16;
const iso = (x, y) => ({ x: (x - y) * TW, y: (x + y) * TH });
const caso = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => {
  const f = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
const scuro = (c, t) => mix(c, 0x1c1830, t);   // ombre un po' fredde
const chiaro = (c, t) => mix(c, 0xfff4d8, t);  // luci un po' calde
const mod = (a, n) => ((a % n) + n) % n;

const LUCE = 0xffd27a;
const TINTA = { mio: 0x1d9e75, concorrente: 0xd85a30, libero: 0x8d8f94 };

// ---------- Tela: un foglio di pixel, con l'origine dove serve ----------
class Tela {
  constructor(w, h, ox, oy) {
    this.w = w; this.h = h; this.ox = ox; this.oy = oy;
    this.pix = new Uint8ClampedArray(w * h * 4); this.luci = new Uint8ClampedArray(w * h * 4); this.accesa = false;
  }
  p(x, y, c, a) {
    if (c === null || c === undefined) return;
    x = Math.floor(x + this.ox); y = Math.floor(y + this.oy);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.pix;
    if (a === undefined) a = 1;
    const a0 = d[i + 3] / 255, at = a + a0 * (1 - a);
    for (let k = 0; k < 3; k++) d[i + k] = (((c >> (16 - k * 8)) & 255) * a + d[i + k] * a0 * (1 - a)) / at;
    d[i + 3] = at * 255;
    if (a === 1) this.luci[i + 3] = 0;      // ciò che sta davanti copre la finestra accesa
  }
  // pixel che di notte si illumina
  lume(x, y, c, a) {
    x = Math.floor(x + this.ox); y = Math.floor(y + this.oy);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4; this.accesa = true;
    for (let k = 0; k < 3; k++) this.luci[i + k] = (c >> (16 - k * 8)) & 255;
    this.luci[i + 3] = (a === undefined ? 1 : a) * 255;
  }
  rett(x, y, w, h, c, a) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, c, a); }
  // poligono pieno; il colore può essere una funzione (x, y)
  poli(pts, c, a) {
    let y0 = Infinity, y1 = -Infinity;
    for (const q of pts) { y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
      const cy = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        if ((p.y <= cy) !== (q.y <= cy)) xs.push(p.x + (cy - p.y) / (q.y - p.y) * (q.x - p.x));
      }
      xs.sort((m, n) => m - n);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] - 0.5); x + 0.5 <= xs[k + 1]; x++) this.p(x, y, typeof c === 'function' ? c(x, y) : c, a);
    }
  }
  rombo(x, y, w, d, alza, c, a) { this.poli([iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)].map(p => ({ x: p.x, y: p.y - alza })), c, a); }
  ellisse(cx, cy, rx, ry, c, a) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1) this.p(x, y, typeof c === 'function' ? c(u, v, x, y) : c, a);
    }
  }
  // disegno da righe di caratteri, con una tavolozza { carattere: colore }
  figura(x, y, righe, tav) { righe.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (tav[r[i]] !== undefined) this.p(x + i, y + j, tav[r[i]]); }); }
}

// ---------- Facciate: si disegna in colonne (u) e altezze (h), l'inclinazione viene da sé ----------
function faccia(t, x, y, w, d, lato, alza) {
  const sud = lato === 'sud', b = sud ? iso(x, y + d) : iso(x + w, y + d), base = alza || 0;
  const L = Math.round((sud ? w : d) * TW);
  const pos = (u, h) => ({ x: b.x + u, y: (sud ? b.y + Math.floor(u / 2) : b.y - 1 - Math.floor(u / 2)) - 1 - h - base });
  const f = {
    L, sud, pos,
    px(u, h, c, a) { const q = pos(u, h); t.p(q.x, q.y, c, a); },
    r(u0, h0, l, alt, c, a) { for (let u = u0; u < u0 + l; u++) for (let h = h0; h < h0 + alt; h++) f.px(u, h, typeof c === 'function' ? c(u - u0, h - h0) : c, a); },
    acceso(u0, h0, l, alt, c, a) { for (let u = u0; u < u0 + l; u++) for (let h = h0; h < h0 + alt; h++) { const q = pos(u, h); t.lume(q.x, q.y, c || LUCE, a); } },
  };
  return f;
}
// Muro intonacato: zoccolo, qualche macchia, spigolo illuminato
function muri(t, x, y, w, d, h, colore, opz) {
  const o = opz || {}, ris = {};
  for (const lato of ['sud', 'est']) {
    const f = faccia(t, x, y, w, d, lato), c = lato === 'sud' ? chiaro(colore, 0.12) : scuro(colore, 0.24);
    f.r(0, 0, f.L, h, (u, k) => {
      if (o.trama) return o.trama(u, k, c, f);
      if (k < 3) return mix(c, 0x8a8078, 0.5);
      if (k >= h - 2) return scuro(c, 0.2);                       // ombra della gronda
      return caso(u + f.L * (lato === 'sud' ? 1 : 3), k >> 1) > 0.965 ? scuro(c, 0.07) : c;
    });
    ris[lato] = f;
  }
  for (let k = 3; k < h - 2; k++) ris.est.px(0, k, chiaro(colore, 0.3));
  return ris;
}
function ombra(t, x, y, w, d, lunga) {
  t.poli([iso(x + w, y + 0.06), iso(x + w + lunga, y + 0.16), iso(x + w + lunga, y + d + 0.05), iso(x + w * 0.2 + lunga, y + d + 0.05), iso(x, y + d)], 0x141430, 0.3);
}

// ---------- Tetti in coppi ----------
function coppi(colore, eaveY, fase, verso) {
  return (x, y) => {
    const v = Math.floor(eaveY(x) - y), riga = Math.floor(v / 3), k = mod(v, 3), col = mod(x + (riga % 2) * 2, 4);
    const seme = caso(Math.floor((x + (riga % 2) * 2) / 4) + fase, riga);
    let c = mix(colore, seme > 0.86 ? 0xf0b070 : seme < 0.12 ? 0x6a3024 : colore, 0.28);
    if (v <= 0) return scuro(colore, 0.45);
    if (k === 0) c = scuro(c, 0.24);
    if (col === (verso ? 3 : 0)) c = scuro(c, 0.14); else if (col === 1 && k === 2) c = chiaro(c, 0.14);
    return c;
  };
}
// forma: 'padiglione' (4 falde) o 'capanna' (due falde, col colmo lungo x)
function tetto(t, x, y, w, d, h, alto, colore, forma) {
  const P = (a, b, k) => { const p = iso(a, b); return { x: p.x, y: p.y - h - (k || 0) }; };
  const N = P(x, y), E = P(x + w, y), S = P(x + w, y + d), O = P(x, y + d);
  const gSud = (px) => O.y + (px + 0.5 - O.x) / 2, gEst = (px) => S.y - (px + 0.5 - S.x) / 2;
  const luceSud = chiaro(colore, 0.1), ombraEst = scuro(colore, 0.26);
  if (forma === 'capanna') {
    const R1 = P(x, y + d / 2, alto), R2 = P(x + w, y + d / 2, alto);
    t.poli([N, E, R2, R1], chiaro(colore, 0.2));
    t.poli([O, S, R2, R1], coppi(luceSud, gSud, 7));
    for (let i = 0; i <= R2.x - R1.x; i++) t.p(R1.x + i, R1.y + i / 2, chiaro(colore, 0.36));
    return { R1, R2, S, E };
  }
  const C = P(x + w / 2, y + d / 2, alto);
  t.poli([N, E, C], chiaro(colore, 0.22)); t.poli([O, N, C], chiaro(colore, 0.28));
  t.poli([S, E, C], coppi(ombraEst, gEst, 3, true));
  t.poli([O, S, C], coppi(luceSud, gSud, 11));
  for (let i = 0; i <= S.y - C.y; i++) t.p(C.x, C.y + i, chiaro(colore, 0.32));     // colmo verso chi guarda
  return { C };
}
function comignolo(t, x, y, z) {
  const p = iso(x, y);
  t.rett(p.x - 3, p.y - z - 9, 3, 9, 0xc98a68); t.rett(p.x, p.y - z - 9, 3, 9, 0x8f5a48);
  t.rett(p.x - 4, p.y - z - 11, 8, 2, 0x7a4636); t.rett(p.x - 4, p.y - z - 11, 4, 1, 0xd89a74);
}

// ---------- Finestre, porte, balconi ----------
function finestra(f, u, h, pers, accesa, fiori) {
  const om = f.sud ? 0 : 0.22, P = scuro(pers, om);
  f.r(u - 1, h - 1, 6, 1, scuro(0xe8dcc4, om));                           // davanzale
  f.r(u, h, 4, 7, (a, b) => b === 6 ? scuro(0x33475c, om) : a === 1 && b > 2 ? 0x9cc4d8 : scuro(0x4a6a88, om));
  f.r(u - 3, h, 3, 7, (a, b) => b % 2 ? P : scuro(P, 0.2));
  f.r(u + 4, h, 3, 7, (a, b) => b % 2 ? P : scuro(P, 0.2));
  if (accesa) f.acceso(u, h, 4, 6);
  if (fiori) f.r(u - 1, h - 1, 6, 2, (a) => [0xd84a5a, 0x4a8a3c, 0xe87a8a, 0x5a9a48][a % 4]);
}
function porta(f, u, colore) {
  const om = f.sud ? 0 : 0.22;
  f.r(u - 1, 0, 8, 13, scuro(0xd8ccb4, om));
  f.r(u, 0, 6, 11, (a, b) => a === 3 ? scuro(colore, 0.4) : b === 5 ? scuro(colore, 0.25) : scuro(colore, om));
  f.r(u, 9, 6, 3, scuro(0x33475c, om)); f.acceso(u, 9, 6, 3);
  f.px(u + 4, 4, 0xe8c060);
}

// ---------- Verde ----------
const FOGLIE = [[0x2c5c30, 0x3b7836, 0x55963f, 0x7db850], [0x2f5a2a, 0x4a7a2e, 0x6c9a3a, 0x9aba50], [0x3a5a44, 0x54785a, 0x78987a, 0x9cb896]];
function albero(t, gx, gy, r, tipo) {
  const p = iso(gx, gy), T = FOGLIE[tipo || 0], x = Math.round(p.x), y = Math.round(p.y);
  t.ellisse(x + r * 0.7, y + 1, r * 1.05, r * 0.45, 0x141430, 0.3);
  const cy = y - 6 - r;
  t.rett(x - 2, y - 9, 2, 10, 0x8a6240); t.rett(x, y - 9, 2, 10, 0x5c3e28);
  const palle = [[0, 0, 1], [-0.5, 0.25, 0.66], [0.52, 0.28, 0.66], [-0.2, -0.5, 0.62], [0.3, -0.35, 0.6]];
  for (let j = Math.floor(-r * 1.3); j <= r * 1.1; j++) for (let i = Math.floor(-r * 1.3); i <= r * 1.3; i++) {
    let dentro = false;
    for (const [a, b, k] of palle) if (Math.hypot(i + 0.5 - a * r, j + 0.5 - b * r) <= r * k * 0.95) { dentro = true; break; }
    if (!dentro) continue;
    const l = -(i * 0.62 + j * 0.8) / r + (caso(i + x * 7, j + y * 3) - 0.5) * 0.75;
    t.p(x + i, cy + j, T[l > 0.72 ? 3 : l > 0.12 ? 2 : l > -0.5 ? 1 : 0]);
  }
}
function cipresso(t, gx, gy, alto) {
  const p = iso(gx, gy), x = Math.round(p.x), y = Math.round(p.y);
  t.ellisse(x + 5, y + 1, 7, 3, 0x141430, 0.3); t.rett(x - 1, y - 4, 2, 5, 0x5c3e28);
  for (let j = 0; j < alto; j++) {
    const s = 5 * Math.sin(Math.PI * Math.pow((j + 1) / (alto + 1), 0.75)) + 0.4;
    for (let i = -Math.ceil(s); i < s; i++) { const l = -i / 5 + (caso(i + 9, j * 5 + x) - 0.5) * 0.9; t.p(x + i, y - 3 - alto + j, l > 0.45 ? 0x5a8a48 : l > -0.2 ? 0x3a6a3a : 0x28502e); }
  }
}
function cespuglio(t, gx, gy, r, fiore) {
  const p = iso(gx, gy);
  t.ellisse(p.x + 2, p.y + 1, r + 1, r * 0.5, 0x141430, 0.25);
  t.ellisse(p.x, p.y - r * 0.55, r, r * 0.75, (u, v, x, y) => { const n = caso(x, y); return fiore && n > 0.84 ? fiore : [0x2f6232, 0x47823a, 0x6aa648][u + v + (n - 0.5) > 0.35 ? 0 : u + v < -0.35 ? 2 : 1]; });
}
const erbaColore = (x, y) => { const n = caso(x, y), m = caso((x + y * 2) >> 4, (y * 2 - x) >> 4); let c = m > 0.5 ? 0x74ab58 : 0x6ea552; return n > 0.95 ? 0x90c268 : n < 0.06 ? 0x5a9046 : c; };

// ---------- Suolo della città, pixel per pixel ----------
// Un isolato è 5x5 tile: la strada nella prima fila e nella prima colonna, poi il marciapiede e i lotti.
function coloreSuolo(fx, fy, px, py, sx, sy, isolato, terra) {
  if (isolato === 2) { if (fx > 1.08 || fy > 1.08) return erbaColore(px, py); isolato = 0; }   // ultimo incrocio, all'angolo della città
  const n = caso(px, py);
  const inA = fx >= 0.18 && fx < 0.82, inB = fy >= 0.18 && fy < 0.82;
  const stradaA = sx && inA, stradaB = sy && inB;
  if (stradaA || stradaB) {
    const asf = n > 0.94 ? 0x64646e : n < 0.07 ? 0x43434c : 0x50505a;
    const striscia = n > 0.9 ? 0xc8c8c0 : 0xeceade;
    if (stradaA && stradaB) return asf;
    const lungo = stradaA ? fy : fx, largo = stradaA ? fx : fy;
    if ((lungo > 0.9 && lungo < 1.25) || (lungo > 4.75 && lungo <= 5) || lungo < 0.1) {
      if ((lungo > 0.92 && lungo < 1.22) || (lungo > 4.78 && lungo < 5)) return mod(largo - 0.22, 0.16) < 0.085 && largo > 0.21 && largo < 0.79 ? striscia : asf;
      return asf;
    }
    if (lungo > 1.45 && lungo < 4.6 && Math.abs(largo - 0.5) < 0.026 && mod(lungo - 1.45, 0.66) < 0.38) return striscia;
    if (largo < 0.225 || largo > 0.775) return 0x44444c;                       // cunetta
    if (Math.hypot(lungo - 2.4, largo - 0.34) < 0.075) return 0x3a3a42;         // tombino
    return asf;
  }
  // cordoli e marciapiede
  const bordoA = sx && (fx < 0.18 ? 0.18 - fx : fx - 0.82), bordoB = sy && (fy < 0.18 ? 0.18 - fy : fy - 0.82);
  const da = sx && fx < 1 ? bordoA : 9, db = sy && fy < 1 ? bordoB : 9;
  const vicino = Math.min(sx && fx < 1 ? (fx < 0.18 ? 0.18 - fx : fx - 0.82) : 9, sy && fy < 1 ? (fy < 0.18 ? 0.18 - fy : fy - 0.82) : 9, da, db);
  if (vicino < 0.05) return (sx && fx < 0.18 && fx > 0.12) || (sy && fy < 0.18 && fy > 0.12) ? 0x8d877c : 0xe2dccc;
  const pX = fx < 0.18 || fx < 1.08 || fx > 4.92, pY = fy < 0.18 || fy < 1.08 || fy > 4.92;
  const marc = (isolato && (pX || pY)) || (sx && (fx < 1.08)) || (sy && (fy < 1.08));
  if (marc) {
    const g = mod(fx, 0.25) < 0.03 || mod(fy, 0.25) < 0.03;
    return g ? 0xa9a294 : n > 0.9 ? 0xcfc8b8 : 0xc0b9a9;
  }
  if (isolato) return erbaColore(px, py);
  return campagna(fx, fy, px, py, terra);
}
function campagna(fx, fy, px, py, terra) {
  const n = caso(px, py);
  const siepe = fx < 0.22 || fy < 0.22 || fx > 4.86 || fy > 4.86;
  if (terra === 0 || siepe) return erbaColore(px, py);
  if (terra === 1) { const s = mod(fx, 0.2) < 0.06; return s ? 0xb8963e : n > 0.8 ? 0xecd078 : 0xd9b957; }        // grano
  if (terra === 2) { const k = mod(fy, 0.4); return k < 0.2 ? (n > 0.88 ? 0x7a3a5a : n > 0.45 ? 0x4c7c38 : 0x3a662e) : k < 0.26 ? 0x6e5238 : 0xa88458; } // vigna
  const s = mod(fx + fy * 0.02, 0.24); return s < 0.1 ? 0x7c5a3e : n > 0.9 ? 0xa88060 : 0x946c4a;                   // terra arata
}
// Tela di un isolato: 5x5 tile più un bordo di 2 pixel perché non si vedano fessure tra uno e l'altro
function telaSuolo(sx, sy, isolato, terra) {
  const t = new Tela(324, 164 + 30, 162, 32), M = 2;
  for (let y = -M; y < 160 + M; y++) for (let x = -160 - M; x < 160 + M; x++) {
    const cx = x + 0.5, cy = y + 0.5;
    if (Math.abs(cx) / 2 + Math.abs(cy - 80) > 80 + M) continue;
    const gx = (cy / TH + cx / TW) / 2, gy = (cy / TH - cx / TW) / 2;
    t.p(x, y, coloreSuolo(mod(gx, 5), mod(gy, 5), x, y, sx, sy, isolato, terra));
  }
  if (!isolato && terra === 0) { albero(t, 2.2, 2.4, 11); albero(t, 3.3, 2.1, 9, 1); albero(t, 2.1, 3.6, 10); albero(t, 3.5, 3.4, 12); cespuglio(t, 2.8, 3.9, 5); }
  if (!isolato && terra === 1) { cipresso(t, 1.6, 4.4, 26); cipresso(t, 2.1, 4.5, 30); }
  if (!isolato && terra === 3) albero(t, 4.2, 2.2, 10, 2);
  return t;
}

// ---------- Lotti: 2x2 tile; l'origine della tela è l'angolo in alto del lotto ----------
const nuovaLotto = () => new Tela(168, 150, 84, 80);

const CASE = [
  { m: 0xf2dcae, t: 0xc8623e, p: 0x3f7a4c, piani: 2, f: 'padiglione' }, { m: 0xe9b88c, t: 0xb5503a, p: 0x7a4a30, piani: 1, f: 'capanna' },
  { m: 0xf4e8d0, t: 0xd07a48, p: 0x4a7a8a, piani: 2, f: 'capanna' }, { m: 0xe8a888, t: 0xa84a38, p: 0x3f7a4c, piani: 1, f: 'padiglione' },
  { m: 0xf0cc7c, t: 0xbe5a3a, p: 0x4f6e3a, piani: 2, f: 'padiglione' }, { m: 0xf3dcc8, t: 0xcc6c44, p: 0x8a3a34, piani: 1, f: 'capanna' },
  { m: 0xdfa078, t: 0xc46440, p: 0x5a4a3a, piani: 2, f: 'capanna' }, { m: 0xf0e2b8, t: 0xb04c36, p: 0x3a6a7a, piani: 1, f: 'padiglione' },
];
function casa(i) {
  const t = nuovaLotto(), c = CASE[i], h = c.piani === 2 ? 31 : 18, x = 0.25, y = 0.125, w = 1.4375, d = 1.4375;
  ombra(t, x, y, w, d, c.piani === 2 ? 0.42 : 0.3);
  // vialetto dalla porta al marciapiede
  const uP = i % 2 ? 6 : 20;
  t.rombo(x + (uP - 1) / 32, y + d, 0.25, 2 - y - d, 0, (px, py) => (mod(px + py * 2, 8) < 1 ? 0xa39a88 : 0xcabfa8));
  const { sud, est } = muri(t, x, y, w, d, h, c.m);
  if (c.piani === 2) for (const f of [sud, est]) f.r(0, 15, f.L, 1, scuro(c.m, f.sud ? 0.08 : 0.32));
  for (let piano = 0; piano < c.piani; piano++) for (let k = 0; k < 3; k++) {
    const u = 5 + k * 15, hh = 6 + piano * 14;
    if (!(piano === 0 && Math.abs(u + 2 - (uP + 3)) < 9)) finestra(sud, u, hh, c.p, caso(i * 9 + k, piano) > 0.42, piano === 1 && k !== 1);
    finestra(est, u, hh, c.p, caso(i * 5 + k, piano + 8) > 0.5, false);
  }
  porta(sud, uP, c.p);
  if (c.piani === 2 && i % 4 === 0) { // balcone
    sud.r(17, 18, 14, 2, 0xd8ccb4); sud.r(17, 20, 14, 4, (a, b) => (a % 2 === 0 || b === 3 ? 0x3a3a44 : null));
  }
  const g = 0.125, alto = c.f === 'capanna' ? 17 : 21;
  if (c.f === 'capanna') { // timpano sul lato est
    const S = iso(x + w, y + d), E = iso(x + w, y), R = iso(x + w, y + d / 2);
    t.poli([{ x: S.x, y: S.y - h + 1 }, { x: E.x, y: E.y - h + 1 }, { x: R.x, y: R.y - h - alto + 2 }], scuro(c.m, 0.24));
    t.ellisse(R.x, R.y - h - 5, 2.6, 3.4, 0x3c4e62); t.p(R.x - 1, R.y - h - 7, 0x9cc4d8);
  }
  tetto(t, x - g, y - g, w + 2 * g - (c.f === 'capanna' ? 0.06 : 0), d + 2 * g, h - 2, alto, c.t, c.f);
  comignolo(t, x + (i % 3 ? 0.95 : 0.4), y + (c.f === 'capanna' ? 0.62 : 0.6), h + (c.f === 'capanna' ? 10 : 9));
  // giardinetto
  if (i % 2) { cespuglio(t, 1.1, 1.8, 5, 0xe86a7a); cespuglio(t, 1.45, 1.82, 4); cespuglio(t, 1.84, 1.5, 5); } else { cespuglio(t, 0.45, 1.8, 5); cespuglio(t, 1.82, 1.15, 4, 0xf0d060); albero(t, 1.8, 1.72, 6, 1); }
  return t;
}

function parco(v) {
  const t = nuovaLotto();
  t.rombo(0, 0, 2, 2, 0, erbaColore);
  const sent = (x, y) => (caso(x, y) > 0.85 ? 0xc0a878 : 0xd6c394);
  t.rombo(0.89, 0, 0.22, 2, 0, sent); t.rombo(0, 0.89, 2, 0.22, 0, sent);
  const c = iso(1, 1);
  t.ellisse(c.x, c.y, 17, 8.5, sent);
  t.ellisse(c.x, c.y, 8, 4, (u, vv, x, y) => (caso(x, y) > 0.6 ? (v % 2 ? 0xf0c840 : 0xe05a6a) : 0x4a8a3c));
  albero(t, 0.42, 0.42, 11, v % 2); albero(t, 1.55, 0.4, 9);
  // panchina
  const f = faccia(t, 1.2, 0.72, 0.4, 0.12, 'sud'); f.r(0, 0, 12, 7, (u, h) => (h < 3 ? (u === 1 || u === 10 ? 0x4a4a52 : null) : h === 4 ? 0x8a5a34 : 0xb47a48));
  if (v < 2) albero(t, 0.42, 1.52, 10, 1); else { cipresso(t, 0.35, 1.35, 26); cipresso(t, 0.35, 1.72, 22); }
  albero(t, 1.6, 1.55, 12, v % 3);
  cespuglio(t, 0.75, 1.82, 4, 0xf0f0e0); cespuglio(t, 1.84, 1.16, 4, 0xe87a9a);
  return t;
}

// Piazza Grande: quattro lotti che formano un solo disegno, centro in (2, 2)
function piazza(slot) {
  const t = nuovaLotto(), sx = slot % 2 * 2, sy = Math.floor(slot / 2) * 2;
  t.rombo(-0.06, -0.06, 2.12, 2.12, 0, (x, y) => {
    const gx = ((y + 0.5) / TH + (x + 0.5) / TW) / 2 + sx - 2, gy = ((y + 0.5) / TH - (x + 0.5) / TW) / 2 + sy - 2;
    const r = Math.hypot(gx, gy), m = Math.max(Math.abs(gx), Math.abs(gy)), n = caso(x + sx * 64, y + sy * 64);
    if (m > 1.86) return 0xb8a888;
    if (Math.abs(r - 1.62) < 0.06 || Math.abs(r - 0.98) < 0.05) return 0xf0e8d4;                       // fasce di travertino
    if (r < 1.62 && r > 0.98 && Math.abs(mod(Math.atan2(gy, gx), Math.PI / 4) - Math.PI / 8) < 0.045 / r) return 0xf0e8d4;
    const base = r < 1.62 ? 0xc99a78 : 0xd8c6a0;
    return n > 0.8 ? chiaro(base, 0.2) : n < 0.22 ? scuro(base, 0.12) : base;                        // sanpietrini
  });
  const tavolino = (gx, gy, col) => {
    const p = iso(gx, gy);
    t.ellisse(p.x + 5, p.y + 1, 11, 5, 0x141430, 0.28);
    for (const k of [-8, 5]) { t.rett(p.x + k, p.y - 5, 3, 5, 0x7a5a3a); t.rett(p.x + k, p.y - 6, 3, 1, 0xb08858); }
    t.ellisse(p.x, p.y - 5, 5, 2.5, 0xf4f0e4); t.rett(p.x, p.y - 20, 1, 17, 0x6a6a70);
    for (let j = 0; j < 8; j++) for (let i = -j * 1.6 - 1; i < j * 1.6 + 1; i++) t.p(p.x + i, p.y - 25 + j + Math.floor(Math.abs(i) / 6), Math.floor((i + 16) / 4) % 2 ? scuro(0xfaf4e4, i > 2 ? 0.12 : 0) : scuro(col, i > 2 ? 0.2 : 0));
    t.lume(p.x, p.y - 7, LUCE); t.lume(p.x - 1, p.y - 7, LUCE);
  };
  const vaso = (gx, gy) => { const p = iso(gx, gy); cespuglio(t, gx, gy - 0.0, 1); t.rett(p.x - 5, p.y - 6, 5, 6, 0xc87850); t.rett(p.x, p.y - 6, 5, 6, 0x9a5438); t.ellisse(p.x, p.y - 10, 6, 5, (u, v, x, y) => (caso(x, y) > 0.84 ? 0xe86a7a : u + v > 0.3 ? 0x2f6232 : 0x55963f)); };
  if (slot === 0) { albero(t, 0.42, 0.42, 11, 1); vaso(1.5, 0.35); vaso(0.35, 1.5); }
  if (slot === 1) { vaso(0.5, 0.3); tavolino(1.45, 0.75, 0xb8483a); tavolino(1.5, 1.5, 0xb8483a); }
  if (slot === 2) { vaso(0.3, 0.5); tavolino(0.75, 1.45, 0x3f7a4c); tavolino(1.5, 1.5, 0x3f7a4c); }
  if (slot === 3) {
    const vasca = (cy, rx, ry, alto, pietra) => {
      for (let k = 0; k <= alto; k++) t.ellisse(0, cy - k, rx, ry, k === alto ? chiaro(pietra, 0.35) : (u) => scuro(pietra, u > 0.1 ? 0.34 : u > -0.5 ? 0.14 : 0));
      t.ellisse(0, cy - alto + 1, rx - 3, ry - 2, (u, v, x, y) => { const n = caso(x >> 1, y); return v < -0.55 ? 0x2c6a9a : n > 0.88 ? 0xd4f0fa : n > 0.6 ? 0x64b4dc : 0x4698c8; });
    };
    t.ellisse(8, 5, 35, 17, 0x141430, 0.28);
    t.ellisse(0, 3, 35, 17.5, 0xd8ccb4); t.ellisse(0, 2, 34, 17, 0xeee4d0);
    vasca(0, 30, 15, 6, 0xc8bca8);
    t.rett(-4, -20, 4, 16, 0xe4dac6); t.rett(0, -20, 4, 16, 0xa89c8a);
    vasca(-20, 12, 6, 3, 0xcfc4b0);
    t.rett(-2, -33, 2, 10, 0xe4dac6); t.rett(0, -33, 2, 10, 0xa89c8a); t.ellisse(0, -34, 4, 2.5, 0xe0d6c2);
    for (const s of [-1, 1]) for (let k = 0; k < 24; k++) { // zampilli
      const u = k / 23, jx = s * (3 + u * 15), jy = -36 - Math.sin(u * Math.PI * 0.62) * 9 + u * u * 30; t.p(jx, jy, 0xe4f8ff, 0.95); if (k % 2) t.p(jx + s, jy + 1, 0xa8dcf0, 0.8);
    }
    for (let k = 0; k < 9; k++) { t.p(-1, -37 - k, 0xf4fdff); t.p(0, -37 - k, 0xb8e4f4, 0.9); }
    for (const k of [-12, -11, 10, 11]) for (let j = 0; j < 14; j++) if (caso(k, j) > 0.3) t.p(k, -17 + j, 0xc8ecfa, 0.85);
    for (let a = 0; a < 6; a++) t.lume(Math.cos(a + 0.4) * 22, -5 + Math.sin(a + 0.4) * 9, 0xbfeaff);
    tavolino(1.6, 1.3, 0xb8483a); vaso(0.35, 1.72); vaso(1.72, 0.35);
  }
  return t;
}

// Stazione: 0 e 1 il fabbricato, 2 e 3 i binari con il treno
function stazione(slot) {
  const t = nuovaLotto(), sin = slot % 2 === 0;
  if (slot < 2) {
    t.rombo(-0.06, -0.06, 2.12, 2.12, 0, (x, y) => (mod(x + 2 * y, 16) < 1 || mod(x - 2 * y, 16) < 1 ? 0x9a968e : caso(x, y) > 0.9 ? 0xbab6ac : 0xaeaaa0));
    const x = sin ? 0.25 : 0, w = 1.75, y = 0.3125, d = 1.1875, h = 32;
    if (!sin) ombra(t, x, y, w, d, 0.2);
    const { sud, est } = muri(t, x, y, w, d, h, 0xe9b478);
    for (const f of [sud, est]) {
      f.r(0, 17, f.L, 1, f.sud ? 0xf4e6c8 : 0xb4a48c);
      for (let u = 4; u + 8 < f.L; u += 13) {
        f.r(u - 1, 2, 9, 13, f.sud ? 0xf4e6c8 : 0xb4a48c); f.r(u, 2, 7, 12, (a, b) => (b === 11 && (a === 0 || a === 6) ? null : a === 3 || b === 7 ? 0x3a4a5a : 0x6a94b0)); f.acceso(u, 3, 7, 9, LUCE, 0.9);
        f.r(u + 1, 21, 5, 7, (a, b) => (a === 2 ? 0xf4e6c8 : 0x4a6a88)); if (u % 2) f.acceso(u + 1, 21, 5, 7);
      }
    }
    const r = tetto(t, x - (sin ? 0.1 : 0), y - 0.1, w + (sin ? 0.1 : 0.1), d + 0.2, h - 1, 14, 0xb5503a, 'capanna');
    if (!sin) {
      const S = iso(x + w, y + d), E = iso(x + w, y), R = iso(x + w, y + d / 2);
      t.poli([{ x: S.x, y: S.y - h + 1 }, { x: E.x, y: E.y - h + 1 }, { x: R.x, y: R.y - h - 11 }], scuro(0xe9b478, 0.24));
    } else { // torretta con l'orologio, dove i due corpi si uniscono
      const p = sud.pos(sud.L - 9, h + 2);
      t.rett(p.x - 8, p.y - 13, 17, 16, 0xf0c48c); t.rett(p.x - 9, p.y - 15, 19, 3, 0xf4e6c8); t.rett(p.x - 7, p.y - 17, 15, 2, 0xb5503a);
      t.ellisse(p.x + 0.5, p.y - 5, 6, 6, 0x4a3a30); t.ellisse(p.x + 0.5, p.y - 5, 5, 5, 0xfbf8ee);
      t.rett(p.x, p.y - 9, 1, 5, 0x2a2a30); t.rett(p.x, p.y - 5, 4, 1, 0x2a2a30);
      for (let j = -4; j < 5; j++) for (let i = -4; i < 5; i++) if (i * i + j * j < 18) t.lume(p.x + 0.5 + i, p.y - 5 + j, 0xfff0c0, 0.75);
    }
    return t;
  }
  const bin = (x, y) => (caso(x, y) > 0.7 ? 0x8a8278 : caso(x, y) < 0.25 ? 0x605a54 : 0x746c64);
  t.rombo(-0.06, -0.06, 2.12, 2.12, 0, bin);
  for (const by of [0.55, 1.5]) {
    for (let k = 0; k < 11; k++) t.rombo(-0.02 + k * 0.185, by - 0.22, 0.08, 0.5, 0, 0x5a4434);
    for (const o of [-0.13, 0.13]) { t.rombo(-0.06, by + o, 2.12, 0.05, 1, 0xc8ccd2); t.rombo(-0.06, by + o + 0.045, 2.12, 0.02, 0, 0x4a4238); }
  }
  // treno regionale sul primo binario
  const tx = sin ? 0.1875 : 0, tw = sin ? 1.8125 : 1.5, ty = 0.375, td = 0.375, h = 19;
  ombra(t, tx, ty, tw, td, 0.12);
  const { sud, est } = muri(t, tx, ty, tw, td, h, 0xf0f2f4, { trama: (u, k, c) => (k < 3 ? 0x34343c : k < 6 ? scuro(0x1f8a5a, 0) : k === 6 ? 0xc83a3a : k > 16 ? scuro(c, 0.15) : c) });
  for (let u = 3; u + 7 < sud.L; u += 9) { const prt = u % 27 === 12; sud.r(u, prt ? 3 : 9, 6, prt ? 12 : 6, prt ? (a) => (a === 3 ? 0x2a4a3a : 0x3a9a70) : (a, b) => (a + b === 7 ? 0xb8dcec : 0x2c4258)); if (!prt) sud.acceso(u, 9, 6, 6); }
  if (!sin) { est.r(1, 9, 10, 7, (a, b) => (a + b === 9 ? 0x9cc4d8 : 0x24384c)); est.r(1, 4, 2, 2, 0xfff4c0); est.r(9, 4, 2, 2, 0xfff4c0); est.acceso(1, 4, 2, 2, 0xffffe0); est.acceso(9, 4, 2, 2, 0xffffe0); }
  t.rombo(tx, ty, tw, td, h, 0xc4cace); t.rombo(tx + 0.06, ty + 0.12, tw - 0.12, 0.13, h + 1, 0x9aa2a8);
  // marciapiede con pensilina
  muri(t, 0, 0.9375, sin ? 2 : 1.75, 0.3125, 4, 0xbdb6a6, { trama: (u, k, c) => (k === 3 ? 0xf0d060 : c) });
  t.rombo(0, 0.9375, sin ? 2 : 1.75, 0.3125, 4, 0xd2ccbc);
  for (const k of sin ? [0.5, 1.4] : [0.4, 1.2]) { const p = iso(k, 1.1); t.rett(p.x - 1, p.y - 24, 2, 21, 0x4a5a52); }
  t.rombo(sin ? 0.25 : 0, 0.875, sin ? 1.75 : 1.4375, 0.4375, 23, 0x4a5a52); t.rombo(sin ? 0.25 : 0, 0.875, sin ? 1.75 : 1.4375, 0.4375, 25, (x, y) => (mod(x, 6) < 1 ? 0x5e8a78 : 0x78a892));
  return t;
}

const CONTAINER = [0x3a6fa4, 0xb04a38, 0x4a8f52, 0xd09a3a];
function deposito(v) {
  const t = nuovaLotto();
  t.rombo(0.03, 0.03, 1.94, 1.94, 0, (x, y) => (mod(x + 2 * y, 32) < 1 || mod(x - 2 * y, 32) < 1 ? 0x84847c : caso(x, y) > 0.92 ? 0xa4a49a : 0x96968c));
  const cont = (x, y, z, c, w) => {
    const W = w || 1.375;
    for (const lato of ['sud', 'est']) {
      const f = faccia(t, x, y, W, 0.4375, lato, z), k = lato === 'sud' ? chiaro(c, 0.1) : scuro(c, 0.28);
      f.r(0, 0, f.L, 13, (u, h) => (h === 0 || h === 12 || u === 0 || u === f.L - 1 ? scuro(k, 0.25) : lato === 'sud' ? (u % 4 < 2 ? k : scuro(k, 0.16)) : (u === 7 ? scuro(k, 0.4) : (u === 4 || u === 10) ? chiaro(k, 0.35) : k)));
    }
    t.rombo(x, y, W, 0.4375, z + 13, (px, py) => (mod(px - 2 * py, 8) < 2 ? chiaro(c, 0.12) : chiaro(c, 0.24)));
  };
  ombra(t, 0.2, 0.1, 1.375, 1.7, 0.22);
  cont(0.1875, 0.125, 0, CONTAINER[v % 4]); cont(0.1875, 0.125, 13, CONTAINER[(v + 2) % 4], v % 2 ? 1.375 : 0.75);
  cont(0.1875, 0.6875, 0, CONTAINER[(v + 1) % 4]); if (v > 1) cont(0.1875, 0.6875, 13, CONTAINER[(v + 3) % 4], 0.75);
  cont(0.1875, 1.25, 0, CONTAINER[(v + 3) % 4], 0.9375);
  // bancali di legno
  for (let k = 0; k < 3; k++) { const f = faccia(t, 1.3125, 1.375, 0.375, 0.3125, 'sud', k * 3), g = faccia(t, 1.3125, 1.375, 0.375, 0.3125, 'est', k * 3); f.r(0, 0, 12, 3, (u, h) => (h ? 0xc89a60 : u % 5 ? 0x4a3828 : 0xa87a48)); g.r(0, 0, 10, 3, (u, h) => (h ? 0x9a7040 : 0x4a3828)); }
  t.rombo(1.3125, 1.375, 0.375, 0.3125, 9, (x) => (mod(x, 4) < 1 ? 0xa87a48 : 0xdcb27a));
  return t;
}

// ---------- Attività ----------
// Disegnini 9x9 sulle insegne, uno per settore
const ICONE = {
  alimentare: ['....v....', '...vv....', '.rrrvrrr.', 'rwrrrrrrr', 'rwrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '.rrrrrrr.', '..rr.rr..'],
  moda: ['..b...b..', '.bbb.bbb.', 'bbbbbbbbb', 'bb.bbb.bb', '...bbb...', '..bbbbb..', '..bbbbb..', '..bbbbb..', '..bbbbb..'],
  tech: ['ddddddddd', 'dccccwccd', 'dcccwcccd', 'dccwccccd', 'dcccccccd', 'ddddddddd', '...ddd...', '..ddddd..', '.........'],
  casa: ['.ddddd...', 'dddddddd.', 'dddddddd.', '.dd.ooo..', '....oo...', '....oo...', '....oo...', '....oo...', '....oo...'],
  benessere: ['...ppp...', '...ppp...', '.pp.p.pp.', 'ppppyyppp', '.ppyyypp.', '...pyp...', '..pp.pp..', '..pp.pp..', '....v....'],
};
const TAV_ICONE = { r: 0xd84a3a, w: 0xffffff, v: 0x3f8a3c, b: 0x4668b8, d: 0x3c4450, c: 0x58b0d8, o: 0xa8703c, p: 0xe0609a, y: 0xf0c840 };

function insegna(t, x, y, settore, colore) {   // pannello su due pali, in piedi sul tetto
  t.rett(x + 2, y + 13, 2, 7, 0x4a4a52); t.rett(x + 11, y + 13, 2, 7, 0x4a4a52);
  t.rett(x - 1, y - 1, 17, 15, scuro(colore, 0.35)); t.rett(x, y, 15, 13, colore); t.rett(x + 1, y + 1, 13, 11, 0xfdf8ea);
  t.figura(x + 3, y + 2, ICONE[settore], TAV_ICONE);
  for (let j = 0; j < 11; j++) for (let i = 0; i < 13; i++) t.lume(x + 1 + i, y + 1 + j, 0xfff0c0, 0.3);
}
function cartello(t, x, y) {                   // cartellino giallo dei locali liberi
  t.rett(x - 1, y - 6, 2, 9, 0x6a4c18); t.rett(x - 10, y - 17, 20, 12, 0x5a4010); t.rett(x - 9, y - 16, 18, 10, 0xe0b040);
  t.rett(x - 9, y - 16, 18, 1, 0xf8d878); t.rett(x - 6, y - 13, 12, 1, 0x8a6420); t.rett(x - 6, y - 10, 8, 1, 0x8a6420);
}
function cartelloGrande() {
  const t = new Tela(56, 32, 28, 28);
  t.rett(-1, -8, 2, 11, 0x6a4c18); t.rett(-24, -26, 48, 19, 0x5a4010); t.rett(-23, -25, 46, 17, 0xe8b838); t.rett(-23, -25, 46, 1, 0xffe48c); t.rett(-23, -9, 46, 1, 0xb88a20);
  for (let j = 0; j < 17; j++) for (let i = 0; i < 46; i++) t.lume(-23 + i, -25 + j, 0xffd860, 0.35);
  return t;
}
function tenda(f, u0, L, h, c1, c2) {
  const s = f.sud ? -1 : 1;
  for (let r = 0; r < 9; r++) for (let u = u0; u < u0 + L; u++) {
    const k = Math.floor((u - u0) / 4) % 2, q = f.pos(u, h);
    if (r === 8 && (u - u0) % 4 === 3) continue;                         // orlo a smerlo
    const c = k ? c2 : c1, col = r === 0 ? chiaro(c, 0.3) : r > 6 ? scuro(c, 0.22) : scuro(c, f.sud ? 0 : 0.08);
    f.t.p(q.x + s * Math.floor(r * 0.8), q.y + r, col); f.t.p(q.x + s * Math.floor(r * 0.8), q.y + r + 1, col);
  }
}
const MERCI = {
  alimentare: [0xd84a3a, 0xf0a030, 0x6aa848, 0xf0d060], moda: [0xb8487a, 0x4668b8, 0xf0e8dc, 0x3c3c48], tech: [0x3c4450, 0x58b0d8, 0x3c4450, 0xc8d0d8],
  casa: [0xa8703c, 0xc84a38, 0x8a929a, 0xe0b040], benessere: [0xe8a0c0, 0x9ad0b0, 0xf4e8f0, 0xc090d8],
};
function negozio(stato, lato, settore, v) {
  const t = nuovaLotto(), x = 0.125, y = 0.125, w = 1.75, d = 1.75, h = 29, libero = stato === 'libero';
  const c1 = TINTA[stato], c2 = stato === 'mio' ? 0xeaf7f0 : stato === 'concorrente' ? 0xfdeee4 : 0xe4e4e0;
  const muro = libero ? [0xd8ccb8, 0xd2c4b0][v % 2] : [0xf2dfb8, 0xf0cfa8, 0xf4e6d0, 0xe8c49c][v % 4];
  if (stato === 'mio') t.rombo(-0.06, -0.06, 2.12, 2.12, 0, (px, py) => (Math.abs(px + 0.5) / 2 + Math.abs(py + 0.5 - 32) > 30.5 ? 0x5dcaa5 : 0xd2ccbc));
  else t.rombo(0.03, 0.03, 1.94, 1.94, 0, (px, py) => (mod(px + 2 * py, 8) < 1 ? 0xb4ac9c : 0xcac2b0));
  ombra(t, x, y, w, d, 0.2);
  const facce = muri(t, x, y, w, d, h, muro);
  for (const n of ['sud', 'est']) {
    const f = facce[n], om = f.sud ? 0 : 0.24, fronte = n === lato; f.t = t;
    // fascia col colore di chi ci lavora, sotto il cornicione
    f.r(0, h - 7, f.L, 5, scuro(c1, om)); f.r(0, h - 2, f.L, 2, scuro(0xf4ead4, om)); f.r(0, h - 8, f.L, 1, scuro(c1, om + 0.3));
    if (fronte) {
      const vet = (u0, L, seme) => {
        f.r(u0 - 1, 2, L + 2, 15, scuro(libero ? 0x6a6660 : 0x6a4a34, om));
        f.r(u0, 3, L, 13, (a, b) => {
          if (libero) return (a + b) % 17 < 2 ? 0x8c9aa2 : 0x5c6a74;
          if (b < 6) { const m = MERCI[settore], g = Math.floor(a / 3) + seme; return a % 3 === 2 ? 0x7a5a3a : b === 0 ? 0x7a5a3a : b < 3 + (g % 3) ? m[g % 4] : 0xf8e4b0; }
          return (a + b) % 19 < 2 ? 0xffffff : 0xa8dcec;
        });
        if (!libero) f.acceso(u0, 3, L, 13, 0xffdf94, 0.72);
      };
      vet(4, 24, 1); vet(42, 10, 4);
      f.r(31, 0, 9, 17, scuro(libero ? 0x6a6660 : 0x6a4a34, om)); f.r(32, 0, 7, 15, (a, b) => (a === 0 || a === 6 || b < 3 ? scuro(libero ? 0x7a7670 : c1, 0.1) : libero ? 0x4c5862 : 0x8cc4d8)); f.px(37, 7, 0xf8e8a0);
      if (!libero) f.acceso(33, 3, 5, 12, 0xffdf94, 0.72);
      if (libero) f.r(10, 7, 12, 7, (a, b) => (a === 0 || b === 0 || a === 11 || b === 6 ? 0x8a6420 : 0xf0c850));  // cartello in vetrina
      tenda(f, 1, f.L - 2, 21, c1, c2);
    } else {
      for (const u of [8, 26, 44]) { f.r(u - 1, 7, 7, 10, scuro(0xf4ead4, om)); f.r(u, 8, 5, 8, (a, b) => (a === 2 ? scuro(0xf4ead4, om) : b > 4 ? 0x7aa8c0 : scuro(0x4a6a88, om))); if (!libero && u !== 26) f.acceso(u, 8, 5, 8); }
    }
  }
  // tetto a terrazza con parapetto, lucernario e condizionatore
  t.rombo(x, y, w, d, h, chiaro(muro, 0.35)); t.rombo(x + 0.09, y + 0.09, w - 0.18, d - 0.18, h, scuro(muro, 0.36));
  t.rombo(x + 0.15, y + 0.15, w - 0.24, d - 0.24, h, (px, py) => (mod(px + 2 * py, 16) < 1 || mod(px - 2 * py, 16) < 1 ? 0xb3a792 : caso(px, py) > 0.9 ? 0xd9cfbc : 0xc9bda8));
  const lu = iso(1.3, 0.5); // lucernario
  t.poli([{ x: lu.x - 12, y: lu.y - h }, { x: lu.x, y: lu.y - h - 6 }, { x: lu.x + 12, y: lu.y - h }, { x: lu.x, y: lu.y - h + 6 }], (px, py) => (mod(px, 6) < 1 ? 0xeef2f2 : py < lu.y - h - 1 ? 0xb8dce8 : 0x86b8cc));
  const ac = (gx, gy) => {
    for (const n of ['sud', 'est']) faccia(t, gx, gy, 0.3125, 0.25, n, h).r(0, 0, n === 'sud' ? 10 : 8, 6, (u, k) => scuro(k % 2 && u > 0 && u < 8 ? 0x9aa0a4 : 0xd4d8d8, n === 'sud' ? 0 : 0.25));
    t.rombo(gx, gy, 0.3125, 0.25, h + 6, 0xeceeec);
  };
  if (v % 2) ac(0.45, 0.4); else { ac(0.35, 1.0); ac(0.35, 0.55); }
  const c = iso(1, 1);
  if (libero) cartello(t, c.x, c.y - h);
  else { const f = facce[lato], p = f.pos(Math.floor(f.L / 2), h); insegna(t, p.x - 7 + (lato === 'sud' ? 3 : -3), p.y - 21, settore, c1); }
  // vasi ai lati dell'ingresso
  if (!libero) { const q = lato === 'sud' ? [[0.32, 1.93], [1.8, 1.93]] : [[1.93, 1.8], [1.93, 0.32]]; for (const [gx, gy] of q) { const p = iso(gx, gy); t.rett(p.x - 2, p.y - 4, 5, 4, 0xb06a48); t.ellisse(p.x + 0.5, p.y - 6, 3.4, 3, (u, vv) => (u + vv > 0.2 ? 0x2f6232 : 0x55963f)); } }
  return t;
}

function capannone(stato, lato, settore, v) {
  const t = nuovaLotto(), x = 0.125, y = 0.125, w = 1.75, d = 1.75, h = 26, libero = stato === 'libero', c1 = TINTA[stato];
  t.rombo(stato === 'mio' ? -0.06 : 0.03, stato === 'mio' ? -0.06 : 0.03, stato === 'mio' ? 2.12 : 1.94, stato === 'mio' ? 2.12 : 1.94, 0, stato === 'mio' ? 0x5dcaa5 : 0x9a9a92);
  ombra(t, x, y, w, d, 0.2);
  const lam = v % 2 ? 0xc4ccd2 : 0xd0ccc0;
  const { sud, est } = muri(t, x, y, w, d, h, lam, { trama: (u, k, c) => (k < 5 ? mix(c, 0x9a6a50, 0.55) : u % 4 === 0 ? scuro(c, 0.16) : u % 4 === 1 ? chiaro(c, 0.2) : c) });
  // tetto a denti di sega con le vetrate
  const nD = 4, p = w / nD;
  t.rombo(x, y, w, d, h, scuro(lam, 0.2));
  for (let k = 0; k < nD; k++) {
    const x0 = x + k * p, x1 = x0 + p, A = iso(x0, y), B = iso(x0, y + d), C = iso(x1, y + d), D2 = iso(x1, y), z = 9;
    // falda che sale verso est, poi vetrata verticale rivolta a est
    t.poli([{ x: A.x, y: A.y - h }, { x: B.x, y: B.y - h }, { x: C.x, y: C.y - h - z }, { x: D2.x, y: D2.y - h - z }], (px, py) => (mod(px + 2 * py, 10) < 1 ? 0xb6bec4 : 0xdce2e4));
    t.poli([{ x: B.x, y: B.y - h }, { x: C.x, y: C.y - h }, { x: C.x, y: C.y - h - z }], chiaro(lam, 0.1));
    const g = faccia(t, x0, y, p, d, 'est', h); g.r(0, 0, g.L, z, (u, q) => (q === 0 || q === z - 1 ? 0x7c868e : u % 8 === 0 ? 0xaab4ba : q > 5 ? 0x8cb8cc : 0x5c8aa4));
    if (!libero) g.acceso(1, 1, g.L - 2, z - 2, 0xffe2a0, 0.7);
  }
  for (const f of [sud, est]) {
    const om = f.sud ? 0 : 0.24, fronte = (f.sud ? 'sud' : 'est') === lato;
    f.r(0, h - 6, f.L, 5, scuro(c1, om)); f.r(0, h - 7, f.L, 1, scuro(c1, om + 0.3));
    if (fronte) {
      f.r(7, 0, 24, 18, 0x4a4e56); f.r(9, 0, 20, 16, (a, b) => (libero ? (b % 3 ? 0x8a9096 : 0x6c7278) : b > 9 ? (b % 3 ? 0xb8bec2 : 0x8c9298) : b < 5 && a % 7 < 6 ? [0xc89a60, 0xb4844c, 0xd8b078][Math.floor(a / 7)] : 0x2e323a));
      if (!libero) f.acceso(9, 5, 20, 5, LUCE, 0.7);
      for (let k = 0; k < 24; k++) f.px(7 + k, 17, k % 4 < 2 ? 0xf0c840 : 0x2e323a);
      f.r(39, 0, 8, 13, 0x4a4e56); f.r(40, 0, 6, 12, scuro(c1, 0.1)); f.r(41, 7, 4, 3, 0x9cc4d8);
    } else for (let u = 6; u + 9 < f.L; u += 15) { f.r(u, 10, 9, 5, (a) => (a % 4 === 0 ? 0x5c646c : 0x5c8aa4)); if (!libero) f.acceso(u, 10, 9, 5, LUCE, 0.8); }
  }
  const c = iso(0.5, 0.35); // ciminiera
  t.rett(c.x - 3, c.y - h - 24, 3, 22, 0xc87858); t.rett(c.x, c.y - h - 24, 3, 22, 0x8c4c3a); t.rett(c.x - 4, c.y - h - 26, 8, 3, 0x6a3a30); t.rett(c.x - 3, c.y - h - 19, 6, 2, 0xf0e4d0);
  const q = iso(1, 1);
  if (libero) cartello(t, q.x, q.y - h - 6);
  else { const f = lato === 'sud' ? sud : est, s = f.pos(Math.floor(f.L / 2), h); insegna(t, s.x - 7, s.y - 22, settore, c1); }
  return t;
}

// ---------- Lampioni ----------
function lampione() {
  const t = new Tela(20, 40, 8, 36);
  t.ellisse(1, 0, 4, 2, 0x141430, 0.3);
  t.rett(-1, -28, 1, 28, 0x5a6a62); t.rett(0, -28, 1, 28, 0x32403a); t.rett(-2, -3, 4, 3, 0x32403a);
  t.rett(-3, -33, 6, 1, 0x32403a); t.rett(-2, -34, 4, 1, 0x32403a); t.rett(-2, -32, 4, 5, 0xf4ecc8); t.rett(-3, -32, 1, 5, 0x32403a); t.rett(2, -32, 1, 5, 0x32403a);
  for (let j = -32; j < -27; j++) for (let i = -2; i < 2; i++) t.lume(i, j, 0xfff0b0);
  return t;
}
function alone() {  // chiazza di luce sulla strada, a gradini come nella pixel art
  const t = new Tela(108, 54, 54, 27);
  for (const [k, a] of [[1, 0.05], [0.86, 0.06], [0.72, 0.07], [0.58, 0.08], [0.44, 0.09], [0.28, 0.1]]) t.ellisse(0, 0, 53 * k, 26 * k, 0xffc468, a);
  return t;
}

// ---------- Automobili: quattro direzioni (0 = +x, 1 = -x, 2 = +y, 3 = -y) ----------
const AUTO = [0xc8403a, 0x3a68b8, 0xf0f0ec, 0x44484f, 0xe0b040, 0x4f9a5a, 0x9ab4c4, 0xf4f0e4];
function auto(col, dir, furgone) {
  const t = new Tela(36, 34, 18, 20), lungoX = dir < 2, avanti = dir === 0 || dir === 2;
  const L = furgone ? 0.6875 : 0.625, W = 0.3125, c = AUTO[col];
  const w = lungoX ? L : W, d = lungoX ? W : L, x = -w / 2, y = -d / 2;
  t.rombo(x + 0.06, y + 0.02, w + 0.04, d + 0.04, 0, 0x141430, 0.35);
  const scat = (x0, y0, ww, dd, z, h, tr, top) => {
    for (const n of ['sud', 'est']) { const f = faccia(t, x0, y0, ww, dd, n, z); f.r(0, 0, f.L, h, (u, k) => tr(u, k, f, (n === 'sud') === lungoX)); }
    t.rombo(x0, y0, ww, dd, z + h, top);
  };
  const lato = (f) => (f.sud ? chiaro(c, 0.08) : scuro(c, 0.28));
  const corpo = furgone ? 6 : 5;
  scat(x, y, w, d, 2, corpo, (u, k, f, fianco) => {
    if (!fianco) { // muso o coda
      if (k === 0) return 0x3a3c42;
      if (k >= 2 && k <= 3 && (u < 2 || u > f.L - 3)) { const q = f.pos(u, k); t.lume(q.x, q.y, avanti ? 0xfff6c8 : 0xff4030); return avanti ? 0xfff2b0 : 0xd83028; }
      return k === 1 && u > 2 && u < f.L - 3 ? 0xe8e8e4 : lato(f);
    }
    return k === 0 ? scuro(c, 0.45) : k === corpo - 1 ? chiaro(lato(f), 0.18) : u === Math.floor(f.L / 2) ? scuro(lato(f), 0.2) : lato(f);
  }, chiaro(c, 0.2));
  // la pixel accesa va disegnata dopo il colore: si ripassa
  const f0 = faccia(t, x, y, w, d, lungoX ? 'est' : 'sud', 2);
  for (const u of [0, 1, f0.L - 2, f0.L - 1]) for (const k of [2, 3]) f0.acceso(u, k, 1, 1, avanti ? 0xfff6c8 : 0xff4030);
  // abitacolo
  const a = furgone ? 0.0 : avanti ? 0.0625 : 0.1875, lun = furgone ? L : 0.375, st = 0.03125;
  const cx = lungoX ? x + a : x + st, cy = lungoX ? y + st : y + a;
  scat(cx, cy, lungoX ? lun : W - 2 * st, lungoX ? W - 2 * st : lun, 2 + corpo, furgone ? 6 : 5, (u, k, f, fianco) => {
    const vetro = f.sud ? 0x6a94ac : 0x3e5c74;
    if (furgone && fianco) { const davanti = avanti === f.sud ? u > f.L - 8 : u < 7; return davanti && k > 0 && k < 5 ? vetro : lato(f); }
    if (furgone && !avanti) return u === Math.floor(f.L / 2) ? scuro(lato(f), 0.3) : lato(f);
    if (k === (furgone ? 5 : 4)) return lato(f);
    return u === 0 || u === f.L - 1 || (fianco && u === Math.floor(f.L / 2)) ? lato(f) : (u + k) % 7 === 0 ? 0xc8e4ee : vetro;
  }, chiaro(c, 0.32));
  // ruote sul fianco in vista
  const fr = faccia(t, x, y, w, d, lungoX ? 'sud' : 'est');
  for (const u of [3, fr.L - 7]) fr.r(u, 0, 4, 4, (i, k) => ((i === 0 || i === 3) && (k === 0 || k === 3) ? null : (i === 1 || i === 2) && (k === 1 || k === 2) ? 0xa8acb0 : 0x1e1e24));
  return t;
}
// ---------- Persone: di fronte o di spalle, tre fotogrammi di passo ----------
const GENTE = [
  { k: 0x4a3020, p: 0xf0c8a0, m: 0xd85a30, g: 0x3a4a68 }, { k: 0x201a1c, p: 0xd8a478, m: 0x378add, g: 0x4a4038 }, { k: 0xc89048, p: 0xf4d0ac, m: 0x639922, g: 0x2f3440, lungo: 1 },
  { k: 0x3a2418, p: 0xe8b890, m: 0xf0e4c8, g: 0x7a3a4a, lungo: 1, gonna: 1 }, { k: 0x8c8c90, p: 0xf0c8a8, m: 0x5a5a68, g: 0x3a3a44 }, { k: 0x5a2c1c, p: 0xf4d0b0, m: 0xd4537e, g: 0xd4537e, lungo: 1, gonna: 1 },
  { k: 0x1c1618, p: 0x8a5a3c, m: 0xe0b040, g: 0x3a5080 }, { k: 0x2a2020, p: 0xc08a60, m: 0x7f77dd, g: 0x2c2c38, lungo: 1 },
];
function persona(i, spalle, passo) {
  const t = new Tela(12, 18, 6, 16), G = GENTE[i], b = passo ? 1 : 0;  // piccolo sobbalzo mentre cammina
  t.ellisse(1, 0, 4, 1.8, 0x141430, 0.32);
  const scarpa = 0x2a2226;
  if (passo === 0) { t.rett(-2, -4, 2, 4, G.g); t.rett(0, -4, 2, 4, scuro(G.g, 0.25)); t.rett(-2, -1, 2, 1, scarpa); t.rett(0, -1, 2, 1, scarpa); }
  else { const s = passo === 1 ? -1 : 1; t.rett(-1 + s, -5, 2, 4, G.g); t.rett(-1 - s, -5, 2, 5, scuro(G.g, 0.25)); t.rett(-1 + s, -2, 2, 1, scarpa); t.rett(-1 - s, -1, 2, 1, scarpa); }
  const y = -10 - b;
  t.rett(-2, y, 4, 6, G.m); t.rett(1, y, 1, 6, scuro(G.m, 0.22)); t.rett(-2, y, 3, 1, chiaro(G.m, 0.25));
  if (G.gonna) { t.rett(-3, y + 4, 6, 3, G.g); t.rett(1, y + 4, 2, 3, scuro(G.g, 0.22)); }
  const br = passo === 1 ? 1 : passo === 2 ? -1 : 0;
  t.rett(-3, y + 1, 1, 4 + br, G.m); t.rett(2, y + 1, 1, 4 - br, scuro(G.m, 0.3)); t.p(-3, y + 5 + br, G.p); t.p(2, y + 5 - br, scuro(G.p, 0.2));
  t.rett(-2, y - 5, 4, 5, G.p); t.rett(1, y - 5, 1, 5, scuro(G.p, 0.16)); t.rett(-2, y - 6, 4, 2, G.k);
  if (spalle) t.rett(-2, y - 6, 4, G.lungo ? 6 : 4, G.k); else { t.p(-1, y - 3, 0x2a1c18); t.p(1, y - 3, 0x2a1c18); t.p(-2, y - 4, G.k); if (G.lungo) { t.rett(-3, y - 5, 1, 5, G.k); t.rett(2, y - 5, 1, 5, G.k); } }
  return t;
}

// ---------- Dalle tele alle immagini di Phaser ----------
// I pixel vengono raddoppiati e poi sfumati dalla scheda grafica: restano netti a ogni livello di zoom.
const SCALA = 2;
function inCanvas(t, dati) {
  const c = document.createElement('canvas'); c.width = t.w; c.height = t.h;
  const id = new ImageData(new Uint8ClampedArray(dati), t.w, t.h); c.getContext('2d').putImageData(id, 0, 0);
  return c;
}
// Ritaglio al solo contenuto: meno pixel vuoti da disegnare a ogni fotogramma
function ritaglia(t, dati) {
  let x0 = t.w, y0 = t.h, x1 = 0, y1 = 0;
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (dati[(y * t.w + x) * 4 + 3]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(t.w, x1 + 2); y1 = Math.min(t.h, y1 + 2);
  const w = x1 - x0, h = y1 - y0, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) d.set(dati.subarray(((y + y0) * t.w + x0) * 4, ((y + y0) * t.w + x1) * 4), y * w * 4);
  return { w, h, pix: d, ox: (t.ox - x0) / w, oy: (t.oy - y0) / h };
}
function registra(scena, nome, t, dati) {
  if (scena.textures.exists(nome)) scena.textures.remove(nome);
  const tex = scena.textures.createCanvas(nome, t.w * SCALA, t.h * SCALA), g = tex.getContext();
  g.imageSmoothingEnabled = false; g.drawImage(inCanvas(t, dati), 0, 0, t.w * SCALA, t.h * SCALA);
  tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
}
// Crea (una volta sola) la figura e la sua versione con le sole luci; restituisce nome e punto d'appoggio
const fatte = {};
function figura(scena, nome, crea) {
  if (!fatte[nome]) {
    const t = crea();
    const a = ritaglia(t, t.pix), b = t.accesa ? ritaglia(t, t.luci) : null;
    registra(scena, nome, a, a.pix);
    if (b) registra(scena, nome + '.luci', b, b.pix);
    fatte[nome] = { nome, ox: a.ox, oy: a.oy, luci: b && { nome: nome + '.luci', ox: b.ox, oy: b.oy } };
  }
  return fatte[nome];
}
// Foglio unico per persone e automobili, così la scheda grafica le disegna tutte insieme
function foglio(scena, nome, voci) {
  let x = 0, y = 0, riga = 0; const L = 512, posti = [];
  for (const [k, t] of voci) { if (x + t.w + 2 > L) { x = 0; y += riga + 2; riga = 0; } posti.push([k, t, x, y]); x += t.w + 2; riga = Math.max(riga, t.h); }
  const alto = y + riga;
  for (const [n, campo] of [[nome, 'pix'], [nome + '.luci', 'luci']]) {
    if (scena.textures.exists(n)) scena.textures.remove(n);
    const tex = scena.textures.createCanvas(n, L * SCALA, alto * SCALA), g = tex.getContext(); g.imageSmoothingEnabled = false;
    for (const [k, t, px, py] of posti) { g.drawImage(inCanvas(t, t[campo]), px * SCALA, py * SCALA, t.w * SCALA, t.h * SCALA); tex.add(k, 0, px * SCALA, py * SCALA, t.w * SCALA, t.h * SCALA); }
    tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
}

DZ.Sprite = {
  SCALA, nCase: CASE.length, nGente: GENTE.length, nAuto: AUTO.length,
  suolo: (s, sx, sy, isolato, terra) => figura(s, `suolo.${+sx}${+sy}${+isolato}${terra}`, () => telaSuolo(sx, sy, isolato, terra)),
  casa: (s, i) => figura(s, 'casa.' + i, () => casa(i)),
  parco: (s, v) => figura(s, 'parco.' + v, () => parco(v)),
  piazza: (s, slot) => figura(s, 'piazza.' + slot, () => piazza(slot)),
  stazione: (s, slot) => figura(s, 'stazione.' + slot, () => stazione(slot)),
  deposito: (s, v) => figura(s, 'deposito.' + v, () => deposito(v)),
  negozio: (s, stato, lato, settore, v) => figura(s, ['negozio', stato, lato, stato === 'libero' ? '' : settore, v].join('.'), () => negozio(stato, lato, settore, v)),
  capannone: (s, stato, lato, settore, v) => figura(s, ['capannone', stato, lato, stato === 'libero' ? '' : settore, v % 2].join('.'), () => capannone(stato, lato, settore, v)),
  cartelloGrande: (s) => figura(s, 'cartelloGrande', cartelloGrande),
  lampione: (s) => figura(s, 'lampione', lampione),
  alone: (s) => figura(s, 'alone', alone),
  agenti: (s) => {
    const voci = [];
    for (let i = 0; i < GENTE.length; i++) for (let b = 0; b < 2; b++) for (let p = 0; p < 3; p++) voci.push([`p${i}.${b}.${p}`, persona(i, b === 1, p)]);
    for (let i = 0; i < AUTO.length; i++) for (let d = 0; d < 4; d++) voci.push([`a${i}.${d}`, auto(i, d, i >= 6)]);
    foglio(s, 'agenti', voci);
  },
};
})();
