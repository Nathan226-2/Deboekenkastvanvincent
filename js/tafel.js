// tafel.js — de boekentafel bij binnenkomst: vier boeken op een houten tafel, elk met zijn
// kaft (schuin) en een eigen wit kaartje met het verband. Welke boeken en de teksten staan in
// teksten.js (TAFEL). "Bekijk het verband" opent de boekpagina.

import { TAFEL, KORTE_TITELS } from './teksten.js';
import { stadVan } from './data.js';
import { schrijverVan, jarenVan } from './kast.js';

function maak(tag, klasse, tekst) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (tekst != null) e.textContent = tekst;
  return e;
}

// {aantal} en {jaren} in de tekst invullen uit de data.
function vulIn(tekst, boek) {
  return tekst
    .replace('{aantal}', String(boek.aantal))
    .replace('{jaren}', jarenVan(boek));
}

/**
 * De kaft: de echte kaft (images/kaften/, via data.js) als die er is, anders een getekende kaft in de
 * kleur van het land. Puur versiering (de titel staat op het kaartje), dus aria-hidden.
 */
function maakKaft(item, i) {
  const titel = KORTE_TITELS[item.id] || item.boek.titel;
  const kaft = maak('div', 'tafel-kaft');
  kaft.setAttribute('aria-hidden', 'true');
  kaft.dataset.land = stadVan(item.boek)?.land ?? 'onbekend'; // kleur van het land, zoals in de kast
  kaft.style.setProperty('--draai', `${[-4, 3, -3, 4][i % 4]}deg`);

  const getekend = () => {
    kaft.replaceChildren();
    kaft.classList.add('tafel-kaft--getekend');
    const t = maak('span', 'tafel-kaft-titel', titel);
    if (item.taal) t.lang = item.taal;
    kaft.append(t, maak('span', 'tafel-kaft-schrijver', schrijverVan(item.boek)));
  };

  const bestand = item.kaft || item.boek.kaft?.bestand; // eigen keuze in TAFEL, anders uit overzicht.csv
  if (bestand) {
    const img = maak('img');
    img.src = bestand;
    img.alt = '';
    img.addEventListener('error', getekend); // bestand ontbreekt: toch een kaft tonen
    kaft.append(img);
  } else {
    getekend();
  }
  return kaft;
}

/**
 * Tekent de tafel in `container`.
 *   boekPerId     Map boek-id -> boek (uit data.js)
 *   opKies(boek)  bij "Bekijk het verband"
 */
export function tekenTafel(container, boekPerId, { opKies }) {
  const items = TAFEL
    .map((t) => ({ ...t, boek: boekPerId.get(t.id) }))
    .filter((t) => t.boek);
  if (!items.length) return;

  container.replaceChildren();
  const blad = maak('ul', 'tafel-blad');

  items.forEach((item, i) => {
    const paar = maak('li', 'tafel-paar');
    const kaartje = maak('div', 'tafel-kaartje');
    const titel = maak('h3', 'tafel-titel', KORTE_TITELS[item.id] || item.boek.titel);
    if (item.taal) titel.lang = item.taal;
    const link = maak('button', 'linkknop tafel-link', 'Bekijk het verband →');
    link.type = 'button';
    link.setAttribute('aria-label', `Bekijk het verband: ${item.boek.titel}`);
    link.addEventListener('click', () => opKies(item.boek));
    kaartje.append(
      titel,
      maak('p', 'tafel-schrijver', schrijverVan(item.boek)),
      maak('p', 'tafel-verband', vulIn(item.verband, item.boek)),
      link,
    );
    paar.append(maakKaft(item, i), kaartje);
    blad.append(paar);
  });

  const voorkant = maak('div', 'tafel-voorkant');
  const poten = maak('div', 'tafel-poten');
  poten.append(maak('span', 'tafel-poot'), maak('span', 'tafel-poot'));
  for (const deel of [voorkant, poten]) deel.setAttribute('aria-hidden', 'true');
  container.append(blad, voorkant, poten);
}
