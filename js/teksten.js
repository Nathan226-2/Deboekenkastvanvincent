// teksten.js — redactionele keuzes uit het ontwerp (versie 8b).
// Dit is geen data uit de bron, maar wat wij kiezen om uit te lichten. Hier aanpassen,
// niet in kast.js of boek.js.

// De boekentafel bij binnenkomst: vier boeken, elk met zijn kaft en een eigen wit kaartje.
// {aantal} en {jaren} worden ingevuld uit de data.
// kaft = pad naar een afbeelding van de echte kaft (optioneel; zonder afbeelding tekenen we
//        een kaft in de kleur van de stad). Let op de licentie van de scan.
// taal = taal van de titel (voor afbreken op de kaft).
export const TAFEL = [
  {
    id: '_lit_481', taal: 'fr', // Madame Chrysanthème
    verband: 'Na dit boek over Japan schilderde hij La Mousmé, een Japans meisje zoals in het verhaal.',
  },
  {
    id: '_lit_408', taal: 'fr', // La joie de vivre
    verband: 'Hij schilderde het naast de Bijbel van zijn overleden vader: geloof tegenover de moderne roman.',
  },
  {
    id: '_lit_11', taal: 'fr', // L’amour
    verband: 'Het boek dat hij het vaakst noemt: in {aantal} brieven, jarenlang.',
  },
  {
    id: '_lit_459', taal: 'fr', // Tartarin de Tarascon
    verband: 'Een komische roman over het Zuiden. Hij noemt Tartarin als hij De diligence van Tarascon schildert.',
  },
];

// Kortere titel op de kaft, als de echte titel te lang is.
export const KORTE_TITELS = {
  _lit_561: 'Boccace',
  _lit_238: 'La vie de J.-F. Millet',
  _lit_222: 'Petites misères',
  _lit_407: 'Causeries sur les artistes',
  _lit_459: 'Tartarin de Tarascon',
  _lit_48: 'Grammaire des arts du dessin',
  _lit_170: 'Cours de dessin',
  _lit_202: 'Exercices au fusain',
  _lit_119: 'Christmas books',
  _lit_192: 'Uncle Tom’s cabin',
  _lit_35: 'L’imitation de Jésus-Christ',
  _lit_224: 'Gavarni',
};

// Inleidende tekst bovenaan de boekpagina.
export const INLEIDINGEN = {
  _lit_408: 'Vincent las veel Franse romans. Daardoor raakte hij geïnspireerd door hun manier van kijken naar het gewone leven. Op het schilderij Stilleven met bijbel schilderde hij de bijbel erg groot en de roman van Zola klein. De bijbel verwijst naar zijn vader, die predikant was. De roman staat voor zijn eigen belangstelling voor de moderne literatuur die hij bewonderde.',
  _lit_459: 'In brief 703 (13 oktober 1888) schrijft hij aan Theo:\n\n“Herinner je je nog die prachtige passage over de klaagzang van de oude diligence uit Tarascon? Welnu, ik heb juist dat rode en groene voertuig geschilderd op de binnenplaats van de herberg.”',
};
