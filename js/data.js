// data.js — één plek voor alle data.
// Laadt de JSON-bestanden, voegt ons eigen onderzoek (verbanden.json) samen met boeken.json
// en rekent per boek een paar dingen uit die de kast nodig heeft (zie verrijk() hieronder).
// Andere modules halen hun data hier vandaan en doen zelf geen fetch.
// De JSON zelf wordt NIET aangepast; die komt uit scripts/xml-naar-json.py.

// Periodes in Van Goghs leven, in volgorde. De id's komen overeen met PERIODES in
// scripts/xml-naar-json.py; pas je daar een periode aan, pas dan ook deze lijst aan.
export const PERIODES = [
  { id: 'kunsthandel',     naam: 'Kunsthandel',          jaren: '1872–1879' },
  { id: 'borinage-etten',  naam: 'Borinage en Etten',    jaren: '1879–1881' },
  { id: 'denhaag-drenthe', naam: 'Den Haag en Drenthe',  jaren: '1882–1883' },
  { id: 'nuenen',          naam: 'Nuenen',               jaren: '1883–1885' },
  { id: 'antwerpen',       naam: 'Antwerpen',            jaren: '1885–1886' },
  { id: 'parijs',          naam: 'Parijs',               jaren: '1886–1888' },
  { id: 'arles',           naam: 'Arles',                jaren: '1888–1889' },
  { id: 'saint-remy',      naam: 'Saint-Rémy',           jaren: '1889–1890' },
  { id: 'auvers',          naam: 'Auvers-sur-Oise',      jaren: '1890' },
];

// Soort boek: bepaalt de kleur van de rug.
export const SOORTEN = [
  { naam: 'Alleen in de brieven',              kort: 'alleen in de brieven' },
  { naam: 'In de bron gekoppeld aan een werk', kort: 'in de bron gekoppeld aan een werk' },
  { naam: 'Te zien op een werk',               kort: 'te zien op een werk' },
];

// Ontvangers voor het filter "Geschreven aan" (bio-id's van het Huygens).
export const ONTVANGERS = [
  { id: 'theo',     naam: 'Theo',             ids: ['vg_421', 'vg_416'] }, // Theo; Theo en Jo
  { id: 'rappard',  naam: 'Van Rappard',      ids: ['vg_1306'] },
  { id: 'wil',      naam: 'Wil',              ids: ['vg_407'] },
  { id: 'bernard',  naam: 'Bernard',          ids: ['vg_831'] },
  { id: 'anderen',  naam: 'Anderen',          ids: [] },               // alles wat hierboven niet past
  { id: 'vincent',  naam: 'Aan Vincent zelf', ids: ['vg_2000'] },
];

const VAN_GOGH = 'vg_2000';

// "Staat vaak in dezelfde brief als": boeken die minstens zoveel brieven delen, hoogstens zoveel.
const BUREN_MIN_GEDEELD = 3;
const BUREN_MAX = 3;

async function haal(pad) {
  const antwoord = await fetch(pad);
  if (!antwoord.ok) throw new Error(`Kon ${pad} niet laden (${antwoord.status})`);
  return antwoord.json();
}

function ontvangerVan(brief) {
  if (brief.afzenderIds?.[0] !== VAN_GOGH) return 'vincent';
  const ids = brief.ontvangerIds ?? [];
  const groep = ONTVANGERS.find((o) => o.ids.some((id) => ids.includes(id)));
  return groep ? groep.id : 'anderen';
}

/**
 * Voegt aan elk boek toe (afgeleid, niet opgeslagen):
 *   onderzoek       het item uit verbanden.json of null
 *   brievenEcht     alleen de echte brieven (let…), op datum; zonder losse manuscripten (RM…)
 *   manuscripten    de losse manuscripten (RM…)
 *   aantal          aantal echte brieven
 *   soort           0 alleen in de brieven, 1 in de bron gekoppeld aan een werk, 2 te zien op een werk
 *   werkIds         werken uit de editeursnoten en uit ons onderzoek (zonder dubbelen)
 *   briefInfo       per echte brief { id, periode, ontvanger } (ontvanger: id uit ONTVANGERS),
 *                   zodat filters op periode en ontvanger samen naar dezelfde brief kijken
 *   eersteDatum     datumIso van de eerste echte brief (voor de volgorde "tijd")
 *   buren           boek-id's die vaak in dezelfde brief staan
 */
function verrijk(boeken, briefPerId, verbanden) {
  for (const boek of boeken) {
    // Sleutels die met '_' beginnen (zoals _uitleg) zijn geen boeken; die komen hier niet langs,
    // omdat we alleen opzoeken op echte boek-id's.
    boek.onderzoek = verbanden[boek.id] ?? null;

    const echte = boek.brieven
      .filter((id) => id.startsWith('let'))
      .map((id) => briefPerId.get(id))
      .filter(Boolean)
      .sort((a, b) => (a.datumIso ?? '').localeCompare(b.datumIso ?? '') || a.id.localeCompare(b.id));

    boek.brievenEcht = echte.map((b) => b.id);
    boek.manuscripten = boek.brieven.filter((id) => id.startsWith('RM'));
    boek.aantal = echte.length;
    boek.briefInfo = echte.map((b) => ({ id: b.id, periode: b.periode, ontvanger: ontvangerVan(b) }));
    boek.eersteDatum = echte[0]?.datumIso ?? null;

    const werken = [
      ...boek.editeursverbanden.map((v) => v.werk),
      ...(boek.onderzoek?.werken ?? []),
    ];
    boek.werkIds = [...new Set(werken)];

    if (boek.onderzoek?.soort === 'in beeld') boek.soort = 2;
    else if (boek.werkIds.length) boek.soort = 1;
    else boek.soort = 0;
  }

  // Buren: tel per boekpaar hoeveel echte brieven ze delen.
  const perBrief = new Map();
  for (const boek of boeken) {
    for (const brief of boek.brievenEcht) {
      if (!perBrief.has(brief)) perBrief.set(brief, []);
      perBrief.get(brief).push(boek.id);
    }
  }
  for (const boek of boeken) {
    const gedeeld = new Map();
    for (const brief of boek.brievenEcht) {
      for (const ander of perBrief.get(brief)) {
        if (ander !== boek.id) gedeeld.set(ander, (gedeeld.get(ander) ?? 0) + 1);
      }
    }
    boek.buren = [...gedeeld]
      .filter(([, n]) => n >= BUREN_MIN_GEDEELD)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en', { numeric: true }))
      .slice(0, BUREN_MAX)
      .map(([id]) => id);
  }
}

/**
 * Laadt alle data. Geeft terug:
 *   boeken       lijst van boeken, elk verrijkt (zie verrijk)
 *   boekPerId    Map boek-id -> boek
 *   briefPerId   Map brief-id -> brief
 *   werkPerId    Map werk-id -> werk
 *   periodes     PERIODES (zie boven)
 */
export async function laadData() {
  const [boeken, brieven, werken, verbanden] = await Promise.all([
    haal('data/boeken.json'),
    haal('data/brieven.json'),
    haal('data/werken.json'),
    haal('data/verbanden.json'),
  ]);

  const briefPerId = new Map(brieven.map((b) => [b.id, b]));
  verrijk(boeken, briefPerId, verbanden);

  return {
    boeken,
    boekPerId: new Map(boeken.map((b) => [b.id, b])),
    briefPerId,
    werkPerId: new Map(werken.map((w) => [w.id, w])),
    periodes: PERIODES,
  };
}
