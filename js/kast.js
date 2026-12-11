// kast.js — tekent de boekenkast.
// Elk boek is een <button>. Kleur = soort boek, hoogte = aantal brieven, dikte = aantal jaren.
// Uitgelichte boeken staan met de kaft naar voren; boeken zonder echte brief liggen op stapels.
// Boeken die niet bij de filters passen blijven staan, maar vervaagd.

import { SOORTEN } from './data.js';
import { UITGELICHT, KORTE_TITELS } from './teksten.js';
import { achternaam } from './zoeken.js';

export const VOLGORDES = [
  { id: 'tijd', naam: 'Tijd' },
  { id: 'schrijver', naam: 'Schrijver' },
  { id: 'vaakst', naam: 'Vaakst genoemd' },
];

const STAPEL_GROOTTE = 11;

function nummer(id) {
  return Number(id.replace(/\D/g, '')) || 0;
}

export function schrijverVan(boek) {
  return boek.pseudoniem || boek.schrijverNaam || 'Onbekende schrijver';
}

export function aantalBrieven(n) {
  return n === 1 ? '1 brief' : `${n} brieven`;
}

export function jarenVan(boek) {
  if (!boek.eersteJaar) return '';
  return boek.eersteJaar === boek.laatsteJaar
    ? `in ${boek.eersteJaar}`
    : `van ${boek.eersteJaar} tot ${boek.laatsteJaar}`;
}

function sorteer(boeken, volgorde) {
  const lijst = boeken.slice();
  const opId = (a, b) => nummer(a.id) - nummer(b.id);
  if (volgorde === 'schrijver') {
    lijst.sort((a, b) =>
      achternaam(a.schrijverNaam).localeCompare(achternaam(b.schrijverNaam), 'nl') ||
      a.titel.localeCompare(b.titel, 'nl'));
  } else if (volgorde === 'vaakst') {
    lijst.sort((a, b) => b.aantal - a.aantal || opId(a, b));
  } else {
    lijst.sort((a, b) =>
      (a.eersteDatum ?? '9999').localeCompare(b.eersteDatum ?? '9999') || opId(a, b));
  }
  return lijst;
}

function hoogte(n) {
  return n === 0 ? 56 : n === 1 ? 64 : n < 5 ? 82 : n < 15 ? 100 : 116;
}

function dikte(boek) {
  const jaren = boek.eersteJaar ? boek.laatsteJaar - boek.eersteJaar : 0;
  return jaren === 0 ? 6 : jaren < 4 ? 9 : jaren < 10 ? 13 : 18;
}

function maakKnop(boek, klasse, past, { opKies, opWijs }) {
  const knop = document.createElement('button');
  knop.type = 'button';
  knop.className = `boek ${klasse}${past ? '' : ' vervaagd'}`;
  knop.dataset.id = boek.id;
  knop.dataset.soort = String(boek.soort);

  const n = boek.aantal;
  const deel = [
    `${schrijverVan(boek)}, ${boek.titel}.`,
    n ? `${aantalBrieven(n)}.` : 'Alleen in een los manuscript.',
    SOORTEN[boek.soort].naam + '.',
    past ? '' : 'Valt buiten je zoekopdracht.',
    'Open dit boek.',
  ];
  knop.setAttribute('aria-label', deel.filter(Boolean).join(' '));

  knop.addEventListener('mouseenter', () => opWijs?.(boek));
  knop.addEventListener('focus', () => opWijs?.(boek));
  knop.addEventListener('click', () => opKies?.(boek));
  return knop;
}

/**
 * Tekent de kast in `container`.
 *   boeken      alle boeken
 *   past(boek)  hoort dit boek bij de huidige filters? (anders vervaagd)
 *   volgorde    'tijd' | 'schrijver' | 'vaakst'
 *   opKies(boek), opWijs(boek)
 * Geeft het aantal passende boeken terug.
 */
export function tekenKast(container, boeken, { past, volgorde, opKies, opWijs }) {
  container.replaceChildren();
  const acties = { opKies, opWijs };
  let gevonden = 0;
  let vorige = null;
  let vorigeSchuin = false;
  const liggend = [];

  for (const boek of sorteer(boeken, volgorde)) {
    const passend = past(boek);
    if (passend) gevonden++;

    const uitgelicht = UITGELICHT.has(boek.id);
    const schuin = boek.aantal === 0 && !uitgelicht;
    if (schuin && volgorde !== 'schrijver') {
      liggend.push({ boek, passend });
      continue;
    }

    // Kleine ruimte tussen jaren (tijd) of schrijvers (schrijver).
    let tussenruimte = 0;
    if (vorige) {
      if (volgorde === 'tijd' && boek.eersteDatum?.slice(0, 4) !== vorige.eersteDatum?.slice(0, 4)) tussenruimte = 12;
      if (volgorde === 'schrijver' && boek.schrijverNaam !== vorige.schrijverNaam) tussenruimte = 5;
    }
    if (schuin && !vorigeSchuin) tussenruimte += 9;
    vorige = boek;
    vorigeSchuin = schuin;

    let knop;
    if (uitgelicht) {
      knop = maakKnop(boek, 'kaft', passend, acties);
      const titel = document.createElement('span');
      titel.textContent = KORTE_TITELS[boek.id] || boek.titel;
      titel.setAttribute('aria-hidden', 'true'); // de naam staat al in aria-label
      knop.append(titel);
    } else {
      knop = maakKnop(boek, `rug${schuin ? ' schuin' : ''}`, passend, acties);
      knop.style.setProperty('--breedte', `${dikte(boek)}px`);
      knop.style.setProperty('--hoogte', `${hoogte(boek.aantal)}px`);
    }
    knop.style.margin = `0 1px 0 ${tussenruimte + 1}px`;
    container.append(knop);
  }

  // Liggende boeken: op stapels van elf, achteraan in de kast.
  for (let i = 0; i < liggend.length; i += STAPEL_GROOTTE) {
    const stapel = document.createElement('div');
    stapel.className = 'stapel';
    liggend.slice(i, i + STAPEL_GROOTTE).forEach(({ boek, passend }, j) => {
      const knop = maakKnop(boek, 'liggend', passend, acties);
      knop.style.setProperty('--breedte', `${62 + ((j * 7) % 3) * 6}px`);
      knop.style.setProperty('--inspring', `${(j % 2) * 4}px`);
      stapel.append(knop);
    });
    container.append(stapel);
  }

  return gevonden;
}
