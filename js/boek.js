// boek.js — detailpaneel van één boek.
// Startpunt: titel, schrijver, de brieven waarin het boek voorkomt en de
// verbanden met werken. Wordt getoond in <dialog id="boek-paneel">.

import { PERIODES } from './data.js';

function el(tag, tekst, klasse) {
  const e = document.createElement(tag);
  if (tekst != null) e.textContent = tekst;
  if (klasse) e.className = klasse;
  return e;
}

function link(href, tekst) {
  const a = el('a', tekst);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function werkNaam(werk) {
  if (!werk) return 'onbekend werk';
  const nummers = [werk.f && `F ${werk.f}`, werk.jh && `JH ${werk.jh}`].filter(Boolean).join(' / ');
  return nummers ? `${werk.titel} (${nummers})` : werk.titel;
}

export function toonBoek(boek, data) {
  const paneel = document.getElementById('boek-paneel');
  paneel.replaceChildren();

  const sluit = el('button', 'Sluiten', 'sluit');
  sluit.type = 'button';
  sluit.addEventListener('click', () => paneel.close());

  const titel = el('h2', boek.titel);
  titel.id = 'boek-titel';

  const schrijver = el('p', boek.pseudoniem
    ? `${boek.pseudoniem} (${boek.schrijverNaam})`
    : boek.schrijverNaam || 'Onbekende schrijver', 'schrijver');

  const periode = PERIODES.find((p) => p.id === boek.zwaartepunt);
  const samenvatting = el('p',
    `Genoemd in ${boek.aantalBrieven} ${boek.aantalBrieven === 1 ? 'brief' : 'brieven'}` +
    (boek.eersteJaar ? `, ${boek.eersteJaar === boek.laatsteJaar ? boek.eersteJaar : `${boek.eersteJaar}–${boek.laatsteJaar}`}` : '') +
    (periode ? `; vooral in de periode ${periode.naam}.` : '.'));

  // Brieven
  const brievenKop = el('h3', 'Brieven');
  const brievenLijst = el('ul', null, 'brieven');
  for (const v of boek.vermeldingen) {
    const brief = data.briefPerId.get(v.brief);
    const li = el('li');
    li.append(link(brief?.url ?? '#', brief?.id ?? v.brief));
    const info = [brief?.datum, brief?.ontvanger && `aan ${brief.ontvanger}`].filter(Boolean).join(', ');
    li.append(` ${info}${v.plek === 'noot' ? ` (noot ${v.noot ?? ''} van de editeurs)` : ' (in de brieftekst)'}`);
    brievenLijst.append(li);
  }

  paneel.append(sluit, titel, schrijver, samenvatting, brievenKop, brievenLijst);

  // Verbanden volgens de editeurs (automatisch uit de noten)
  if (boek.editeursverbanden.length) {
    paneel.append(el('h3', 'Verband met werken (volgens de editeurs)'));
    const lijst = el('ul');
    for (const v of boek.editeursverbanden) {
      lijst.append(el('li', `${werkNaam(data.werkPerId.get(v.werk))} — ${v.brief}, noot ${v.noot}`));
    }
    paneel.append(lijst);
  }

  // Ons eigen onderzoek (verbanden.json)
  if (boek.onderzoek) {
    const o = boek.onderzoek;
    paneel.append(el('h3', 'Ons onderzoek'));
    if (o.soort) paneel.append(el('p', `Soort verband: ${o.soort}`));
    if (o.werken?.length) paneel.append(el('p', `Werken: ${o.werken.map((id) => werkNaam(data.werkPerId.get(id))).join('; ')}`));
    if (o.stickers?.length) paneel.append(el('p', `Wat hij schreef: ${o.stickers.join(', ')}`));
    if (o.opmerking) paneel.append(el('p', o.opmerking));
  }

  paneel.showModal();
  sluit.focus();
}
