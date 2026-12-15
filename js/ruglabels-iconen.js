// Ruglabels: de iconen en vormen voor kop en stickers op de boekruggen.
// Dit is het ontwerp van "Labels op de rug" (designcanvas). Gebruik deze functies
// in kast.js in plaats van zelf iconen te tekenen, zodat alles er hetzelfde uitziet.
//
// Kop   = rondje bovenaan de rug: verband met zijn werk.
//         wie "vincent"  -> doorgetrokken rand, licht gevuld
//         wie "editeurs" -> gestippelde rand, geen vulling
// Sticker = klein vierkantje onderaan de rug: wat hij erover schreef (max. 2).

export const KLEUREN = {
  inkt: '#2A2620',        // lijnen en iconen
  vulling: '#FFFFFF',     // binnenkant van een doorgetrokken kop en van een sticker
  rug: {
    kop: '#2A2620',       // donkere rug: boek met een verband met zijn werk
    rijk: '#B8892A',      // oker: genoemd in 3 of meer brieven
    weinig: '#D4BD7E',    // licht: genoemd in 1 of 2 brieven
    vervaagd: '#E9E2D5'   // past niet bij zoekopdracht of filter
  }
};

// Iconen in een viewBox van 24 x 24, als lijntekening (stroke), zonder vulling.
const KOP_ICOON = {
  'in beeld':
    '<rect x="3" y="4" width="18" height="16" rx="1"/><rect x="8" y="10" width="8" height="5"/>',
  'onderwerp of titel':
    '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M6 17l4-5 3 3 2-2 3 4"/>',
  'techniek of voorbeeld':
    '<path d="M14 4l6 6-8 8-6-6z"/><path d="M6 12l-3 8 8-3"/>'
};

const STICKER_ICOON = {
  'citeert': '<path d="M5 7h5v5c0 3-2 5-4 5"/><path d="M14 7h5v5c0 3-2 5-4 5"/>',
  'raadt aan': '<path d="M4 12h13"/><path d="M12 6l6 6-6 6"/>',
  'vergelijkt': '<path d="M4 9c2.5-2.5 5 2 8 0s5.5 2.5 8 0"/><path d="M4 15c2.5-2.5 5 2 8 0s5.5 2.5 8 0"/>',
  'oordeelt': '<path d="M4 5h16v11H10l-6 4z"/>',
  'noemt alleen': '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>'
};

// Woorden voor tooltips en aria-labels.
export const UITLEG = {
  kop: {
    'in beeld': 'staat in een werk',
    'onderwerp of titel': 'gaf het onderwerp of de titel van een werk',
    'techniek of voorbeeld': 'vormde zijn techniek of was een voorbeeld'
  },
  wie: { vincent: 'door Vincent zelf', editeurs: 'volgens de editeurs' },
  sticker: {
    'citeert': 'hij citeert eruit',
    'raadt aan': 'hij raadt het aan',
    'vergelijkt': 'hij vergelijkt het met iets anders',
    'oordeelt': 'hij zegt wat hij ervan vindt',
    'noemt alleen': 'hij noemt het alleen'
  }
};

const SOORT_VOLGORDE = ['in beeld', 'onderwerp of titel', 'techniek of voorbeeld'];

// Kies de sterkste kop om op de rug te tonen (de rest hoort op de boekpagina).
export function sterksteKop(koppen = []) {
  return [...koppen].sort((a, b) =>
    SOORT_VOLGORDE.indexOf(a.soort) - SOORT_VOLGORDE.indexOf(b.soort) ||
    (a.wie === 'vincent' ? -1 : 1) - (b.wie === 'vincent' ? -1 : 1)
  )[0] || null;
}

function svg(binnen, maat) {
  return `<svg aria-hidden="true" width="${maat}" height="${maat}" viewBox="0 0 24 24" fill="none" ` +
    `stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${binnen}</svg>`;
}

// Kop: rondje met icoon. maat = doorsnee in px (standaard 30; minimaal 20).
export function kopHTML(kop, maat = 30) {
  if (!kop || !KOP_ICOON[kop.soort]) return '';
  const vincent = kop.wie === 'vincent';
  const stijl = [
    `width:${maat}px`, `height:${maat}px`, 'border-radius:50%', 'box-sizing:border-box',
    'display:flex', 'align-items:center', 'justify-content:center', `color:${KLEUREN.inkt}`,
    vincent ? `border:2px solid ${KLEUREN.inkt}` : `border:2px dashed ${KLEUREN.inkt}`,
    vincent ? `background:${KLEUREN.vulling}` : 'background:rgba(255,255,255,0.35)'
  ].join(';');
  return `<span class="rug-kop rug-kop--${vincent ? 'vincent' : 'editeurs'}" style="${stijl}">` +
    svg(KOP_ICOON[kop.soort], Math.round(maat * 0.55)) + '</span>';
}

// Sticker: vierkantje met icoon. maat in px (standaard 26; minimaal 18).
export function stickerHTML(naam, maat = 26) {
  if (!STICKER_ICOON[naam]) return '';
  const stijl = [
    `width:${maat}px`, `height:${maat}px`, 'border-radius:5px', `background:${KLEUREN.vulling}`,
    'display:flex', 'align-items:center', 'justify-content:center', `color:${KLEUREN.inkt}`
  ].join(';');
  return `<span class="rug-sticker" style="${stijl}">` + svg(STICKER_ICOON[naam], Math.round(maat * 0.65)) + '</span>';
}

// Tekst voor tooltip en aria-label van één boek.
export function labelTekst(boek) {
  const delen = [`${boek.titel}${boek.schrijver ? ' – ' + boek.schrijver : ''}`,
    `${boek.aantalBrieven} ${boek.aantalBrieven === 1 ? 'brief' : 'brieven'}`];
  const k = sterksteKop(boek.kop);
  if (k) delen.push(`${UITLEG.kop[k.soort]}, ${UITLEG.wie[k.wie]}${k.werk ? ' (' + k.werk + ')' : ''}`);
  (boek.stickers || []).forEach((s) => UITLEG.sticker[s] && delen.push(UITLEG.sticker[s]));
  return delen.join(' · ');
}

// Legenda voor het venster "Hoe lees je de kast?".
export function legendaHTML() {
  const rij = (icoon, tekst) =>
    `<li style="display:flex;align-items:center;gap:12px;margin:6px 0">${icoon}<span>${tekst}</span></li>`;
  return '<ul style="list-style:none;margin:0;padding:0">' +
    SOORT_VOLGORDE.map((s) => rij(kopHTML({ soort: s, wie: 'vincent' }), `Kop: ${UITLEG.kop[s]}`)).join('') +
    rij(kopHTML({ soort: 'in beeld', wie: 'vincent' }), 'Doorgetrokken rand: Vincent legt het verband zelf') +
    rij(kopHTML({ soort: 'in beeld', wie: 'editeurs' }), 'Gestippelde rand: verband volgens de editeurs') +
    Object.keys(STICKER_ICOON).map((s) => rij(stickerHTML(s), `Sticker: ${UITLEG.sticker[s]}`)).join('') +
    '</ul>';
}
