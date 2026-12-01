// GPverse — DaZero · mappa della città (Phaser 3), vista isometrica in pixel art
'use strict';

(function () {
const LARGH = 46, ALT = 36;           // griglia della città in tile
const TW = 32, TH = 16;               // mezzo rombo: un tile è largo 64 e alto 32 px
const MAPPA = { scena: null, S: null, lotti: {}, etichette: {}, evidenza: false };

// Da coordinate di griglia (tile) a coordinate isometriche dello schermo, e ritorno
const iso = (x, y) => ({ x: (x - y) * TW, y: (x + y) * TH });
const daIso = (sx, sy) => ({ x: (sy / TH + sx / TW) / 2, y: (sy / TH - sx / TW) / 2 });

const COL = {
  erba: 0x6fa556, erbaScura: 0x5b8f45, strada: 0x4a4a52, striscia: 0xd8d8c8, marciapiede: 0xbdb7a8, bordo: 0x8f8a7e,
  tetto: [0xb5533c, 0xc86f4a, 0x9a4a3a, 0xd08850], muro: [0xf0e2c8, 0xe8d0b0, 0xf2dcc0, 0xe0d4bc],
  albero: 0x3f7a34, alberoChiaro: 0x5a9a48, tronco: 0x6a4a2a,
  mio: 0x1d9e75, mioChiaro: 0x5dcaa5, rivale: 0xd85a30, libero: 0xe0b040,
};
const scuro = (c, p) => Phaser.Display.Color.ValueToColor(c).darken(p).color;
const chiaro = (c, p) => Phaser.Display.Color.ValueToColor(c).lighten(p).color;

// ---------- Primitive di disegno isometrico ----------
function poligono(g, colore, punti, alfa) {
  g.fillStyle(colore, alfa === undefined ? 1 : alfa);
  g.fillPoints(punti.map(p => new Phaser.Geom.Point(p.x, p.y)), true);
}
function rombo(g, colore, x, y, w, d, alza, alfa) {
  const a = alza || 0;
  poligono(g, colore, [iso(x, y), iso(x + w, y), iso(x + w, y + d), iso(x, y + d)].map(p => ({ x: p.x, y: p.y - a })), alfa);
}
// Parallelepipedo: base in tile (x, y, w, d), altezza h in pixel
function scatola(g, x, y, w, d, h, cTop, cSin, cDes) {
  const A = iso(x, y + d), B = iso(x + w, y + d), C = iso(x + w, y);
  poligono(g, cSin, [A, B, { x: B.x, y: B.y - h }, { x: A.x, y: A.y - h }]);   // facciata verso sud-ovest
  poligono(g, cDes, [B, C, { x: C.x, y: C.y - h }, { x: B.x, y: B.y - h }]);   // facciata verso sud-est
  rombo(g, cTop, x, y, w, d, h);
}
// Tetto a padiglione in coppi
function tettoPadiglione(g, x, y, w, d, h, alto, colore) {
  const P = (px, py) => { const p = iso(px, py); return { x: p.x, y: p.y - h }; };
  const c = iso(x + w / 2, y + d / 2), cima = { x: c.x, y: c.y - h - alto };
  const N = P(x, y), E = P(x + w, y), S = P(x + w, y + d), O = P(x, y + d);
  poligono(g, chiaro(colore, 8), [N, E, cima]);
  poligono(g, chiaro(colore, 4), [O, N, cima]);
  poligono(g, colore, [O, S, cima]);
  poligono(g, scuro(colore, 14), [S, E, cima]);
}
function albero(g, x, y, r) {
  const p = iso(x, y), raggio = r || 9;
  g.fillStyle(0x000000, 0.2); g.fillEllipse(p.x + 4, p.y + 2, raggio * 2, raggio);
  g.fillStyle(COL.tronco); g.fillRect(p.x - 2, p.y - 8, 4, 8);
  g.fillStyle(COL.albero); g.fillCircle(p.x, p.y - 8 - raggio * 0.7, raggio);
  g.fillStyle(COL.alberoChiaro); g.fillCircle(p.x - raggio * 0.3, p.y - 10 - raggio, raggio * 0.5);
}
// Punto su una facciata: lato 'sud' (y+d) o 'est' (x+w), t da 0 a 1 lungo la facciata, hh altezza
function suFacciata(x, y, w, d, lato, t, hh) {
  const p = lato === 'sud' ? iso(x + w * t, y + d) : iso(x + w, y + d * (1 - t));
  return { x: p.x, y: p.y - hh };
}
function tenda(g, x, y, w, d, h, lato, c1, c2) {
  const n = 8, sp = lato === 'sud' ? { x: -5, y: 9 } : { x: 5, y: 9 };
  for (let i = 0; i < n; i++) {
    const a = suFacciata(x, y, w, d, lato, i / n, h), b = suFacciata(x, y, w, d, lato, (i + 1) / n, h);
    poligono(g, i % 2 ? c2 : c1, [a, b, { x: b.x + sp.x, y: b.y + sp.y }, { x: a.x + sp.x, y: a.y + sp.y }]);
  }
}
function vetrina(g, x, y, w, d, lato, vetro) {
  const f = (t, hh) => suFacciata(x, y, w, d, lato, t, hh);
  poligono(g, vetro, [f(0.1, 3), f(0.62, 3), f(0.62, 15), f(0.1, 15)]);
  poligono(g, 0xffffff, [f(0.14, 12), f(0.3, 12), f(0.3, 14), f(0.14, 14)], 0.35);
  poligono(g, 0x3a2a1a, [f(0.7, 0), f(0.88, 0), f(0.88, 15), f(0.7, 15)]);
}

class ScenaMappa extends Phaser.Scene {
  constructor() { super('mappa'); }

  create() {
    MAPPA.scena = this;
    this.cameras.main.setBackgroundColor('#4f7f3c');
    this.disegnaBase();
    this.gEvid = this.add.graphics().setDepth(4);
    this.creaTexture();
    this.creaAgenti();
    this.impostaCamera();
    this.tempoEvid = 0;
    if (MAPPA.S) this.ridisegnaTutto();
    window.dispatchEvent(new Event('dz-mappa-pronta'));
  }

  creaTexture() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0x2a2a2a); g.fillRect(1, 0, 4, 4); g.fillStyle(0xffffff); g.fillRect(0, 4, 6, 7);
    g.generateTexture('omino', 6, 11);
    // Auto isometrica: 'autoX' viaggia lungo l'asse x (diagonale verso destra in basso), 'autoY' lungo l'asse y
    const auto = (nome, lungoX) => {
      g.clear();
      const o = { x: 13, y: 10 };
      const P = (u, v, h) => { const a = lungoX ? { x: u, y: v } : { x: v, y: u }; return { x: o.x + (a.x - a.y) * 1.6, y: o.y + (a.x + a.y) * 0.8 - h }; };
      const box = (u0, v0, u1, v1, h, ct, cs, cd) => {
        const A = P(u0, v1, 0), B = P(u1, v1, 0), C = P(u1, v0, 0);
        const lati = lungoX ? [[A, B, cs], [B, C, cd]] : [[P(u1, v0, 0), P(u1, v1, 0), cs], [P(u0, v1, 0), P(u1, v1, 0), cd]];
        for (const [p, q, c] of lati) poligono(g, c, [p, q, { x: q.x, y: q.y - h }, { x: p.x, y: p.y - h }]);
        poligono(g, ct, [P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)]);
      };
      box(-4, -2, 4, 2, 4, 0xffffff, 0xd0d0d0, 0xa8a8a8);
      box(-2.2, -1.8, 1.8, 1.8, 7, 0xe8e8e8, 0x8ab0cc, 0x6a90ac);
      g.generateTexture(nome, 26, 20);
    };
    auto('autoX', true); auto('autoY', false);
    g.destroy();
  }

  disegnaBase() {
    const g = this.add.graphics().setDepth(0);
    rombo(g, COL.erbaScura, -3, -3, LARGH + 6, ALT + 6);
    rombo(g, COL.strada, 0, 0, LARGH, ALT);
    // isolati: cordolo, marciapiede, prato
    for (let by = 0; by < 7; by++) for (let bx = 0; bx < 9; bx++) {
      const x = 1 + bx * 5, y = 1 + by * 5;
      rombo(g, COL.bordo, x - 0.18, y - 0.18, 4.36, 4.36);
      rombo(g, COL.marciapiede, x - 0.15, y - 0.15, 4.3, 4.3, 1);
      rombo(g, COL.erba, x + 0.08, y + 0.08, 3.84, 3.84, 1);
    }
    // mezzeria tratteggiata
    for (let i = 0; i <= 9; i++) for (let k = 0; k < 7; k++) for (let s = 0; s < 4; s++) rombo(g, COL.striscia, i * 5 + 0.47, k * 5 + 1.25 + s, 0.06, 0.5);
    for (let j = 0; j <= 7; j++) for (let k = 0; k < 9; k++) for (let s = 0; s < 4; s++) rombo(g, COL.striscia, k * 5 + 1.25 + s, j * 5 + 0.47, 0.5, 0.06);
    // strisce pedonali
    for (let i = 0; i <= 9; i++) for (let j = 0; j <= 7; j++) for (let s = 0; s < 4; s++) {
      if (j * 5 + 1 < ALT) rombo(g, 0xeeeeee, i * 5 + 0.1 + s * 0.22, j * 5 + 1.05, 0.12, 0.3);
      if (i * 5 + 1 < LARGH) rombo(g, 0xeeeeee, i * 5 + 1.05, j * 5 + 0.1 + s * 0.22, 0.3, 0.12);
    }
    // nomi dei quartieri scritti sull'asfalto
    const pos = { centro: [3, 2], stazione: [6, 2], borgo: [2, 0], portasud: [2, 5], sanrocco: [0, 2], fornaci: [7, 0] };
    for (const q in pos) {
      const p = iso(pos[q][0] * 5 + 3, pos[q][1] * 5 + 0.5);
      this.add.text(p.x, p.y, DZ.QUARTIERI[q].nome.toUpperCase(), {
        fontFamily: 'monospace', fontSize: '12px', fontStyle: 'bold', color: '#f4f0e0', resolution: 2,
      }).setOrigin(0.5).setRotation(Math.atan2(TH, TW)).setDepth(1).setAlpha(0.75);
    }
  }

  ridisegnaTutto() {
    for (const k in MAPPA.lotti) MAPPA.lotti[k].destroy();
    for (const k in MAPPA.etichette) MAPPA.etichette[k].destroy();
    MAPPA.lotti = {}; MAPPA.etichette = {};
    for (const l of MAPPA.S.lotti) this.disegnaLotto(l);
  }

  // Ogni lotto (2x2 tile) è un oggetto con profondità data dalla sua posizione, così auto e passanti gli passano davanti o dietro
  disegnaLotto(l) {
    if (MAPPA.lotti[l.id]) MAPPA.lotti[l.id].destroy();
    if (MAPPA.etichette[l.id]) { MAPPA.etichette[l.id].destroy(); delete MAPPA.etichette[l.id]; }
    const g = this.add.graphics().setDepth(10 + l.tx + l.ty + 2);
    MAPPA.lotti[l.id] = g;
    const x = l.tx + 0.12, y = l.ty + 0.12, w = 1.76, d = 1.76, v = l.variante;

    if (l.tipo === 'casa') {
      const h = 16 + (v % 2) * 12;
      rombo(g, 0x000000, x + 0.2, y + 0.2, w - 0.2, d - 0.2, 0, 0.18);
      scatola(g, x + 0.1, y + 0.1, w - 0.3, d - 0.3, h, COL.muro[v], scuro(COL.muro[v], 8), scuro(COL.muro[v], 20));
      for (let piano = 0; piano < (v % 2) + 1; piano++) for (let i = 0; i < 3; i++) {
        const a = suFacciata(x + 0.1, y + 0.1, w - 0.3, d - 0.3, 'sud', 0.15 + i * 0.3, 6 + piano * 12);
        const b = suFacciata(x + 0.1, y + 0.1, w - 0.3, d - 0.3, 'est', 0.15 + i * 0.3, 6 + piano * 12);
        g.fillStyle(0x4a6a8a); g.fillRect(a.x, a.y - 6, 4, 6); g.fillRect(b.x, b.y - 6, 4, 6);
        g.fillStyle(0x6a8a4a); g.fillRect(a.x - 1, a.y - 7, 6, 1);
      }
      tettoPadiglione(g, x + 0.05, y + 0.05, w - 0.2, d - 0.2, h, 14, COL.tetto[v]);
    } else if (l.tipo === 'parco') {
      rombo(g, COL.erba, l.tx, l.ty, 2, 2, 1);
      rombo(g, 0xcdb98a, l.tx + 0.9, l.ty, 0.2, 2, 1); rombo(g, 0xcdb98a, l.tx, l.ty + 0.9, 2, 0.2, 1);
      albero(g, l.tx + 0.5, l.ty + 0.5); albero(g, l.tx + 1.5, l.ty + 0.5); albero(g, l.tx + 0.5, l.ty + 1.5, 10); albero(g, l.tx + 1.5, l.ty + 1.5);
    } else if (l.tipo === 'piazza') {
      rombo(g, 0xd8c8a0, l.tx - 0.1, l.ty - 0.1, 2.2, 2.2, 1);
      g.lineStyle(1, 0xc0ae86);
      for (let i = 0; i <= 4; i++) {
        const a = iso(l.tx + i / 2, l.ty), b = iso(l.tx + i / 2, l.ty + 2), c = iso(l.tx, l.ty + i / 2), e = iso(l.tx + 2, l.ty + i / 2);
        g.lineBetween(a.x, a.y - 1, b.x, b.y - 1); g.lineBetween(c.x, c.y - 1, e.x, e.y - 1);
      }
      if (l.slot === 3) { // fontana al centro della piazza
        const p = iso(l.tx, l.ty);
        g.fillStyle(0x9a9a9a); g.fillEllipse(p.x, p.y + 2, 64, 32);
        g.fillStyle(0xbfbfbf); g.fillEllipse(p.x, p.y - 2, 60, 30);
        g.fillStyle(0x4a90c8); g.fillEllipse(p.x, p.y - 2, 50, 24);
        g.fillStyle(0xbfbfbf); g.fillRect(p.x - 3, p.y - 20, 6, 18);
        g.fillStyle(0x9ad0f0); g.fillCircle(p.x, p.y - 22, 4);
      }
      if (l.slot === 0) albero(g, l.tx + 0.4, l.ty + 0.4);
    } else if (l.tipo === 'stazione') {
      rombo(g, 0x8a8a90, l.tx - 0.1, l.ty - 0.1, 2.2, 2.2, 1);
      if (l.slot < 2) {
        scatola(g, x, y + 0.2, w, d - 0.4, 26, 0xa04838, 0xe8d8c0, 0xd0c0a8);
        for (let i = 0; i < 4; i++) { const a = suFacciata(x, y + 0.2, w, d - 0.4, 'sud', 0.1 + i * 0.22, 8); g.fillStyle(0x5a7a9a); g.fillRect(a.x, a.y - 10, 6, 10); }
        if (l.slot === 0) { const p = iso(x + w / 2, y + d / 2); this.etichetta(l, p.x, p.y - 44, 'STAZIONE', '#5a2a20'); }
      } else {
        rombo(g, 0x5a5a60, x, y + 0.5, w, 0.15, 2); rombo(g, 0x5a5a60, x, y + 1.2, w, 0.15, 2);
        scatola(g, x + 0.2, y + 0.75, w - 0.4, 0.3, 6, 0xc0c0c0, 0xa0a0a0, 0x909090);
      }
    } else if (l.tipo === 'deposito') {
      rombo(g, 0x8c8c84, l.tx + 0.05, l.ty + 0.05, 1.9, 1.9, 1);
      const cc = [0x3a6a9a, 0xa04838, 0x4a8a4a, 0xc89038];
      for (let i = 0; i < 3; i++) { const c = cc[(i + v) % 4]; scatola(g, x + 0.15, y + 0.15 + i * 0.55, 1.4, 0.45, i === 1 ? 24 : 12, chiaro(c, 6), c, scuro(c, 15)); }
    } else if (l.tipo === 'capannone' || l.tipo === 'negozio') {
      this.disegnaAttivita(g, l, x, y, w, d);
    }
  }

  disegnaAttivita(g, l, x, y, w, d) {
    const S = MAPPA.S;
    let c1 = 0x8a8a8a, c2 = 0xd8d8d8;
    if (l.stato === 'mio') { c1 = COL.mio; c2 = 0xe8f5ee; }
    else if (l.stato === 'concorrente') { c1 = COL.rivale; c2 = 0xfbe8de; }
    const lato = l.slot === 1 ? 'est' : 'sud';
    if (l.stato === 'mio') rombo(g, COL.mioChiaro, l.tx - 0.05, l.ty - 0.05, 2.1, 2.1, 1, 0.9);
    rombo(g, 0x000000, x + 0.2, y + 0.2, w, d, 0, 0.2);
    let h;
    if (l.tipo === 'capannone') {
      h = 28;
      scatola(g, x, y, w, d, h, 0xc8ccd0, 0xa8acb0, 0x90949a);
      g.lineStyle(1, 0x9aa0a6);
      for (let i = 1; i < 6; i++) { const a = iso(x + w * i / 6, y), b = iso(x + w * i / 6, y + d); g.lineBetween(a.x, a.y - h, b.x, b.y - h); }
      const f = (t, hh) => suFacciata(x, y, w, d, lato, t, hh);
      poligono(g, 0x6a6e74, [f(0.15, 0), f(0.55, 0), f(0.55, 17), f(0.15, 17)]);
      poligono(g, c1, [f(0, h - 5), f(1, h - 5), f(1, h), f(0, h)]);
    } else {
      h = 24;
      scatola(g, x, y, w, d, h, 0xd6cbb4, 0xf0e4cc, 0xd8ccb4);
      rombo(g, 0xc4b89e, x + 0.15, y + 0.15, w - 0.3, d - 0.3, h);
      const p = iso(x + 0.55, y + 0.55); g.fillStyle(0x9a9a9a); g.fillRect(p.x - 5, p.y - h - 7, 10, 7);
      vetrina(g, x, y, w, d, lato, l.stato === 'libero' ? 0x6a7a84 : 0x8ac8e8);
      tenda(g, x, y, w, d, 19, lato, c1, c2);
    }
    const cima = iso(x + w / 2, y + d / 2);
    if (l.stato === 'libero') {
      // cartello grande con scritta solo mentre cerchi una sede, altrimenti un cartellino giallo
      const yy = cima.y - h - 4;
      const grande = MAPPA.evidenza && l.tipo === DZ.E.att(S.azienda.chiave).lotto;
      g.fillStyle(0x5a4010); g.fillRect(cima.x - 1, yy - 4, 2, 8);
      if (grande) {
        g.fillRect(cima.x - 22, yy - 20, 44, 17);
        g.fillStyle(COL.libero); g.fillRect(cima.x - 21, yy - 19, 42, 15);
        this.etichetta(l, cima.x, yy - 12, 'LIBERO', null, '#3a2a08', true);
      } else {
        g.fillRect(cima.x - 9, yy - 13, 18, 10);
        g.fillStyle(COL.libero); g.fillRect(cima.x - 8, yy - 12, 16, 8);
      }
    } else if (l.stato === 'mio') {
      this.etichetta(l, cima.x, cima.y - h - 18, S.azienda.nome, '#0f6e56');
    } else if (l.stato === 'concorrente') {
      const c = S.concorrenti.find(c => c.id === l.occupante);
      if (c && c.chiave === S.azienda.chiave) this.etichetta(l, cima.x, cima.y - h - 14, c.nome, '#993c1d');
    }
  }

  etichetta(l, x, y, testo, sfondo, colore, cartello) {
    if (MAPPA.etichette[l.id]) MAPPA.etichette[l.id].destroy();
    const t = this.add.text(x, y, testo.length > 18 ? testo.slice(0, 17) + '…' : testo, {
      fontFamily: 'monospace', fontSize: cartello ? '10px' : '9px', fontStyle: cartello ? 'bold' : 'normal',
      color: colore || '#ffffff', backgroundColor: sfondo || null, padding: sfondo ? { x: 3, y: 1 } : undefined, resolution: 3,
    }).setOrigin(0.5).setDepth(cartello ? 10 + l.tx + l.ty + 2.1 : 3000);
    MAPPA.etichette[l.id] = t;
  }

  // ---------- Passanti e auto ----------
  creaAgenti() {
    this.agenti = [];
    const colori = [0xd85a30, 0x378add, 0x639922, 0xba7517, 0x7f77dd, 0xd4537e, 0x444441, 0xe8e0c0];
    for (let i = 0; i < 70; i++) {
      const s = this.add.image(0, 0, 'omino').setOrigin(0.5, 1).setTint(colori[i % colori.length]);
      const a = { s, auto: false, v: 0.45 + Math.random() * 0.25, lato: Math.random() < 0.5 ? -0.4 : 0.4 };
      this.piazza(a); this.agenti.push(a);
    }
    const coloriAuto = [0xc83a3a, 0x3a6ac8, 0xf0f0f0, 0x3a3a3a, 0xe0b040, 0x4a8a4a];
    for (let i = 0; i < 18; i++) {
      const s = this.add.image(0, 0, 'autoX').setOrigin(0.5, 0.7).setTint(coloriAuto[i % coloriAuto.length]);
      const a = { s, auto: true, v: 1.5 + Math.random() * 0.8, lato: 0.22 };
      this.piazza(a); this.agenti.push(a);
    }
  }
  piazza(a) { a.i = Math.floor(Math.random() * 10); a.j = Math.floor(Math.random() * 8); this.prossimo(a); a.p = Math.random(); }
  prossimo(a) {
    const mosse = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => a.i + di >= 0 && a.i + di <= 9 && a.j + dj >= 0 && a.j + dj <= 7);
    let m = mosse[Math.floor(Math.random() * mosse.length)];
    if (a.d && Math.random() < 0.6 && mosse.some(x => x[0] === a.d[0] && x[1] === a.d[1])) m = a.d;
    a.d = m; a.ti = a.i + m[0]; a.tj = a.j + m[1]; a.p = 0;
    if (a.auto) a.s.setTexture(m[0] !== 0 ? 'autoX' : 'autoY');
  }
  muoviAgenti(dt) {
    for (const a of this.agenti) {
      a.p += dt * a.v / 5;
      if (a.p >= 1) { a.i = a.ti; a.j = a.tj; this.prossimo(a); }
      let gx = (a.i + (a.ti - a.i) * a.p) * 5 + 0.5, gy = (a.j + (a.tj - a.j) * a.p) * 5 + 0.5;
      // auto sulla corsia di destra, pedoni sui marciapiedi ai due lati
      if (a.d[0] !== 0) gy += a.auto ? a.lato * Math.sign(a.d[0]) : a.lato;
      else gx -= a.auto ? a.lato * Math.sign(a.d[1]) : a.lato;
      const p = iso(gx, gy);
      a.s.setPosition(p.x, p.y).setDepth(10 + gx + gy);
    }
  }

  // ---------- Camera e tocchi ----------
  limiti() { const a = iso(0, ALT), b = iso(LARGH, 0), c = iso(LARGH, ALT); return { x0: a.x - 160, x1: b.x + 160, y0: -260, y1: c.y + 300 }; }
  impostaCamera() {
    const cam = this.cameras.main, L = this.limiti();
    cam.setBounds(L.x0, L.y0, L.x1 - L.x0, L.y1 - L.y0);
    cam.setZoom(this.zoomIniziale());
    const c = iso(LARGH / 2, ALT / 2); cam.centerOn(c.x, c.y);
    this.input.addPointer(1);
    let inizio = null, distanza = 0, mosso = 0;
    this.input.on('pointerdown', (p) => {
      inizio = { x: p.x, y: p.y }; mosso = 0;
      const ps = this.input.manager.pointers.filter(x => x.isDown);
      if (ps.length === 2) distanza = Phaser.Math.Distance.Between(ps[0].x, ps[0].y, ps[1].x, ps[1].y);
    });
    this.input.on('pointermove', (p) => {
      if (!p.isDown) return;
      const ps = this.input.manager.pointers.filter(x => x.isDown);
      if (ps.length === 2) {
        const d = Phaser.Math.Distance.Between(ps[0].x, ps[0].y, ps[1].x, ps[1].y);
        if (distanza) cam.setZoom(Phaser.Math.Clamp(cam.zoom * d / distanza, this.zoomMin(), 3));
        distanza = d; mosso = 99; return;
      }
      const dx = p.x - p.prevPosition.x, dy = p.y - p.prevPosition.y;
      mosso += Math.abs(dx) + Math.abs(dy);
      cam.scrollX -= dx / cam.zoom; cam.scrollY -= dy / cam.zoom;
    });
    this.input.on('pointerup', (p) => {
      distanza = 0;
      if (mosso < 10 && inizio && MAPPA.S) {
        const w = cam.getWorldPoint(p.x, p.y);
        // gli edifici sono alti: si cerca il lotto un po' più in basso del tocco (la base), poi nel punto esatto
        let l = null;
        for (const sp of [18, 8, 0, 30]) {
          const t = daIso(w.x, w.y + sp);
          l = MAPPA.S.lotti.find(l => t.x >= l.tx && t.x < l.tx + 2 && t.y >= l.ty && t.y < l.ty + 2);
          if (l) break;
        }
        if (l) window.dispatchEvent(new CustomEvent('dz-lotto', { detail: l.id }));
      }
      inizio = null;
    });
    this.input.on('wheel', (p, o, dx, dy) => cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.9 : 1.1), this.zoomMin(), 3)));
    this.scale.on('resize', () => cam.setZoom(Math.max(cam.zoom, this.zoomMin())));
  }
  zoomMin() { const L = this.limiti(); return Math.max(this.scale.width / (L.x1 - L.x0), this.scale.height / (L.y1 - L.y0)); }
  zoomIniziale() { return Math.max(this.zoomMin(), Math.min(1.3, this.scale.width / 520)); }

  update(tempo, delta) {
    const dt = Math.min(delta, 100) / 1000;
    const vel = MAPPA.S && !MAPPA.S.fallito ? MAPPA.S.velocita : 0;
    this.muoviAgenti(dt * (vel ? 0.6 + vel * 0.4 : 0));
    if (DZ.Motore) DZ.Motore.frame(delta);
    // locali liberi lampeggianti quando cerchi una sede
    this.gEvid.clear();
    if (MAPPA.evidenza && MAPPA.S) {
      this.tempoEvid += dt;
      const alfa = 0.5 + 0.4 * Math.sin(this.tempoEvid * 5);
      const tipo = DZ.E.att(MAPPA.S.azienda.chiave).lotto;
      this.gEvid.lineStyle(3, 0xffe070, alfa);
      for (const l of MAPPA.S.lotti) if (l.stato === 'libero' && l.tipo === tipo) {
        const pts = [iso(l.tx, l.ty), iso(l.tx + 2, l.ty), iso(l.tx + 2, l.ty + 2), iso(l.tx, l.ty + 2)];
        this.gEvid.strokePoints(pts.map(p => new Phaser.Geom.Point(p.x, p.y)), true);
      }
    }
  }

  vendita(lottoId, testo) {
    const l = MAPPA.S.lotti[lottoId], c = iso(l.tx + 1, l.ty + 1);
    const x = c.x + (Math.random() * 24 - 12), y = c.y - 40;
    const t = this.add.text(x, y, testo, { fontFamily: 'monospace', fontSize: '11px', color: '#b8ffd8', stroke: '#0a3a2a', strokeThickness: 3, resolution: 2 })
      .setOrigin(0.5).setDepth(3100);
    this.tweens.add({ targets: t, y: y - 28, alpha: 0, duration: 1400, onComplete: () => t.destroy() });
  }
}

DZ.Mappa = {
  avvia() {
    if (MAPPA.gioco) return;
    MAPPA.gioco = new Phaser.Game({
      type: Phaser.AUTO, parent: 'gioco', pixelArt: true, backgroundColor: '#4f7f3c',
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      scene: [ScenaMappa], input: { activePointers: 3 },
    });
  },
  imposta(S) { MAPPA.S = S; if (MAPPA.scena) MAPPA.scena.ridisegnaTutto(); },
  lotto(id) { if (MAPPA.scena && MAPPA.S) MAPPA.scena.disegnaLotto(MAPPA.S.lotti[id]); },
  tutto() { if (MAPPA.scena && MAPPA.S) MAPPA.scena.ridisegnaTutto(); },
  vendita(lottoId, testo) { if (MAPPA.scena) MAPPA.scena.vendita(lottoId, testo); },
  evidenzia(v) { if (MAPPA.evidenza !== v) { MAPPA.evidenza = v; DZ.Mappa.tutto(); } },
  centra(lottoId, sopraIlPannello) {
    if (!MAPPA.scena || !MAPPA.S) return;
    const l = MAPPA.S.lotti[lottoId], cam = MAPPA.scena.cameras.main, c = iso(l.tx + 1, l.ty + 1);
    const spost = sopraIlPannello && window.innerWidth < 800 ? cam.height * 0.28 / cam.zoom : 0;
    cam.pan(c.x, c.y - 10 + spost, 500, 'Sine.easeInOut');
  },
};
})();
