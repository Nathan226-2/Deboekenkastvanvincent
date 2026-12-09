// kast.js — tekent de boekenkast.
// Per periode (het zwaartepunt van een boek) één plank; elk boek is een rug.
// Dikte van de rug = aantal brieven waarin het boek voorkomt.

import { PERIODES } from './data.js';

// Kleuren van de ruggen; we wisselen ze af zodat de kast levendig oogt.
const RUGKLEUREN = ['var(--accent)', 'var(--oker)', 'var(--donker)', 'var(--licht)', 'var(--hout)'];

// Eén gedeelde tooltip voor de hele kast.
let tooltip = null;

function maakTooltip() {
  if (tooltip) return tooltip;
  tooltip = document.createElement('div');
  tooltip.className = 'tooltip';
  tooltip.setAttribute('aria-hidden', 'true'); // schermlezers krijgen dezelfde info via aria-label
  tooltip.hidden = true;
  document.body.append(tooltip);
  return tooltip;
}

function toonTooltip(knop, boek) {
  const tip = maakTooltip();
  tip.replaceChildren();
  const titel = document.createElement('strong');
  titel.textContent = boek.titel;
  const schrijver = document.createElement('span');
  schrijver.textContent = boek.pseudoniem || boek.schrijverNaam || 'Onbekende schrijver';
  const aantal = document.createElement('span');
  aantal.className = 'tooltip-aantal';
  aantal.textContent = `${boek.aantalBrieven} ${boek.aantalBrieven === 1 ? 'brief' : 'brieven'}`;
  tip.append(titel, schrijver, aantal);
  tip.hidden = false;

  // Boven de rug plaatsen, binnen het scherm houden.
  const r = knop.getBoundingClientRect();
  const t = tip.getBoundingClientRect();
  const links = Math.min(Math.max(8, r.left + r.width / 2 - t.width / 2), window.innerWidth - t.width - 8);
  tip.style.left = `${links + window.scrollX}px`;
  tip.style.top = `${r.top + window.scrollY - t.height - 8}px`;
}

function verbergTooltip() {
  if (tooltip) tooltip.hidden = true;
}

// Eenvoudig getal uit een id, om hoogte en kleur stabiel te variëren.
function nummer(id) {
  return Number(id.replace(/\D/g, '')) || 0;
}

function maakRug(boek, opKies) {
  const knop = document.createElement('button');
  knop.type = 'button';
  knop.className = 'rug';
  const schrijver = boek.pseudoniem || boek.schrijverNaam || 'onbekende schrijver';
  knop.setAttribute('aria-label', `${boek.titel}, ${schrijver}, ${boek.aantalBrieven} ${boek.aantalBrieven === 1 ? 'brief' : 'brieven'}`);
  knop.dataset.id = boek.id;

  const n = nummer(boek.id);
  knop.style.setProperty('--dikte', `${6 + boek.aantalBrieven * 1.5}px`);
  knop.style.setProperty('--hoogte', String(0.78 + (n % 5) * 0.05)); // 0.78–0.98 van de plankhoogte
  knop.style.setProperty('--kleur', RUGKLEUREN[n % RUGKLEUREN.length]);

  knop.addEventListener('mouseenter', () => toonTooltip(knop, boek));
  knop.addEventListener('focus', () => toonTooltip(knop, boek));
  knop.addEventListener('mouseleave', verbergTooltip);
  knop.addEventListener('blur', verbergTooltip);
  knop.addEventListener('click', () => {
    verbergTooltip();
    opKies?.(boek);
  });
  return knop;
}

/**
 * Tekent de kast in `container` met de gegeven boeken.
 * opties.opKies(boek) wordt aangeroepen als iemand op een rug klikt.
 */
export function tekenKast(container, boeken, { opKies } = {}) {
  verbergTooltip();
  container.replaceChildren();

  for (const periode of PERIODES) {
    const opPlank = boeken
      .filter((b) => b.zwaartepunt === periode.id)
      .sort((a, b) => (a.eersteJaar ?? 0) - (b.eersteJaar ?? 0) || a.titel.localeCompare(b.titel));
    if (opPlank.length === 0) continue;

    const sectie = document.createElement('section');
    sectie.className = 'plank';
    sectie.setAttribute('aria-labelledby', `plank-${periode.id}`);

    const kop = document.createElement('h2');
    kop.id = `plank-${periode.id}`;
    kop.className = 'plank-kop';
    kop.textContent = `${periode.naam} `;
    const jaren = document.createElement('span');
    jaren.className = 'plank-jaren';
    jaren.textContent = `${periode.jaren} · ${opPlank.length} ${opPlank.length === 1 ? 'boek' : 'boeken'}`;
    kop.append(jaren);

    const rij = document.createElement('div');
    rij.className = 'ruggen';
    for (const boek of opPlank) rij.append(maakRug(boek, opKies));

    sectie.append(kop, rij);
    container.append(sectie);
  }

  if (!container.children.length) {
    const leeg = document.createElement('p');
    leeg.className = 'leeg';
    leeg.textContent = 'Geen boeken gevonden.';
    container.append(leeg);
  }
}
