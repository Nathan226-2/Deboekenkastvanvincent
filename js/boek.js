// boek.js — de pagina van één boek.
// Links: titel, schrijver, soort, inleiding en de brieven. Rechts: de werken, boeken die
// vaak in dezelfde brief staan en ons eigen onderzoek (verbanden.json).

import { SOORTEN } from './data.js';
import { INLEIDINGEN } from './teksten.js';
import { schrijverVan, aantalBrieven, jarenVan } from './kast.js';

function el(tag, tekst, klasse) {
  const e = document.createElement(tag);
  if (tekst != null) e.textContent = tekst;
  if (klasse) e.className = klasse;
  return e;
}

function pijlTerug() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [k, v] of Object.entries({
    'aria-hidden': 'true', width: '16', height: '16', viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  })) svg.setAttribute(k, v);
  const pad = document.createElementNS(ns, 'path');
  pad.setAttribute('d', 'M19 12H5M11 6l-6 6 6 6');
  svg.append(pad);
  return svg;
}

function werkNaam(werk, id) {
  if (!werk) return id;
  const nummer = werk.f ? ` (F ${werk.f})` : werk.jh ? ` (JH ${werk.jh})` : '';
  return `${werk.titel}${nummer}${werk.jaar ? `, ${werk.jaar}` : ''}`;
}

function blok(kop) {
  const b = el('section', null, 'boek-blok');
  b.append(el('h2', kop));
  return b;
}

/**
 * Vult `container` met de pagina van `boek`.
 *   opKies(boek)   een ander boek openen (bij "Staat vaak in dezelfde brief als")
 *   opTerug()      terug naar de kast
 */
export function toonBoek(container, boek, data, { opKies, opTerug }) {
  container.replaceChildren();

  const terug = el('button', null, 'linkknop');
  terug.type = 'button';
  terug.append(pijlTerug(), document.createTextNode('Terug naar de kast'));
  terug.addEventListener('click', opTerug);

  const links = el('div', null, 'boek-links');
  const rechts = el('div', null, 'boek-rechts');

  // Titel en schrijver
  const kop = el('header');
  const titel = el('h1', boek.titel);
  titel.id = 'boek-titel';
  titel.tabIndex = -1; // zodat we de focus erheen kunnen zetten
  const schrijver = boek.pseudoniem ? `${boek.pseudoniem} (${boek.schrijverNaam})` : schrijverVan(boek);
  kop.append(titel, el('p', schrijver, 'boek-schrijver'));
  links.append(kop);

  // Soort en feiten
  const soort = el('div', null, 'boek-soort');
  const kleur = el('span', null, 'boek-soort-kleur');
  kleur.dataset.soort = String(boek.soort);
  kleur.setAttribute('aria-hidden', 'true');
  const tekst = el('div');
  const n = boek.aantal;
  const feiten = n
    ? `Staat in ${aantalBrieven(n)}, ${jarenVan(boek)}.`
    : 'Komt alleen voor in een los manuscript, niet in een brief.';
  tekst.append(el('p', SOORTEN[boek.soort].naam, 'boek-soort-naam'), el('p', feiten, 'boek-feiten'));
  soort.append(kleur, tekst);
  links.append(soort);

  // Inleiding (handgeschreven, uit teksten.js)
  if (INLEIDINGEN[boek.id]) links.append(el('p', INLEIDINGEN[boek.id], 'boek-inleiding'));

  // Brieven en losse manuscripten
  const lijstBrieven = [...boek.brievenEcht, ...boek.manuscripten];
  if (lijstBrieven.length) {
    const b = blok('De brieven');
    const ul = el('ul', null, 'brieflinks');
    for (const id of lijstBrieven) {
      const brief = data.briefPerId.get(id);
      const a = el('a', id.startsWith('let') ? `Brief ${id.slice(3).replace(/^0+/, '')}` : `Manuscript ${id}`);
      a.href = brief?.url ?? `https://vangoghletters.org/vg/letters/${id}/letter.html`;
      a.target = '_blank';
      a.rel = 'noopener';
      if (brief) a.title = [brief.datum, brief.ontvanger && `aan ${brief.ontvanger}`].filter(Boolean).join(', ');
      const li = el('li');
      li.append(a);
      ul.append(li);
    }
    b.append(ul);
    links.append(b);
  } else {
    links.append(el('p', 'Bij dit boek hoort nog geen brief.'));
  }

  // Werken
  if (boek.werkIds.length) {
    const b = blok(boek.soort === 2 ? 'Te zien op' : 'In de bron gekoppeld aan');
    const ul = el('ul', null, 'werken');
    for (const id of boek.werkIds) ul.append(el('li', werkNaam(data.werkPerId.get(id), id)));
    b.append(ul);
    rechts.append(b);
  }

  // Boeken die vaak in dezelfde brief staan
  const buren = boek.buren.map((id) => data.boekPerId.get(id)).filter(Boolean);
  if (buren.length) {
    const b = blok('Staat vaak in dezelfde brief als');
    const ul = el('ul', null, 'buren');
    for (const buur of buren) {
      const knop = el('button', `${buur.titel}, ${schrijverVan(buur)}`, 'linkknop');
      knop.type = 'button';
      knop.addEventListener('click', () => opKies(buur));
      const li = el('li');
      li.append(knop);
      ul.append(li);
    }
    b.append(ul);
    rechts.append(b);
  }

  // Ons eigen onderzoek (verbanden.json)
  const o = boek.onderzoek;
  if (o && (o.soort || o.stickers?.length || o.opmerking)) {
    const b = blok('Ons onderzoek');
    b.classList.add('onderzoek');
    if (o.soort) b.append(el('p', `Soort verband: ${o.soort}`));
    if (o.stickers?.length) b.append(el('p', `Wat hij schreef: ${o.stickers.join(', ')}`));
    if (o.opmerking) b.append(el('p', o.opmerking));
    rechts.append(b);
  }

  const kolommen = el('div', null, 'boek-kolommen');
  kolommen.append(links, rechts);
  container.append(terug, kolommen);
  titel.focus();
}
