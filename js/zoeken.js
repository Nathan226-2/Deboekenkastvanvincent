// zoeken.js — zoekveld en filters.
// Bevat geen toestand: app.js houdt de filters bij en geeft ze hier steeds mee.

import { PERIODES, ONTVANGERS, STEDEN, LANDEN } from './data.js';

// Filters zonder keuze. `null` of 0 betekent: niet filteren.
export const LEGE_FILTERS = {
  q: '',            // zoektekst
  periode: null,    // periode-id
  min: 0,           // minimaal aantal brieven
  ontvanger: null,  // id uit ONTVANGERS
  verband: null,    // 1 = met verband met zijn werk, 0 = zonder
  schrijver: null,  // schrijverNaam
  stad: null,       // id uit STEDEN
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
  if (f.stad !== null && boek.stad !== f.stad) return false;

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
    f.ontvanger !== null || f.verband !== null || f.schrijver !== null || f.stad !== null;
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
    {
      // Steden gegroepeerd per land; bij een gekozen stad een korte uitleg.
      id: 'stad', naam: 'Stad',
      opties: LANDEN.flatMap((land) => STEDEN.filter((s) => s.land === land.id)
        .map((s) => ({ waarde: s.id, label: s.naam, land: land.naam }))),
      uitleg: (waarde) => {
        const s = STEDEN.find((x) => x.id === waarde);
        return s ? `${s.naam}, ${s.jaren}. ${s.uitleg}` : null;
      },
    },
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
      let vorigLand = null;
      for (const optie of groep.opties) {
        // Tussenkopje per land (alleen bij opties met een land, zoals de steden).
        if (optie.land && optie.land !== vorigLand) {
          chips.append(maak('p', 'chips-land', optie.land));
          vorigLand = optie.land;
        }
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
      const uitleg = groep.uitleg?.(filters[groep.id]);
      if (uitleg) blok.append(maak('p', 'filter-uitleg', uitleg));
    }
    container.append(blok);
  }

  if (focusSleutel) container.querySelector(`[data-sleutel="${CSS.escape(focusSleutel)}"]`)?.focus();
}
