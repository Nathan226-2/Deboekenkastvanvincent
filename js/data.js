// data.js — één plek voor alle data.
// Laadt de JSON-bestanden en voegt ons eigen onderzoek (verbanden.json) samen met boeken.json.
// Andere modules halen hun data hier vandaan en doen zelf geen fetch.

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

async function haal(pad) {
  const antwoord = await fetch(pad);
  if (!antwoord.ok) throw new Error(`Kon ${pad} niet laden (${antwoord.status})`);
  return antwoord.json();
}

/**
 * Laadt alle data. Geeft terug:
 *   boeken       lijst van boeken (meest genoemd eerst), elk met .onderzoek (uit verbanden.json of null)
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

  for (const boek of boeken) {
    // Sleutels die met '_' beginnen (zoals _uitleg) zijn geen boeken; die komen hier niet langs,
    // omdat we alleen opzoeken op echte boek-id's.
    boek.onderzoek = verbanden[boek.id] ?? null;
  }

  return {
    boeken,
    boekPerId: new Map(boeken.map((b) => [b.id, b])),
    briefPerId: new Map(brieven.map((b) => [b.id, b])),
    werkPerId: new Map(werken.map((w) => [w.id, w])),
    periodes: PERIODES,
  };
}
