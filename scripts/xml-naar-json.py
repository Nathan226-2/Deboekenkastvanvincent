#!/usr/bin/env python3
"""
xml-naar-json.py — zet de TEI-XML van Vincent van Gogh: The Letters om naar JSON voor de site.

Leest (en verandert NOOIT):
    data/bron/van-gogh/van-gogh-letters/*.xml          één bestand per brief
    data/bron/van-gogh/van-gogh-apparatus/bibliolist.xml   boeken (<bibl xml:id="_lit_N">)
    data/bron/van-gogh/van-gogh-apparatus/artwork.xml      kunstwerken (<ed:artwork xml:id="ill_N">)

Schrijft:
    data/brieven.json   alle brieven
    data/boeken.json    alle boeken die in minstens één brief voorkomen (+ editeursverbanden)
    data/werken.json    alle werken die in minstens één brief voorkomen

Gebruik (vanuit de projectmap):
    python3 scripts/xml-naar-json.py

Alleen de Python-standaardbibliotheek; geen installatie nodig.
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path
import xml.etree.ElementTree as ET

# ---------------------------------------------------------------------------
# Periodes in Van Goghs leven. Pas hier de grenzen aan.
# Elke periode loopt vanaf zijn startdatum tot de startdatum van de volgende.
# Een brief van vóór de eerste startdatum telt mee bij de eerste periode.
# Datums zonder dag (bv. "1885-11") tellen als dag 00, dus vóór elke dag in die maand.
# ---------------------------------------------------------------------------
PERIODES = [
    # (id,                startdatum)     # zoals afgesproken
    ("kunsthandel",     "0000-01-01"),    # t/m juli 1879
    ("borinage-etten",  "1879-08-01"),    # aug 1879 – dec 1881
    ("denhaag-drenthe", "1882-01-01"),    # jan 1882 – nov 1883
    ("nuenen",          "1883-12-01"),    # dec 1883 – nov 1885
    ("antwerpen",       "1885-11-24"),    # nov 1885 – feb 1886 (aankomst Antwerpen 24 nov 1885)
    ("parijs",          "1886-03-01"),    # mrt 1886 – jan 1888
    ("arles",           "1888-02-01"),    # feb 1888 – apr 1889
    ("saint-remy",      "1889-05-01"),    # mei 1889 – apr 1890
    ("auvers",          "1890-05-01"),    # mei – jul 1890
]

# ---------------------------------------------------------------------------
# Steden: de plaats waar Vincent een brief schreef (placeName in de bron) -> een van onze
# 14 steden. Kleine plaatsen tellen mee bij de stad of streek ernaast.
# Een boek krijgt de stad waar hij het in de meeste van zijn eigen brieven noemt
# (gelijkspel: waar hij het het eerst noemde). Pas je hier iets aan, pas dan ook
# STEDEN in js/data.js aan.
# ---------------------------------------------------------------------------
PLAATS_NAAR_STAD = {
    "The Hague": "den-haag",
    "Amsterdam": "amsterdam",
    "Dordrecht": "dordrecht", "Dordrecht?": "dordrecht",  # zo staat het in de bron
    "Etten": "etten", "Helvoirt": "etten",
    "Nieuw-Amsterdam": "drenthe", "Hoogeveen": "drenthe",
    "Nuenen": "nuenen", "Eindhoven": "nuenen",
    "London": "londen", "Welwyn": "londen",
    "Ramsgate": "ramsgate-isleworth", "Isleworth": "ramsgate-isleworth",
    "Cuesmes": "borinage", "Wasmes": "borinage",
    "Brussels": "brussel", "Laken": "brussel",
    "Antwerp": "antwerpen",
    "Paris": "parijs",
    "Arles": "arles", "Les-Saintes-Maries-de-la-Mer": "arles",
    "Saint-Rémy-de-Provence": "saint-remy", "Saint-Rémy": "saint-remy",
    "Auvers-sur-Oise": "auvers",
}

# Van Gogh zelf in bio.xml; gebruikt om te zien of een werk van hem is.
VAN_GOGH_ID = "vg_2000"

BRIEF_URL = "https://vangoghletters.org/vg/letters/{id}/letter.html"
IIIF_URL = "https://vangoghletters.org/static/files/vangogh/manifests/letters/{id}.json"

# ---------------------------------------------------------------------------
# Paden en namespaces
# ---------------------------------------------------------------------------
PROJECT = Path(__file__).resolve().parent.parent
BRON = PROJECT / "data" / "bron" / "van-gogh"
BRIEVEN_MAP = BRON / "van-gogh-letters"
BIBLIOLIST = BRON / "van-gogh-apparatus" / "bibliolist.xml"
ARTWORK = BRON / "van-gogh-apparatus" / "artwork.xml"
UIT = PROJECT / "data"

TEI = "{http://www.tei-c.org/ns/1.0}"
ED = "{http://xmlschema.huygens.knaw.nl/ns/editem}"
XML_ID = "{http://www.w3.org/XML/1998/namespace}id"

# Een verwijzing ziet eruit als "bibliolist.xml#_lit_408" of "artwork.xml#ill_2535".
BOEK_REF = re.compile(r"bibliolist\.xml#(_lit_\d+)")
WERK_REF = re.compile(r"artwork\.xml#([A-Za-z]+_\d+)")


def tekst(el):
    """Alle tekst in een element, met witruimte samengevoegd tot enkele spaties."""
    if el is None:
        return ""
    return re.sub(r"\s+", " ", "".join(el.itertext())).strip()


def eerste_jaar(s):
    """Eerste jaartal (4 cijfers) uit een tekst als getal, of None."""
    m = re.search(r"\d{4}", s or "")
    return int(m.group()) if m else None


def periode_van(datum_iso):
    """Periode-id voor een datum als 'JJJJ', 'JJJJ-MM' of 'JJJJ-MM-DD'."""
    if not datum_iso:
        return None
    delen = (datum_iso.split("-") + ["00", "00"])[:3]
    sleutel = "-".join([delen[0].zfill(4), delen[1].zfill(2), delen[2].zfill(2)])
    gevonden = PERIODES[0][0]
    for pid, start in PERIODES:
        if sleutel >= start:
            gevonden = pid
    return gevonden


def verwijzingen(el, patroon):
    """Alle id's waarnaar dit element verwijst via ref- of target-attributen (kan er meer dan één zijn)."""
    ids = []
    for attr in ("ref", "target"):
        ids.extend(patroon.findall(el.get(attr, "")))
    return ids


# ---------------------------------------------------------------------------
# 1. Werken (artwork.xml)
# ---------------------------------------------------------------------------
def lees_werken():
    werken = {}
    for aw in ET.parse(ARTWORK).getroot().iter(ED + "artwork"):
        wid = aw.get(XML_ID)
        if not wid:
            continue
        idnos = {i.get("type"): (i.text or "").strip() for i in aw.findall(TEI + "idno")}
        datering = tekst(aw.find(TEI + "date"))
        graphic = aw.find(TEI + "graphic")
        van_vg = any(
            r.get("name") == "creator" and r.get("ref", "").endswith("#" + VAN_GOGH_ID)
            for r in aw.findall(TEI + "relation")
        )
        werken[wid] = {
            "id": wid,
            "titel": tekst(aw.find(TEI + "head")),
            "f": idnos.get("VG-F") or None,
            "jh": idnos.get("VG-JH") or None,
            "jaar": eerste_jaar(datering),
            "datering": datering or None,   # originele tekst, bv. "c. 1885"
            "afbeelding": graphic.get("url") if graphic is not None else None,  # bestandsnaam zoals in de XML
            "vanVanGogh": van_vg,
            "brieven": [],
        }
    return werken


# ---------------------------------------------------------------------------
# 2. Boeken (bibliolist.xml)
# ---------------------------------------------------------------------------
def splits_schrijver(schrijver):
    """'Louis Marie Julien Viaud (Pierre Loti)' -> ('Louis Marie Julien Viaud', 'Pierre Loti').
    Alleen haakjes helemaal aan het eind gelden als pseudoniem; haakjes midden in de naam
    (bv. 'Henri (Hendrik) Conscience') zijn naamvarianten en blijven staan."""
    m = re.match(r"^(.*\S)\s*\(([^()]+)\)$", schrijver)
    if m:
        return m.group(1), m.group(2)
    return schrijver, None


def lees_boeken():
    boeken = {}
    for b in ET.parse(BIBLIOLIST).getroot().iter(TEI + "bibl"):
        bid = b.get(XML_ID) or ""
        if not bid.startswith("_lit_"):
            continue  # andere <bibl>'s zijn secundaire literatuur, geen boeken die Van Gogh las
        titel_el = b.find(TEI + "title")
        # Schrijver = de tekst vóór de eerste <title>, zonder de komma ertussen.
        # (Bijna altijd gelijk aan 'tekst vóór de eerste komma', maar ook goed bij
        #  namen met een komma, zoals "Charles, duc d' Orléans".)
        voor = []
        if b.text:
            voor.append(b.text)
        for kind in b:
            if kind is titel_el:
                break
            voor.append("".join(kind.itertext()))
            voor.append(kind.tail or "")
        schrijver = re.sub(r"\s+", " ", "".join(voor)).strip().rstrip(",").strip()
        naam, pseudoniem = splits_schrijver(schrijver)
        boeken[bid] = {
            "id": bid,
            "titel": tekst(titel_el),
            "schrijver": schrijver or None,     # zoals in de bron
            "schrijverNaam": naam or None,      # zonder pseudoniem tussen haakjes
            "pseudoniem": pseudoniem,           # bv. "Pierre Loti", anders null
            "volledigeTekst": tekst(b),
        }
    return boeken


# ---------------------------------------------------------------------------
# 3. Brieven (van-gogh-letters/*.xml)
# ---------------------------------------------------------------------------
def personen(actie):
    """Namen en bio-id's van de personen in een <correspAction>."""
    namen, ids = [], []
    if actie is None:
        return namen, ids
    for rs in actie.findall(TEI + "rs"):
        namen.append(tekst(rs))
        ids.extend(re.findall(r"#(\w+)", rs.get("ref", "")))
    return namen, ids


def lees_brief(pad):
    root = ET.parse(pad).getroot()
    bid = pad.stem
    cd = root.find(f"{TEI}teiHeader/{TEI}profileDesc/{TEI}correspDesc")
    sent = received = None
    if cd is not None:
        for a in cd.findall(TEI + "correspAction"):
            if a.get("type") == "sent":
                sent = a
            elif a.get("type") == "received":
                received = a

    afz, afz_ids = personen(sent)
    ontv, ontv_ids = personen(received)

    datum_el = sent.find(TEI + "date") if sent is not None else None
    if datum_el is None and received is not None:
        datum_el = received.find(TEI + "date")
    datum_iso = None
    if datum_el is not None:
        datum_iso = datum_el.get("when") or datum_el.get("notBefore") or datum_el.get("notAfter")
    jaar = maand = None
    if datum_iso:
        delen = datum_iso.split("-")
        jaar = int(delen[0])
        maand = int(delen[1]) if len(delen) > 1 else None

    plaats_el = sent.find(TEI + "placeName") if sent is not None else None

    brief = {
        "id": bid,
        "afzender": " en ".join(afz) or None,
        "afzenderIds": afz_ids,
        "ontvanger": " en ".join(ontv) or None,
        "ontvangerIds": ontv_ids,
        "plaats": tekst(plaats_el) or None,
        "datum": tekst(datum_el) or None,   # originele tekst, bv. "late October 1887"
        "datumIso": datum_iso,              # bv. "1887-10"; handig om op te sorteren
        "jaar": jaar,
        "maand": maand,
        "periode": periode_van(datum_iso),
        "url": BRIEF_URL.format(id=bid),
        "iiifManifest": IIIF_URL.format(id=bid),
        "boeken": [],
        "werken": [],
    }

    # --- Verwijzingen naar boeken en werken zoeken ---
    # We lopen de boom zelf af, zodat we weten in welke sectie (body/standOff) en
    # in welke <note> een verwijzing staat.
    vermeldingen = []   # (boek-id, plek, noot-nummer, noot-id)
    werk_ids = []
    noot_inhoud = {}    # noot-id -> {"n":..., "boeken": set, "werken": set}

    def loop(el, in_standoff, noot):
        tag = el.tag
        if tag == TEI + "standOff":
            in_standoff = True
        if tag == TEI + "note" and in_standoff:
            noot = el
        for boek in verwijzingen(el, BOEK_REF):
            if in_standoff and noot is not None:
                vermeldingen.append((boek, "noot", noot.get("n"), noot.get(XML_ID)))
                noot_inhoud.setdefault(noot.get(XML_ID), {"n": noot.get("n"), "boeken": set(), "werken": set()})["boeken"].add(boek)
            else:
                vermeldingen.append((boek, "tekst", None, None))
        for werk in verwijzingen(el, WERK_REF):
            werk_ids.append(werk)
            if in_standoff and noot is not None:
                noot_inhoud.setdefault(noot.get(XML_ID), {"n": noot.get("n"), "boeken": set(), "werken": set()})["werken"].add(werk)
        for kind in el:
            loop(kind, in_standoff, noot)

    tekst_el = root.find(TEI + "text")
    standoff = root.find(TEI + "standOff")
    if tekst_el is not None:
        loop(tekst_el, False, None)
    if standoff is not None:
        loop(standoff, True, None)

    return brief, vermeldingen, werk_ids, noot_inhoud


# ---------------------------------------------------------------------------
# 4. Alles samenvoegen
# ---------------------------------------------------------------------------
def main():
    if not BRIEVEN_MAP.is_dir():
        sys.exit(f"Map niet gevonden: {BRIEVEN_MAP}")

    werken = lees_werken()
    boeken = lees_boeken()
    periode_ids = [p for p, _ in PERIODES]

    brieven = {}
    boek_vermeldingen = {}   # boek-id -> lijst van vermeldingen
    editeursverbanden = {}   # boek-id -> lijst van {werk, brief, noot, nootId}
    onbekend = []            # verwijzingen naar id's die niet in bibliolist/artwork staan (fout in de bron)

    for pad in sorted(BRIEVEN_MAP.glob("*.xml")):
        brief, vermeldingen, werk_ids, noot_inhoud = lees_brief(pad)
        bid = brief["id"]
        brieven[bid] = brief

        gezien = set()
        for boek, plek, n, noot_id in vermeldingen:
            if boek not in boeken:
                onbekend.append(f"{bid}: {boek}")
                continue
            sleutel = (boek, plek, noot_id)
            if sleutel in gezien:
                continue  # dezelfde noot noemt het boek twee keer: één vermelding
            gezien.add(sleutel)
            boek_vermeldingen.setdefault(boek, []).append(
                {"brief": bid, "plek": plek, "noot": n, "nootId": noot_id}
            )
            if boek not in brief["boeken"]:
                brief["boeken"].append(boek)

        for w in werk_ids:
            if w not in werken:
                onbekend.append(f"{bid}: {w}")
                continue
            if w not in brief["werken"]:
                brief["werken"].append(w)
            if bid not in werken[w]["brieven"]:
                werken[w]["brieven"].append(bid)

        # Editeursverband: één noot verwijst naar een boek én naar een werk van Van Gogh zelf.
        for noot_id, inhoud in noot_inhoud.items():
            vg_werken = sorted(w for w in inhoud["werken"] if w in werken and werken[w]["vanVanGogh"])
            for boek in sorted(inhoud["boeken"]):
                if boek not in boeken:
                    continue
                for w in vg_werken:
                    editeursverbanden.setdefault(boek, []).append(
                        {"werk": w, "brief": bid, "noot": inhoud["n"], "nootId": noot_id}
                    )

    # Chronologische volgorde van brieven, om lijsten netjes te sorteren.
    def datum_sleutel(brief_id):
        b = brieven[brief_id]
        return (b["datumIso"] or "9999", brief_id)

    # --- Boeken afmaken ---
    boeken_uit = []
    for bid, vermeldingen in boek_vermeldingen.items():
        boek = boeken[bid]
        brief_ids = sorted({v["brief"] for v in vermeldingen}, key=datum_sleutel)
        vermeldingen.sort(key=lambda v: (datum_sleutel(v["brief"]), v["plek"], v["noot"] or ""))
        jaren = [brieven[b]["jaar"] for b in brief_ids if brieven[b]["jaar"]]
        per_periode = {p: 0 for p in periode_ids}
        for b in brief_ids:
            if brieven[b]["periode"]:
                per_periode[brieven[b]["periode"]] += 1
        hoogste = max(per_periode.values())
        # Bij gelijkspel wint de vroegste periode: periode_ids staat op volgorde.
        zwaartepunt = next(p for p in periode_ids if per_periode[p] == hoogste) if hoogste else None
        # Stad: waar hij het boek in de meeste van zijn eigen brieven noemt (brief_ids staat op
        # datum, dus bij gelijkspel wint de stad waar hij het het eerst noemde).
        steden = [PLAATS_NAAR_STAD.get(brieven[b]["plaats"]) for b in brief_ids
                  if (brieven[b]["afzenderIds"] or [None])[0] == VAN_GOGH_ID]
        steden = [s for s in steden if s]
        if steden:
            tel = Counter(steden)
            stad = next(s for s in steden if tel[s] == max(tel.values()))
        else:
            stad = None
        ontvangers = []
        for b in brief_ids:
            o = brieven[b]["ontvanger"]
            if o and o not in ontvangers:
                ontvangers.append(o)
        boeken_uit.append({
            **boek,
            "brieven": brief_ids,
            "aantalBrieven": len(brief_ids),
            "vermeldingen": vermeldingen,
            "eersteJaar": min(jaren) if jaren else None,
            "laatsteJaar": max(jaren) if jaren else None,
            "perPeriode": per_periode,
            "zwaartepunt": zwaartepunt,
            "stad": stad,
            "ontvangers": ontvangers,
            "editeursverbanden": editeursverbanden.get(bid, []),
        })
    # Meest genoemde boeken eerst; bij gelijke stand op id-nummer.
    boeken_uit.sort(key=lambda b: (-b["aantalBrieven"], int(b["id"].split("_")[-1])))

    # --- Werken afmaken: alleen die in brieven voorkomen ---
    werken_uit = []
    for w in werken.values():
        if w["brieven"]:
            w["brieven"].sort(key=datum_sleutel)
            werken_uit.append(w)

    brieven_uit = sorted(brieven.values(), key=lambda b: datum_sleutel(b["id"]))

    # --- Wegschrijven ---
    def schrijf(naam, data):
        with open(UIT / naam, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.write("\n")

    schrijf("brieven.json", brieven_uit)
    schrijf("boeken.json", boeken_uit)
    schrijf("werken.json", werken_uit)

    # --- Controle ---
    alle_verbanden = [v for b in boeken_uit for v in b["editeursverbanden"]]
    plekken = Counter(v["plek"] for b in boeken_uit for v in b["vermeldingen"])
    print("=== Controle ===")
    print(f"Brieven:            {len(brieven_uit)}  (verwacht 928)")
    print(f"Boeken:             {len(boeken_uit)}  (van de {len(boeken)} in bibliolist.xml)")
    print(f"Werken:             {len(werken_uit)}  (van de {len(werken)} in artwork.xml; "
          f"{sum(w['vanVanGogh'] for w in werken_uit)} van Van Gogh zelf)")
    print(f"Vermeldingen:       {plekken['noot']} in noten, {plekken['tekst']} in de brieftekst")
    print(f"Editeursverbanden:  {len(alle_verbanden)}  "
          f"(in {len({(v['brief'], v['nootId']) for v in alle_verbanden})} noten, "
          f"bij {sum(1 for b in boeken_uit if b['editeursverbanden'])} boeken)")
    paren = {(b["id"], v["werk"]) for b in boeken_uit for v in b["editeursverbanden"]}
    paren_ill = {p for p in paren if p[1].startswith("ill_")}
    print(f"   unieke boek<->werk-paren: {len(paren)}; alleen ill_-werken: {len(paren_ill)} "
          f"paren bij {len({p[0] for p in paren_ill})} boeken")
    for b in boeken_uit:
        for v in b["editeursverbanden"]:
            print(f"   {b['id']:9} {b['titel'][:38]:38} <-> {v['werk']:10} "
                  f"{werken[v['werk']]['titel'][:30]:30} ({v['brief']}, noot {v['noot']})")
    if onbekend:
        print(f"Let op: {len(onbekend)} verwijzingen naar id's die niet in de bron bestaan, overgeslagen:")
        print("   " + ", ".join(sorted(set(onbekend))))
    onbekende_plaatsen = Counter(b["plaats"] for b in brieven_uit
                                 if (b["afzenderIds"] or [None])[0] == VAN_GOGH_ID
                                 and b["plaats"] not in PLAATS_NAAR_STAD)
    print("\nBoeken per stad:", ", ".join(f"{s or 'geen'} {n}" for s, n in
                                       Counter(b["stad"] for b in boeken_uit).most_common()))
    if onbekende_plaatsen:
        print(f"Let op: plaatsen zonder stad in PLAATS_NAAR_STAD: {dict(onbekende_plaatsen)}")
    print("\nTop 10 meest genoemde boeken (aantal brieven):")
    for i, b in enumerate(boeken_uit[:10], 1):
        print(f"{i:3}. {b['aantalBrieven']:3}  {b['titel']} — {b['pseudoniem'] or b['schrijverNaam']} "
              f"[{b['id']}, zwaartepunt {b['zwaartepunt']}]")
    print(f"\nGeschreven naar {UIT.relative_to(PROJECT)}/: brieven.json, boeken.json, werken.json")


if __name__ == "__main__":
    main()
