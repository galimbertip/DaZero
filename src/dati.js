// GPverse — DaZero · dati di gioco (settori, quartieri, nomi)
'use strict';

var DZ = (typeof window !== 'undefined' ? (window.DZ = window.DZ || {}) : (globalThis.DZ = globalThis.DZ || {}));

DZ.VERSIONE = 'V0.2.0';
DZ.CITTA = 'Vallerossa';

// Settori e tipi di azienda.
// prezzo/costo: per unità (scontrino, coperto, pezzo...). domanda: clienti potenziali per ora di apertura
// nel quartiere (commercio e servizi) oppure ordini potenziali al giorno (manifattura, vende all'ingrosso).
// cap: unità servite o prodotte per ora da un addetto. attrezzatura: investimento iniziale.
DZ.SETTORI = {
  alimentare: { nome: 'Alimentare', desc: 'Si mangia tutti i giorni: tanta domanda, margini stretti.' },
  moda:       { nome: 'Moda', desc: 'Margini alti, clienti esigenti, forte stagionalità.' },
  tech:       { nome: 'Tecnologia', desc: 'Scontrini alti, pochi clienti, concorrenza dura sui prezzi.' },
  casa:       { nome: 'Casa ed edilizia', desc: 'Lavori, mobili e ferramenta: clientela fedele.' },
  benessere:  { nome: 'Benessere', desc: 'Cura della persona: conta molto la reputazione.' },
};

DZ.TIPI = {
  commercio:   { nome: 'Commercio', desc: 'Compri merce dai grossisti e la rivendi in negozio.' },
  manifattura: { nome: 'Produzione', desc: 'Compri materie prime, produci in capannone e vendi ai negozi.' },
  servizi:     { nome: 'Servizi', desc: 'Vendi il lavoro tuo e dei tuoi dipendenti.' },
};

DZ.ATTIVITA = {
  'alimentare.commercio':   { nome: 'Minimarket', breve: 'Market', unita: 'scontrino', prezzo: 15, costo: 11, domanda: 12, cap: 12, attrezzatura: 12000, lotto: 'negozio', orario: [8, 20], chiuso: 0 },
  'alimentare.manifattura': { nome: 'Laboratorio di pasticceria', breve: 'Pasticceria', unita: 'vassoio', prezzo: 9, costo: 3.5, domanda: 300, cap: 4, attrezzatura: 18000, lotto: 'capannone', orario: [6, 16], chiuso: 0 },
  'alimentare.servizi':     { nome: 'Trattoria', breve: 'Trattoria', unita: 'coperto', prezzo: 22, costo: 7, domanda: 3.4, cap: 5, attrezzatura: 22000, lotto: 'negozio', orario: [12, 23], chiuso: 1 },
  'moda.commercio':         { nome: 'Boutique', breve: 'Boutique', unita: 'scontrino', prezzo: 60, costo: 34, domanda: 1.9, cap: 4, attrezzatura: 15000, lotto: 'negozio', orario: [9, 20], chiuso: 0 },
  'moda.manifattura':       { nome: 'Laboratorio di confezione', breve: 'Confezioni', unita: 'capo', prezzo: 32, costo: 14, domanda: 112, cap: 1.5, attrezzatura: 20000, lotto: 'capannone', orario: [8, 18], chiuso: 0 },
  'moda.servizi':           { nome: 'Sartoria e lavanderia', breve: 'Sartoria', unita: 'servizio', prezzo: 14, costo: 2, domanda: 4.1, cap: 3, attrezzatura: 8000, lotto: 'negozio', orario: [9, 19], chiuso: 0 },
  'tech.commercio':         { nome: 'Negozio di elettronica', breve: 'Elettronica', unita: 'scontrino', prezzo: 140, costo: 108, domanda: 1.5, cap: 3, attrezzatura: 20000, lotto: 'negozio', orario: [9, 20], chiuso: 0 },
  'tech.manifattura':       { nome: 'Assemblaggio computer', breve: 'Computer', unita: 'computer', prezzo: 640, costo: 470, domanda: 24, cap: 0.25, attrezzatura: 25000, lotto: 'capannone', orario: [8, 18], chiuso: 0 },
  'tech.servizi':           { nome: 'Assistenza informatica', breve: 'Assistenza PC', unita: 'intervento', prezzo: 55, costo: 6, domanda: 1.3, cap: 0.9, attrezzatura: 6000, lotto: 'negozio', orario: [9, 19], chiuso: 0 },
  'casa.commercio':         { nome: 'Ferramenta', breve: 'Ferramenta', unita: 'scontrino', prezzo: 22, costo: 14, domanda: 6.1, cap: 8, attrezzatura: 14000, lotto: 'negozio', orario: [8, 19], chiuso: 0 },
  'casa.manifattura':       { nome: 'Falegnameria', breve: 'Falegnameria', unita: 'mobile', prezzo: 330, costo: 150, domanda: 15, cap: 0.2, attrezzatura: 26000, lotto: 'capannone', orario: [7, 17], chiuso: 0 },
  'casa.servizi':           { nome: 'Impresa di ristrutturazioni', breve: 'Edilizia', unita: 'ora di lavoro', prezzo: 38, costo: 9, domanda: 1.7, cap: 1, attrezzatura: 10000, lotto: 'negozio', orario: [8, 18], chiuso: 0 },
  'benessere.commercio':    { nome: 'Profumeria ed erboristeria', breve: 'Profumeria', unita: 'scontrino', prezzo: 28, costo: 17, domanda: 4.5, cap: 6, attrezzatura: 12000, lotto: 'negozio', orario: [9, 20], chiuso: 0 },
  'benessere.manifattura':  { nome: 'Cosmetici artigianali', breve: 'Cosmetici', unita: 'confezione', prezzo: 11, costo: 3.8, domanda: 375, cap: 5, attrezzatura: 16000, lotto: 'capannone', orario: [8, 18], chiuso: 0 },
  'benessere.servizi':      { nome: 'Parrucchiere ed estetica', breve: 'Parrucchiere', unita: 'trattamento', prezzo: 32, costo: 4, domanda: 1.75, cap: 1.4, attrezzatura: 9000, lotto: 'negozio', orario: [9, 19], chiuso: 0 },
};

// Quartieri di Vallerossa. Blocchi della città: 9 colonne x 7 righe.
DZ.QUARTIERI = {
  centro:   { nome: 'Centro storico', traffico: 1.6, affitto: 2200, colore: 0xc9a46a },
  stazione: { nome: 'Viale Stazione', traffico: 1.2, affitto: 1500, colore: 0xa8a0c8 },
  borgo:    { nome: 'Borgo Alto', traffico: 1.0, affitto: 1100, colore: 0x9cc48a },
  portasud: { nome: 'Porta Sud', traffico: 1.0, affitto: 1050, colore: 0x8ab8c4 },
  sanrocco: { nome: 'San Rocco', traffico: 0.7, affitto: 750, colore: 0xc4a08a },
  fornaci:  { nome: 'Le Fornaci', traffico: 0.3, affitto: 1400, colore: 0x9a9a9a },
};

DZ.quartiereDiBlocco = function (bx, by) {
  if (bx >= 7) return 'fornaci';
  if (bx >= 3 && bx <= 5 && by >= 2 && by <= 4) return 'centro';
  if (bx === 6 && by >= 2 && by <= 4) return 'stazione';
  if (by <= 1) return 'borgo';
  if (by >= 5) return 'portasud';
  return 'sanrocco';
};

// Andamento stagionale della domanda, da gennaio a dicembre
DZ.STAGIONE = {
  commercio:   [0.9, 0.88, 0.97, 1, 1, 0.97, 0.92, 0.72, 1, 1.02, 1.08, 1.4],
  manifattura: [1, 1, 1, 1, 1, 1, 0.92, 0.6, 1.02, 1.04, 1.1, 1.15],
  servizi:     [0.92, 0.95, 1, 1.02, 1.05, 1.05, 0.95, 0.7, 1, 1, 1, 1.15],
};

// Qualità della merce o del lavoro: moltiplica costo e attrattiva
DZ.QUALITA = [
  { nome: 'Economica', costo: 0.8, attr: 0.8 },
  { nome: 'Standard', costo: 1, attr: 1 },
  { nome: 'Premium', costo: 1.35, attr: 1.3 },
];

DZ.MARKETING = [
  { nome: 'Nessuno', costo: 0, spinta: 0 },
  { nome: 'Volantini', costo: 250, spinta: 0.004 },
  { nome: 'Social e volantini', costo: 700, spinta: 0.009 },
  { nome: 'Campagna locale', costo: 1800, spinta: 0.016 },
];

DZ.CAPITALE = {
  risparmi: { nome: 'Risparmi tuoi', desc: '25.000 € tuoi. Nessun debito, nessun socio.', cassa: 25000, prestito: 0, socio: 0 },
  prestito: { nome: 'Prestito bancario', desc: '10.000 € tuoi + 40.000 € dalla banca, al 6,5% in 5 anni.', cassa: 50000, prestito: 40000, socio: 0 },
  socio:    { nome: 'Socio finanziatore', desc: '15.000 € tuoi + 35.000 € di un socio, che prende il 40% degli utili.', cassa: 50000, prestito: 0, socio: 0.4 },
};

DZ.COSTO_PERSONALE = [0, 1900, 2100, 2350, 2700, 3100]; // costo mensile azienda per competenza 1-5
DZ.UTENZE = { negozio: 350, capannone: 650 };
DZ.TASSE = 0.24;

DZ.NOMI = ['Marco', 'Giulia', 'Luca', 'Francesca', 'Andrea', 'Sara', 'Matteo', 'Chiara', 'Davide', 'Elena', 'Simone', 'Valentina',
  'Federico', 'Martina', 'Stefano', 'Alessia', 'Paolo', 'Silvia', 'Roberto', 'Laura', 'Giorgio', 'Anna', 'Fabio', 'Elisa',
  'Nicola', 'Serena', 'Riccardo', 'Ilaria', 'Massimo', 'Beatrice', 'Antonio', 'Camilla', 'Emanuele', 'Noemi', 'Gabriele', 'Marta'];
DZ.COGNOMI = ['Rossi', 'Bianchi', 'Ferrari', 'Esposito', 'Romano', 'Colombo', 'Ricci', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Conti',
  'De Luca', 'Costa', 'Giordano', 'Mancini', 'Rizzo', 'Lombardi', 'Moretti', 'Barbieri', 'Fontana', 'Santoro', 'Mariani', 'Rinaldi',
  'Caruso', 'Ferri', 'Galli', 'Martini', 'Leone', 'Longo', 'Gentile', 'Martinelli', 'Vitale', 'Serra', 'Coppola', 'Villa'];
DZ.NOMI_INSEGNA = ['da', 'Bottega', 'Casa', 'Officina', 'Atelier', 'Punto', 'Il Mondo di', 'Spazio', 'Studio', 'La Corte di'];
