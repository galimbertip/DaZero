// GPverse — DaZero · motore economico (nessuna grafica qui)
'use strict';

(function () {
const D = DZ;
const ORA = 3600 * 1000;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const arrotonda = (v, passo) => Math.round(v / passo) * passo;
const intero = (x) => { const f = Math.floor(x); return f + (Math.random() < x - f ? 1 : 0); };

function rngSeme(seme) {
  let a = seme >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nuovoId(S) { S.idSeq = (S.idSeq || 0) + 1; return S.idSeq; }
function att(chiave) { return D.ATTIVITA[chiave]; }
function tipoDi(chiave) { return chiave.split('.')[1]; }
function settoreDi(chiave) { return chiave.split('.')[0]; }
function nomePersona() { return pick(D.NOMI) + ' ' + pick(D.COGNOMI); }

// ---------- Città ----------
function generaCitta(S) {
  const r = rngSeme(S.seme);
  const lotti = [];
  for (let by = 0; by < 7; by++) for (let bx = 0; bx < 9; bx++) {
    const q = D.quartiereDiBlocco(bx, by);
    for (let slot = 0; slot < 4; slot++) {
      const tx = 1 + bx * 5 + (slot % 2) * 2, ty = 1 + by * 5 + Math.floor(slot / 2) * 2;
      let tipo;
      const x = r();
      if (bx === 4 && by === 3) tipo = 'piazza';
      else if (bx === 6 && by === 3) tipo = 'stazione';
      else if (q === 'fornaci') tipo = x < 0.58 ? 'capannone' : (x < 0.85 ? 'deposito' : 'parco');
      else if (q === 'centro') tipo = x < 0.45 ? 'negozio' : (x < 0.92 ? 'casa' : 'parco');
      else if (q === 'stazione') tipo = x < 0.42 ? 'negozio' : 'casa';
      else if (q === 'sanrocco') tipo = x < 0.24 ? 'negozio' : (x < 0.84 ? 'casa' : 'parco');
      else tipo = x < 0.27 ? 'negozio' : (x < 0.9 ? 'casa' : 'parco');
      const lotto = { id: lotti.length, bx, by, slot, tx, ty, q, tipo, stato: 'nessuno', variante: Math.floor(r() * 4) };
      if (tipo === 'negozio' || tipo === 'capannone') {
        lotto.stato = 'libero';
        lotto.affitto = arrotonda(D.QUARTIERI[q].affitto * (0.85 + r() * 0.3), 50);
        lotto.prezzo = arrotonda(lotto.affitto * (130 + r() * 25), 1000);
      }
      lotti.push(lotto);
    }
  }
  S.lotti = lotti;
}

function lottiLiberi(S, tipo, q) {
  return S.lotti.filter(l => l.stato === 'libero' && l.tipo === tipo && (!q || l.q === q));
}

// ---------- Concorrenti ----------
function creaConcorrente(S, chiave, lotto, nuovo) {
  const a = att(chiave);
  const c = {
    id: nuovoId(S), chiave, lotto: lotto.id,
    nome: Math.random() < 0.6 ? a.breve + ' ' + pick(D.COGNOMI) : pick(D.COGNOMI) + (Math.random() < 0.4 ? ' & Figli' : ' ' + a.breve),
    prezzoRel: rnd(0.9, 1.08), qualita: pick([0, 1, 1, 1, 2]),
    reputazione: nuovo ? 0.5 : rnd(0.45, 0.72), notorieta: nuovo ? 0.15 : rnd(0.4, 0.75),
    addetti: 1 + Math.floor(Math.random() * 2.2), cassa: arrotonda(rnd(12000, 45000), 500),
    mese: { ricavi: 0, costi: 0, serviti: 0, capOre: 0 }, mesiRosso: 0, aperto: S.ora,
  };
  lotto.stato = 'concorrente'; lotto.occupante = c.id;
  S.concorrenti.push(c);
  return c;
}

function generaConcorrenti(S) {
  S.concorrenti = [];
  for (const chiave of Object.keys(D.ATTIVITA)) {
    const a = att(chiave);
    let n = chiave === S.azienda.chiave ? 3 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 2.4);
    for (let i = 0; i < n; i++) {
      const liberi = lottiLiberi(S, a.lotto);
      if (!liberi.length) break;
      creaConcorrente(S, chiave, pick(liberi), false);
    }
  }
}

// ---------- Partita ----------
function creaPartita(o) {
  const cap = D.CAPITALE[o.capitale];
  const S = {
    v: D.VERSIONE, seme: o.seme || Math.floor(Math.random() * 1e9), idSeq: 0,
    creata: Date.now(), ora: Math.floor(Date.now() / 60000) * 60000, velocita: 1,
    fondatore: { nome: o.fondatore }, fondatoreSede: null,
    azienda: { nome: o.azienda, settore: o.settore, tipo: o.tipo, chiave: o.settore + '.' + o.tipo, capitale: o.capitale, quotaSocio: cap.socio, fondata: 0 },
    cassa: cap.cassa, sedi: [], dipendenti: [], candidati: [], concorrenti: [], lotti: [],
    banca: { prestiti: [], giorniSconfino: 0 },
    mese: nuovoMese(), mesi: [], storico: [], giornale: [], eventi: [],
    stat: { fatturato: 0, piccoCassa: cap.cassa, maxSedi: 0, maxDipendenti: 0, clienti: 0 },
    fallito: null, avvisoSede: true,
  };
  S.azienda.fondata = S.ora;
  if (cap.prestito) aggiungiPrestito(S, cap.prestito, 0.065, 60, false);
  generaCitta(S);
  generaConcorrenti(S);
  generaCandidati(S);
  notizia(S, `Nasce ${S.azienda.nome}: ${S.fondatore.nome} si mette in proprio nel settore ${D.SETTORI[S.azienda.settore].nome.toLowerCase()}.`, 'buono');
  notizia(S, `A Vallerossa ci sono già ${S.concorrenti.filter(c => c.chiave === S.azienda.chiave).length} attività come la tua. Cerca un locale libero sulla mappa.`, 'neutro');
  return S;
}

function nuovoMese() {
  return { ricavi: 0, acquisti: 0, personale: 0, affitti: 0, utenze: 0, marketing: 0, interessi: 0, altro: 0, tasse: 0, socio: 0, investimenti: 0, clienti: 0, persi: 0 };
}
function utileLordo(m) { return m.ricavi - m.acquisti - m.personale - m.affitti - m.utenze - m.marketing - m.interessi - m.altro; }
function utileNetto(m) { return utileLordo(m) - m.tasse - m.socio; }

function notizia(S, testo, tono) {
  S.giornale.unshift({ t: S.ora, testo, tono: tono || 'neutro' });
  if (S.giornale.length > 120) S.giornale.length = 120;
  S.ultimaNotizia = S.giornale[0];
}

// ---------- Personale ----------
function generaCandidati(S) {
  S.candidati = [];
  for (let i = 0; i < 4; i++) {
    const x = Math.random();
    const comp = x < 0.2 ? 1 : x < 0.55 ? 2 : x < 0.83 ? 3 : x < 0.95 ? 4 : 5;
    S.candidati.push({ id: nuovoId(S), nome: nomePersona(), comp, costo: arrotonda(D.COSTO_PERSONALE[comp] * rnd(0.95, 1.08), 50) });
  }
}

function efficienza(comp) { return 0.6 + 0.1 * comp; }

function capacita(S, sede) {
  const a = att(S.azienda.chiave);
  let e = 0;
  if (S.fondatoreSede === sede.id) e += efficienza(3);
  for (const d of S.dipendenti) if (d.sede === sede.id) e += efficienza(d.comp);
  return e * a.cap;
}
function addettiSede(S, sede) {
  return (S.fondatoreSede === sede.id ? 1 : 0) + S.dipendenti.filter(d => d.sede === sede.id).length;
}

// ---------- Fattori di mercato ----------
function fattoreDomanda(S, settore) {
  let f = 1;
  for (const e of S.eventi) if (e.tipo === 'domanda' && (!e.settore || e.settore === settore)) f *= e.fattore;
  return f;
}
function fattoreCosto(S, settore) {
  let f = 1;
  for (const e of S.eventi) if (e.tipo === 'costi' && e.settore === settore) f *= e.fattore;
  return f;
}
function stagione(S, chiave) { return D.STAGIONE[tipoDi(chiave)][new Date(S.ora).getMonth()]; }

function attrattiva(e, a) {
  const q = D.QUALITA[e.qualita].attr;
  return q * Math.pow(1 / e.prezzoRel, 2.2) * (0.4 + 0.6 * e.notorieta) * (0.6 + 0.8 * e.reputazione);
}

function apertaOra(chiave, data) {
  const a = att(chiave), h = data.getHours(), g = data.getDay();
  return g !== a.chiuso && h >= a.orario[0] && h < a.orario[1];
}
function profiloOra(chiave, h) {
  if (chiave === 'alimentare.servizi') return (h >= 12 && h < 14) || (h >= 19 && h < 22) ? 1.75 : 0.45;
  if (h === 10 || h === 11 || h === 17 || h === 18) return 1.25;
  if (h === 13 || h === 14) return 0.75;
  return 1;
}
function costoUnitario(S, sede) {
  const a = att(S.azienda.chiave);
  return a.costo * D.QUALITA[sede.qualita].costo * fattoreCosto(S, S.azienda.settore);
}
function prezzoSede(S, sede) { return att(S.azienda.chiave).prezzo * sede.prezzoRel; }

function fido(S) {
  const ultimi = S.mesi.slice(0, 3);
  const media = ultimi.length ? ultimi.reduce((s, m) => s + m.ricavi, 0) / ultimi.length : 0;
  return arrotonda(Math.max(3000, media * 0.4), 500);
}
function spendibile(S) { return S.cassa + fido(S); }
function nelRosso(S) { return S.cassa < -fido(S); }

// ---------- Simulazione di un'ora ----------
function avanzaOra(S) {
  if (S.fallito) return { vendite: [] };
  const data = new Date(S.ora);
  const h = data.getHours();
  const risultato = { vendite: [] };
  const gruppi = {};
  const mia = S.azienda.chiave;

  // Commercio e servizi: clienti nel quartiere divisi tra le attività aperte
  for (const sede of S.sedi) {
    if (tipoDi(mia) === 'manifattura') continue;
    const q = S.lotti[sede.lotto].q, k = mia + '|' + q;
    (gruppi[k] = gruppi[k] || { chiave: mia, q, membri: [] }).membri.push({ sede });
  }
  for (const c of S.concorrenti) {
    if (tipoDi(c.chiave) === 'manifattura') continue;
    const q = S.lotti[c.lotto].q, k = c.chiave + '|' + q;
    (gruppi[k] = gruppi[k] || { chiave: c.chiave, q, membri: [] }).membri.push({ c });
  }
  for (const k in gruppi) {
    const g = gruppi[k];
    if (!apertaOra(g.chiave, data)) continue;
    const a = att(g.chiave);
    const potenziale = a.domanda * D.QUARTIERI[g.q].traffico * stagione(S, g.chiave) * fattoreDomanda(S, settoreDi(g.chiave)) * profiloOra(g.chiave, h);
    let somma = 1;
    for (const m of g.membri) {
      const e = m.sede || m.c;
      m.attr = (m.sede && addettiSede(S, m.sede) === 0) ? 0 : attrattiva(e, a);
      somma += m.attr;
    }
    for (const m of g.membri) {
      const clienti = intero(potenziale * m.attr / somma * rnd(0.8, 1.2));
      if (m.sede) servi(S, m.sede, clienti, risultato);
      else {
        const capC = m.c.addetti * efficienza(2.6) * a.cap;
        const serviti = Math.min(clienti, Math.floor(capC + Math.random()));
        const prezzo = a.prezzo * m.c.prezzoRel;
        m.c.mese.ricavi += serviti * prezzo;
        m.c.mese.costi += serviti * a.costo * D.QUALITA[m.c.qualita].costo * fattoreCosto(S, settoreDi(m.c.chiave));
        m.c.mese.serviti += serviti; m.c.mese.capOre += capC;
      }
    }
  }

  // Produzione: si lavora in capannone, si vende a fine giornata
  if (tipoDi(mia) === 'manifattura') {
    if (apertaOra(mia, data)) for (const sede of S.sedi) {
      const cap = capacita(S, sede) * sede.produzione;
      if (cap <= 0) continue;
      const max = sede.magazzino - sede.scorte;
      let n = Math.min(intero(cap), Math.max(0, max));
      const cu = costoUnitario(S, sede);
      while (n > 0 && S.cassa - n * cu < -fido(S)) n--;
      if (n <= 0) continue;
      sede.scorte += n; sede.oggi.prodotti += n;
      spesa(S, 'acquisti', n * cu);
    }
  }

  S.ora += ORA;
  const dopo = new Date(S.ora);
  if (dopo.getDate() !== data.getDate()) fineGiorno(S, data);
  if (dopo.getMonth() !== data.getMonth()) fineMese(S, data);
  return risultato;
}

function servi(S, sede, clienti, risultato) {
  const tipo = tipoDi(S.azienda.chiave);
  const cap = capacita(S, sede);
  let serviti = Math.min(clienti, Math.floor(cap + Math.random()));
  if (tipo === 'commercio') serviti = Math.min(serviti, Math.floor(sede.scorte));
  const persi = clienti - serviti;
  const prezzo = prezzoSede(S, sede);
  if (tipo === 'commercio') sede.scorte -= serviti;
  if (tipo === 'servizi') spesa(S, 'acquisti', serviti * costoUnitario(S, sede));
  incasso(S, serviti * prezzo);
  sede.oggi.clienti += serviti; sede.oggi.persi += persi; sede.oggi.incasso += serviti * prezzo;
  S.mese.clienti += serviti; S.mese.persi += persi; S.stat.clienti += serviti;
  if (serviti > 0) risultato.vendite.push({ sede: sede.id, n: serviti, incasso: serviti * prezzo });
}

function incasso(S, v) { S.cassa += v; S.mese.ricavi += v; S.stat.fatturato += v; }
function spesa(S, voce, v) { S.cassa -= v; S.mese[voce] += v; }

// ---------- Fine giornata ----------
function fineGiorno(S, data) {
  const mia = S.azienda.chiave, a = att(mia), tipo = tipoDi(mia);
  const lavorativo = data.getDay() !== a.chiuso;

  // Vendite all'ingrosso per chi produce
  if (tipo === 'manifattura' && lavorativo && S.sedi.length) {
    const rivali = S.concorrenti.filter(c => c.chiave === mia);
    let somma = 2;
    const miei = S.sedi.map(s => ({ s, attr: attrattiva(s, a) }));
    miei.forEach(m => somma += m.attr);
    rivali.forEach(c => { c.attr = attrattiva(c, a); somma += c.attr; });
    const potenziale = a.domanda * stagione(S, mia) * fattoreDomanda(S, S.azienda.settore);
    for (const m of miei) {
      const ordini = intero(potenziale * m.attr / somma * rnd(0.8, 1.2));
      const venduti = Math.min(ordini, Math.floor(m.s.scorte));
      m.s.scorte -= venduti;
      const v = venduti * prezzoSede(S, m.s);
      incasso(S, v);
      m.s.oggi.clienti += venduti; m.s.oggi.persi += ordini - venduti; m.s.oggi.incasso += v;
      S.mese.clienti += venduti; S.mese.persi += ordini - venduti; S.stat.clienti += venduti;
    }
    for (const c of rivali) {
      const ordini = intero(potenziale * c.attr / somma * rnd(0.8, 1.2));
      const capG = c.addetti * efficienza(2.6) * a.cap * (a.orario[1] - a.orario[0]);
      const venduti = Math.min(ordini, Math.floor(capG));
      c.mese.ricavi += venduti * a.prezzo * c.prezzoRel;
      c.mese.costi += venduti * a.costo * D.QUALITA[c.qualita].costo;
      c.mese.serviti += venduti; c.mese.capOre += capG;
    }
  }
  // Concorrenti che producono in altri settori: giro d'affari stimato
  for (const c of S.concorrenti) {
    if (tipoDi(c.chiave) !== 'manifattura' || c.chiave === mia) continue;
    const ca = att(c.chiave);
    const venduti = ca.cap * c.addetti * 9 * rnd(0.5, 0.9);
    c.mese.ricavi += venduti * ca.prezzo * c.prezzoRel; c.mese.costi += venduti * ca.costo;
  }

  // Reputazione e notorietà delle tue sedi
  for (const s of S.sedi) {
    const o = s.oggi, tot = o.clienti + o.persi;
    const rapportoPersi = tot ? o.persi / tot : 0;
    const qA = D.QUALITA[s.qualita].attr;
    const obiettivo = clamp(0.5 + 0.9 * (qA - 1) + 0.6 * (1 - s.prezzoRel) - 0.6 * rapportoPersi, 0.05, 0.95);
    if (tot > 0 || tipo === 'manifattura') s.reputazione += (obiettivo - s.reputazione) * 0.04;
    s.notorieta = clamp(s.notorieta * 0.996 + D.MARKETING[s.marketing].spinta + 0.0006 * Math.sqrt(o.clienti), 0, 1);
    s.ieri = o; s.oggi = { clienti: 0, persi: 0, incasso: 0, prodotti: 0 };
    s.giorniMese++;
  }
  for (const d of S.dipendenti) d.giorniMese++;

  // Riordino della merce (commercio)
  if (tipo === 'commercio') for (const s of S.sedi) {
    if (!s.riordino) continue;
    let n = Math.max(0, Math.round(s.scorteObiettivo - s.scorte));
    const cu = costoUnitario(S, s);
    if (n > 0 && S.cassa - n * cu < -fido(S)) n = Math.max(0, Math.floor((S.cassa + fido(S)) / cu));
    if (n > 0) { s.scorte += n; spesa(S, 'acquisti', n * cu); }
    else if (s.scorte < s.scorteObiettivo * 0.3 && !s.avvisoScorte) {
      notizia(S, `Scaffali vuoti in ${nomeSede(S, s)}: non ci sono soldi per riordinare la merce.`, 'cattivo');
      s.avvisoScorte = true;
    }
    if (n > 0) s.avvisoScorte = false;
  }

  // Interessi sullo scoperto (12% annuo)
  if (S.cassa < 0) spesa(S, 'interessi', -S.cassa * 0.12 / 365);

  // Banca: sconfinamento oltre il fido
  if (nelRosso(S)) {
    S.banca.giorniSconfino++;
    const g = S.banca.giorniSconfino;
    if (g === 1) notizia(S, `La banca ti avvisa: sei oltre il fido di ${euro(fido(S))}. Hai 10 giorni per rientrare.`, 'cattivo');
    else if (g === 5 || g === 8) notizia(S, `Ultimo avviso della banca: ${10 - g} giorni per rientrare nel fido, poi chiede il fallimento.`, 'cattivo');
    if (g >= 10) dichiaraFallimento(S, 'La banca ha chiesto il fallimento dopo 10 giorni oltre il fido.');
  } else if (S.banca.giorniSconfino > 0) {
    notizia(S, 'Sei rientrato nel fido: la banca si tranquillizza.', 'buono');
    S.banca.giorniSconfino = 0;
  }

  // Eventi scaduti e nuovi eventi
  S.eventi = S.eventi.filter(e => {
    if (e.fine <= S.ora) { if (e.fineTesto) notizia(S, e.fineTesto, 'neutro'); return false; }
    return true;
  });
  if (Math.random() < 0.07) eventoCasuale(S);

  // Ogni lunedì: nuovi candidati e prezzi dei concorrenti
  if (new Date(S.ora).getDay() === 1) { generaCandidati(S); aggiornaPrezziConcorrenti(S); }

  S.storico.push({ t: data.getTime(), cassa: Math.round(S.cassa) });
  if (S.storico.length > 180) S.storico.shift();
  S.stat.piccoCassa = Math.max(S.stat.piccoCassa, S.cassa);
  S.stat.maxSedi = Math.max(S.stat.maxSedi, S.sedi.length);
  S.stat.maxDipendenti = Math.max(S.stat.maxDipendenti, S.dipendenti.length);
}

function aggiornaPrezziConcorrenti(S) {
  for (const c of S.concorrenti) {
    const uso = c.mese.capOre ? c.mese.serviti / c.mese.capOre : 0.5;
    if (uso < 0.3 && Math.random() < 0.6) c.prezzoRel = Math.max(0.78, c.prezzoRel - 0.03);
    else if (uso > 0.85 && Math.random() < 0.5) c.prezzoRel = Math.min(1.3, c.prezzoRel + 0.03);
    // Se nel quartiere qualcuno vende molto meno caro, i più aggressivi rispondono
    const tua = S.sedi.find(s => c.chiave === S.azienda.chiave && S.lotti[s.lotto].q === S.lotti[c.lotto].q);
    if (tua && tua.prezzoRel < c.prezzoRel - 0.1 && Math.random() < 0.35) {
      c.prezzoRel = Math.max(0.78, c.prezzoRel - 0.06);
      notizia(S, `${c.nome} abbassa i prezzi per rispondere a ${nomeSede(S, tua)}.`, 'cattivo');
    }
  }
}

// ---------- Fine mese ----------
function giorniNelMese(data) { return new Date(data.getFullYear(), data.getMonth() + 1, 0).getDate(); }

function fineMese(S, data) {
  const gm = giorniNelMese(data);
  const m = S.mese;
  const bollette = S.eventi.some(e => e.tipo === 'bollette') ? 1.4 : 1;
  for (const s of S.sedi) {
    const l = S.lotti[s.lotto], quota = Math.min(1, s.giorniMese / gm);
    if (s.proprieta === 'affitto') spesa(S, 'affitti', l.affitto * quota);
    spesa(S, 'utenze', D.UTENZE[l.tipo] * bollette * (S.azienda.chiave === 'alimentare.servizi' ? 1.6 : 1) * quota);
    spesa(S, 'marketing', D.MARKETING[s.marketing].costo * quota);
    s.giorniMese = 0;
  }
  for (const d of S.dipendenti) { spesa(S, 'personale', d.costo * Math.min(1, d.giorniMese / gm)); d.giorniMese = 0; }
  for (const p of S.banca.prestiti) {
    const interessi = p.residuo * p.tasso / 12;
    const quotaCap = Math.min(p.residuo, p.rata - interessi);
    spesa(S, 'interessi', interessi);
    S.cassa -= quotaCap; p.residuo -= quotaCap; p.mesi--;
  }
  S.banca.prestiti = S.banca.prestiti.filter(p => p.residuo > 1);
  const lordo = utileLordo(m);
  if (lordo > 0) {
    m.tasse = lordo * D.TASSE; S.cassa -= m.tasse;
    if (S.azienda.quotaSocio) { m.socio = (lordo - m.tasse) * S.azienda.quotaSocio; S.cassa -= m.socio; }
  }
  m.etichetta = data.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  m.cassaFine = S.cassa;
  S.mesi.unshift(m);
  if (S.mesi.length > 36) S.mesi.length = 36;
  S.mese = nuovoMese();
  if (S.sedi.length) {
    const u = utileNetto(m);
    notizia(S, `Chiuso ${m.etichetta}: ricavi ${euro(m.ricavi)}, ${u >= 0 ? 'utile' : 'perdita'} ${euro(Math.abs(u))}.`, u >= 0 ? 'buono' : 'cattivo');
  }
  meseConcorrenti(S);
}

function meseConcorrenti(S) {
  const chiusi = [];
  for (const c of S.concorrenti) {
    const l = S.lotti[c.lotto];
    const costiFissi = l.affitto + D.UTENZE[l.tipo] + c.addetti * 2200 + 1600;
    const utile = c.mese.ricavi - c.mese.costi - costiFissi;
    c.cassa += utile;
    c.utileUltimo = utile;
    c.mesiRosso = utile < 0 ? c.mesiRosso + 1 : 0;
    if (c.cassa < 0 || (c.mesiRosso >= 6 && c.cassa < 8000)) chiusi.push(c);
    else if (utile > 4000 && c.addetti < 4 && Math.random() < 0.3) c.addetti++;
    c.mese = { ricavi: 0, costi: 0, serviti: 0, capOre: 0 };
  }
  for (const c of chiusi) {
    S.concorrenti = S.concorrenti.filter(x => x !== c);
    const l = S.lotti[c.lotto]; l.stato = 'libero'; delete l.occupante;
    notizia(S, `Chiude ${c.nome} (${D.QUARTIERI[l.q].nome}). Il locale torna disponibile.`, c.chiave === S.azienda.chiave ? 'buono' : 'neutro');
  }
  // Nuove aperture: dove si guadagna arrivano i concorrenti
  const ultimo = S.mesi[0];
  for (const s of S.sedi) {
    const q = S.lotti[s.lotto].q, a = att(S.azienda.chiave);
    const prob = ultimo && utileNetto(ultimo) > 2500 ? 0.3 : 0.06;
    if (Math.random() < prob) {
      const liberi = lottiLiberi(S, a.lotto, a.lotto === 'capannone' ? null : q);
      if (liberi.length) {
        const c = creaConcorrente(S, S.azienda.chiave, pick(liberi), true);
        notizia(S, `Apre ${c.nome} in ${D.QUARTIERI[S.lotti[c.lotto].q].nome}: un nuovo concorrente ha visto che il tuo mercato funziona.`, 'cattivo');
      }
    }
  }
  if (Math.random() < 0.5) {
    const chiave = pick(Object.keys(D.ATTIVITA)), liberi = lottiLiberi(S, att(chiave).lotto);
    if (liberi.length) {
      const c = creaConcorrente(S, chiave, pick(liberi), true);
      notizia(S, `Inaugurazione in ${D.QUARTIERI[S.lotti[c.lotto].q].nome}: apre ${c.nome}.`, chiave === S.azienda.chiave ? 'cattivo' : 'neutro');
    }
  }
}

// ---------- Eventi ----------
function eventoCasuale(S) {
  const set = Object.keys(D.SETTORI), giorno = 24 * ORA;
  const nomeSet = (k) => D.SETTORI[k].nome.toLowerCase();
  const x = Math.random();
  if (x < 0.2) {
    const k = pick(set);
    S.eventi.push({ tipo: 'domanda', settore: k, fattore: 1.25, fine: S.ora + 30 * giorno, fineTesto: `Si spegne la moda del momento nel settore ${nomeSet(k)}.` });
    notizia(S, `Va di moda: cresce la voglia di spendere nel settore ${nomeSet(k)}.`, k === S.azienda.settore ? 'buono' : 'neutro');
  } else if (x < 0.32) {
    if (S.eventi.some(e => e.tipo === 'domanda' && !e.settore)) return;
    S.eventi.push({ tipo: 'domanda', fattore: 0.86, fine: S.ora + 60 * giorno, fineTesto: 'I consumi tornano a crescere: le famiglie riprendono a spendere.' });
    notizia(S, 'Calano i consumi in tutta Italia: le famiglie spendono meno.', 'cattivo');
  } else if (x < 0.5) {
    const k = pick(set);
    S.eventi.push({ tipo: 'costi', settore: k, fattore: 1.12, fine: S.ora + 45 * giorno, fineTesto: `Si normalizzano i prezzi all'ingrosso nel settore ${nomeSet(k)}.` });
    notizia(S, `Rincari: merce e materie prime costano il 12% in più nel settore ${nomeSet(k)}.`, k === S.azienda.settore ? 'cattivo' : 'neutro');
  } else if (x < 0.6) {
    const k = pick(set);
    S.eventi.push({ tipo: 'costi', settore: k, fattore: 0.9, fine: S.ora + 30 * giorno, fineTesto: `Finiscono le offerte dei grossisti nel settore ${nomeSet(k)}.` });
    notizia(S, `I grossisti abbassano i prezzi del 10% nel settore ${nomeSet(k)}.`, k === S.azienda.settore ? 'buono' : 'neutro');
  } else if (x < 0.67) {
    if (S.eventi.some(e => e.tipo === 'bollette')) return;
    S.eventi.push({ tipo: 'bollette', fine: S.ora + 31 * giorno });
    notizia(S, 'Bollette alle stelle: luce e gas costeranno il 40% in più questo mese.', 'cattivo');
  } else if (x < 0.8 && S.sedi.length) {
    const s = pick(S.sedi);
    if (s.reputazione > 0.55) {
      s.reputazione = clamp(s.reputazione + 0.06, 0, 1); s.notorieta = clamp(s.notorieta + 0.1, 0, 1);
      notizia(S, `Una recensione entusiasta su ${nomeSede(S, s)} fa il giro dei social.`, 'buono');
    } else if (s.reputazione < 0.4) {
      s.notorieta = clamp(s.notorieta - 0.05, 0, 1);
      notizia(S, `Recensione negativa su ${nomeSede(S, s)}: "prezzi alti e servizio lento".`, 'cattivo');
    }
  } else if (x < 0.88 && S.sedi.length) {
    const s = pick(S.sedi);
    if (s.qualita === 0 && Math.random() < 0.6) {
      const multa = arrotonda(rnd(800, 2500), 50);
      spesa(S, 'altro', multa);
      notizia(S, `Ispezione in ${nomeSede(S, s)}: irregolarità sulla merce, multa di ${euro(multa)}.`, 'cattivo');
    } else notizia(S, `Ispezione in ${nomeSede(S, s)}: tutto in regola.`, 'neutro');
  } else if (x < 0.94 && S.sedi.length) {
    const s = pick(S.sedi);
    const danno = arrotonda(rnd(600, 2200), 50);
    spesa(S, 'altro', danno);
    notizia(S, `Guasto in ${nomeSede(S, s)}: la riparazione costa ${euro(danno)}.`, 'cattivo');
  } else if (S.concorrenti.length) {
    const c = pick(S.concorrenti);
    notizia(S, `${c.nome} ${pick(['rinnova il locale', 'lancia una raccolta punti', 'cerca personale', 'festeggia l\'anniversario'])}.`, 'neutro');
    c.notorieta = clamp(c.notorieta + 0.05, 0, 1);
  }
}

// ---------- Azioni del giocatore ----------
function costoApertura(S, lotto, modo) {
  const a = att(S.azienda.chiave);
  return (modo === 'acquisto' ? lotto.prezzo : lotto.affitto * 3) + a.attrezzatura;
}

function apriSede(S, lottoId, modo) {
  const l = S.lotti[lottoId], a = att(S.azienda.chiave);
  if (l.stato !== 'libero') return { ok: false, msg: 'Questo locale non è disponibile.' };
  if (l.tipo !== a.lotto) return { ok: false, msg: a.lotto === 'capannone' ? 'Per produrre ti serve un capannone a Le Fornaci.' : 'Ti serve un negozio, non un capannone.' };
  const costo = costoApertura(S, l, modo);
  if (S.cassa < costo) return { ok: false, msg: `Servono ${euro(costo)}, in cassa hai ${euro(S.cassa)}.` };
  S.cassa -= costo; S.mese.investimenti += costo;
  const tipo = tipoDi(S.azienda.chiave);
  const sede = {
    id: nuovoId(S), lotto: l.id, proprieta: modo === 'acquisto' ? 'proprio' : 'affitto', deposito: modo === 'acquisto' ? 0 : l.affitto * 3,
    prezzoRel: 1, qualita: 1, marketing: 0, notorieta: 0.12, reputazione: 0.5,
    scorte: 0, scorteObiettivo: 0, riordino: true, produzione: 1, magazzino: 0,
    giorniMese: 0, aperta: S.ora, oggi: { clienti: 0, persi: 0, incasso: 0, prodotti: 0 }, ieri: null,
  };
  if (tipo === 'commercio') {
    sede.scorteObiettivo = Math.round(a.domanda * D.QUARTIERI[l.q].traffico * 0.4 * (a.orario[1] - a.orario[0]) * 3);
    const cu = costoUnitario(S, sede);
    const n = Math.min(sede.scorteObiettivo, Math.max(0, Math.floor(S.cassa / cu)));
    sede.scorte = n; spesa(S, 'acquisti', n * cu);
  }
  if (tipo === 'manifattura') sede.magazzino = Math.round(a.cap * 10 * 3 * 15);
  l.stato = 'mio'; l.occupante = sede.id;
  if (modo === 'acquisto') l.proprietario = true;
  S.sedi.push(sede);
  if (S.fondatoreSede === null) S.fondatoreSede = sede.id;
  S.avvisoSede = false;
  notizia(S, `Inaugurazione: ${nomeSede(S, sede)} apre in ${D.QUARTIERI[l.q].nome}${modo === 'acquisto' ? ', in un locale di proprietà' : ''}.`, 'buono');
  return { ok: true, sede };
}

function chiudiSede(S, sedeId) {
  const sede = S.sedi.find(s => s.id === sedeId);
  if (!sede) return { ok: false };
  const l = S.lotti[sede.lotto], a = att(S.azienda.chiave);
  let recupero = a.attrezzatura * 0.3 + sede.deposito;
  if (sede.proprieta === 'proprio') recupero += l.prezzo * 0.85;
  S.cassa += recupero;
  const licenziati = S.dipendenti.filter(d => d.sede === sedeId);
  for (const d of licenziati) spesa(S, 'personale', d.costo);
  S.dipendenti = S.dipendenti.filter(d => d.sede !== sedeId);
  if (S.fondatoreSede === sedeId) S.fondatoreSede = S.sedi.find(s => s.id !== sedeId)?.id ?? null;
  S.sedi = S.sedi.filter(s => s !== sede);
  l.stato = 'libero'; delete l.occupante; delete l.proprietario;
  notizia(S, `Chiude ${nomeSede(S, sede)}. Recuperati ${euro(recupero)}${licenziati.length ? `, ${licenziati.length} dipendenti a casa` : ''}.`, 'cattivo');
  if (!S.sedi.length) S.avvisoSede = true;
  return { ok: true, recupero };
}

function assumi(S, candId, sedeId) {
  const c = S.candidati.find(x => x.id === candId);
  if (!c) return { ok: false, msg: 'Candidato non più disponibile.' };
  S.candidati = S.candidati.filter(x => x !== c);
  S.dipendenti.push({ id: c.id, nome: c.nome, comp: c.comp, costo: c.costo, sede: sedeId, assunto: S.ora, giorniMese: 0 });
  const s = S.sedi.find(x => x.id === sedeId);
  notizia(S, `Assunto ${c.nome} in ${nomeSede(S, s)}.`, 'neutro');
  return { ok: true };
}
function licenzia(S, dipId) {
  const d = S.dipendenti.find(x => x.id === dipId);
  if (!d) return { ok: false };
  spesa(S, 'personale', d.costo); // preavviso e liquidazione: un mese
  S.dipendenti = S.dipendenti.filter(x => x !== d);
  notizia(S, `${d.nome} lascia l'azienda.`, 'neutro');
  return { ok: true };
}
function sposta(S, dipId, sedeId) {
  if (dipId === 'fondatore') { S.fondatoreSede = sedeId; return; }
  const d = S.dipendenti.find(x => x.id === dipId); if (d) d.sede = sedeId;
}

function ordinaMerce(S, sedeId, n) {
  const s = S.sedi.find(x => x.id === sedeId); if (!s) return { ok: false };
  const cu = costoUnitario(S, s), tot = n * cu;
  if (S.cassa - tot < -fido(S)) return { ok: false, msg: 'Non hai abbastanza soldi, nemmeno usando il fido.' };
  s.scorte += n; spesa(S, 'acquisti', tot);
  return { ok: true, tot };
}

function rataDi(capitale, tasso, mesi) { const i = tasso / 12; return capitale * i / (1 - Math.pow(1 + i, -mesi)); }
function aggiungiPrestito(S, importo, tasso, mesi, notifica) {
  S.banca.prestiti.push({ id: nuovoId(S), capitale: importo, residuo: importo, tasso, mesi, rata: rataDi(importo, tasso, mesi), dal: S.ora });
  if (notifica) notizia(S, `La banca concede un prestito di ${euro(importo)} in ${mesi / 12} anni.`, 'neutro');
}
function debito(S) { return S.banca.prestiti.reduce((s, p) => s + p.residuo, 0); }
function prestitoMassimo(S) {
  const ultimi = S.mesi.slice(0, 3);
  const media = ultimi.length ? ultimi.reduce((s, m) => s + m.ricavi, 0) / ultimi.length : 0;
  const immobili = S.sedi.filter(s => s.proprieta === 'proprio').reduce((t, s) => t + S.lotti[s.lotto].prezzo * 0.6, 0);
  const cap = (S.sedi.length ? 15000 : 0) + media * 3 + immobili - debito(S);
  if (S.banca.giorniSconfino > 2 || (S.mesi[0] && utileNetto(S.mesi[0]) < -5000 && S.cassa < 0)) return 0;
  return Math.max(0, arrotonda(cap, 1000));
}
function tassoPrestito(S) { return 0.075 + (S.mesi[0] && utileNetto(S.mesi[0]) < 0 ? 0.03 : 0); }
function chiediPrestito(S, importo) {
  const max = prestitoMassimo(S);
  if (importo > max) return { ok: false, msg: max ? `La banca ti concede al massimo ${euro(max)}.` : 'La banca rifiuta: i conti non la convincono.' };
  aggiungiPrestito(S, importo, tassoPrestito(S), 36, true);
  S.cassa += importo;
  return { ok: true };
}
function estingui(S, id) {
  const p = S.banca.prestiti.find(x => x.id === id); if (!p) return { ok: false };
  const costo = p.residuo * 1.01;
  if (S.cassa < costo) return { ok: false, msg: `Servono ${euro(costo)} (residuo più 1% di penale).` };
  S.cassa -= costo; S.mese.interessi += p.residuo * 0.01;
  S.banca.prestiti = S.banca.prestiti.filter(x => x !== p);
  notizia(S, 'Prestito estinto in anticipo.', 'buono');
  return { ok: true };
}

function patrimonio(S) {
  const a = att(S.azienda.chiave);
  let v = S.cassa - debito(S);
  for (const s of S.sedi) {
    v += a.attrezzatura * 0.5 + s.deposito + s.scorte * a.costo;
    if (s.proprieta === 'proprio') v += S.lotti[s.lotto].prezzo;
  }
  return v;
}

function dichiaraFallimento(S, motivo) {
  if (S.fallito) return;
  S.fallito = { t: S.ora, motivo };
  notizia(S, `Il Tribunale di Vallerossa dichiara il fallimento di ${S.azienda.nome}.`, 'cattivo');
}

function nomeSede(S, sede) {
  if (!sede) return S.azienda.nome;
  return S.sedi.length > 1 || S.sedi.indexOf(sede) < 0 ? `${S.azienda.nome} (${D.QUARTIERI[S.lotti[sede.lotto].q].nome})` : S.azienda.nome;
}

function euro(v) {
  return (v < 0 ? '−' : '') + Math.round(Math.abs(v)).toLocaleString('it-IT') + ' €';
}

D.E = {
  ORA, creaPartita, avanzaOra, apertaOra, apriSede, chiudiSede, costoApertura, assumi, licenzia, sposta, ordinaMerce,
  chiediPrestito, estingui, prestitoMassimo, tassoPrestito, rataDi, debito, fido, spendibile, nelRosso, patrimonio,
  capacita, addettiSede, costoUnitario, prezzoSede, utileLordo, utileNetto, nomeSede, euro, att, tipoDi, settoreDi,
  dichiaraFallimento, lottiLiberi,
};
})();
