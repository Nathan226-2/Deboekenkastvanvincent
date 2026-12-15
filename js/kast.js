// kast.js — tekent de boekenkast.
// Elk boek is een <button>. Kleur = land (waar hij woonde toen hij het boek het vaakst noemde), hoogte = aantal
// brieven, dikte = over hoeveel jaren. Boeken zonder echte brief staan schuin of liggen op stapels.
// De boeken staan op planken naar wat hij met het boek deed (de hoogste sticker telt).
// Boeken die niet bij de filters passen blijven staan, maar vervaagd.
// Ruglabels (ons onderzoek, verbanden.json): kop = verband met zijn werk, stickers = wat hij
// erover schreef. Die verschijnen alleen op de grote rug die uitklapt bij hover of focus.
// Het ontwerp staat in ruglabels-iconen.js.

import { SOORTEN, stadVan } from './data.js';
import { KORTE_TITELS } from './teksten.js';
import { achternaam } from './zoeken.js';
import {
  UITLEG, sterksteKop, kopHTML, stickerHTML, labelTekst, legendaHTML,
} from './ruglabels-iconen.js';

// Puntje in de hoek van ruggen die we nog moeten controleren. Op false = puntjes weg.
const TOON_CONTROLE = true;

// Maten van de boeken. Dikte = over hoeveel jaren hij het boek noemt, hoogte = in hoeveel
// brieven.
const DIKTES = [22, 28, 36, 46];          // 0 jaar, 1-3 jaar, 4-9 jaar, 10+ jaar
const HOOGTES = [84, 96, 124, 150, 174];  // 0 brieven, 1, 2-4, 5-14, 15+
// Elke rij op een plank is zo hoog als de hoogste rug, zodat style.css onder elke rij een
// plank kan tekenen (via --plank-hoogte).
const PLANK_HOOGTE = Math.max(...HOOGTES);

// Uitklap bij hover of focus: een grote rug over de buren heen.
const UITKLAP_KOP = 30;
const UITKLAP_STICKER = 24;
const UITKLAP_MAX_STICKERS = 2;

// Planken: wat hij met het boek deed. Een boek staat op de plank van zijn hoogste sticker;
// een boek met een kop (verband met zijn werk) staat altijd bovenaan.
export const PLANKEN = [
  { id: 'werk', naam: 'In zijn werk', uitleg: 'het boek komt terug in een werk' },
  { id: 'citeert', naam: 'Citeert', uitleg: UITLEG.sticker['citeert'] },
  { id: 'raadt aan', naam: 'Raadt aan', uitleg: UITLEG.sticker['raadt aan'] },
  { id: 'vergelijkt', naam: 'Vergelijkt', uitleg: UITLEG.sticker['vergelijkt'] },
  { id: 'oordeelt', naam: 'Mening', uitleg: UITLEG.sticker['oordeelt'] },
  { id: 'alleen', naam: 'Alleen genoemd', uitleg: 'hij noemt het alleen, of zinspeelt erop' },
];

// De onderste plank in rust: zoveel boeken, volgestouwd, met een link naar de rest.
const SFEER_AANTAL = 44;

export const VOLGORDES = [
  { id: 'tijd', naam: 'Tijd' },
  { id: 'schrijver', naam: 'Schrijver' },
  { id: 'vaakst', naam: 'Vaakst genoemd' },
];

const STAPEL_GROOTTE = 9;      // liggende boeken per stapel (9 x 17px past onder de hoogste rug)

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
  return HOOGTES[n === 0 ? 0 : n === 1 ? 1 : n < 5 ? 2 : n < 15 ? 3 : 4];
}

function koppenVan(boek) {
  return boek.onderzoek?.kop ?? [];
}

function stickersVan(boek) {
  return boek.onderzoek?.stickers ?? [];
}

function dikte(boek) {
  const jaren = boek.eersteJaar ? boek.laatsteJaar - boek.eersteJaar : 0;
  return DIKTES[jaren === 0 ? 0 : jaren < 4 ? 1 : jaren < 10 ? 2 : 3];
}

/** Op welke plank staat dit boek? Kop gaat voor; daarna de hoogste sticker. */
export function plankVan(boek) {
  if (koppenVan(boek).length) return 'werk';
  const stickers = stickersVan(boek);
  return PLANKEN.find((p) => stickers.includes(p.id))?.id ?? 'alleen';
}

// Het boek in de vorm die labelTekst() verwacht: leesbare schrijver, aantal echte brieven
// (zonder losse manuscripten, zoals overal in de kast) en kop en stickers uit ons onderzoek.
function labelBoek(boek) {
  return {
    titel: boek.titel,
    schrijver: schrijverVan(boek),
    aantalBrieven: boek.aantal,
    kop: koppenVan(boek),
    stickers: stickersVan(boek),
  };
}

function maakKnop(boek, klasse, past, { opKies, opWijs }) {
  const knop = document.createElement('button');
  knop.type = 'button';
  knop.className = `boek ${klasse}${past ? '' : ' vervaagd'}`;
  knop.dataset.id = boek.id;
  knop.dataset.land = stadVan(boek)?.land ?? 'onbekend'; // kleur: zie [data-land] in style.css

  // Tooltip en aria-label: labelTekst(). Het aria-label krijgt er nog bij wat je anders
  // alleen aan de kleur of de vervaging ziet.
  const tekst = labelTekst(labelBoek(boek));
  knop.title = tekst;
  const stad = stadVan(boek);
  const deel = [
    tekst + '.',
    boek.aantal ? '' : 'Alleen in een los manuscript.',
    stad ? `Vooral genoemd in ${stad.naam}.` : '',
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

function span(klasse) {
  const s = document.createElement('span');
  s.className = klasse;
  s.setAttribute('aria-hidden', 'true'); // alles staat al in het aria-label van de knop
  return s;
}

// De HTML van kopHTML()/stickerHTML()/legendaHTML() bevat alleen vaste iconen, vaste tekst en
// getallen, geen tekst uit de JSON; daarom mag die met insertAdjacentHTML erin. Tekst uit de
// data gaat via textContent of via labelTekst() in title en aria-label.
function kopPlaat(kop, maat) {
  const plaat = span('rug-kopplaat');
  plaat.insertAdjacentHTML('beforeend', kopHTML(kop, maat));
  return plaat;
}

/** Puntje in de hoek van een rug die we nog moeten controleren. */
function tekenControle(knop, boek) {
  if (TOON_CONTROLE && boek.onderzoek?.controleren) knop.append(span('rug-controle'));
}

/** Grote rug die bij hover en toetsenbordfocus over de buren heen komt (zie .rug-uitklap). */
function tekenUitklap(knop, boek) {
  const uitklap = span('rug-uitklap');
  const kop = sterksteKop(koppenVan(boek));
  const boven = span('rug-uitklap-boven');
  if (kop) boven.append(kopPlaat(kop, UITKLAP_KOP));
  // Titel en schrijver naast elkaar, verticaal (zie .rug-uitklap-tekst).
  const tekst = span('rug-uitklap-tekst');
  const titel = span('rug-uitklap-titel');
  titel.textContent = KORTE_TITELS[boek.id] || boek.titel;
  tekst.append(titel);
  const schrijver = rugSchrijver(boek);
  if (schrijver) {
    const s = span('rug-uitklap-schrijver');
    s.textContent = schrijver;
    tekst.append(s);
  }
  const onder = span('rug-uitklap-stickers');
  for (const naam of stickersVan(boek).slice(0, UITKLAP_MAX_STICKERS)) {
    onder.insertAdjacentHTML('beforeend', stickerHTML(naam, UITKLAP_STICKER));
  }
  uitklap.append(boven, tekst, onder);
  knop.append(uitklap);
}

// Schrijver op de rug: pseudoniem of achternaam, zoals op een echte boekrug.
function rugSchrijver(boek) {
  if (boek.pseudoniem) return boek.pseudoniem;
  if (!boek.schrijverNaam || boek.schrijverNaam === 'Onbekend') return '';
  return achternaam(boek.schrijverNaam);
}

/**
 * De titel op de rug, altijd zichtbaar (via textContent). Te lang = afgekapt met "…".
 * Schrijver, kop en stickers staan op de uitklap (hover/focus) en in de tooltip.
 */
function tekenRugTekst(knop, boek) {
  const tekst = span('rug-tekst');
  const titel = span('rug-titel');
  titel.textContent = KORTE_TITELS[boek.id] || boek.titel;
  tekst.append(titel);
  knop.append(tekst);
}

function maakRug(boek, passend, acties, schuin) {
  const knop = maakKnop(boek, `rug${schuin ? ' schuin' : ''}`, passend, acties);
  const breedte = dikte(boek);
  const hoog = hoogte(boek.aantal);
  knop.style.setProperty('--breedte', `${breedte}px`);
  knop.style.setProperty('--hoogte', `${hoog}px`);
  tekenRugTekst(knop, boek);
  tekenControle(knop, boek);
  tekenUitklap(knop, boek);
  return knop;
}

function maakStapel(items, acties) {
  const stapel = document.createElement('div');
  stapel.className = 'stapel';
  items.forEach(({ boek, passend }, j) => {
    const knop = maakKnop(boek, 'liggend', passend, acties);
    knop.style.setProperty('--breedte', `${92 + ((j * 7) % 3) * 9}px`);
    knop.style.setProperty('--inspring', `${(j % 2) * 4}px`);
    tekenRugTekst(knop, boek); // liggend: horizontaal
    stapel.append(knop);
  });
  return stapel;
}

/** Zet de boeken van één plank op een rij: ruggen, met liggende stapels achteraan. */
function tekenRij(rij, boeken, { past, volgorde, acties }) {
  let vorige = null;
  let vorigeSchuin = false;
  const liggend = [];

  for (const boek of sorteer(boeken, volgorde)) {
    const passend = past(boek);
    const schuin = boek.aantal === 0;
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

    const knop = maakRug(boek, passend, acties, schuin);
    knop.style.marginLeft = `${tussenruimte + 1}px`; // marge boven: zie .plank-boeken in style.css
    knop.style.marginRight = '1px';
    rij.append(knop);
  }

  // Liggende boeken: op stapels van elf, achteraan op de plank.
  for (let i = 0; i < liggend.length; i += STAPEL_GROOTTE) {
    rij.append(maakStapel(liggend.slice(i, i + STAPEL_GROOTTE), acties));
  }
}

/**
 * De onderste plank in rust: volgestouwd met een greep uit de boeken, staand, schuin en
 * liggend door elkaar. De rest komt via "Bekijk alle … boeken".
 */
function tekenSfeer(rij, boeken, { past, volgorde, acties }) {
  const greep = sorteer(boeken, volgorde).slice(0, SFEER_AANTAL);
  let i = 0;
  while (i < greep.length) {
    if (i > 0 && i % 15 === 0) {
      // Om de zoveel boeken een stapeltje van drie liggende.
      rij.append(maakStapel(greep.slice(i, i + 3).map((boek) => ({ boek, passend: past(boek) })), acties));
      i += 3;
      continue;
    }
    const boek = greep[i];
    rij.append(maakRug(boek, past(boek), acties, i % 7 === 3));
    i++;
  }
}

/**
 * Tekent de kast in `container`: één plank per soort (PLANKEN).
 *   boeken          alle boeken
 *   past(boek)      hoort dit boek bij de huidige filters? (anders vervaagd)
 *   filterActief    staat er een zoekopdracht of filter aan? (bordjes tonen dan "x van y")
 *   volgorde        'tijd' | 'schrijver' | 'vaakst' (binnen elke plank)
 *   alleenOpen      toont de plank "Alleen genoemd" alle boeken?
 *   opWisselAlleen()  bij een klik op "Bekijk alle … boeken" / "Toon minder"
 *   opKies(boek), opWijs(boek)
 * Geeft het aantal passende boeken terug.
 */
export function tekenKast(container, boeken, {
  past, filterActief, volgorde, alleenOpen, opWisselAlleen, opKies, opWijs,
}) {
  // Focus op de knop van de onderste plank bewaren bij opnieuw tekenen.
  const focusOpWissel = document.activeElement?.classList.contains('plank-meer');
  container.replaceChildren();
  const acties = { opKies, opWijs };
  const opties = { past, volgorde, acties };

  const perPlank = new Map(PLANKEN.map((p) => [p.id, []]));
  for (const boek of boeken) perPlank.get(plankVan(boek)).push(boek);

  let gevonden = 0;
  for (const plank of PLANKEN) {
    const lijst = perPlank.get(plank.id);
    if (!lijst.length) continue;
    const passend = lijst.filter(past).length;
    gevonden += passend;

    const sectie = document.createElement('section');
    sectie.className = `plank plank--${plank.id.replace(' ', '-')}`;
    const kopId = `plank-${plank.id.replace(' ', '-')}`;
    sectie.setAttribute('aria-labelledby', kopId);

    const bordje = document.createElement('h3');
    bordje.className = 'bordje';
    bordje.id = kopId;
    const naam = document.createElement('span');
    naam.className = 'bordje-naam';
    naam.textContent = plank.naam;
    const uitleg = document.createElement('span');
    uitleg.className = 'bordje-uitleg';
    uitleg.textContent = plank.uitleg;
    const aantal = document.createElement('span');
    aantal.className = 'bordje-aantal';
    aantal.textContent = filterActief ? `(${passend} van ${lijst.length})` : `(${lijst.length})`;
    bordje.append(naam, uitleg, aantal);

    const rij = document.createElement('div');
    rij.className = 'plank-boeken';
    rij.style.setProperty('--plank-hoogte', `${PLANK_HOOGTE}px`);
    rij.id = `${kopId}-boeken`;

    const isAlleen = plank.id === 'alleen';
    const ingeklapt = isAlleen && !alleenOpen && !filterActief;
    if (ingeklapt) {
      sectie.classList.add('plank-sfeer');
      tekenSfeer(rij, lijst, opties);
    } else {
      tekenRij(rij, lijst, opties);
    }
    sectie.append(bordje, rij);

    // De onderste plank: link naar alle boeken (of terug naar de volgestouwde plank).
    if (isAlleen && !filterActief) {
      const meer = document.createElement('button');
      meer.type = 'button';
      meer.className = 'plank-meer';
      meer.setAttribute('aria-expanded', String(Boolean(alleenOpen)));
      meer.setAttribute('aria-controls', rij.id);
      meer.textContent = alleenOpen ? 'Toon minder' : `Bekijk alle ${lijst.length} boeken →`;
      meer.addEventListener('click', () => opWisselAlleen?.());
      sectie.append(meer);
      if (focusOpWissel) queueMicrotask(() => meer.focus());
    }
    container.append(sectie);
  }

  return gevonden;
}

/** Zet de uitleg over kop en stickers in `container` (de legenda boven de kast). */
export function tekenLabelLegenda(container) {
  container.insertAdjacentHTML('beforeend', legendaHTML()); // vaste tekst, geen data
}
