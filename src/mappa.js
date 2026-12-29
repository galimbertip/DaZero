// GPverse — DaZero · mappa della città (Phaser 3), vista isometrica in pixel art
'use strict';

(function () {
const LARGH = 46, ALT = 36;           // griglia della città in tile
const TW = 32, TH = 16;               // mezzo rombo: un tile è largo 64 e alto 32 px
const MAPPA = { scena: null, S: null, lotti: {}, etichette: {}, cartelli: {}, vetrina: null, evidenza: false };

// Da coordinate di griglia (tile) a coordinate isometriche dello schermo, e ritorno
const iso = (x, y) => ({ x: (x - y) * TW, y: (x + y) * TH });
const daIso = (sx, sy) => ({ x: (sy / TH + sx / TW) / 2, y: (sy / TH - sx / TW) / 2 });

// Colori dell'ora: il moltiplicatore dato a tutta la città, dall'alba alla notte
const NOTTE = 0x7884bc, TRAMONTO = 0xffdab4;
const mescola = (a, b, t) => {
  const f = (k) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
};
// Quanto è buio da 0 a 1: d'inverno il sole tramonta prima
function buioDi(data) {
  const o = data.getHours() + data.getMinutes() / 60, inv = Math.cos((data.getMonth() + 0.7) / 12 * Math.PI * 2);
  const alba = 6.4 + inv * 1.1, tramonto = 19 - inv * 1.8, s = (v) => Phaser.Math.Clamp(v, 0, 1);
  return o < 12 ? 1 - s((o - alba + 0.8) / 1.8) : s((o - tramonto + 0.8) / 1.8);
}

class ScenaMappa extends Phaser.Scene {
  constructor() { super('mappa'); }

  create() {
    MAPPA.scena = this;
    this.cameras.main.setBackgroundColor('#4f7f3c');
    this.cielo = [];                    // tutto ciò che cambia tinta con l'ora
    this.lumi = [];                     // luci che si accendono la sera
    this.buio = 0; this.tinta = 0xffffff; this.tintaFatta = -1;
    this.disegnaBase();
    this.gEvid = this.add.graphics().setDepth(4);
    DZ.Sprite.agenti(this);
    this.creaAgenti();
    this.impostaCamera();
    this.tempoEvid = 0;
    if (!MAPPA.S) MAPPA.vetrina = DZ.E.creaPartita({ fondatore: '', azienda: '', settore: 'alimentare', tipo: 'commercio', capitale: 'risparmi', seme: 2026 }); // città di sfondo per la schermata iniziale
    this.ridisegnaTutto();
    window.dispatchEvent(new Event('dz-mappa-pronta'));
  }

  // Mette in scena una figura di DZ.Sprite, con la sua versione illuminata per la sera
  posa(f, x, y, prof) {
    const s = this.add.image(x, y, f.nome).setOrigin(f.ox, f.oy).setScale(1 / DZ.Sprite.SCALA).setDepth(prof).setTint(this.tinta);
    this.cielo.push(s);
    if (f.luci) { s.luce = this.add.image(x, y, f.luci.nome).setOrigin(f.luci.ox, f.luci.oy).setScale(1 / DZ.Sprite.SCALA).setDepth(prof + 0.005); this.accendi(s.luce); this.lumi.push(s.luce); }
    return s;
  }
  accendi(l) { const a = Phaser.Math.Clamp((this.buio - 0.25) / 0.5, 0, 1); l.setAlpha(a).setVisible(a > 0.02 && !l.spenta); }
  togli(s) {
    this.cielo = this.cielo.filter(x => x !== s);
    if (s.luce) { this.lumi = this.lumi.filter(x => x !== s.luce); s.luce.destroy(); }
    s.destroy();
  }
  aggiornaLuce(dt) {
    const S = MAPPA.S, meta = S ? buioDi(new Date(S.ora)) : 0;
    this.buio += (meta - this.buio) * (S && !this.primaLuce ? 1 : Math.min(1, dt * 2.2));
    if (S) this.primaLuce = true;
    const passo = Math.round(this.buio * 40);
    if (passo === this.tintaFatta) return;
    this.tintaFatta = passo;
    const b = passo / 40;
    this.tinta = b < 0.45 ? mescola(0xffffff, TRAMONTO, b / 0.45) : mescola(TRAMONTO, NOTTE, (b - 0.45) / 0.55);
    for (const s of this.cielo) s.setTint(this.tinta);
    for (const l of this.lumi) this.accendi(l);
    this.cameras.main.setBackgroundColor(this.moltiplica(0x72a856, this.tinta));
  }
  moltiplica(a, b) { const f = (k) => Math.round(((a >> k) & 255) * ((b >> k) & 255) / 255); return (f(16) << 16) | (f(8) << 8) | f(0); }

  disegnaBase() {
    const L = this.limiti();
    // isolati della città (9x7) e, tutto intorno, la campagna
    for (let by = -7; by < 15; by++) for (let bx = -7; bx < 16; bx++) {
      const p = iso(bx * 5, by * 5);
      if (p.x + 162 < L.x0 || p.x - 162 > L.x1 || p.y + 164 < L.y0 || p.y - 32 > L.y1) continue;
      const dentro = bx >= 0 && bx < 9 && by >= 0 && by < 7;
      const strX = bx >= 0 && bx <= 9 && by >= 0 && by < 7, strY = by >= 0 && by <= 7 && bx >= 0 && bx < 9, angolo = bx === 9 && by === 7;
      const terra = dentro ? 0 : [0, 1, 2, 0, 3, 1, 0, 2][Math.abs(bx * bx * 3 + by * 5 + bx * by * 7) % 8];
      this.posa(DZ.Sprite.suolo(this, strX || angolo, strY || angolo, angolo ? 2 : dentro, terra), p.x, p.y, (bx + by) * 0.001);
      if (!dentro) continue;
      for (const [lx, ly] of [[0.93, 3.05], [3.05, 0.93]]) {
        const q = iso(bx * 5 + lx, by * 5 + ly);
        this.posa(DZ.Sprite.lampione(this), q.x, q.y, 10 + (bx + by) * 5 + lx + ly);
        const f = DZ.Sprite.alone(this), al = this.add.image(q.x, q.y + 2, f.nome).setOrigin(f.ox, f.oy).setScale(1 / DZ.Sprite.SCALA).setDepth(2).setBlendMode(Phaser.BlendModes.ADD);
        this.lumi.push(al); this.accendi(al);
      }
    }
    // nomi dei quartieri scritti sull'asfalto
    const pos = { centro: [3, 2], stazione: [6, 2], borgo: [2, 0], portasud: [2, 5], sanrocco: [0, 2], fornaci: [7, 0] };
    for (const q in pos) {
      const p = iso(pos[q][0] * 5 + 3, pos[q][1] * 5 + 0.5);
      this.add.text(p.x, p.y, DZ.QUARTIERI[q].nome.toUpperCase(), {
        fontFamily: 'monospace', fontSize: '12px', fontStyle: 'bold', color: '#f4f0e0', resolution: 2,
      }).setOrigin(0.5).setRotation(Math.atan2(TH, TW)).setDepth(1).setAlpha(0.8);
    }
  }

  ridisegnaTutto() {
    for (const k in MAPPA.lotti) this.togli(MAPPA.lotti[k]);
    for (const k in MAPPA.cartelli) this.togli(MAPPA.cartelli[k]);
    for (const k in MAPPA.etichette) MAPPA.etichette[k].destroy();
    MAPPA.lotti = {}; MAPPA.etichette = {}; MAPPA.cartelli = {};
    for (const l of (MAPPA.S || MAPPA.vetrina).lotti) this.disegnaLotto(l);
  }

  // Ogni lotto (2x2 tile) è un oggetto con profondità data dalla sua posizione, così auto e passanti gli passano davanti o dietro
  disegnaLotto(l) {
    if (MAPPA.lotti[l.id]) this.togli(MAPPA.lotti[l.id]);
    if (MAPPA.cartelli[l.id]) { this.togli(MAPPA.cartelli[l.id]); delete MAPPA.cartelli[l.id]; }
    if (MAPPA.etichette[l.id]) { MAPPA.etichette[l.id].destroy(); delete MAPPA.etichette[l.id]; }
    const S = MAPPA.S || MAPPA.vetrina, Sp = DZ.Sprite, v = l.variante, p = iso(l.tx, l.ty), prof = 10 + l.tx + l.ty + 2;
    const lato = l.slot === 1 ? 'est' : 'sud';
    let f;
    if (l.tipo === 'casa') f = Sp.casa(this, (v * 2 + (l.id * 7 + l.slot) % 2 + l.bx) % Sp.nCase);
    else if (l.tipo === 'parco') f = Sp.parco(this, v);
    else if (l.tipo === 'piazza') f = Sp.piazza(this, l.slot);
    else if (l.tipo === 'stazione') f = Sp.stazione(this, l.slot);
    else if (l.tipo === 'deposito') f = Sp.deposito(this, v);
    else {
      const c = l.stato === 'concorrente' && S.concorrenti.find(c => c.id === l.occupante);
      const settore = c ? DZ.E.settoreDi(c.chiave) : S.azienda.settore;
      f = Sp[l.tipo](this, l.stato === 'mio' || c ? l.stato : 'libero', lato, settore, v);
    }
    MAPPA.lotti[l.id] = this.posa(f, p.x, p.y, prof);
    if (l.tipo === 'stazione' && l.slot === 0) this.etichetta(l, p.x + 24, p.y - 26, 'STAZIONE', '#5a2a20');
    if (l.tipo === 'negozio' || l.tipo === 'capannone') this.scritte(l, S, prof);
  }

  // Cartelli e nomi sopra negozi e capannoni
  scritte(l, S, prof) {
    if (!MAPPA.S) return;
    const cima = iso(l.tx + 1, l.ty + 1), h = l.tipo === 'capannone' ? 32 : 29;
    if (l.stato === 'libero') {
      // cartello grande con scritta solo mentre cerchi una sede, altrimenti resta il cartellino giallo del locale
      if (MAPPA.evidenza && l.tipo === DZ.E.att(S.azienda.chiave).lotto) {
        MAPPA.cartelli[l.id] = this.posa(DZ.Sprite.cartelloGrande(this), cima.x, cima.y - h, prof + 0.01);
        this.etichetta(l, cima.x, cima.y - h - 16.5, 'LIBERO', null, '#3a2a08', true);
      }
    } else if (l.stato === 'mio') {
      this.etichetta(l, cima.x, cima.y - h - 24, S.azienda.nome, '#0f6e56');
    } else if (l.stato === 'concorrente') {
      const c = S.concorrenti.find(c => c.id === l.occupante);
      if (c && c.chiave === S.azienda.chiave) this.etichetta(l, cima.x, cima.y - h - 22, c.nome, '#993c1d');
    }
  }

  etichetta(l, x, y, testo, sfondo, colore, cartello) {
    if (MAPPA.etichette[l.id]) MAPPA.etichette[l.id].destroy();
    const t = this.add.text(x, y, testo.length > 18 ? testo.slice(0, 17) + '…' : testo, {
      fontFamily: 'monospace', fontSize: cartello ? '11px' : '10px', fontStyle: 'bold',
      color: colore || '#ffffff', backgroundColor: sfondo || null, padding: sfondo ? { x: 4, y: 2 } : undefined, resolution: 3,
    }).setOrigin(0.5).setDepth(cartello ? 10 + l.tx + l.ty + 2.02 : 3000);
    MAPPA.etichette[l.id] = t;
  }

  // ---------- Passanti e auto ----------
  creaAgenti() {
    this.agenti = [];
    const Sp = DZ.Sprite, nuovo = (posa) => this.add.image(0, 0, 'agenti', posa).setScale(1 / Sp.SCALA);
    for (let i = 0; i < 70; i++) {
      const s = nuovo('p0.0.0').setOrigin(0.5, 16 / 18);
      const a = { s, auto: false, tipo: i % Sp.nGente, v: 0.45 + Math.random() * 0.25, lato: Math.random() < 0.5 ? -0.4 : 0.4 };
      this.cielo.push(s); this.piazza(a); this.agenti.push(a);
    }
    for (let i = 0; i < 18; i++) {
      const s = nuovo('a0.0').setOrigin(0.5, 20 / 34);
      s.luce = this.add.image(0, 0, 'agenti.luci', 'a0.0').setScale(1 / Sp.SCALA).setOrigin(0.5, 20 / 34);
      this.cielo.push(s); this.lumi.push(s.luce); this.accendi(s.luce);
      const a = { s, auto: true, tipo: i % Sp.nAuto, v: 1.5 + Math.random() * 0.8, lato: 0.22 };
      this.piazza(a); this.agenti.push(a);
    }
  }
  piazza(a) { a.i = Math.floor(Math.random() * 10); a.j = Math.floor(Math.random() * 8); this.prossimo(a); a.p = Math.random(); }
  prossimo(a) {
    const mosse = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([di, dj]) => a.i + di >= 0 && a.i + di <= 9 && a.j + dj >= 0 && a.j + dj <= 7);
    let m = mosse[Math.floor(Math.random() * mosse.length)];
    if (a.d && Math.random() < 0.6 && mosse.some(x => x[0] === a.d[0] && x[1] === a.d[1])) m = a.d;
    a.d = m; a.ti = a.i + m[0]; a.tj = a.j + m[1]; a.p = 0;
    if (a.auto) {
      const f = `a${a.tipo}.${m[0] > 0 ? 0 : m[0] < 0 ? 1 : m[1] > 0 ? 2 : 3}`;
      a.s.setFrame(f, false, false); a.s.luce.setFrame(f, false, false);
    } else { a.spalle = m[0] < 0 || m[1] < 0 ? 1 : 0; a.s.setFlipX(m[0] < 0 || m[1] > 0); a.f = -1; }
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
      if (a.auto) a.s.luce.setPosition(p.x, p.y).setDepth(10.005 + gx + gy);
      else { // passo: un fotogramma ogni pochi pixel di strada
        const f = [1, 0, 2, 0][Math.floor(a.p * 28) % 4];
        if (f !== a.f) { a.f = f; a.s.setFrame(`p${a.tipo}.${a.spalle}.${f}`, false, false); }
      }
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
  zoomIniziale() { return Math.max(this.zoomMin(), Math.min(1.5, Math.max(1, this.scale.width / 850))); }

  update(tempo, delta) {
    const dt = Math.min(delta, 100) / 1000;
    const vel = !MAPPA.S ? 1 : !MAPPA.S.fallito ? MAPPA.S.velocita : 0;
    this.aggiornaLuce(dt);
    // da vicino i nomi non devono coprire mezza via
    const sc = Math.min(1, 1.7 / this.cameras.main.zoom);
    for (const k in MAPPA.etichette) { const e = MAPPA.etichette[k]; if (e.depth === 3000 && e.scaleX !== sc) e.setScale(sc); }
    this.muoviAgenti(dt * (vel ? 0.6 + vel * 0.4 : 0));
    if (DZ.Motore) DZ.Motore.frame(delta);
    // locali liberi lampeggianti quando cerchi una sede
    this.gEvid.clear();
    if (MAPPA.evidenza && MAPPA.S) {
      this.tempoEvid += dt;
      const alfa = 0.6 + 0.4 * Math.sin(this.tempoEvid * 5);
      const tipo = DZ.E.att(MAPPA.S.azienda.chiave).lotto;
      this.gEvid.lineStyle(4, 0xffe070, alfa);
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
