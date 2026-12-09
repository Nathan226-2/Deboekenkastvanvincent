// zoeken.js — zoekbalk en filters.
// Startpunt: zoeken op titel en schrijver. De filters (bv. op periode, ontvanger,
// soort verband) komen in het lege filtervlak #filters in index.html.

// Hoofdletters en accenten negeren: "emile" vindt ook "Émile".
function normaliseer(tekst) {
  return (tekst || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export function boekPast(boek, zoekterm) {
  const term = normaliseer(zoekterm.trim());
  if (!term) return true;
  const hooiberg = normaliseer([boek.titel, boek.schrijver, boek.pseudoniem].join(' '));
  return hooiberg.includes(term);
}

/**
 * Koppelt het zoekveld aan de lijst boeken.
 * opWijzig(gefilterdeBoeken) wordt aangeroepen bij elke wijziging.
 */
export function koppelZoeken(invoer, boeken, opWijzig) {
  invoer.addEventListener('input', () => {
    opWijzig(boeken.filter((b) => boekPast(b, invoer.value)));
  });
}
