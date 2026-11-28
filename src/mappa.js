// GPverse — DaZero · mappa della città (Phaser 3), vista dall'alto in pixel art
'use strict';

(function () {
const T = 32, LARGH = 46, ALT = 36;
const MAPPA = { scena: null, S: null, lotti: {}, etichette: {}, evidenza: false };

const COL = {
  erba: 0x6fa556, erbaScura: 0x5b8f45, strada: 0x46464e, striscia: 0xd8d8c8, marciapiede: 0xb9b4a6, bordo: 0x8f8a7e,
  tetto: [0xb5533c, 0xc86f4a, 0x9a4a3a, 0xd08850], muro: 0xe8dcc4, albero: 0x3f7a34, alberoChiaro: 0x5a9a48,
  mio: 0x1d9e75, mioChiaro: 0x5dcaa5, rivale: 0xd85a30, rivaleChiaro: 0xf0997b, libero: 0xe0b040, grigio: 0x9a9a9a,
};

class ScenaMappa extends Phaser.Scene {
  constructor() { super('mappa'); }

  create() {
    MAPPA.scena = this;
    this.cameras.main.setBackgroundColor('#5b8f45');
    this.disegnaBase();
    this.gLotti = this.add.layer();
    this.gEvid = this.add.graphics().setDepth(5);
    this.gAgenti = this.add.layer().setDepth(6);
    this.gTesti = this.add.layer().setDepth(8);
    this.creaTexture();
    this.creaAgenti();
    this.impostaCamera();
    this.tempoEvid = 0;
    if (MAPPA.S) this.ridisegnaTutto();
    window.dispatchEvent(new Event('dz-mappa-pronta'));
  }

  creaTexture() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0x2a2a2a); g.fillRect(1, 0, 4, 4); g.fillStyle(0xffffff); g.fillRect(0, 4, 6, 6);
    g.generateTexture('omino', 6, 10); g.clear();
    g.fillStyle(0x222222); g.fillRect(0, 0, 16, 9); g.fillStyle(0xffffff); g.fillRect(1, 1, 14, 7);
    g.fillStyle(0x223344); g.fillRect(9, 2, 4, 5);
    g.generateTexture('auto', 16, 9); g.destroy();
  }

  disegnaBase() {
    const g = this.add.graphics();
    g.fillStyle(COL.erba); g.fillRect(0, 0, LARGH * T, ALT * T);
    // marciapiedi e blocchi
    for (let by = 0; by < 7; by++) for (let bx = 0; bx < 9; bx++) {
      const x = (1 + bx * 5) * T - 4, y = (1 + by * 5) * T - 4;
      g.fillStyle(COL.marciapiede); g.fillRect(x, y, 4 * T + 8, 4 * T + 8);
      g.fillStyle(COL.bordo); g.fillRect(x, y + 4 * T + 6, 4 * T + 8, 2);
    }
    // strade
    g.fillStyle(COL.strada);
    for (let i = 0; i <= 9; i++) g.fillRect(i * 5 * T, 0, T, ALT * T);
    for (let j = 0; j <= 7; j++) g.fillRect(0, j * 5 * T, LARGH * T, T);
    g.fillStyle(COL.striscia);
    for (let i = 0; i <= 9; i++) for (let y = 0; y < ALT * T; y += 20) {
      if (y % (5 * T) < T + 2) continue;
      g.fillRect(i * 5 * T + T / 2 - 1, y, 2, 10);
    }
    for (let j = 0; j <= 7; j++) for (let x = 0; x < LARGH * T; x += 20) {
      if (x % (5 * T) < T + 2) continue;
      g.fillRect(x, j * 5 * T + T / 2 - 1, 10, 2);
    }
    // strisce pedonali agli incroci
    g.fillStyle(0xeeeeee);
    for (let i = 0; i <= 9; i++) for (let j = 0; j <= 7; j++) {
      const cx = i * 5 * T, cy = j * 5 * T;
      for (let k = 0; k < 4; k++) {
        if (cy + T + 2 < ALT * T) g.fillRect(cx + 3 + k * 7, cy + T + 1, 4, 5);
        if (cx + T + 2 < LARGH * T) g.fillRect(cx + T + 1, cy + 3 + k * 7, 5, 4);
      }
    }
    // nomi dei quartieri
    const scritti = {};
    for (let by = 0; by < 7; by++) for (let bx = 0; bx < 9; bx++) {
      const q = DZ.quartiereDiBlocco(bx, by);
      if (scritti[q]) continue;
      scritti[q] = true;
      const pos = { centro: [3, 2], stazione: [6, 2], borgo: [2, 0], portasud: [2, 5], sanrocco: [0, 2], fornaci: [7, 0] }[q];
      this.add.text(pos[0] * 5 * T + T / 2, (pos[1] * 5 + 3) * T, DZ.QUARTIERI[q].nome.toUpperCase(), {
        fontFamily: 'monospace', fontSize: '12px', fontStyle: 'bold', color: '#f4f0e0', resolution: 2,
      }).setOrigin(0.5).setAngle(-90).setDepth(2).setAlpha(0.8);
    }
  }

  ridisegnaTutto() {
    this.gLotti.removeAll(true);
    this.gTesti.removeAll(true);
    MAPPA.lotti = {}; MAPPA.etichette = {};
    for (const l of MAPPA.S.lotti) this.disegnaLotto(l);
  }

  disegnaLotto(l) {
    const vecchio = MAPPA.lotti[l.id];
    if (vecchio) vecchio.destroy();
    if (MAPPA.etichette[l.id]) { MAPPA.etichette[l.id].destroy(); delete MAPPA.etichette[l.id]; }
    const g = this.add.graphics();
    this.gLotti.add(g);
    MAPPA.lotti[l.id] = g;
    const x = l.tx * T + 3, y = l.ty * T + 3, w = 2 * T - 6, h = 2 * T - 6;
    const fronteSu = l.slot < 2; // le file in alto guardano la strada sopra
    const S = MAPPA.S;

    if (l.tipo === 'casa') {
      g.fillStyle(COL.erbaScura); g.fillRect(x, y, w, h);
      const c = COL.tetto[l.variante];
      g.fillStyle(0x000000, 0.18); g.fillRect(x + 8, y + 10, w - 12, h - 14);
      g.fillStyle(c); g.fillRect(x + 5, y + 6, w - 12, h - 14);
      g.fillStyle(Phaser.Display.Color.ValueToColor(c).darken(18).color); g.fillRect(x + 5, y + 6 + (h - 14) / 2 - 1, w - 12, 3);
      for (let i = 0; i < 4; i++) { g.fillStyle(0x000000, 0.12); g.fillRect(x + 5, y + 9 + i * 10, w - 12, 1); }
      g.fillStyle(COL.albero); g.fillCircle(x + w - 5, y + h - 6, 5);
    } else if (l.tipo === 'parco') {
      g.fillStyle(COL.erba); g.fillRect(x, y, w, h);
      g.fillStyle(0xcdb98a); g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + h / 2 - 3, w, 6);
      for (const [ax, ay] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) {
        g.fillStyle(0x000000, 0.2); g.fillCircle(x + ax + 2, y + ay + 3, 8);
        g.fillStyle(COL.albero); g.fillCircle(x + ax, y + ay, 8);
        g.fillStyle(COL.alberoChiaro); g.fillCircle(x + ax - 2, y + ay - 2, 4);
      }
    } else if (l.tipo === 'piazza') {
      g.fillStyle(0xd8c8a0); g.fillRect(x - 3, y - 3, w + 6, h + 6);
      g.lineStyle(1, 0xc0ae86);
      for (let i = 0; i < w + 6; i += 8) { g.lineBetween(x - 3 + i, y - 3, x - 3 + i, y + h + 3); g.lineBetween(x - 3, y - 3 + i, x + w + 3, y - 3 + i); }
      if (l.slot === 3) {
        g.fillStyle(0xbfbfbf); g.fillCircle(l.tx * T, l.ty * T, 18);
        g.fillStyle(0x4a90c8); g.fillCircle(l.tx * T, l.ty * T, 14);
        g.fillStyle(0xbfbfbf); g.fillCircle(l.tx * T, l.ty * T, 4);
      }
    } else if (l.tipo === 'stazione') {
      g.fillStyle(0x8a8a90); g.fillRect(x - 3, y - 3, w + 6, h + 6);
      if (l.slot < 2) { g.fillStyle(0xa04838); g.fillRect(x, y + 6, w, h - 6); g.fillStyle(0x803828); g.fillRect(x, y + h / 2, w, 2); }
      else { g.fillStyle(0x5a5a60); g.fillRect(x, y + 10, w, 4); g.fillRect(x, y + h - 14, w, 4); }
      if (l.slot === 0) this.gTesti.add(this.add.text(x + 8, y + 12, 'STAZIONE', { fontFamily: 'monospace', fontSize: '10px', color: '#ffffff', resolution: 2 }));
    } else if (l.tipo === 'deposito') {
      g.fillStyle(0x8c8c84); g.fillRect(x, y, w, h);
      const cc = [0x3a6a9a, 0xa04838, 0x4a8a4a, 0xc89038];
      for (let i = 0; i < 3; i++) { g.fillStyle(cc[(i + l.variante) % 4]); g.fillRect(x + 6, y + 6 + i * 16, 30, 12); g.fillStyle(0x000000, 0.2); g.fillRect(x + 6, y + 16 + i * 16, 30, 2); }
    } else if (l.tipo === 'capannone' || l.tipo === 'negozio') {
      this.disegnaAttivita(g, l, x, y, w, h, fronteSu);
    }
  }

  disegnaAttivita(g, l, x, y, w, h, fronteSu) {
    const S = MAPPA.S;
    let tenda = COL.grigio, tendaChiara = 0xc8c8c8, tetto = l.tipo === 'capannone' ? 0xb8bcc0 : 0xd6cbb4;
    if (l.stato === 'mio') { tenda = COL.mio; tendaChiara = COL.mioChiaro; }
    else if (l.stato === 'concorrente') { tenda = COL.rivale; tendaChiara = COL.rivaleChiaro; }
    // ombra e tetto
    g.fillStyle(0x000000, 0.2); g.fillRect(x + 3, y + 4, w, h);
    g.fillStyle(tetto); g.fillRect(x, y, w, h);
    if (l.tipo === 'capannone') {
      g.fillStyle(0x000000, 0.1);
      for (let i = 4; i < w; i += 8) g.fillRect(x + i, y, 3, h);
      g.fillStyle(0x7a7e84); g.fillRect(x + 6, fronteSu ? y : y + h - 6, 22, 6);
    } else {
      g.fillStyle(0x000000, 0.08); g.fillRect(x + 4, y + 4, w - 8, h - 8);
      g.fillStyle(0x9a9a9a); g.fillRect(x + w - 16, y + (fronteSu ? h - 16 : 8), 8, 8); // condizionatore
    }
    // tenda a strisce sul lato della strada
    const ty = fronteSu ? y - 2 : y + h - 8;
    for (let i = 0; i < w; i += 6) { g.fillStyle(i % 12 === 0 ? tenda : tendaChiara); g.fillRect(x + i, ty, 6, 10); }
    if (l.stato === 'mio') { g.lineStyle(3, COL.mioChiaro); g.strokeRect(x - 2, y - 2, w + 4, h + 4); }

    let testo = null, colore = '#ffffff', sfondo = null;
    if (l.stato === 'libero') {
      g.fillStyle(0x5a4010); g.fillRect(x + w / 2 - 1, y + h / 2 + 6, 2, 8);
      g.fillStyle(0x5a4010); g.fillRect(x + w / 2 - 21, y + h / 2 - 10, 42, 17);
      g.fillStyle(COL.libero); g.fillRect(x + w / 2 - 20, y + h / 2 - 9, 40, 15);
      this.gTesti.add(this.add.text(x + w / 2, y + h / 2 - 1, 'LIBERO', {
        fontFamily: 'monospace', fontSize: '10px', fontStyle: 'bold', color: '#3a2a08', resolution: 3 }).setOrigin(0.5));
    } else if (l.stato === 'mio') {
      testo = S.azienda.nome; sfondo = '#0f6e56';
    } else if (l.stato === 'concorrente') {
      const c = S.concorrenti.find(c => c.id === l.occupante);
      if (c && c.chiave === S.azienda.chiave) { testo = c.nome; sfondo = '#993c1d'; }
    }
    if (testo) {
      const t = this.add.text(x + w / 2, fronteSu ? y - 12 : y + h + 12, testo.length > 18 ? testo.slice(0, 17) + '…' : testo, {
        fontFamily: 'monospace', fontSize: '9px', color: colore, backgroundColor: sfondo, padding: { x: 3, y: 1 }, resolution: 2,
      }).setOrigin(0.5);
      this.gTesti.add(t);
      MAPPA.etichette[l.id] = t;
    }
  }

  // ---------- Passanti e auto ----------
  creaAgenti() {
    this.agenti = [];
    const colori = [0xd85a30, 0x378add, 0x639922, 0xba7517, 0x7f77dd, 0xd4537e, 0x444441, 0xe8e0c0];
    for (let i = 0; i < 60; i++) {
      const s = this.add.image(0, 0, 'omino').setTint(colori[i % colori.length]);
      this.gAgenti.add(s);
      const a = { s, auto: false, v: 14 + Math.random() * 8, lato: Math.random() < 0.5 ? -11 : 11 };
      this.piazza(a); this.agenti.push(a);
    }
    const coloriAuto = [0xc83a3a, 0x3a6ac8, 0xe8e8e8, 0x2a2a2a, 0xe0b040, 0x4a8a4a];
    for (let i = 0; i < 16; i++) {
      const s = this.add.image(0, 0, 'auto').setTint(coloriAuto[i % coloriAuto.length]);
      this.gAgenti.add(s);
      const a = { s, auto: true, v: 45 + Math.random() * 25, lato: 6 };
      this.piazza(a); this.agenti.push(a);
    }
  }
  piazza(a) {
    a.i = Math.floor(Math.random() * 10); a.j = Math.floor(Math.random() * 8);
    a.p = 0; this.prossimo(a);
  }
  prossimo(a) {
    const mosse = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => a.i + di >= 0 && a.i + di <= 9 && a.j + dj >= 0 && a.j + dj <= 7);
    let m = mosse[Math.floor(Math.random() * mosse.length)];
    if (a.d && Math.random() < 0.6 && mosse.some(x => x[0] === a.d[0] && x[1] === a.d[1])) m = a.d;
    a.d = m; a.ti = a.i + m[0]; a.tj = a.j + m[1]; a.p = 0;
    a.s.setAngle(a.auto ? (m[0] === 1 ? 0 : m[0] === -1 ? 180 : m[1] === 1 ? 90 : -90) : 0);
  }
  muoviAgenti(dt) {
    for (const a of this.agenti) {
      a.p += dt * a.v / (5 * T);
      if (a.p >= 1) { a.i = a.ti; a.j = a.tj; this.prossimo(a); }
      const cx = (a.i + (a.ti - a.i) * a.p) * 5 * T + T / 2, cy = (a.j + (a.tj - a.j) * a.p) * 5 * T + T / 2;
      const ox = a.d[1] !== 0 ? a.lato * (a.d[1] > 0 ? -1 : 1) : 0, oy = a.d[0] !== 0 ? a.lato * (a.d[0] > 0 ? 1 : -1) : 0;
      a.s.setPosition(cx + (a.auto ? ox : (a.d[1] !== 0 ? a.lato : 0)), cy + (a.auto ? oy : (a.d[0] !== 0 ? a.lato : 0)));
    }
  }

  // ---------- Camera e tocchi ----------
  impostaCamera() {
    const cam = this.cameras.main;
    cam.setBounds(-T * 2, -T * 5, LARGH * T + T * 4, ALT * T + T * 9);
    cam.setZoom(this.zoomIniziale());
    cam.centerOn(LARGH * T / 2, ALT * T / 2);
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
      if (mosso < 10 && inizio) {
        const w = cam.getWorldPoint(p.x, p.y);
        const tx = Math.floor(w.x / T), ty = Math.floor(w.y / T);
        const l = MAPPA.S && MAPPA.S.lotti.find(l => tx >= l.tx && tx < l.tx + 2 && ty >= l.ty && ty < l.ty + 2);
        if (l) window.dispatchEvent(new CustomEvent('dz-lotto', { detail: l.id }));
      }
      inizio = null;
    });
    this.input.on('wheel', (p, o, dx, dy) => {
      cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.9 : 1.1), this.zoomMin(), 3));
    });
    this.scale.on('resize', () => cam.setZoom(Math.max(cam.zoom, this.zoomMin())));
  }
  zoomMin() { return Math.max(this.scale.width / (LARGH * T + T * 4), this.scale.height / (ALT * T + T * 4)); }
  zoomIniziale() { return Math.max(this.zoomMin(), Math.min(1.2, this.scale.width / (16 * T))); }

  update(tempo, delta) {
    const dt = Math.min(delta, 100) / 1000;
    const vel = MAPPA.S && !MAPPA.S.fallito ? MAPPA.S.velocita : 0;
    this.muoviAgenti(dt * (vel ? 0.6 + vel * 0.4 : 0));
    if (DZ.Motore) DZ.Motore.frame(delta);
    // lotti liberi lampeggianti quando cerchi una sede
    this.gEvid.clear();
    if (MAPPA.evidenza && MAPPA.S) {
      this.tempoEvid += dt;
      const alfa = 0.45 + 0.35 * Math.sin(this.tempoEvid * 5);
      const tipo = DZ.E.att(MAPPA.S.azienda.chiave).lotto;
      this.gEvid.lineStyle(3, 0xffe070, alfa);
      for (const l of MAPPA.S.lotti) if (l.stato === 'libero' && l.tipo === tipo) this.gEvid.strokeRect(l.tx * T, l.ty * T, 2 * T, 2 * T);
    }
  }

  vendita(lottoId, testo) {
    const l = MAPPA.S.lotti[lottoId];
    const x = l.tx * T + T + (Math.random() * 20 - 10), y = l.ty * T + T / 2;
    const t = this.add.text(x, y, testo, { fontFamily: 'monospace', fontSize: '11px', color: '#b8ffd8', stroke: '#0a3a2a', strokeThickness: 3, resolution: 2 }).setOrigin(0.5);
    this.gTesti.add(t);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 1400, onComplete: () => t.destroy() });
  }
}

DZ.Mappa = {
  avvia() {
    if (MAPPA.gioco) return;
    MAPPA.gioco = new Phaser.Game({
      type: Phaser.AUTO, parent: 'gioco', pixelArt: true, backgroundColor: '#5b8f45',
      scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
      scene: [ScenaMappa], input: { activePointers: 3 },
    });
  },
  imposta(S) { MAPPA.S = S; if (MAPPA.scena) MAPPA.scena.ridisegnaTutto(); },
  lotto(id) { if (MAPPA.scena && MAPPA.S) MAPPA.scena.disegnaLotto(MAPPA.S.lotti[id]); },
  tutto() { if (MAPPA.scena && MAPPA.S) MAPPA.scena.ridisegnaTutto(); },
  vendita(lottoId, testo) { if (MAPPA.scena) MAPPA.scena.vendita(lottoId, testo); },
  evidenzia(v) { MAPPA.evidenza = v; },
  centra(lottoId, sopraIlPannello) {
    if (!MAPPA.scena || !MAPPA.S) return;
    const l = MAPPA.S.lotti[lottoId], cam = MAPPA.scena.cameras.main;
    const spost = sopraIlPannello && window.innerWidth < 800 ? cam.height * 0.28 / cam.zoom : 0;
    cam.pan(l.tx * T + T, l.ty * T + T + spost, 500, 'Sine.easeInOut');
  },
};
})();
