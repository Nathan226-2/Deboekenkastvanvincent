# De boekenkast van Vincent

Een webapplicatie die alle boeken laat zien die Vincent van Gogh in zijn brieven noemt, als een boekenkast, met zoeken, filters en een detailpagina per boek. Het doel is verbanden te laten zien tussen wat hij las, wat hij erover schreef en wat hij maakte.

Gemaakt in opdracht van het **Huygens Instituut** door vier studenten Information Design aan de Hogeschool van Amsterdam (HvA).

## De site lokaal openen

De site laadt de data met `fetch`, en dat werkt niet als je `index.html` dubbelklikt (`file://`). Start daarom een kleine webserver in de projectmap:

```bash
cd pad/naar/boekenkast-van-vincent
python3 -m http.server
```

Open daarna <http://localhost:8000> in je browser. Stoppen doe je met `Ctrl + C` in de terminal.

## Data opnieuw genereren

De JSON-bestanden in `data/` worden gemaakt uit de TEI-XML in `data/bron/`. Opnieuw maken (bijvoorbeeld na een aanpassing aan het script of aan de periodegrenzen):

```bash
python3 scripts/xml-naar-json.py
```

Alleen de Python-standaardbibliotheek is nodig; je hoeft niets te installeren. Het script drukt aan het eind een controle af (aantal brieven, boeken, werken, editeursverbanden en de tien meest genoemde boeken).

De periodegrenzen staan bovenin het script in de lijst `PERIODES`. Pas je die aan, pas dan ook de namen in `js/data.js` aan.

### Ruglabels uit de Google Sheet

De kop en stickers op de ruggen komen uit onze Google Sheet (tabblad *Controleren*). Na een controleronde werk je de kast zo bij:

```bash
python3 scripts/sheet-naar-json.py            # haalt de sheet op
python3 scripts/sheet-naar-json.py --lokaal   # zonder internet: gebruikt data/controle/ruglabels-controle.csv
```

Het script bewaart een kopie van de sheet in `data/controle/`, werkt in `data/verbanden.json` per boek `kop`, `stickers`, `controleren`, `gecontroleerd` en `opmerking` bij, en drukt een controle af. Rijen met een onbekende sticker, soort of wie blijven ongewijzigd en worden gemeld. Pas labels dus in de sheet aan, niet in de JSON.

**Let op:** `data/verbanden.json` wordt niet door `xml-naar-json.py` gemaakt. Daar houden we ons eigen onderzoek met de hand bij; uitleg over de velden staat in het `_uitleg`-veld bovenin het bestand.

## Mappenstructuur

```
index.html                 de pagina: kastweergave en boekweergave (ontwerp versie 8b)
css/style.css              opmaak; kleuren en lettertypes als CSS-variabelen in :root
js/app.js                  de lijm: toestand (zoeken, filters, volgorde), tekent opnieuw, open boek via #_lit_…
js/data.js                 laadt alle JSON (één plek voor alle data), periodenamen, en rekent per boek
                           soort, werken, ontvangers en "staat vaak in dezelfde brief als" uit
js/kast.js                 tekent de boekenkast: planken per sticker, ruggen, liggende stapels, uitklap bij hover
js/zoeken.js               zoekveld en filters (ook per stad)
js/tafel.js                de boekentafel bij binnenkomst (vier uitgelichte boeken)
js/boek.js                 pagina van één boek
js/teksten.js              onze redactionele keuzes: boeken op de tafel, korte titels, inleidingen
js/ruglabels-iconen.js     ontwerp van kop en stickers op de ruggen (iconen, kleuren, legenda)
data/bron/van-gogh/        de TEI-XML van het Huygens; NOOIT aanpassen
data/boeken.json           gegenereerd: boeken die in de brieven voorkomen
data/brieven.json          gegenereerd: alle 928 brieven
data/werken.json           gegenereerd: kunstwerken die in de brieven voorkomen
data/verbanden.json        handmatig: ons eigen onderzoek
scripts/xml-naar-json.py   zet de XML om naar JSON
scripts/sheet-naar-json.py haalt kop en stickers uit de Google Sheet naar verbanden.json
data/controle/             kopie van de sheet bij de laatste keer bijwerken
```

### Wat staat er in de JSON?

- **boeken.json** — per boek: `id` (bv. `_lit_408`), `titel`, `schrijver` (zoals in de bron), `schrijverNaam` en `pseudoniem` (bij bv. "Louis Marie Julien Viaud (Pierre Loti)"), `volledigeTekst`, `brieven`, `aantalBrieven`, `vermeldingen` (per brief: in de brieftekst of in een noot van de editeurs, met notenummer), `eersteJaar`, `laatsteJaar`, `perPeriode`, `zwaartepunt` (periode met de meeste brieven; bij gelijkspel de vroegste), `stad` (stad waar hij het in de meeste van zijn eigen brieven noemt; bepaalt de kleur van de rug, zie `PLAATS_NAAR_STAD` in het script en `STEDEN` in `js/data.js`), `ontvangers` en `editeursverbanden` (een noot die zowel het boek als een werk van Van Gogh noemt).
- **brieven.json** — per brief: `id` (bv. `let574`), `afzender`, `ontvanger` (met bio-id's zoals `vg_407`), `plaats`, `datum` (originele tekst), `datumIso`, `jaar`, `maand`, `periode`, `url`, `iiifManifest`, en de `boeken` en `werken` die erin voorkomen.
- **werken.json** — per werk: `id` (bv. `ill_2535`), `titel`, `f`- en `jh`-nummer, `jaar`, `datering` (originele tekst), `afbeelding` (bestandsnaam uit de bron), `vanVanGogh` en `brieven`.

### Goed om te weten over de bron

- Bijna alle boekverwijzingen staan in de noten van de editeurs; maar 5 staan in de brieftekst zelf.
- Er zijn drie soorten werk-id's: `ill_` (met afbeelding), `noill_` (zonder afbeelding in de editie) en `sketch_` (schetsjes in de brieven).
- Een handvol verwijzingen in de brieven wijst naar id's die niet in `bibliolist.xml` of `artwork.xml` staan; het script slaat die over en noemt ze in de controle.

## Bronvermelding en licentie

Alle data komt uit **Vincent van Gogh: The Letters** (Van Gogh Museum en Huygens Instituut), <https://vangoghletters.org>, gepubliceerd onder de licentie [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.nl) (Naamsvermelding – NietCommercieel – GelijkDelen).

Omdat wij op deze data voortbouwen, valt wat wij maken onder **dezelfde licentie (CC BY-NC-SA 4.0)**: je mag het delen en aanpassen, mits je de bron noemt, het niet commercieel gebruikt en het onder dezelfde voorwaarden deelt.

## Werkafspraken

- **Elk onderdeel een eigen branch** (bijvoorbeeld `kast`, `zoeken`, `boek`, `verbanden`).
- **Samenvoegen via een pull request**, zodat een ander het kan bekijken voordat het in `main` komt.
- **Kleine commits** met een duidelijke beschrijving van wat er veranderd is.
- Pas geen bestanden van een ander onderdeel aan zonder overleg (zie `CLAUDE.md`).
- De site staat op Netlify; die publiceert de bestanden zoals ze zijn (geen bouwstap).
