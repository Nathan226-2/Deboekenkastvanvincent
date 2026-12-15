#!/usr/bin/env python3
"""Haalt de ruglabels (kop en stickers) uit onze Google Sheet en werkt data/verbanden.json bij.

Gebruik (vanuit de projectmap):
    python3 scripts/sheet-naar-json.py              # haal de sheet op en werk bij
    python3 scripts/sheet-naar-json.py --lokaal     # gebruik de bewaarde kopie, zonder internet

Wat het doet:
1. Haalt het tabblad "Controleren" op als CSV en bewaart een kopie in
   data/controle/ruglabels-controle.csv (zo zie je later op welke stand de JSON steunt).
2. Zet bestaande items in verbanden.json om naar de vorm  kop: [{soort, wie, werk}].
3. Werkt per boek (kolom "ID", bv. _lit_408) kop, stickers, controleren, gecontroleerd en
   opmerking bij. Een rij met een onbekende sticker, soort of wie blijft ongewijzigd en
   wordt aan het eind gemeld.

Alleen de Python-standaardbibliotheek; je hoeft niets te installeren.
"""

import csv
import io
import json
import re
import ssl
import sys
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path

SHEET_URL = (
    'https://docs.google.com/spreadsheets/d/11iLkda8zZn94Dt9ys4OcClW38SwEjvM_icLojhnG1hQ'
    '/export?format=csv&gid=1541093293'
)

MAP = Path(__file__).resolve().parent.parent
CSV_KOPIE = MAP / 'data' / 'controle' / 'ruglabels-controle.csv'
VERBANDEN = MAP / 'data' / 'verbanden.json'
WERKEN = MAP / 'data' / 'werken.json'

STICKERS = ['citeert', 'raadt aan', 'vergelijkt', 'oordeelt', 'noemt alleen']
GEEN_STICKER = {'', 'geen', '(alleen toespeling)'}
MAX_STICKERS = 2
SOORTEN = ['in beeld', 'onderwerp of titel', 'techniek of voorbeeld']
WIE = ['vincent', 'editeurs']
VERWACHT_AANTAL = 585

# Oude namen voor soort in verbanden.json -> nieuwe naam.
OUDE_SOORT = {'techniek': 'techniek of voorbeeld'}

# "soort (wie)" of "soort (wie): werk"
KOP_PATROON = re.compile(r'^(?P<soort>[^()]+?)\s*\((?P<wie>[^()]+)\)\s*(?::\s*(?P<werk>.*))?$')

UITLEG_KOP = (
    'Verband met zijn werk, voor het rondje bovenaan de rug. Lijst van '
    '{ "soort", "wie", "werk" } (0 of meer). soort: "in beeld" (het boek staat zelf op het werk), '
    '"onderwerp of titel" (het werk ontleent onderwerp of titel aan het boek) of '
    '"techniek of voorbeeld" (het boek leerde hem iets over hoe hij werkte). '
    'wie: "vincent" (hij legt het verband zelf in een brief) of "editeurs" (de editeurs leggen '
    'het in een noot). werk: titel(s) van het werk, of null. Lege lijst = geen kop.'
)


def download(url):
    """Haalt een URL op. Python van python.org op de Mac kent soms de certificaten van macOS
    niet; dan proberen we die van het systeem (de verbinding blijft dus gecontroleerd)."""
    try:
        with urllib.request.urlopen(url, timeout=30) as antwoord:
            return antwoord.read().decode('utf-8')
    except urllib.error.URLError as fout:
        if not isinstance(fout.reason, ssl.SSLCertVerificationError):
            sys.exit(f'Kon de sheet niet ophalen: {fout.reason}')
    systeem = Path('/etc/ssl/cert.pem')
    if systeem.exists():
        context = ssl.create_default_context(cafile=str(systeem))
        with urllib.request.urlopen(url, timeout=30, context=context) as antwoord:
            return antwoord.read().decode('utf-8')
    sys.exit('Python kan de beveiligde verbinding niet controleren. Op een Mac: dubbelklik '
             '"Install Certificates.command" in de map Programma\'s > Python 3.x, '
             'of gebruik --lokaal.')


def haal_csv(lokaal):
    """Geeft de CSV-tekst terug: uit de sheet, of uit de bewaarde kopie met --lokaal."""
    if lokaal:
        return CSV_KOPIE.read_text(encoding='utf-8')
    tekst = download(SHEET_URL)
    if 'ID' not in tekst.split('\n', 1)[0].split(','):
        sys.exit('De sheet gaf geen CSV terug. Staat het delen op "iedereen met de link"?')
    CSV_KOPIE.parent.mkdir(parents=True, exist_ok=True)
    CSV_KOPIE.write_text(tekst, encoding='utf-8')
    return tekst


def lees_stickers(tekst):
    """'citeert, Oordeelt' -> ['citeert', 'oordeelt']. Geeft (lijst, fouten)."""
    tekst = tekst.strip().lower()
    if tekst in GEEN_STICKER:
        return [], []
    lijst, fouten = [], []
    for s in (deel.strip() for deel in tekst.split(',')):
        if not s:
            continue
        if s not in STICKERS:
            fouten.append(f'onbekende sticker "{s}"')
        elif s not in lijst:
            lijst.append(s)
    if len(lijst) > MAX_STICKERS:
        fouten.append(f'meer dan {MAX_STICKERS} stickers ({", ".join(lijst)})')
    return lijst, fouten


def lees_koppen(tekst):
    """'soort (wie): werk; soort (wie)' -> [{soort, wie, werk}]. Geeft (lijst, fouten)."""
    if tekst.strip().lower() == 'geen':
        return [], []
    koppen, fouten = [], []
    for deel in (d.strip() for d in tekst.split(';')):
        if not deel:
            continue
        m = KOP_PATROON.match(deel)
        if not m:
            fouten.append(f'kop niet te lezen: "{deel}"')
            continue
        soort = m['soort'].strip().lower()
        wie = m['wie'].strip().lower()
        werk = (m['werk'] or '').strip() or None
        if soort not in SOORTEN:
            fouten.append(f'onbekende soort "{soort}"')
        if wie not in WIE:
            fouten.append(f'onbekende wie "{wie}"')
        koppen.append({'soort': soort, 'wie': wie, 'werk': werk})
    return koppen, fouten


def zet_oude_vorm_om(item, werktitel):
    """Oude vorm (soort, wieLegtVerband, werken) -> kop: [{soort, wie, werk}]."""
    if 'kop' in item:
        return
    soort = item.pop('soort', None)
    wie = item.pop('wieLegtVerband', None)
    if soort:
        titels = [werktitel.get(w, w) for w in item.get('werken', [])]
        item['kop'] = [{
            'soort': OUDE_SOORT.get(soort, soort),
            'wie': wie or 'vincent',
            'werk': ', '.join(titels) or None,
        }]
    else:
        item['kop'] = []


def werk_uitleg_bij(uitleg):
    """Past het _uitleg-veld aan de nieuwe vorm aan."""
    nieuw = {}
    for sleutel, waarde in uitleg.items():
        if sleutel == 'soort':
            nieuw['kop'] = UITLEG_KOP
        elif sleutel == 'wieLegtVerband':
            continue
        elif sleutel == '_lege_template':
            continue
        else:
            nieuw[sleutel] = waarde
    nieuw['stickers'] = (
        'Wat hij over het boek schreef, 0 tot 2 uit: "citeert", "raadt aan", "vergelijkt", '
        '"oordeelt", "noemt alleen". Lege lijst = geen sticker.'
    )
    nieuw['controleren'] = 'true als de labels nog niet door een mens zijn nagekeken.'
    nieuw['gecontroleerd'] = 'Wie de labels heeft nagekeken (kolom "Wie" in de sheet).'
    nieuw['bijwerken'] = (
        'kop, stickers, controleren, gecontroleerd en opmerking komen uit onze Google Sheet '
        '(tabblad Controleren) via python3 scripts/sheet-naar-json.py. Pas ze in de sheet aan, '
        'niet hier. werken en bronnen blijven handwerk.'
    )
    nieuw['_lege_template'] = {
        'kop': [], 'werken': [], 'stickers': [], 'controleren': True,
        'bronnen': [{'brief': '', 'noot': None, 'citaat': ''}], 'opmerking': '',
    }
    return nieuw


def is_boek(sleutel):
    """Boek-id's zien eruit als _lit_408; andere sleutels (zoals _uitleg) zijn geen boek."""
    return re.fullmatch(r'_lit_\d+', sleutel) is not None


def nummer(sleutel):
    return int(re.sub(r'\D', '', sleutel) or 0)


def main():
    lokaal = '--lokaal' in sys.argv
    rijen = list(csv.DictReader(io.StringIO(haal_csv(lokaal))))

    verbanden = json.loads(VERBANDEN.read_text(encoding='utf-8'))
    werktitel = {w['id']: w['titel'] for w in json.loads(WERKEN.read_text(encoding='utf-8'))}

    for sleutel, item in verbanden.items():
        if is_boek(sleutel):
            zet_oude_vorm_om(item, werktitel)
    if '_uitleg' in verbanden:
        verbanden['_uitleg'] = werk_uitleg_bij(verbanden['_uitleg'])

    niet_gelezen = []
    gezien = set()
    for regel, rij in enumerate(rijen, start=2):  # regel 1 is de kop van de CSV
        boek_id = (rij.get('ID') or '').strip()
        if not is_boek(boek_id):
            niet_gelezen.append(f'regel {regel}: geen geldig ID ("{boek_id}")')
            continue
        if boek_id in gezien:
            niet_gelezen.append(f'regel {regel} ({boek_id}): ID staat dubbel in de sheet')
            continue
        gezien.add(boek_id)

        juiste = (rij.get('Juiste stickers') or '').strip()
        stickers, fouten = lees_stickers(juiste or rij.get('Stickers (voorstel)') or '')

        kop_tekst = (rij.get('Juiste kop') or '').strip()
        koppen = None  # None = bestaande kop laten staan
        if kop_tekst:
            koppen, kop_fouten = lees_koppen(kop_tekst)
            fouten += kop_fouten

        if fouten:
            titel = (rij.get('Titel') or '').strip()
            niet_gelezen.append(f'regel {regel} ({boek_id}, {titel}): ' + '; '.join(fouten))
            continue

        item = verbanden.setdefault(boek_id, {'kop': []})
        item.setdefault('kop', [])
        if koppen is not None:
            item['kop'] = koppen
        item['stickers'] = stickers

        akkoord = (rij.get('Akkoord?') or '').strip()
        if akkoord:
            item['controleren'] = False
            item['gecontroleerd'] = (rij.get('Wie') or '').strip()
        else:
            item['controleren'] = True
            item.pop('gecontroleerd', None)

        opmerking = (rij.get('Opmerking') or '').strip()
        if opmerking:  # een lege cel wist geen bestaande opmerking
            item['opmerking'] = opmerking

    # _uitleg eerst, daarna de boeken op nummer.
    uit = {k: v for k, v in verbanden.items() if not is_boek(k)}
    for sleutel in sorted((k for k in verbanden if is_boek(k)), key=nummer):
        uit[sleutel] = verbanden[sleutel]
    VERBANDEN.write_text(json.dumps(uit, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    # ---------- Controle ----------
    boeken = {k: v for k, v in uit.items() if is_boek(k) and k in gezien}
    alle_koppen = [k for b in boeken.values() for k in b.get('kop', [])]
    wie_telling = Counter(k['wie'] for k in alle_koppen)
    sticker_telling = Counter(s for b in boeken.values() for s in b.get('stickers', []))

    print(f'Bron: {"bewaarde kopie" if lokaal else "Google Sheet"} -> {CSV_KOPIE.relative_to(MAP)}')
    print(f'Bijgewerkt: {VERBANDEN.relative_to(MAP)}\n')
    teken = '' if len(gezien) == VERWACHT_AANTAL else f'  <-- verwacht {VERWACHT_AANTAL}!'
    print(f'Boeken in de sheet:        {len(gezien)}{teken}')
    print(f'Met minstens één kop:      {sum(1 for b in boeken.values() if b.get("kop"))}'
          f'  ({len(alle_koppen)} koppen: vincent {wie_telling["vincent"]}, '
          f'editeurs {wie_telling["editeurs"]})')
    print(f'Met stickers:              {sum(1 for b in boeken.values() if b.get("stickers"))}')
    for s in STICKERS:
        print(f'  {s:<14} {sticker_telling[s]}')
    print(f'Gecontroleerd:             {sum(1 for b in boeken.values() if b.get("controleren") is False)}')
    print(f'\nNiet gelezen (ongewijzigd): {len(niet_gelezen)}')
    for r in niet_gelezen:
        print(f'  - {r}')


if __name__ == '__main__':
    main()
