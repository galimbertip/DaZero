# GPverse — DaZero

**Versione: V0.3.0** — prototipo giocabile, città in vista isometrica.

DaZero è un gestionale open world: crei la tua azienda da zero e la fai crescere come vuoi tu, senza missioni né storia prefissata. Scegli settore e tipo di azienda, trovi un locale, assumi, fissi i prezzi, chiedi prestiti, apri altre sedi. Se l'azienda fallisce, la partita finisce.

La città è **Vallerossa**, un'Italia di oggi inventata. L'orologio parte dalla data e dall'ora reali del momento in cui crei la partita, poi va per conto suo.

## Come giocare

Online, da PC e telefono: **https://galimbertip.github.io/DaZero/** (GitHub Pages, ramo `main`). Ogni push su `main` aggiorna il gioco in un paio di minuti.

Sul telefono apri il link e scegli "Aggiungi a schermata Home" (o "Installa app"): DaZero si installa con la sua icona e si apre a tutto schermo.

In locale, dalla cartella del repo:

```
python3 -m http.server 8000
```

Poi apri `http://localhost:8000`. Su Windows usa `py -m http.server 8000`.

| Comando | Come |
| --- | --- |
| Spostarsi sulla mappa | Trascina con un dito o col mouse |
| Zoom | Pizzica con due dita o rotella del mouse |
| Vedere un edificio | Toccalo |
| Tempo | Pausa, ×1, ×2, ×4 in alto. Di notte e quando sei chiuso il tempo corre più veloce |
| Gestione | Sedi, Conti, Staff, Banca, Mercato, Giornale in basso |

## Cosa c'è nella V0.1.0

- Creazione dell'azienda: tuo nome, nome dell'azienda, 5 settori (alimentare, moda, tecnologia, casa ed edilizia, benessere) × 3 tipi (commercio, produzione, servizi) = 15 attività diverse.
- Tre modi di partire: risparmi tuoi, prestito bancario, socio finanziatore che prende il 40% degli utili.
- Vallerossa: 6 quartieri con passaggio e affitti diversi (Centro storico, Viale Stazione, Borgo Alto, Porta Sud, San Rocco, zona industriale Le Fornaci). Locali da affittare o comprare.
- Economia viva: i clienti di ogni quartiere si dividono tra te, i concorrenti e chi compra altrove, in base a prezzo, qualità, reputazione e notorietà. Stagioni (dicembre forte, agosto debole), mode, crisi dei consumi, rincari, bollette, ispezioni, guasti, recensioni.
- Concorrenti gestiti dal computer che abbassano i prezzi, assumono, falliscono e aprono dove vedono che si guadagna.
- Personale con competenza da 1 a 5 stelle, candidati nuovi ogni lunedì; il fondatore lavora gratis in una sede.
- Commercio con scorte e riordino automatico; produzione in capannone con vendita all'ingrosso; servizi a ore.
- Conti mensili (ricavi, merce, personale, affitti, utenze, pubblicità, interessi, tasse, quota del socio) e grafico della cassa.
- Banca: fido, prestiti a 3 anni, estinzione anticipata. Dieci giorni oltre il fido = fallimento e fine partita, con articolo della Gazzetta e Albo delle imprese fallite.
- Salvataggio automatico, codice di salvataggio per passare da PC a telefono.
- Installabile come app con icona propria.

## Salvataggi

- Il gioco salva da solo ogni 20 secondi, dopo ogni azione e quando chiudi o metti in secondo piano la pagina.
- Il salvataggio resta nel browser del dispositivo: PC e telefono hanno ognuno il suo.
- Per spostare una partita usa **Codice di salvataggio** (schermata iniziale o Menu): copi il codice su un dispositivo, lo incolli sull'altro e premi Carica.
- Quando l'azienda fallisce il salvataggio viene cancellato e l'azienda finisce nell'Albo delle imprese.

## Struttura

- `index.html`: interfaccia e stile.
- `src/dati.js`: settori, attività, quartieri, costi. Qui si bilancia il gioco.
- `src/economia.js`: motore economico (nessuna grafica).
- `src/sprite.js`: i disegni in pixel art (case, negozi, piazza, stazione, auto, persone).
- `src/mappa.js`: la città in Phaser 3, vista isometrica.
- `src/ui.js`: pannelli di gestione.
- `src/main.js`: tempo, salvataggi, schermate iniziali e fine partita.
- `manifest.webmanifest`, `sw.js`, `icone/`: installazione come app.
- `vendor/phaser.min.js`: motore Phaser 3.90, usato se il CDN non è raggiungibile.

## Grafica

Edifici, strade, persone e veicoli sono in pixel art disegnata dal codice (`src/sprite.js`), con la luce che cambia tra giorno e notte. Eventuali grafiche future possono arrivare da Arena AI: istruzioni e prompt in `docs/STILE.md`.

## Versionamento

Formato **V.maior.minor.patch**, con la versione sempre visibile nel titolo della pagina e nella schermata iniziale. Le modifiche sono registrate in `CHANGELOG.md`.
