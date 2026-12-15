// app.js — de lijm tussen de onderdelen.
// Houdt de toestand bij (zoektekst, filters, volgorde, open boek) en tekent opnieuw bij een wijziging.
// Het open boek staat in het adres (#_lit_408), zodat de terugknop van de browser werkt.

import { laadData, stadVan } from './data.js';
import { tekenKast, tekenLabelLegenda, VOLGORDES, schrijverVan, aantalBrieven, jarenVan } from './kast.js';
import { LEGE_FILTERS, past, isActief, tekenFilters } from './zoeken.js';
import { toonBoek } from './boek.js';
import { tekenTafel } from './tafel.js';

const $ = (id) => document.getElementById(id);

const staat = {
  filters: { ...LEGE_FILTERS },
  volgorde: 'tijd',
  openGroepen: new Set(),
  alleenOpen: false, // toont de onderste plank ("Alleen genoemd") alle boeken?
};

let data = null;
let laatsteBoek = null; // om na "terug" de focus op de rug te zetten

// ---------- Leesregel ----------

function zetLeesregel(vet, rest) {
  const regel = $('leesregel');
  regel.querySelector('strong').textContent = vet;
  regel.querySelector('span').textContent = rest;
}

function leesregelStandaard(gevonden) {
  const totaal = data.boeken.length;
  if (isActief(staat.filters)) {
    zetLeesregel(`${gevonden} van de ${totaal} boeken.`, ' De rest is vervaagd.');
  } else {
    zetLeesregel('Wijs een boek aan om te zien welk boek het is.', ' Klik erop om het te openen.');
  }
}

function leesregelBoek(boek) {
  const n = boek.aantal;
  const info = n ? `${aantalBrieven(n)}, ${jarenVan(boek)}` : 'alleen in een los manuscript';
  const stad = stadVan(boek);
  zetLeesregel(boek.titel, ` · ${schrijverVan(boek)} · ${info}${stad ? ` · vooral in ${stad.naam}` : ''}`);
}

// ---------- Tekenen ----------

function tekenAlles() {
  const pastNu = (boek) => past(boek, staat.filters);
  const gevonden = tekenKast($('kast'), data.boeken, {
    past: pastNu,
    filterActief: isActief(staat.filters),
    volgorde: staat.volgorde,
    alleenOpen: staat.alleenOpen,
    opWisselAlleen: () => { staat.alleenOpen = !staat.alleenOpen; tekenAlles(); },
    opKies: openBoek,
    opWijs: leesregelBoek,
  });
  leesregelStandaard(gevonden);

  tekenFilters($('filtergroepen'), {
    boeken: data.boeken,
    filters: staat.filters,
    open: staat.openGroepen,
    opWijzig: (f) => { staat.filters = f; tekenAlles(); },
    opKlap: (id) => {
      if (staat.openGroepen.has(id)) staat.openGroepen.delete(id);
      else staat.openGroepen.add(id);
      tekenAlles();
    },
  });

  $('volgorde-naam').textContent = VOLGORDES.find((v) => v.id === staat.volgorde).naam.toLowerCase();
  if ($('zoek').value !== staat.filters.q) $('zoek').value = staat.filters.q;
}

// ---------- Boek openen en sluiten (via het adres) ----------

function openBoek(boek) {
  location.hash = boek.id;
}

function toonVolgensAdres() {
  const id = decodeURIComponent(location.hash.slice(1));
  const boek = data.boekPerId.get(id);
  const boekVlak = $('boek-weergave');

  if (boek) {
    laatsteBoek = boek;
    // Kleuren van de boekpagina volgen de periode waarin hij het boek het vaakst noemde.
    if (boek.zwaartepunt) document.body.dataset.periode = boek.zwaartepunt;
    else delete document.body.dataset.periode;
    $('kast-weergave').hidden = true;
    boekVlak.hidden = false;
    toonBoek(boekVlak, boek, data, {
      opKies: openBoek,
      opTerug: () => { location.hash = ''; },
    });
    window.scrollTo(0, 0);
  } else {
    boekVlak.hidden = true;
    boekVlak.replaceChildren();
    delete document.body.dataset.periode;
    $('kast-weergave').hidden = false;
    if (laatsteBoek) {
      document.querySelector(`#kast [data-id="${CSS.escape(laatsteBoek.id)}"]`)?.focus();
      laatsteBoek = null;
    }
  }
}

// ---------- Knoppen ----------

function koppelKnoppen() {
  $('zoek').addEventListener('input', (e) => {
    staat.filters = { ...staat.filters, q: e.target.value };
    tekenAlles();
  });

  $('wis-filters').addEventListener('click', () => {
    staat.filters = { ...LEGE_FILTERS };
    tekenAlles();
  });

  // Verras me: een willekeurig boek met minstens één echte brief.
  $('knop-verras').addEventListener('click', () => {
    const metBrief = data.boeken.filter((b) => b.aantal > 0);
    openBoek(metBrief[Math.floor(Math.random() * metBrief.length)]);
  });

  // Filters tonen/verbergen (de legenda staat altijd in beeld)
  const wissel = (knopId, vlakId, toon, verberg) => {
    const knop = $(knopId);
    knop.addEventListener('click', () => {
      const open = $(vlakId).hidden;
      $(vlakId).hidden = !open;
      knop.setAttribute('aria-expanded', String(open));
      knop.querySelector('span').textContent = open ? verberg : toon;
    });
  };
  wissel('knop-filters', 'filters', 'Toon filters', 'Verberg filters');

  // Volgorde-menu
  const knop = $('knop-volgorde');
  const lijst = $('volgorde-lijst');
  const sluit = (focus) => {
    lijst.hidden = true;
    knop.setAttribute('aria-expanded', 'false');
    if (focus) knop.focus();
  };
  for (const v of VOLGORDES) {
    const optie = document.createElement('button');
    optie.type = 'button';
    optie.className = 'volgorde-optie';
    optie.dataset.volgorde = v.id;
    optie.textContent = v.naam;
    optie.addEventListener('click', () => {
      staat.volgorde = v.id;
      sluit(true);
      tekenAlles();
    });
    const li = document.createElement('li');
    li.append(optie);
    lijst.append(li);
  }
  knop.addEventListener('click', () => {
    const open = lijst.hidden;
    lijst.hidden = !open;
    knop.setAttribute('aria-expanded', String(open));
    for (const o of lijst.querySelectorAll('.volgorde-optie')) {
      o.setAttribute('aria-current', String(o.dataset.volgorde === staat.volgorde));
    }
    if (open) lijst.querySelector('[aria-current="true"]').focus();
  });
  lijst.addEventListener('keydown', (e) => { if (e.key === 'Escape') sluit(true); });
  document.addEventListener('click', (e) => {
    if (!lijst.hidden && !e.target.closest('.volgorde')) sluit(false);
  });
}

// ---------- Start ----------

try {
  data = await laadData();
  $('ondertitel').textContent = `${data.boeken.length} boeken die in zijn brieven voorkomen`;
  $('aantal-boeken').textContent = String(data.boeken.length);
  tekenTafel($('tafel'), data.boekPerId, { opKies: openBoek });
  koppelKnoppen();
  tekenLabelLegenda($('legenda-labels'));
  tekenAlles();
  toonVolgensAdres();
  window.addEventListener('hashchange', toonVolgensAdres);
} catch (fout) {
  console.error(fout);
  zetLeesregel('De boeken konden niet worden geladen.', ' Open de site via een lokale server (zie README).');
}
