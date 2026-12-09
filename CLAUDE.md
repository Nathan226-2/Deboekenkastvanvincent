# Afspraken voor Claude Code in dit project

Project: "De boekenkast van Vincent" — statische site (Netlify) over de boeken die Van Gogh in zijn brieven noemt. Zie README.md.

## Techniek
- Geen frameworks, geen npm, geen bouwstap: gewone HTML, CSS en JavaScript (ES-modules).
- Kleuren en lettertypes alleen via de CSS-variabelen in `:root` van `css/style.css`. `--oker` en `--licht` niet als tekstkleur op de achtergrond (te weinig contrast).
- Toegankelijk: echte `<button>`s, labels bij invoervelden, contrast minstens 4.5:1.
- Data uit JSON altijd met `textContent` in de pagina zetten, niet met `innerHTML`.

## Data
- `data/bron/` NOOIT aanpassen.
- `data/boeken.json`, `data/brieven.json` en `data/werken.json` alleen via `python3 scripts/xml-naar-json.py`; niet met de hand bewerken.
- `data/verbanden.json` is handmatig (ons eigen onderzoek); uitleg staat in het `_uitleg`-veld.
- Alle data wordt geladen in `js/data.js`; andere modules doen zelf geen `fetch`.
- Gebruik altijd de ID's van het Huygens: brieven `let574`, boeken `_lit_408`, werken `ill_2535`, personen `vg_407`.

## Taal
- Alle teksten in de interface in het Nederlands.

## Wie werkt aan wat
- `js/kast.js`, `js/zoeken.js`, `js/boek.js` en `data/verbanden.json` zijn aparte taken van verschillende teamleden.
- Pas zonder overleg geen bestand van een ander onderdeel aan. Is dat wel nodig, meld dan wat en waarom.

## Werkwijze
- Leg uit wat je doet en waarom.
- Commit en push niet zelf; dat doen we zelf (eigen branch, pull request, kleine commits).
