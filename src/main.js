// GPverse — DaZero · avvio, tempo, salvataggi, schermate iniziali
'use strict';

(function () {
const D = DZ, E = DZ.E;
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CHIAVE = 'dazero.salvataggio', ALBO = 'dazero.albo', PREFISSO = 'DAZERO1:';
// Millisecondi reali per un'ora di gioco a velocità ×1. Di notte e quando sei chiuso il tempo corre 6 volte più veloce.
const MS_ORA = 5000;

let S = null, accumulo = 0, ultimoSalvataggio = 0, oreDaRidisegno = 0;

// ---------- Salvataggi ----------
function leggi() { try { const t = localStorage.getItem(CHIAVE); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function scrivi(d) { try { localStorage.setItem(CHIAVE, JSON.stringify(d)); return true; } catch (e) { return false; } }
function cancella() { try { localStorage.removeItem(CHIAVE); } catch (e) { /* niente */ } }
function codiceDa(d) { return PREFISSO + btoa(unescape(encodeURIComponent(JSON.stringify(d)))); }
function daCodice(t) {
  t = (t || '').trim();
  if (!t.startsWith(PREFISSO)) return null;
  try { const d = JSON.parse(decodeURIComponent(escape(atob(t.slice(PREFISSO.length))))); return d && d.azienda && d.lotti ? d : null; } catch (e) { return null; }
}
function albo() { try { return JSON.parse(localStorage.getItem(ALBO) || '[]'); } catch (e) { return []; } }
function aggiungiAlbo(v) { const a = albo(); a.unshift(v); try { localStorage.setItem(ALBO, JSON.stringify(a.slice(0, 30))); } catch (e) { /* niente */ } }

// ---------- Tempo ----------
function msPerOra() {
  const vel = S.velocita || 1;
  const veloce = !S.sedi.length || !E.apertaOra(S.azienda.chiave, new Date(S.ora));
  return MS_ORA / vel / (veloce ? 6 : 1);
}

const Motore = {
  frame(delta) {
    if (!S || S.fallito || !S.velocita || !$('#schermo').hidden) return;
    accumulo += Math.min(delta, 250);
    let passi = 0;
    while (accumulo >= msPerOra() && passi < 8) {
      accumulo -= msPerOra(); passi++;
      const r = E.avanzaOra(S);
      for (const v of r.vendite.slice(0, 4)) {
        const sede = S.sedi.find(s => s.id === v.sede);
        if (sede) D.Mappa.vendita(sede.lotto, '+' + E.euro(v.incasso));
      }
      oreDaRidisegno++;
      if (S.fallito) { fineGioco(); return; }
    }
    if (passi) {
      UI().avviso();
      if (oreDaRidisegno >= 1) { oreDaRidisegno = 0; UI().ridisegna(); }
    }
    UI().barra(S.ora + Math.min(1, accumulo / msPerOra()) * E.ORA);
    if (performance.now() - ultimoSalvataggio > 20000) Motore.salva();
  },
  salva() {
    if (!S || S.fallito) return;
    ultimoSalvataggio = performance.now();
    if (!scrivi(S)) UI().messaggio('Salvataggio non riuscito: memoria del browser piena?', true);
  },
  velocita(v) { if (!S) return; S.velocita = v; UI().barra(); },
};
DZ.Motore = Motore;
const UI = () => DZ.UI;

function avviaPartita(stato) {
  S = stato; accumulo = 0;
  if (!S.velocita) S.velocita = 1;
  $('#schermo').hidden = true;
  $('#hud').hidden = false;
  D.Mappa.imposta(S);
  UI().imposta(S);
  UI().chiudi();
  if (S.sedi.length) D.Mappa.centra(S.sedi[0].lotto);
  Motore.salva();
}

// ---------- Schermate ----------
function schermo(html) {
  const s = $('#schermo');
  s.innerHTML = `<div class="box">${html}</div>`;
  s.hidden = false;
  $('#hud').hidden = true;
  UI().chiudi && UI().chiudi();
}

function titolo() {
  if (S && !S.fallito) Motore.salva();
  const sal = leggi();
  schermo(`
    <div class="logo"><small>GPverse</small><h1>DaZero</h1><p>Crea la tua azienda. Falla crescere. Non fallire.</p><span class="ver">${D.VERSIONE}</span></div>
    ${sal && !sal.fallito ? `<button class="primario grande" id="bContinua">Continua<small>${esc(sal.azienda.nome)} · ${new Date(sal.ora).toLocaleDateString('it-IT')}</small></button>` : ''}
    <button class="grande ${sal ? '' : 'primario'}" id="bNuova">Nuova partita</button>
    <div class="bottoni"><button id="bCodice">Codice di salvataggio</button><button id="bAlbo">Albo delle imprese</button></div>`);
  if ($('#bContinua')) $('#bContinua').onclick = () => avviaPartita(sal);
  $('#bNuova').onclick = () => {
    if (sal && !sal.fallito && !confirm(`Iniziare da zero? La partita con ${sal.azienda.nome} verrà cancellata.`)) return;
    creazione();
  };
  $('#bCodice').onclick = () => pannelloCodice(sal);
  $('#bAlbo').onclick = pannelloAlbo;
}

function pannelloCodice(sal) {
  schermo(`
    <h2>Codice di salvataggio</h2>
    <p class="nota">Il gioco salva da solo su questo dispositivo. Per continuare altrove copia il codice, incollalo sull'altro dispositivo e premi Carica.</p>
    <textarea id="codice" spellcheck="false" placeholder="${PREFISSO}...">${sal ? codiceDa(sal) : ''}</textarea>
    <div class="bottoni"><button id="bCopia">Copia</button><button class="primario" id="bCarica">Carica</button><button id="bIndietro">Indietro</button></div>
    <p id="esito" class="nota"></p>`);
  $('#bCopia').onclick = async () => {
    const t = $('#codice'); t.select();
    try { await navigator.clipboard.writeText(t.value); $('#esito').textContent = 'Codice copiato.'; }
    catch (e) { document.execCommand('copy'); $('#esito').textContent = 'Codice selezionato: copialo.'; }
  };
  $('#bCarica').onclick = () => {
    const d = daCodice($('#codice').value);
    if (!d) { $('#esito').textContent = `Codice non valido: deve iniziare con ${PREFISSO}`; return; }
    scrivi(d); avviaPartita(d);
  };
  $('#bIndietro').onclick = () => (S && !S.fallito ? avviaPartita(S) : titolo());
}

function pannelloAlbo() {
  const a = albo();
  schermo(`<h2>Albo delle imprese</h2>
    <p class="nota">Le aziende che hai fondato e che non ce l'hanno fatta.</p>
    ${a.length ? a.map(x => `<div class="persona"><div><b>${esc(x.nome)}</b> <small>${esc(x.attivita)}</small><br><small>${esc(x.da)} → ${esc(x.a)} · ${x.durata}</small></div><small>fatturato<br><b>${E.euro(x.fatturato)}</b></small></div>`).join('') : '<p>Ancora nessuna. Speriamo resti così.</p>'}
    <div class="bottoni"><button id="bIndietro">Indietro</button></div>`);
  $('#bIndietro').onclick = titolo;
}

function creazione() {
  const scelta = { fondatore: '', azienda: '', settore: null, tipo: null, capitale: null };
  const passo1 = () => {
    schermo(`<h2>1 · Chi sei</h2>
      <label>Il tuo nome<input id="iNome" maxlength="30" placeholder="Mario Rossi" value="${esc(scelta.fondatore)}"></label>
      <label>Nome dell'azienda<input id="iAzienda" maxlength="28" placeholder="Rossi Srl" value="${esc(scelta.azienda)}"></label>
      <p class="nota">La partita parte da adesso: ${new Date().toLocaleString('it-IT', { dateStyle: 'full', timeStyle: 'short' })}. Poi il tempo va per conto suo.</p>
      <div class="bottoni"><button id="bIndietro">Annulla</button><button class="primario" id="bAvanti">Avanti</button></div><p id="esito" class="nota"></p>`);
    $('#bIndietro').onclick = titolo;
    $('#bAvanti').onclick = () => {
      scelta.fondatore = $('#iNome').value.trim(); scelta.azienda = $('#iAzienda').value.trim();
      if (!scelta.fondatore || !scelta.azienda) { $('#esito').textContent = 'Scrivi il tuo nome e quello dell\'azienda.'; return; }
      passo2();
    };
  };
  const passo2 = () => {
    schermo(`<h2>2 · Settore di mercato</h2>
      ${Object.entries(D.SETTORI).map(([k, s]) => `<button class="carta ${scelta.settore === k ? 'acceso' : ''}" data-k="${k}"><b>${s.nome}</b><small>${s.desc}</small></button>`).join('')}
      <div class="bottoni"><button id="bIndietro">Indietro</button></div>`);
    document.querySelectorAll('.carta').forEach(b => b.onclick = () => { scelta.settore = b.dataset.k; passo3(); });
    $('#bIndietro').onclick = passo1;
  };
  const passo3 = () => {
    schermo(`<h2>3 · Tipo di azienda</h2><p class="nota">${D.SETTORI[scelta.settore].nome}</p>
      ${Object.entries(D.TIPI).map(([k, t]) => {
        const a = D.ATTIVITA[scelta.settore + '.' + k];
        return `<button class="carta" data-k="${k}"><b>${t.nome}: ${a.nome}</b><small>${t.desc}</small>
          <small>Attrezzatura ${E.euro(a.attrezzatura)} · ${a.lotto === 'capannone' ? 'capannone a Le Fornaci' : 'negozio in città'} · ${E.euro(a.prezzo)} a ${a.unita}</small></button>`;
      }).join('')}
      <div class="bottoni"><button id="bIndietro">Indietro</button></div>`);
    document.querySelectorAll('.carta').forEach(b => b.onclick = () => { scelta.tipo = b.dataset.k; passo4(); });
    $('#bIndietro').onclick = passo2;
  };
  const passo4 = () => {
    const a = D.ATTIVITA[scelta.settore + '.' + scelta.tipo];
    schermo(`<h2>4 · Con che soldi parti</h2><p class="nota">${a.nome}: servono almeno ${E.euro(a.attrezzatura)} di attrezzatura più il deposito o l'acquisto del locale.</p>
      ${Object.entries(D.CAPITALE).map(([k, c]) => `<button class="carta" data-k="${k}"><b>${c.nome}</b><small>${c.desc}</small></button>`).join('')}
      <div class="bottoni"><button id="bIndietro">Indietro</button></div>`);
    document.querySelectorAll('.carta').forEach(b => b.onclick = () => {
      scelta.capitale = b.dataset.k;
      cancella();
      const nuovo = E.creaPartita(scelta);
      avviaPartita(nuovo);
      UI().messaggio('Benvenuto a Vallerossa. Cerca un locale libero sulla mappa.');
    });
    $('#bIndietro').onclick = passo3;
  };
  passo1();
}

function durata(da, a) {
  const giorni = Math.round((a - da) / 86400000);
  if (giorni < 60) return giorni + ' giorni';
  const mesi = Math.round(giorni / 30.4);
  return mesi < 24 ? mesi + ' mesi' : (Math.round(mesi / 12 * 10) / 10).toString().replace('.', ',') + ' anni';
}

function fineGioco() {
  const f = S.fallito, a = E.att(S.azienda.chiave);
  const v = {
    nome: S.azienda.nome, attivita: a.nome, da: new Date(S.azienda.fondata).toLocaleDateString('it-IT'), a: new Date(f.t).toLocaleDateString('it-IT'),
    durata: durata(S.azienda.fondata, f.t), fatturato: Math.round(S.stat.fatturato),
  };
  aggiungiAlbo(v);
  cancella();
  schermo(`
    <div class="necrologio">
      <small>La Gazzetta di Vallerossa · ${v.a}</small>
      <h2>Fallita ${esc(S.azienda.nome)}</h2>
      <p>${esc(f.motivo)}</p>
      <p>Fondata da ${esc(S.fondatore.nome)} il ${v.da}, l'attività di ${esc(a.nome.toLowerCase())} è durata ${v.durata}.</p>
    </div>
    <div class="righe">
      <div><span>Fatturato totale</span><b>${E.euro(S.stat.fatturato)}</b></div>
      <div><span>Clienti serviti</span><b>${S.stat.clienti.toLocaleString('it-IT')}</b></div>
      <div><span>Cassa massima raggiunta</span><b>${E.euro(S.stat.piccoCassa)}</b></div>
      <div><span>Sedi al massimo</span><b>${S.stat.maxSedi}</b></div>
      <div><span>Dipendenti al massimo</span><b>${S.stat.maxDipendenti}</b></div>
    </div>
    <button class="primario grande" id="bRicomincia">Ricomincia da zero</button>
    <div class="bottoni"><button id="bTitolo">Schermata iniziale</button></div>`);
  $('#bRicomincia').onclick = creazione;
  $('#bTitolo').onclick = () => { S = null; titolo(); };
}

function menu() {
  schermo(`<h2>${esc(S.azienda.nome)}</h2>
    <p class="nota">${D.VERSIONE} · salvataggio automatico su questo dispositivo</p>
    <button class="primario grande" id="bRiprendi">Riprendi</button>
    <div class="bottoni"><button id="bCodice">Codice di salvataggio</button><button id="bTitolo">Schermata iniziale</button></div>
    <div class="bottoni"><button class="pericolo" id="bResa">Porta i libri in tribunale</button></div>`);
  $('#bRiprendi').onclick = () => avviaPartita(S);
  $('#bCodice').onclick = () => pannelloCodice(S);
  $('#bTitolo').onclick = titolo;
  $('#bResa').onclick = () => {
    if (!confirm('Dichiarare fallimento volontario? La partita finisce.')) return;
    E.dichiaraFallimento(S, 'Il fondatore ha portato i libri in tribunale.');
    fineGioco();
  };
}

// ---------- Collegamenti ----------
window.addEventListener('dz-lotto', (e) => { if (S && $('#schermo').hidden) UI().lotto(e.detail); });
window.addEventListener('DOMContentLoaded', () => {
  document.title = 'GPverse — DaZero ' + D.VERSIONE;
  document.querySelectorAll('#vel button').forEach(b => b.onclick = () => Motore.velocita(Number(b.dataset.v)));
  document.querySelectorAll('#nav button').forEach(b => b.onclick = () => (UI().aperto() && b.classList.contains('attivo') ? UI().chiudi() : UI().apri(b.dataset.tab)));
  $('#foglio .chiudi').onclick = () => UI().chiudi();
  $('#bMenu').onclick = menu;
  D.Mappa.avvia();
  titolo();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) Motore.salva(); });
window.addEventListener('pagehide', () => Motore.salva());

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
})();
