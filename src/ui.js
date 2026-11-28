// GPverse — DaZero · interfaccia (pannelli HTML sopra la mappa)
'use strict';

(function () {
const D = DZ, E = DZ.E;
const $ = (s) => document.querySelector(s);
const eur = (v) => E.euro(v);
const pct = (v) => Math.round(v * 100) + '%';
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const stelle = (n, max) => '★'.repeat(n) + '<span class="spenta">' + '★'.repeat((max || 5) - n) + '</span>';
const dataBreve = (t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
const giudizio = (v) => v > 0.75 ? 'ottima' : v > 0.6 ? 'buona' : v > 0.42 ? 'nella media' : v > 0.28 ? 'scarsa' : 'pessima';

let S = null, tab = null, lottoAperto = null, ultimoMinuto = -1;

const UI = {
  imposta(s) { S = s; ultimoMinuto = -1; UI.barra(); UI.avviso(); },

  // ---------- Barra in alto ----------
  barra(oraVisibile) {
    if (!S) return;
    const t = oraVisibile || S.ora, d = new Date(t);
    const min = Math.floor(t / 60000);
    if (min !== ultimoMinuto) {
      ultimoMinuto = min;
      $('#orologio').innerHTML = `<b>${d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' })}</b> ${d.getFullYear()} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    const c = $('#cassa');
    c.textContent = eur(S.cassa);
    c.className = S.cassa < 0 ? (E.nelRosso(S) ? 'rosso forte' : 'rosso') : '';
    document.querySelectorAll('#vel button').forEach(b => b.classList.toggle('attivo', Number(b.dataset.v) === S.velocita));
    const n = S.ultimaNotizia;
    if (n && $('#ticker').dataset.t !== String(n.t) + n.testo.length) {
      $('#ticker').dataset.t = String(n.t) + n.testo.length;
      $('#ticker').innerHTML = `<span class="${n.tono}">●</span> ${esc(n.testo)}`;
    }
  },

  avviso() {
    const a = $('#avviso');
    let t = '';
    if (S.fallito) t = '';
    else if (E.nelRosso(S)) t = `Sei oltre il fido della banca: giorno ${S.banca.giorniSconfino} su 10. Rientra o chiedi un prestito.`;
    else if (!S.sedi.length) t = `Scegli la sede: tocca un ${E.att(S.azienda.chiave).lotto === 'capannone' ? 'capannone LIBERO a Le Fornaci' : 'negozio LIBERO'} che lampeggia sulla mappa.`;
    else if (S.sedi.some(s => E.addettiSede(S, s) === 0)) t = 'Una sede è senza personale e resta chiusa: assegna qualcuno in Staff.';
    a.textContent = t; a.hidden = !t;
    D.Mappa.evidenzia(!S.sedi.length || UI.cercaSede === true);
  },

  // ---------- Fogli (pannelli) ----------
  apri(nome) {
    tab = nome; lottoAperto = null;
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('attivo', b.dataset.tab === nome));
    $('#foglio').hidden = false;
    UI.ridisegna();
  },
  chiudi() {
    tab = null; lottoAperto = null;
    $('#foglio').hidden = true;
    document.querySelectorAll('#nav button').forEach(b => b.classList.remove('attivo'));
  },
  aperto() { return !$('#foglio').hidden; },

  ridisegna() {
    if (!S || $('#foglio').hidden) return;
    const corpo = $('#foglio .corpo');
    if (document.activeElement && corpo.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'range') return;
    const scroll = corpo.scrollTop;
    let titolo = '', html = '';
    if (lottoAperto !== null) [titolo, html] = pannelloLotto(S.lotti[lottoAperto]);
    else if (tab === 'sedi') [titolo, html] = pannelloSedi();
    else if (tab === 'conti') [titolo, html] = pannelloConti();
    else if (tab === 'staff') [titolo, html] = pannelloStaff();
    else if (tab === 'banca') [titolo, html] = pannelloBanca();
    else if (tab === 'mercato') [titolo, html] = pannelloMercato();
    else if (tab === 'giornale') [titolo, html] = pannelloGiornale();
    $('#foglio h2').textContent = titolo;
    corpo.innerHTML = html;
    corpo.scrollTop = scroll;
    if (tab === 'conti' && lottoAperto === null) disegnaGrafico();
  },

  lotto(id) {
    lottoAperto = id; tab = null;
    document.querySelectorAll('#nav button').forEach(b => b.classList.remove('attivo'));
    $('#foglio').hidden = false;
    UI.ridisegna();
  },

  messaggio(t, cattivo) {
    const m = $('#messaggio');
    m.textContent = t; m.className = cattivo ? 'cattivo' : ''; m.hidden = false;
    clearTimeout(UI._tm); UI._tm = setTimeout(() => { m.hidden = true; }, 3200);
  },
};

// ---------- Pannello di un lotto ----------
function pannelloLotto(l) {
  const q = D.QUARTIERI[l.q], a = E.att(S.azienda.chiave);
  const traffico = Math.max(1, Math.round(q.traffico * 3));
  if (l.stato === 'libero') {
    const rivali = S.concorrenti.filter(c => c.chiave === S.azienda.chiave && S.lotti[c.lotto].q === l.q).length;
    const giusto = l.tipo === a.lotto;
    const cA = E.costoApertura(S, l, 'affitto'), cC = E.costoApertura(S, l, 'acquisto');
    return [`${l.tipo === 'capannone' ? 'Capannone' : 'Negozio'} libero · ${q.nome}`, `
      <div class="righe">
        <div><span>Passaggio di clienti</span><b>${stelle(traffico, 5)}</b></div>
        <div><span>Affitto</span><b>${eur(l.affitto)} al mese</b></div>
        <div><span>Prezzo di acquisto</span><b>${eur(l.prezzo)}</b></div>
        <div><span>Attrezzatura per ${esc(a.nome.toLowerCase())}</span><b>${eur(a.attrezzatura)}</b></div>
        <div><span>Concorrenti come te nel quartiere</span><b>${a.lotto === 'capannone' ? '—' : rivali}</b></div>
      </div>
      ${giusto ? `
        <p class="nota">Affittando paghi 3 mesi di deposito più l'attrezzatura. Comprando non paghi affitto e il locale resta tuo.</p>
        <div class="bottoni">
          <button class="primario" data-az="apri" data-modo="affitto" data-id="${l.id}">Affitta · ${eur(cA)}</button>
          <button data-az="apri" data-modo="acquisto" data-id="${l.id}">Compra · ${eur(cC)}</button>
        </div>` : `<p class="nota">${a.lotto === 'capannone' ? 'Per produrre ti serve un capannone: li trovi a Le Fornaci.' : 'Questo è un capannone: a te serve un negozio.'}</p>`}`];
  }
  if (l.stato === 'mio') {
    const s = S.sedi.find(x => x.id === l.occupante);
    return [E.nomeSede(S, s), `${schedaSede(s)}`];
  }
  if (l.stato === 'concorrente') {
    const c = S.concorrenti.find(x => x.id === l.occupante);
    const ca = E.att(c.chiave);
    const tuo = c.chiave === S.azienda.chiave;
    return [c.nome, `
      <div class="righe">
        <div><span>Attività</span><b>${esc(ca.nome)}</b></div>
        <div><span>Quartiere</span><b>${q.nome}</b></div>
        <div><span>Prezzi</span><b>${c.prezzoRel < 0.95 ? 'bassi' : c.prezzoRel > 1.06 ? 'alti' : 'nella media'} (${eur(ca.prezzo * c.prezzoRel)} a ${ca.unita})</b></div>
        <div><span>Qualità</span><b>${D.QUALITA[c.qualita].nome}</b></div>
        <div><span>Reputazione</span><b>${giudizio(c.reputazione)}</b></div>
        <div><span>Aperto dal</span><b>${dataBreve(c.aperto)}</b></div>
      </div>
      <p class="nota">${tuo ? 'È un tuo concorrente diretto: si divide con te i clienti del quartiere.' : 'Non fa il tuo stesso mestiere.'}</p>`];
  }
  const testi = {
    casa: ['Abitazioni', 'Qui vivono i clienti del quartiere.'],
    parco: ['Giardino pubblico', 'Un po\' di verde tra i palazzi.'],
    piazza: ['Piazza Grande', 'Il cuore di Vallerossa: qui passano tutti.'],
    stazione: ['Stazione', 'Pendolari tutto il giorno: Viale Stazione ha buon passaggio.'],
    deposito: ['Deposito', 'Container e magazzini di altre aziende.'],
  };
  const tt = testi[l.tipo] || ['Lotto', ''];
  return [tt[0] + ' · ' + q.nome, `<p class="nota">${tt[1]}</p>`];
}

// ---------- Sedi ----------
function schedaSede(s) {
  const a = E.att(S.azienda.chiave), tipo = E.tipoDi(S.azienda.chiave), l = S.lotti[s.lotto];
  const ieri = s.ieri || { clienti: 0, persi: 0, incasso: 0, prodotti: 0 };
  const aperta = E.apertaOra(S.azienda.chiave, new Date(S.ora)) && E.addettiSede(S, s) > 0;
  const prezzo = E.prezzoSede(S, s), costo = E.costoUnitario(S, s);
  const parolaClienti = tipo === 'manifattura' ? 'Ordini evasi' : 'Clienti serviti';
  let extra = '';
  if (tipo === 'commercio') extra = `
    <label>Scorte da tenere: <b>${s.scorteObiettivo}</b> ${a.unita} (ora ${Math.floor(s.scorte)})
      <input type="range" min="0" max="${Math.max(400, s.scorteObiettivo * 2)}" step="5" value="${s.scorteObiettivo}" data-campo="scorteObiettivo" data-id="${s.id}"></label>
    <div class="bottoni">
      <button data-az="riordino" data-id="${s.id}" class="${s.riordino ? 'acceso' : ''}">Riordino automatico: ${s.riordino ? 'sì' : 'no'}</button>
      <button data-az="ordina" data-id="${s.id}">Ordina 50 · ${eur(50 * costo)}</button>
    </div>`;
  if (tipo === 'manifattura') extra = `
    <div class="riga-scelte"><span>Produzione</span>
      ${[[0, 'Ferma'], [0.5, 'Metà'], [1, 'Piena']].map(([v, n]) => `<button data-az="produzione" data-v="${v}" data-id="${s.id}" class="${s.produzione === v ? 'acceso' : ''}">${n}</button>`).join('')}</div>
    <p class="nota">Magazzino: ${Math.floor(s.scorte)} / ${s.magazzino} ${a.unita}. Ieri prodotti ${ieri.prodotti}.</p>`;
  return `
    <div class="kpi">
      <div><span>${aperta ? '<i class="ok">●</i> Aperta' : '<i class="no">●</i> Chiusa'}</span><b>${a.orario[0]}–${a.orario[1]}</b></div>
      <div><span>Incasso ieri</span><b>${eur(ieri.incasso)}</b></div>
      <div><span>${parolaClienti} ieri</span><b>${ieri.clienti}</b></div>
      <div><span>${tipo === 'manifattura' ? 'Ordini persi' : 'Clienti persi'} ieri</span><b class="${ieri.persi > ieri.clienti * 0.15 ? 'male' : ''}">${ieri.persi}</b></div>
      <div><span>Reputazione</span><b>${pct(s.reputazione)}</b></div>
      <div><span>Notorietà</span><b>${pct(s.notorieta)}</b></div>
    </div>
    <p class="nota">${D.QUARTIERI[l.q].nome} · ${s.proprieta === 'proprio' ? 'locale di proprietà' : 'affitto ' + eur(l.affitto) + '/mese'} · ${E.addettiSede(S, s)} addetti · capacità ${Math.round(E.capacita(S, s) * 10) / 10} ${a.unita}/ora</p>
    <label>Prezzo: <b>${eur(prezzo)}</b> a ${a.unita} (${pct(s.prezzoRel)} del prezzo di mercato, costo ${eur(costo)})
      <input type="range" min="0.7" max="1.5" step="0.01" value="${s.prezzoRel}" data-campo="prezzoRel" data-id="${s.id}"></label>
    <div class="riga-scelte"><span>Qualità</span>${D.QUALITA.map((q, i) => `<button data-az="qualita" data-v="${i}" data-id="${s.id}" class="${s.qualita === i ? 'acceso' : ''}">${q.nome}</button>`).join('')}</div>
    <div class="riga-scelte"><span>Pubblicità</span>${D.MARKETING.map((m, i) => `<button data-az="marketing" data-v="${i}" data-id="${s.id}" class="${s.marketing === i ? 'acceso' : ''}">${m.nome}${m.costo ? '<small>' + eur(m.costo) + '/m</small>' : ''}</button>`).join('')}</div>
    ${extra}
    <div class="bottoni"><button data-az="centra" data-id="${s.lotto}">Vedi sulla mappa</button><button class="pericolo" data-az="chiudiSede" data-id="${s.id}">Chiudi sede</button></div>`;
}

function pannelloSedi() {
  const a = E.att(S.azienda.chiave);
  let html = `<p class="nota">${esc(a.nome)} · ${D.TIPI[S.azienda.tipo].nome.toLowerCase()} · prezzo di mercato ${eur(a.prezzo)} a ${a.unita}</p>`;
  if (!S.sedi.length) html += `<p>Non hai ancora una sede. Chiudi questo pannello e tocca un locale libero sulla mappa.</p>`;
  for (const s of S.sedi) html += `<div class="scheda"><h3>${esc(E.nomeSede(S, s))}</h3>${schedaSede(s)}</div>`;
  html += `<div class="bottoni"><button class="primario" data-az="nuovaSede">Apri una nuova sede</button></div>`;
  return [S.azienda.nome, html];
}

// ---------- Conti ----------
function righeCE(m) {
  const v = (n, x, neg) => `<div><span>${n}</span><b class="${neg && x ? 'meno' : ''}">${neg && x ? '−' : ''}${eur(Math.abs(x))}</b></div>`;
  const lordo = E.utileLordo(m), netto = E.utileNetto(m);
  return `<div class="righe ce">
    ${v('Ricavi', m.ricavi)}
    ${v('Merce e materiali', m.acquisti, 1)}${v('Personale', m.personale, 1)}${v('Affitti', m.affitti, 1)}
    ${v('Utenze', m.utenze, 1)}${v('Pubblicità', m.marketing, 1)}${v('Interessi', m.interessi, 1)}${m.altro ? v('Multe e guasti', m.altro, 1) : ''}
    <div class="tot"><span>Utile prima delle tasse</span><b class="${lordo < 0 ? 'male' : 'bene'}">${eur(lordo)}</b></div>
    ${m.tasse ? v('Tasse', m.tasse, 1) : ''}${m.socio ? v('Quota del socio', m.socio, 1) : ''}
    <div class="tot"><span>Utile netto</span><b class="${netto < 0 ? 'male' : 'bene'}">${eur(netto)}</b></div>
  </div>`;
}
function pannelloConti() {
  const m = S.mese, prec = S.mesi[0];
  return ['Conti', `
    <div class="kpi">
      <div><span>Cassa</span><b class="${S.cassa < 0 ? 'male' : ''}">${eur(S.cassa)}</b></div>
      <div><span>Patrimonio netto</span><b>${eur(E.patrimonio(S))}</b></div>
      <div><span>Debiti con la banca</span><b>${eur(E.debito(S))}</b></div>
      <div><span>Fatturato totale</span><b>${eur(S.stat.fatturato)}</b></div>
    </div>
    <h3>Cassa negli ultimi mesi</h3>
    <canvas id="grafico" height="120"></canvas>
    <h3>Mese in corso</h3>
    <p class="nota">Affitti, stipendi, utenze, pubblicità e rate si pagano a fine mese.</p>
    ${righeCE(m)}
    ${prec ? `<h3>${esc(prec.etichetta)}</h3>${righeCE(prec)}` : ''}`];
}
function disegnaGrafico() {
  const c = document.getElementById('grafico'); if (!c) return;
  const w = c.clientWidth || 300, h = 120, dpr = window.devicePixelRatio || 1;
  c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const pts = S.storico.map(p => p.cassa).concat([S.cassa]);
  if (pts.length < 2) { g.fillStyle = '#8aa0ac'; g.font = '12px monospace'; g.fillText('Il grafico compare dopo il primo giorno.', 4, 60); return; }
  const min = Math.min(0, ...pts), max = Math.max(...pts, 1);
  const y = (v) => h - 8 - (v - min) / (max - min) * (h - 16);
  g.strokeStyle = '#3a4a56'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y(0)); g.lineTo(w, y(0)); g.stroke();
  g.strokeStyle = '#5dcaa5'; g.lineWidth = 2; g.beginPath();
  pts.forEach((v, i) => { const x = i / (pts.length - 1) * (w - 2) + 1; i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); });
  g.stroke();
  g.fillStyle = '#8aa0ac'; g.font = '11px monospace';
  g.fillText(eur(max), 4, 12); if (min < 0) g.fillText(eur(min), 4, h - 2);
}

// ---------- Personale ----------
function sceltaSede(id, attuale) {
  if (!S.sedi.length) return '<i>nessuna sede</i>';
  return `<select data-az="sposta" data-dip="${id}"><option value="">— nessuna —</option>${S.sedi.map((s, i) => `<option value="${s.id}" ${s.id === attuale ? 'selected' : ''}>${S.sedi.length > 1 ? (i + 1) + '. ' : ''}${esc(D.QUARTIERI[S.lotti[s.lotto].q].nome)}</option>`).join('')}</select>`;
}
function pannelloStaff() {
  const costoTot = S.dipendenti.reduce((t, d) => t + d.costo, 0);
  let html = `<p class="nota">Ogni addetto lavora in una sede. Più competenza = più clienti serviti all'ora. Licenziare costa un mese di stipendio.</p>
    <div class="persona"><div><b>${esc(S.fondatore.nome)}</b> <small>fondatore · ${stelle(3)}</small><br><small>Non prende stipendio: vive degli utili.</small></div>${sceltaSede('fondatore', S.fondatoreSede)}</div>`;
  for (const d of S.dipendenti) html += `<div class="persona"><div><b>${esc(d.nome)}</b> <small>${stelle(d.comp)}</small><br><small>${eur(d.costo)}/mese · dal ${dataBreve(d.assunto)}</small></div>
    <div class="col">${sceltaSede(d.id, d.sede)}<button class="pericolo piccolo" data-az="licenzia" data-id="${d.id}">Licenzia</button></div></div>`;
  html += `<p class="nota">Costo del personale: ${eur(costoTot)} al mese.</p><h3>Candidati (si rinnovano ogni lunedì)</h3>`;
  if (!S.sedi.length) html += `<p class="nota">Apri prima una sede.</p>`;
  else for (const c of S.candidati) html += `<div class="persona"><div><b>${esc(c.nome)}</b> <small>${stelle(c.comp)}</small><br><small>${eur(c.costo)}/mese</small></div>
    <button class="primario piccolo" data-az="assumi" data-id="${c.id}">Assumi</button></div>`;
  return ['Personale', html];
}

// ---------- Banca ----------
function pannelloBanca() {
  const max = E.prestitoMassimo(S), tasso = E.tassoPrestito(S), fido = E.fido(S);
  let html = `<div class="kpi">
      <div><span>Cassa</span><b class="${S.cassa < 0 ? 'male' : ''}">${eur(S.cassa)}</b></div>
      <div><span>Fido (scoperto)</span><b>${eur(fido)}</b></div>
      <div><span>Debito residuo</span><b>${eur(E.debito(S))}</b></div>
      <div><span>Giorni oltre il fido</span><b class="${S.banca.giorniSconfino ? 'male' : ''}">${S.banca.giorniSconfino} / 10</b></div>
    </div>
    <p class="nota">Puoi andare in rosso fino al fido, pagando il 12% di interessi. Se resti oltre il fido per 10 giorni la banca chiede il fallimento e la partita finisce.</p>
    <h3>Prestiti</h3>`;
  if (!S.banca.prestiti.length) html += `<p class="nota">Nessun prestito attivo.</p>`;
  for (const p of S.banca.prestiti) html += `<div class="persona"><div><b>${eur(p.capitale)}</b> <small>al ${(p.tasso * 100).toFixed(1).replace('.', ',')}%</small><br><small>Rata ${eur(p.rata)}/mese · residuo ${eur(p.residuo)} · ${p.mesi} rate</small></div>
    <button class="piccolo" data-az="estingui" data-id="${p.id}">Estingui</button></div>`;
  html += `<h3>Chiedi un prestito</h3>`;
  if (!max) html += `<p class="nota">Al momento la banca non ti concede altro credito. Servono ricavi stabili, un locale di proprietà o conti in ordine.</p>`;
  else {
    const importi = [5000, 10000, 25000, 50000, 100000].filter(v => v < max).slice(-3).concat([max]);
    html += `<p class="nota">Massimo ${eur(max)} in 3 anni al ${(tasso * 100).toFixed(1).replace('.', ',')}%.</p><div class="bottoni">` +
      importi.map(v => `<button data-az="prestito" data-v="${v}">${eur(v)}<small>rata ${eur(E.rataDi(v, tasso, 36))}</small></button>`).join('') + '</div>';
  }
  return ['Banca', html];
}

// ---------- Mercato ----------
function pannelloMercato() {
  const a = E.att(S.azienda.chiave);
  const rivali = S.concorrenti.filter(c => c.chiave === S.azienda.chiave);
  let html = '<h3>Cosa succede</h3>';
  const ev = S.eventi.filter(e => e.tipo !== 'bollette' || true);
  if (!ev.length) html += '<p class="nota">Mercato tranquillo.</p>';
  for (const e of ev) {
    const set = e.settore ? D.SETTORI[e.settore].nome.toLowerCase() : 'tutti i settori';
    const t = e.tipo === 'domanda' ? (e.fattore > 1 ? `Domanda in crescita: ${set}` : `Consumi in calo: ${set}`)
      : e.tipo === 'costi' ? (e.fattore > 1 ? `Rincari all'ingrosso: ${set}` : `Prezzi all'ingrosso in calo: ${set}`) : 'Bollette più care';
    html += `<div class="persona"><div>${t}${e.settore === S.azienda.settore || !e.settore ? ' <small class="tuo">ti riguarda</small>' : ''}</div><small>fino al ${dataBreve(e.fine)}</small></div>`;
  }
  html += `<h3>Concorrenti diretti (${rivali.length})</h3>`;
  for (const c of rivali) html += `<div class="persona"><div><b>${esc(c.nome)}</b><br><small>${D.QUARTIERI[S.lotti[c.lotto].q].nome} · ${eur(a.prezzo * c.prezzoRel)} · ${D.QUALITA[c.qualita].nome.toLowerCase()} · reputazione ${giudizio(c.reputazione)}</small></div>
    <button class="piccolo" data-az="centra" data-id="${c.lotto}">Mappa</button></div>`;
  if (!rivali.length) html += '<p class="nota">Nessuno fa il tuo mestiere in città. Per ora.</p>';
  return ['Mercato', html];
}

function pannelloGiornale() {
  return ['La Gazzetta di Vallerossa', S.giornale.map(n => `<div class="notizia ${n.tono}"><small>${dataBreve(n.t)}</small><p>${esc(n.testo)}</p></div>`).join('')];
}

// ---------- Azioni ----------
function azione(el) {
  const az = el.dataset.az, id = Number(el.dataset.id), sede = S.sedi.find(s => s.id === id);
  let r;
  switch (az) {
    case 'apri':
      r = E.apriSede(S, id, el.dataset.modo);
      if (!r.ok) return UI.messaggio(r.msg, true);
      UI.cercaSede = false; D.Mappa.tutto(); D.Mappa.centra(id, true);
      UI.messaggio('Sede aperta! Imposta prezzi e personale nel pannello Sedi.');
      UI.apri('sedi');
      break;
    case 'qualita': sede.qualita = Number(el.dataset.v); break;
    case 'marketing': sede.marketing = Number(el.dataset.v); break;
    case 'produzione': sede.produzione = Number(el.dataset.v); break;
    case 'riordino': sede.riordino = !sede.riordino; break;
    case 'ordina': r = E.ordinaMerce(S, id, 50); if (!r.ok) UI.messaggio(r.msg, true); break;
    case 'centra': UI.chiudi(); D.Mappa.centra(id); break;
    case 'chiudiSede':
      if (!confirm('Chiudere questa sede? Recuperi il deposito e il 30% dell\'attrezzatura; i dipendenti della sede vengono licenziati.')) return;
      const lotto = sede.lotto; E.chiudiSede(S, id); D.Mappa.lotto(lotto); D.Mappa.tutto();
      break;
    case 'nuovaSede': UI.cercaSede = true; UI.chiudi(); UI.messaggio('Tocca un locale libero che lampeggia sulla mappa.'); break;
    case 'assumi':
      if (!S.sedi.length) return;
      r = E.assumi(S, id, (S.sedi.find(s => E.addettiSede(S, s) === 0) || S.sedi[0]).id);
      if (r.ok) UI.messaggio('Assunto! Puoi cambiargli sede dall\'elenco.');
      break;
    case 'licenzia': if (confirm('Licenziare? Costa un mese di stipendio.')) E.licenzia(S, id); break;
    case 'prestito': r = E.chiediPrestito(S, Number(el.dataset.v)); UI.messaggio(r.ok ? 'Prestito accreditato.' : r.msg, !r.ok); break;
    case 'estingui': r = E.estingui(S, id); if (!r.ok) UI.messaggio(r.msg, true); break;
  }
  UI.avviso(); UI.barra(); UI.ridisegna();
  DZ.Motore && DZ.Motore.salva();
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-az]');
  if (el && el.tagName !== 'SELECT' && $('#foglio').contains(el)) azione(el);
});
document.addEventListener('change', (ev) => {
  const el = ev.target;
  if (el.dataset.az === 'sposta') {
    E.sposta(S, el.dataset.dip === 'fondatore' ? 'fondatore' : Number(el.dataset.dip), el.value ? Number(el.value) : null);
    UI.avviso(); UI.ridisegna();
  }
  if (el.dataset.campo) {
    const s = S.sedi.find(x => x.id === Number(el.dataset.id));
    s[el.dataset.campo] = Number(el.value);
    el.blur(); UI.ridisegna();
  }
});
document.addEventListener('input', (ev) => {
  const el = ev.target;
  if (!el.dataset.campo) return;
  const s = S.sedi.find(x => x.id === Number(el.dataset.id));
  s[el.dataset.campo] = Number(el.value);
  const b = el.parentElement.querySelector('b');
  if (b) b.textContent = el.dataset.campo === 'prezzoRel' ? eur(E.prezzoSede(S, s)) : el.value;
});

DZ.UI = UI;
})();
