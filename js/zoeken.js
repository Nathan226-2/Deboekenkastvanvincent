// zoeken.js — zoekveld, filters en de routes ("Weet je niet waar je moet beginnen?").
// Bevat geen toestand: app.js houdt de filters bij en geeft ze hier steeds mee.

import { PERIODES, ONTVANGERS } from './data.js';

// Filters zonder keuze. `null` of 0 betekent: niet filteren.
export const LEGE_FILTERS = {
  q: '',            // zoektekst
  periode: null,    // periode-id
  min: 0,           // minimaal aantal brieven
  ontvanger: null,  // id uit ONTVANGERS
  verband: null,    // 1 = met verband met zijn werk, 0 = zonder
  schrijver: null,  // schrijverNaam
};

// Hoofdletters en accenten negeren: "emile" vindt ook "Émile".
function normaliseer(tekst) {
  return (tekst || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

// "brief 574", "574" of "let574" -> 'let574'; anders null.
function briefUitZoekterm(term) {
  const t = term.replace(/^brief\s+/, '');
  if (/^\d+$/.test(t)) return 'let' + t.padStart(3, '0');
  if (/^let\d+[a-z]?$/.test(t)) return t;
  return null;
}

export function achternaam(naam) {
  const delen = (naam || '').trim().split(/\s+/);
  const laatste = delen[delen.length - 1] || '';
  return laatste.charAt(0).toUpperCase() + laatste.slice(1);
}

/** Past dit boek bij de filters? */
export function past(boek, f) {
  const term = normaliseer(f.q.trim());
  const brief = briefUitZoekterm(term);

  if (f.min && boek.aantal < f.min) return false;
  if (f.verband !== null && (boek.soort > 0 ? 1 : 0) !== f.verband) return false;
  if (f.schrijver !== null && boek.schrijverNaam !== f.schrijver) return false;

  // Periode, ontvanger en briefnummer moeten op dezelfde brief slaan.
  if (f.periode !== null || f.ontvanger !== null || brief) {
    const raak = boek.briefInfo.some((b) =>
      (f.periode === null || b.periode === f.periode) &&
      (f.ontvanger === null || b.ontvanger === f.ontvanger) &&
      (!brief || b.id === brief));
    if (!raak) return false;
  }

  if (term && !brief) {
    const hooiberg = normaliseer([boek.titel, boek.schrijver, boek.pseudoniem].join(' '));
    if (!hooiberg.includes(term)) return false;
  }
  return true;
}

export function isActief(f) {
  return Boolean(f.q.trim()) || f.periode !== null || f.min > 0 ||
    f.ontvanger !== null || f.verband !== null || f.schrijver !== null;
}

// ---------- Routes ----------

export const ROUTES = [
  { titel: 'Op zijn schilderijen', uitleg: 'Boeken die terugkomen in zijn werk', filters: { verband: 1 } },
  { titel: 'Zijn favorieten', uitleg: 'Boeken die hij in 10 of meer brieven noemt', filters: { min: 10 }, volgorde: 'vaakst' },
  { titel: 'Wat las hij in Arles?', uitleg: 'Lezen in het Zuiden, 1888–89', filters: { periode: 'arles' } },
  { titel: 'Tips voor zijn zus', uitleg: 'Boeken in zijn brieven aan Willemien', filters: { ontvanger: 'wil' } },
  { titel: 'Zijn eerste boeken', uitleg: 'Uit zijn tijd in de kunsthandel', filters: { periode: 'kunsthandel' } },
  { titel: 'Verras me', uitleg: 'Een willekeurig boek uit de kast', verras: true },
];

/** Tekent de routeknoppen. opKies(route) wordt aangeroepen bij een klik. */
export function tekenRoutes(container, opKies) {
  container.replaceChildren();
  for (const route of ROUTES) {
    const knop = document.createElement('button');
    knop.type = 'button';
    knop.className = 'route';
    const titel = document.createElement('span');
    titel.className = 'route-titel';
    titel.textContent = route.titel;
    const uitleg = document.createElement('span');
    uitleg.className = 'route-uitleg';
    uitleg.textContent = route.uitleg;
    knop.append(titel, uitleg);
    knop.addEventListener('click', () => opKies(route));
    container.append(knop);
  }
}

// ---------- Filtergroepen ----------

function groepen(boeken) {
  // De vijf schrijvers met de meeste boeken.
  const perSchrijver = new Map();
  for (const b of boeken) {
    if (!b.schrijverNaam || b.schrijverNaam === 'Onbekend') continue;
    perSchrijver.set(b.schrijverNaam, (perSchrijver.get(b.schrijverNaam) ?? 0) + 1);
  }
  const top = [...perSchrijver].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5);

  return [
    { id: 'periode', naam: 'Periode', opties: PERIODES.map((p) => ({ waarde: p.id, label: p.naam })) },
    { id: 'min', naam: 'Hoe vaak genoemd', opties: [2, 5, 10].map((n) => ({ waarde: n, label: `${n}+` })) },
    { id: 'ontvanger', naam: 'Geschreven aan', opties: ONTVANGERS.map((o) => ({ waarde: o.id, label: o.naam })) },
    { id: 'verband', naam: 'Verband met zijn werk', opties: [{ waarde: 1, label: 'ja' }, { waarde: 0, label: 'nee' }] },
    { id: 'schrijver', naam: 'Schrijver', opties: top.map(([naam]) => ({ waarde: naam, label: achternaam(naam) })) },
    {
      id: 'later', naam: 'Komt na indeling', later: true,
      opties: ['wat hij erover schreef', 'soort verband', 'wie legt het verband', 'taal van de schrijver', 'soort boek']
        .map((label) => ({ label })),
    },
  ];
}

function maak(tag, klasse, tekst) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (tekst != null) e.textContent = tekst;
  return e;
}

/**
 * Tekent de filtergroepen in `container`.
 *   boeken     alle boeken (voor de aantallen per keuze)
 *   filters    huidige filters
 *   open       Set van id's van opengeklapte groepen
 *   opWijzig(nieuweFilters)   bij een klik op een keuze
 *   opKlap(groepId)           bij open- of dichtklappen
 */
export function tekenFilters(container, { boeken, filters, open, opWijzig, opKlap }) {
  // Focus bewaren: na het opnieuw tekenen dezelfde knop weer focussen.
  const focusSleutel = container.contains(document.activeElement) ? document.activeElement.dataset.sleutel : null;
  container.replaceChildren();

  const aantalMet = (sleutel, waarde) => {
    const f = { ...filters, [sleutel]: waarde };
    let n = 0;
    for (const b of boeken) if (past(b, f)) n++;
    return n;
  };

  for (const groep of groepen(boeken)) {
    const isOpen = open.has(groep.id);
    const blok = maak('div', 'filtergroep');

    const kop = maak('button', 'filtergroep-knop');
    kop.type = 'button';
    kop.dataset.sleutel = `groep-${groep.id}`;
    kop.setAttribute('aria-expanded', String(isOpen));
    kop.append(maak('span', 'filtergroep-naam', groep.naam));
    if (!groep.later) {
      const gekozen = groep.opties.find((o) => filters[groep.id] === o.waarde);
      kop.append(maak('span', `filtergroep-waarde${gekozen ? ' gekozen' : ''}`, gekozen ? gekozen.label : 'alle'));
    }
    const teken = maak('span', 'filtergroep-teken', isOpen ? '−' : '+');
    teken.setAttribute('aria-hidden', 'true');
    kop.append(teken);
    kop.addEventListener('click', () => opKlap(groep.id));
    blok.append(kop);

    if (isOpen) {
      const chips = maak('div', 'chips');
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', groep.naam);
      for (const optie of groep.opties) {
        const chip = maak('button', 'chip');
        chip.type = 'button';
        chip.append(maak('span', null, optie.label));
        if (groep.later) {
          chip.setAttribute('aria-disabled', 'true');
          chip.title = 'Komt later, als we de boeken hebben ingedeeld';
        } else {
          const aan = filters[groep.id] === optie.waarde;
          chip.dataset.sleutel = `${groep.id}-${optie.waarde}`;
          chip.setAttribute('aria-pressed', String(aan));
          const n = aantalMet(groep.id, optie.waarde);
          const aantal = maak('span', 'chip-aantal', String(n));
          aantal.setAttribute('aria-label', `${n} boeken`);
          chip.append(aantal);
          chip.addEventListener('click', () => {
            const leeg = groep.id === 'min' ? 0 : null;
            opWijzig({ ...filters, [groep.id]: aan ? leeg : optie.waarde });
          });
        }
        chips.append(chip);
      }
      blok.append(chips);
    }
    container.append(blok);
  }

  if (focusSleutel) container.querySelector(`[data-sleutel="${CSS.escape(focusSleutel)}"]`)?.focus();
}
