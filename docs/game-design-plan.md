# IGEL – Reise in den Winterschlaf: Spiel- & Architekturplan

> **Leitidee:** Kein trockenes Lernspiel mit Textwänden, sondern ein atmosphärisches, taktiles **Cozy-Stealth-Abenteuer** in einer zusammenhängenden Nachbarschaft. Spieler erleben das echte Igelleben mit Nase, Ohren, Wind und Instinkt, meistern natürliche wie menschengemachte Gefahren, futtern sich Winterspeck an, polstern ihr Nest und gehen vor dem großen Frost in der wilden Gartenecke in den Winterschlaf.

---

## 1. Kern-Erlebnis & Warum es Spaß macht

1. **Spürbare Sinne statt UI-Flut**
   - **Schnüffeln (`E` / Leertaste):** Sendet windabhängige Duftspuren zu versteckten Käfern, Regenwürmern, Larven und Asseln – und warnt mit chemischem Signal vor Giftködern. Wühlen, Scharren und Schmatzen fühlen sich direkt belohnend an (Animation, Partikel, Gramm-Anzeige `+25 g`).
   - **Lauschen (passiv):** Rascheln im Laub verrät Beute – gleichzeitig warnen frühe Richtungs-Impulse vor Mähroboter-Surren, Hundegebell, Fuchsrascheln und herannahenden Autos.
   - **Windrichtung:** Sanfte, sichtbare Windfäden (ziehende Pollen/Blätter) dehnen Beutedüfte in Windrichtung – tragen aber auch den *eigenen* Geruch Richtung Fuchs oder Dachs, wenn man in Luv läuft.
2. **Nacht-Etappen („Semi-Level“) & Tagesschlafplatz-Suche**
   - Die Welt ist eine **zusammenhängende Nachbarschaft**, aber jede **Nacht (`20:00 → 06:00 Uhr`, ca. 3–4 Min.) bildet ein klares Semi-Level**: Du wachst abends im letzten sicheren Tagesversteck auf, dringst weiter vor, futterst dich fett und musst **vor Sonnenaufgang einen geeigneten Tagesschlafplatz** im neuen Abschnitt finden.
   - **Geeignet vs. ungeeignet (echte Igel-Biologie):** Nicht jede Ecke taugt! Zu offene Büsche, nasse Senken, Plätze nahe Hundehütte/Straße oder Schotterflächen sind am Tag zu hell, feucht oder gestört – beim Prüfen (`[F]`) erkennt der Igel das sofort und muss weiter nach einem **trockenen, dunklen, geschützten Versteck** suchen (Totholzhaufen, Hohlraum unter Gartenhütte/Trockenmauer, Benjeshecke, Igelhaus, Wurzelhöhle).
   - **Push-your-Luck:** Bleibst du um `04:45 Uhr` noch für einen dicken Laufkäfer draußen, kehrst du im Notfall ins alte Versteck zurück (kostet eine wertvolle Herbstnacht!) – oder erreichst du noch rechtzeitig das neue Tagesversteck fürs nächste Semi-Level?
   - **Übergang zwischen Nächten:** Mit dem Einschlafen endet das Semi-Level mit kurzer Nacht-Bilanz (Gewicht, Entdeckungen, Wetter-/Jahreszeitenwechsel), und am nächsten Abend (`20:00 Uhr`) startest du ausgeruht genau dort. Wer bei `06:00 Uhr` im Freien steht, erleidet Tageslicht-Stress und zieht sich erschöpft zurück.
3. **Jede Gefahr & jedes Hindernis hat eine eigene spielerische Lösung**
   - Kein Element spielt sich gleich: Was beim Fuchs rettet (Einrollen), versagt bei Dachs, Mähroboter und Auto. Was vorm Fuchs schützt (offene Wiese meiden), reicht beim Uhu nicht – dort zählt Deckung *von oben*. Was an einer glatten Betonmauer scheitert, gelingt über raue Trockenmauer-Stufen oder einen 13-cm-Igeldurchgang.
4. **Lernen durch Aha-Momente (und positive Vorbilder)**
   - Jede Lektion wird zuerst *erlebt* (z. B. toter Schottergarten vs. lebendiger Naturgarten, Bewegungsmelder-Licht, Schneckenkorn, Gartennetz, Milchschale, Igeltor, Teichrampe) und danach optional als kurzer 2-Satz-Eintrag im **Natur-Tagebuch (`N`)** festgehalten.

---

## 2. Die zusammenhängende Nachbarschaft & Semi-Level-Struktur

Eine einzige, begehbare **Nachbarschaftskarte**, die als große **Spielreise von links nach rechts (West → Ost)** über **6 nahtlos verbundene Zonen** und **5 Nacht-Etappen (Semi-Levels)** angelegt ist. Eine kompakte **Links-→-Rechts-Reiseleiste** oben im HUD zeigt jederzeit den aktuellen Reise-Fortschritt Richtung Laubhaufen; technisch wird der Boden in WebGL-sicheren `1024 px`-Horizontal-Chunks gerendert. Jede Etappe endet, sobald der Igel vor Sonnenaufgang einen **geeigneten Tagesschlafplatz** (Tagesversteck) erreicht und dort den Tag verschläft. Entdeckte **13 × 13 cm Igeldurchgänge** öffnen dauerhafte Abkürzungen und halten größere Räuber draußen.

```mermaid
flowchart LR
    Z1["Semi-Level 1: Naturgarten (Start: Geburtsnest -> Tagesschlaf: Totholzhaufen)"] -->|"Beetrand & Heckenlücke"| Z2["Semi-Level 2: Terrassen- & Mauergarten (Kletterabschnitt -> Gartenhütte/Mauerhöhle)"]
    Z2 -->|"13-cm-Igeldurchgang"| Z3["Semi-Level 3: Vorstadtgarten (Mäher, Hund, Pool -> Benjeshecke / Igelhaus)"]
    Z3 -->|"Abgesenkte Einfahrt"| Z4["Semi-Level 4: Dorfstraße & Waldrand (Autos, Uhu, Dachs -> Wurzelhöhle)"]
    Z4 -->|"13-cm-Mauer-Durchlass"| Z6["Semi-Level 5 / Finale: Wilde Gartenecke (Nest polstern -> Winterschlaf-Laubhaufen)"]
```

### Die 6 Zonen & Tagesschlafplätze (Semi-Level-Ziele)

| Zone / Semi-Level | Atmosphäre & Lebensraum | Hauptgefahren & Hindernisse | Geeigneter Tagesschlafplatz (vs. ungeeignete Fallen) |
| :--- | :--- | :--- | :--- |
| **1. Heimat-Naturgarten** *(Semi-Level 1)* | Warm, vertraut, dichte Hecken, Apfelbaum mit Fallobst, weicher Boden, Wildblumen | **Rotfuchs** auf Patrouille, erste niedrige Beetränder (`4 cm`) & Gartenstufe (`10 cm`) | **Start:** Geburtsnest · **Ziel:** Trockener **Totholz- & Reisighaufen** hinter dem Heckenkorridor *(Kontrast: zu offener Grasbüschel wird als ungeeignet erkannt)* |
| **2. Terrassen- & Mauergarten** *(Semi-Level 2 – Kletterabschnitt)* | Hang- & Steingarten mit Trockenmauern, Hochbeeten, Holztreppen, Totholzstufen & Gartenzäunen | **Kletter- & Barriere-Parcours:** Maximale Kletterhöhe (`15 cm`), glatte Betonmauer (`climb_fail`), gestufte Trockenmauer-Tritte, Einbahn-Absätze, **13-cm-Igeldurchgänge** | **Ziel:** Geschützter **Hohlraum unter Gartenhütte / Trockenmauer** *(Kontrast: feuchte Senke am Hang ist zu nass für den Tagesschlaf)* |
| **3. „Aufgeräumter“ Vorstadtgarten** *(Semi-Level 3)* | Zweigeteilte Parzellen als starker Kontrast: **Vorgarten** (Schotterbeet, geschlossene Zäune, Bewegungsmelder) & **Hinterhof** (Zierrasen, Terrasse, Becken, Gemüsebeet) | **Mähroboter**, **Hund**, **Bewegungsmelder-Strahler**, glatter **Pool/Teich** (Holzrampe!), **Lichtschacht**, **tiefes vs. hochgebundenes Gartennetz**, **Schneckenkorn-Beet**, **Milchschale** | **Ziel:** Ruhige **Benjeshecke / menschliches Igelhaus** am hinteren Gartenrand *(Kontrast: Strauch neben Hundehütte / Schotterwinkel = zu unruhig & hell!)* |
| **4. Dorfstraße** *(Auftakt Semi-Level 4)* | Kühle Laternen, Asphalt, hoher **Bordstein** (`> 15 cm`) vs. **abgesenkte Einfahrten**, kleine begrünte Mittelinsel | **Autos mit Scheinwerferkegeln** & Motorgeräusch; Blendungs-/Freeze-Reflex | Kein sicherer Schlafplatz am Straßenrand (zu laut & gefährlich) → man muss rüber in den Waldrand! |
| **5. Waldrand & Obstwiese** *(Abschluss Semi-Level 4)* | Weitläufige feuchte Wiese, alte Obstbäume, überhängende Äste, Totholz-Höhlen, umgestürzter Baumstamm (`13 cm` Kletterstufe) | **Uhu** (Sturzflug auf offener Fläche) + **Dachs** (gräbt, knackt eingerollte Igel!); Windrichtung zählt! + **2. wilder Igel** | **Ziel:** Tiefe, trockene **Wurzelhöhle unter alter Eiche** (Fuchs & Dachs passen nicht hinein!) |
| **6. Wilde Gartenecke** *(Semi-Level 5 – Finale)* | Urwüchsiger, ungemähter Gartenwinkel mit Brombeeren, Totholz, Trockenmauer & goldenem Herbstlaub | Letzter **13-cm-Mauer-Durchlass**, Kälte/Frost-Zehrung; Beute fast nur noch im Totholz | **Endziel (Winterquartier):** Großer, trockener **Laub- & Totholzhaufen** – muss erst mit 3–4 Büscheln Laub/Moos **gepolstert** werden! |

### Schlafplatz-Qualität als Spielmechanik
- **Kriterien für einen geeigneten Tagesschlafplatz:** *Trocken · Dunkel/Überdacht · Eng/Räubersicher · Ruhig (fern von Straße, Hund & Mähroboter).*
- **Interaktion beim Prüfen (`[F]`):**
  - *Ungeeigneter Platz* (z. B. offener Busch, feuchte Mulde, Ecke neben Hundehütte): Kurze, hilfreiche Rückmeldung warum es nicht reicht (*„Zu nass – hier kühlst du am Tag aus!“* / *„Zu laut und ungeschützt!“*) + optionaler Eintrag im Natur-Tagebuch.
  - *Geeigneter Tagesschlafplatz*: Wird als neues sicheres Versteck markiert; der Spieler kann sofort bis `20:00 Uhr` schlafen (**Semi-Level abschließen**) oder bei früher Uhrzeit noch kurz weiter auf Beutejagd gehen und rechtzeitig vor `06:00 Uhr` zurückkehren.
  - *Top-Verstecke* (z. B. Igelhaus / tiefe Totholz- & Wurzelhöhle) geben einen kleinen **Erholungs-Bonus** (volle Energie am nächsten Abend).

---

## 3. Detail-Design: Kletterabschnitt, Gartenhindernisse & Igeldurchgänge

Aufbauend auf den bereits implementierten physikalischen Regeln in [`src/game/systems/BarrierSystem.ts`](../src/game/systems/BarrierSystem.ts) (`JUVENILE_BARRIER_SETTINGS`) und [`src/game/systems/ClimbController.ts`](../src/game/systems/ClimbController.ts) werden Hindernisse zum **taktilen Kern-Element** in **Zone 2 (Terrassen- & Mauergarten)** und als roter Faden über die ganze Welt:

### 1. Realistische Kletterregeln (sofort fühlbar)
| Hindernistyp | Höhe & Griffigkeit | Verhalten im Spiel | Beispiel im Garten |
| :--- | :--- | :--- | :--- |
| **Flache Kante / Rampe** | `≤ 5 cm` oder flache Neigung (`≤ 22°`) | Läuft nahtlos darüber | Rasenkante, flacher Beetrand, Holzrampe am Teich |
| **Kleiner Tritt** | `6–10 cm`, griffig (`Grip ≥ 0.32`) | Automatisches Drübersteigen (`step_over`) | Niedrige Gartenstufe, flacher Baumstamm, erster Steintritt |
| **Kletterstufe (Maximalhöhe)** | `11–15 cm`, rau (`Grip ≥ 0.62–0.80`) | Aktives Hochklettern mit `[F]` (`climb_over`, kostet etwas Energie) | Raue Trockenmauer-Stufe, Holzschwelle, grobe Baumwurzel |
| **Zu hoch oder zu glatt** | `> 15 cm` **oder** glatt (`Grip < 0.32`) | Kletterversuch scheitert sichtbar (`climb_fail`: Pfoten rutschen ab) + klarer Hinweis | Glatte Betonmauer (`28 cm`, Grip `0.08`), hoher Holzzaun (`62 cm`), steiler Bordstein, Poolwand |
| **Gestufte Route (Zwischenstufen)** | Z. B. `8 cm` + `12 cm` statt `20 cm` am Stück | Zwei kleine Tritte machen eine hohe Mauer bezwingbar! | Steingarten-Terrasse, Naturstein-Treppe, gestapelte Holzscheite |
| **Falle / Absturzrisiko** | Glatte, tiefe Wand ohne Ausstieg (`entrapment`) | Warn-Inspektion oder gefährlicher Rutsch (Ausweg suchen!) | Ungesicherter Lichtschacht (vs. Gitter), steiles Becken ohne Rampe |

### 2. Igeldurchgänge (`13 × 13 cm`) – Schlüssel zur vernetzten Nachbarschaft
- **Echtes Naturschutz-Maß:** Eine kleine Öffnung von **13 × 13 cm** im Zaun, unter Hecken oder in Trockenmauern reicht für den Jungigel aus – und spart gegenüber dem Klettern Energie.
- **Asymmetrie als Taktik:** Der Igel passt durch `13 × 13 cm`; **Fuchs** (`≥ 20 × 25 cm`), **Dachs** (`≥ 18 × 16 cm`) und **Hund** bleiben draußen → Igeldurchgänge sind sowohl Abkürzung als auch Fluchtweg.
- **Spielerische Varianten:** Sichtbares ausgesägtes „Igeltor“ im Holzzaun, hinter Laub versteckter Durchschlupf (per Schnüffeln auffindbar) sowie geschlossene Zäune im Vorstadtgarten als spürbarer Kontrast.

### 3. Parcours-Aufbau in Zone 2 (Terrassen- & Mauergarten)
1. **Einstieg:** Niedriger Beetrand (`4 cm`) → erste Gartenstufe (`10 cm`) zum Aufwärmen.
2. **Die glatte Mauer (`28 cm` Beton):** Blockiert den direkten Weg; beim Versuch zeigt `climb_fail` sofort: *zu hoch & zu glatt!*
3. **Zwei Lösungswege:**
   - *Oben herum (Kletterroute):* Über die raue **Trockenmauer mit Zwischenstufen** (`8 cm + 12 cm`) aufs erhöhte Kräuterbeet (Bonus-Würmer & Asseln in den Mauerritzen), dann gestuft hinunter.
   - *Unten herum (Durchgangsroute):* Dem Zaun entlang durch Gebüsch bis zum **13-cm-Igeldurchgang** (mit kleinem Bonus-Laubhaufen dahinter).
4. **Einbahn-Absatz & Lichtschacht:** Einseitig hoher Beetabsatz (leicht hinunter, aber nur über den Steintritt wieder hoch) + gesicherter Lichtschacht mit Gitter als Einstimmung auf Zone 3.

---

## 4. Wetter, Jahreszeiten, Gewicht & Pacing (4–5 Nächte)

Jede Nacht hat eine eigene **Wetter- und Jahreszeiten-Persönlichkeit**, die sich direkt auf Gameplay und Taktik auswirkt:

| Nacht / Semi-Level | Jahreszeit & Wetter | Ökologischer Spiel-Effekt | Etappen-Ziel (Tagesschlafplatz) & Richtgewicht |
| :--- | :--- | :--- | :--- |
| **Nacht 1** *(Semi-Level 1)* | **Spätsommer – mild & leicht windig** (Glühwürmchen) | Normales Rascheln, spürbare **Windrichtung**, viel Beute | Durch den Naturgarten am Fuchs vorbei zum **Totholzhaufen** (`~320 g`) |
| **Nacht 2** *(Semi-Level 2)* | **Frühherbst – leicht kühl & klar** | Stabile Sicht, ideal zum Erkunden von Kletterwegen & Durchlässen | **Terrassen- & Mauergarten** meistern, geeigneten **Hohlraum unter Gartenhütte/Mauer** finden (`~400 g`) |
| **Nacht 3** *(Semi-Level 3)* | **Frühherbst – feuchte Regennacht** (Nieselregen, Pfützen) | **Wurm-Boom!** Viele Regenwürmer; **feuchtes Laub raschelt leiser** → ideal zum Schleichen! | **Vorstadtgarten** durchqueren bis zur **Benjeshecke / Igelhaus** (`~480 g`) |
| **Nacht 4** *(Semi-Level 4)* | **Herbst – trockene, windige Nacht** (buntes Falllaub) | **Trockenes Laub raschelt laut!** Wind trägt eigenen Geruch weiter; mehr Vorsicht bei Dachs & Fuchs | **Dorfstraße** überqueren, am Waldrand Uhu & Dachs bestehen, 2. Igel treffen → **Wurzelhöhle** (`~560 g`) |
| **Nacht 5+** *(Semi-Level 5 – Finale)* | **Spätherbst → Erster Frost** (Raureif, Atemwölkchen) | **Deutlicher Kälte-Drain; offener Rasen fast beuteleer – Futter fast nur noch im Totholz & unter Laubhaufen!** | Letzte Gramm bis **`600 g`** sammeln, in die **wilde Gartenecke** schlüpfen, **Winternest polstern** & Winterschlaf starten! |

### Gewicht, Energie & Fairplay
- **Startgewicht:** `250 g` → **Winterschlaf-Ziel:** `600 g` (HUD-Waage mit Marken bei `400 g`, `500 g`, `600 g – Winterschlaf-bereit!`).
- **Energie (`0–100`):** Sinkt durch Laufen, Klettern, Schwimmen, Freirütteln aus Netzen und Kälte; regeneriert durch Fressen, Wasserschale und Tagesschlaf. Bei `0` wird der Igel träge (`65 %` Tempo).
- **Faires Rücksetzen:** Treffer durch Räuber, Mähroboter oder Auto lösen einen kurzen Schreck-Hinweis mit ökologischem Tipp aus, kosten Energie (und bei schweren Gefahren etwas Fett) und setzen an das letzte sichere Versteck bzw. den sicheren Straßenrand zurück.

---

## 5. Nahrung, Fallen & Garten-Helfer

Igel sind **Insektenfresser**. Jedes Fundstück hat eine klare ökologische Rolle:

| Objekt | Fundort & Mechanik | Energie | Gewicht | Spielerischer & ökologischer Kniff |
| :--- | :--- | :---: | :---: | :--- |
| **Laufkäfer** *(Sprite fertig)* | Flitzt über Pfade, Wiesen & rund um Fallobst | `+24` | `+35 g` | Beste Beute – flink, belohnt aktives Abfangen |
| **Käferlarve / Engerling** | Im Laubstreu (`forage_rummage`) | `+22` | `+30 g` | Wühlen raschelt (bei trockenem Wetter besonders laut!) |
| **Regenwurm** *(Sprite fertig)* | Feuchter Boden, Beetrand (`forage_scratch` + `forage_pull`) | `+18` | `+25 g` | In der **Regennacht** besonders zahlreich; bei Frost tief verkrochen |
| **Kellerassel** *(Sprite fertig)* | Totholz & Trockenmauer-Ritzen (`forage_probe`) | `+12` | `+15 g` | Zuverlässiger Snack direkt an Deckung – auch bei Frost noch da! |
| **Gartenschnecke** *(Sprite fertig)* | Feuchte Wiese, leicht einzusammeln | `+6` | `+8 g` | **Notnahrung:** Macht 5 Sek. leicht träge (Schleim / Lungenwurm-Risiko) |
| **Vergiftete Beute (Schneckenkorn-Beet)** | Am blauen Pestizid-Beet im Vorstadtgarten | `-20` | `0 g` | **Sekundärvergiftung!** Schnüffeln warnt mit stechend-chemischem Symbol; wer trotzdem frisst, bekommt Übelkeit |
| **Fallobst (Apfel)** | Unter dem Apfelbaum | `0` | `0 g` | **Mythos-Auflöser:** Igel frisst den Apfel nicht – aber er lockt Laufkäfer & Würmer an! |
| **Milchschale** *(Falle)* | Vorstadt-Terrasse | `-18` | `0 g` | Riecht verlockend, sorgt aber für **Bauchgrummeln** (Laktoseintoleranz!) |
| **Wasserschale** *(Garten-Helfer)* | Igelfreundlicher Nachbar-Winkel | `+25` | `0 g` | Erfrischt sofort ohne Risiko – positives Gegenstück zur Milchschale |
| **Gartenfrosch** *(Sprite fertig)* | Am naturnahen Teich | – | – | Lebendige Atmosphäre & visuelles Zeichen für ein sicheres, flaches Ufer |
| **Zweiter wilder Igel** *(Einzelgänger)* | Einmalig am Obstbaum / Waldrand | – | – | Kurzes, charmantes Schnaufen & Umrunden, dann zieht jeder weiter → zeigt Einzelgänger-Natur & große Reviere |

---

## 6. Gefahren-Matrix & Spezial-Mechaniken

### Übersicht aller Gefahren
| Gefahr | Erkennung | Was hilft? | Was hilft NICHT? |
| :--- | :--- | :--- | :--- |
| **Rotfuchs** | Sicht, Gehör, **Wind/Geruch** | Hecken, Totholz-Höhlen, 13-cm-Durchgänge, gegen den Wind schleichen; kurzes Einrollen | Niedrige Mauern (Fuchs springt!), lautes trockenes Laub |
| **Europ. Dachs** | Gräbt am Waldrand, feine Nase (**Wind!**) | Rechtzeitig ausweichen, enge Spalten (`< 18 cm`) & Totholz-Höhlen | **Einrollen hilft NICHT!** (Dachs knackt Stachelkugel) |
| **Uhu** | Sitzwarte (Eiche/Waldrand), Sturzflug | **Deckung von oben** (Hecken, Äste, Sträucher, Totholz) | Offene Wiese, hohes Gras, grell ausgeleuchtete Flächen |
| **Mähroboter** | Gleichmäßiges Surren (`HearingSystem`), LED, klare Mähbahn | Früh hören, Bahn nach Vorbeifahrt queren oder Randbeete nutzen | **Einrollen ist gefährlich!** (Mähroboter weicht nicht aus) |
| **Hund im Hof** | Schläft an Hütte; schnüffelt/bellt bei Lärm | Leise auf weichem Boden vorbeischleichen, Zaun/Gebüsch nutzen | Über knirschenden Schotter oder trockenes Laub poltern |
| **Bewegungsmelder-Licht** *(Lichtverschmutzung)* | Sensor-Bereich an Hauswand/Carport | Im **dunklen Korridor** entlang der Hecke bleiben | Direkt durch den Sensor laufen → greller Lichtkegel (kurzer Schreck + hohe Sichtbarkeit für Räuber!) |
| **Tief hängendes Gartennetz** | Sichtbares Maschennetz bis zum Boden | Umgehen – oder ein **hochgebundenes Netz** (`20 cm` Luft) zum Durchschlüpfen nutzen | Hineinlaufen → **Verheddern!** Freirütteln kostet Energie und macht Lärm (lockt Hund/Fuchs an) |
| **Schottergarten** | Graue Kiesfläche | Rasch über Randstreifen passieren | Dort nach Futter schnüffeln (ökologische Wüste + lautes Knirschen) |
| **Teich / Pool & Lichtschacht** | Glatter Rand vs. flaches Ufer / Gitter | Flaches Ufer oder **Holzrampe** ansteuern; gesicherte Gitter erkennen | Blind in glatte Becken rutschen (hoher Schwimm-Energieverbrauch) |
| **Dorfstraße (Autos)** | Motorengeräusch + lange Scheinwerferkegel | Abgesenkte Bordstein-Einfahrt finden, Verkehrslücke abpassen, Mittelinsel nutzen | **Auf der Fahrbahn einfrieren / einrollen!** |

### Detail-Design: Die Straßenüberquerung (Zone 4)
1. **Geometrie & Barriere-Verbindung:** Vertikale zweispurige Dorfstraße mit **hohem Bordstein** (`> 15 cm`, über `BarrierSystem` nicht kletterbar) entlang weiter Strecken → man sucht erst eine der **abgesenkten Einfahrten**, nutzt optional die kleine **begrünte Mittelinsel** und klettert/läuft drüben in den Grünstreifen.
2. **Faire Sinnes-Vorwarnung (keine Instant-Hits):**
   - `~2,2 s` vorher: `HearingDetectionSystem` zeigt pulsierendes Motorenbrummen vom nördlichen/südlichen Straßenrand.
   - `~1,4 s` vorher: Lange, warme **Scheinwerferkegel** (`AtmosphereRenderer`) streichen über den Asphalt und zeigen klar Fahrspur und Tempo.
   - Vorbeifahrt: Pixel-Art-Auto mit Scheinwerfern & roten Rücklichtern; Fahrtwind wirbelt Laub am Straßenrand auf.
3. **Authentischer „Scheinwerfer-Reflex“:** Gerät man im Scheinwerferkegel auf der Fahrbahn ins Stocken, zuckt der Igel kurz zusammen (`react_startled`) mit einem kurzen Instinkt-Impuls (*„Nicht einrollen – weiter!“*). Aktives Weiterlaufen rettet; Verharren/Einrollen führt zum fairen Beinahe-Unfall-Reset am Straßenrand.
4. **Tageszeit-Rhythmus:** Zwischen `20:00` und `23:00` dichterer Feierabendverkehr; nach Mitternacht spürbar längere, ruhigere Lücken!

---

## 7. Das Finale: Nest polstern & Torpor-Winterschlaf (Zone 6)

In der **wilden Gartenecke** (ungemähtes Gras, Brombeeren, Totholz, goldenes Laub) wartet der große, trockene **Laub- & Totholzhaufen**:

1. **Mini-Aufgabe „Winternest polstern“ (Nestbau-Instinkt):**
   - Rings um den Laubhaufen liegen **3–4 Büschel trockenes Herbstlaub & Moos**.
   - Mit `[F]` schnappt der Igel jeweils ein Büschel und trägt es gemütlich in den Laubhaufen → sichtbare **Isolations-Anzeige** steigt (`Trocken & gut isoliert!`), was im anschließenden Winter-Zeitraffer spürbar Fett spart!
2. **Winterschlaf starten (`[F]` am gepolsterten Haufen):**
   - **Unter `600 g`:** Ehrliche Warnung (*„Aktuell erst 480 g – für den ganzen Winter brauchst du etwa 600 g. Noch weiter futtern oder trotzdem schlafen?“*).
   - **Ab `600 g` (oder freiwillig):** Igel wühlt Laub über sich (`forage_rummage`) und rollt sich tief im Inneren ein (`curl_in` → `curled_idle`).
3. **Torpor-Zeitraffer (Nov → Dez → Jan → Feb → März):**
   - Ruhiges Winterbild: Schnee deckt den ungestörten Laubhaufen in der wilden Ecke zu.
   - Live-Anzeigen zeigen die echte Winterschlaf-Biologie:
     - **Körpertemperatur:** sinkt von `36 °C` auf `5 °C`
     - **Herzschlag:** verlangsamt sich von `~200 / Min.` auf `< 10 / Min.`
     - **Gewichtskurve:** schmilzt Monat für Monat ab (besser gepolstertes Nest = geringerer Verlust!) – ein kurzer Hinweis erklärt, warum eine Störung (z. B. Laubbläser / aufgerissener Haufen) tödliches Fett verbrennen würde.
4. **Frühlingserwachen & persönliche Reise-Bilanz:**
   - **Wertung:** *Kerngesund im Frühling erwacht!* (`≥ 600 g`, Gold) / *Knapp durchgekommen!* (`480–599 g`, Silber) / *Zu früh aufgewacht – zu dünn!* (`< 480 g`, direkter Retry ab letztem Versteck).
   - **Zusammenfassung:** Gebrauchte Nächte, Endgewicht, Nest-Isolation, gemeisterte Gefahren, entdeckte **Natur-Notizen (`X / 27`)** und gesammelte **Beobachtungen** und 4 konkrete Tipps für den eigenen Garten daheim (13-cm-Igeltor, Mähroboter nachts aus, kein Schneckenkorn/keine Milch, wilde Laub-Ecke stehen lassen).

---

## 8. Technische Architektur: Wiederverwendung vs. Neuentwicklung

| Bereich | Bereits vorhanden (Wiederverwendung) | Neu / Integration nötig |
| :--- | :--- | :--- |
| **Igel & Klettern/Schwimmen** | [`Hedgehog.ts`](../src/game/entities/Hedgehog.ts), [`HedgehogBehavior.ts`](../src/game/systems/HedgehogBehavior.ts), [`BarrierSystem.ts`](../src/game/systems/BarrierSystem.ts), [`ClimbController.ts`](../src/game/systems/ClimbController.ts), [`WaterTraversalSystem.ts`](../src/game/systems/WaterTraversalSystem.ts), alle v5/v7-Sheets | Einheitlichen Player-Controller aus `ReferenceGardenScene` in [`GameScene.ts`](../src/game/scenes/GameScene.ts) überführen; Trage-Zustand für Laub-/Moosbüschel ergänzen |
| **Nahrung, Sinne & Wind** | [`ScentDetectionSystem.ts`](../src/game/systems/ScentDetectionSystem.ts), [`ForagingSequenceController.ts`](../src/game/systems/ForagingSequenceController.ts), [`HearingDetectionSystem.ts`](../src/game/systems/HearingDetectionSystem.ts), v9-Kreaturen (Wurm, Käfer, Assel, Schnecke, Frosch) | **Wind-Modifikator** für Duftreichweite & Räuber-Witterung; **Gewicht (`250 g → 600 g`)** in [`EnergySystem.ts`](../src/game/systems/EnergySystem.ts) / [`GameState.ts`](../src/game/state/GameState.ts); Laufkäfer-Flitzen, Schnecken-Trägheit, Giftbeet-Duft, Milch-/Wasserschale, Fallobst-Magnet |
| **Wetter & Jahreszeiten** | [`TimeSystem.ts`](../src/game/systems/TimeSystem.ts), [`AtmosphereRenderer.ts`](../src/game/world/AtmosphereRenderer.ts) | **Neu:** `WeatherSeasonSystem` (Nacht-Presets: Spätsommer, Regennacht, trockener Herbst, Nebel, Frost) steuert Regen-/Laub-/Reif-Partikel, Laub-Raschellautstärke, Wurm-/Insekten-Spawns und Kälte-Drain |
| **Räuber & 2. Igel** | [`PredatorController.ts`](../src/game/systems/PredatorController.ts) (Uhu), [`GroundPredatorController.ts`](../src/game/systems/GroundPredatorController.ts) (Fuchs, Dachs), [`HabitatCoverSystem.ts`](../src/game/systems/HabitatCoverSystem.ts), v9-Sprites | Zonen-Aktivierung (nur simulieren, wenn Spieler nah ist), Wind-Kopplung an Geruchserkennung, und kleines `WildHedgehogEncounter`-Script (nutzt bestehendes Igel-Sprite!) |
| **Vorstadt-Gefahren** | `robot_mower`, `dog_v9`, `doghouse.png`, [`HearingGarden.ts`](../src/game/systems/HearingGarden.ts) | **Neu:** `RobotMowerSystem`, `GardenDogSystem`, `MotionLightHazard` (Bewegungsmelder-Lichtkegel + Sichtbarkeits-Malus), `GardenNetTrap` (Freirüttel-Minimechanik + Lärmimpuls), Schotter-Bodenoberfläche (laut + beuteleer) |
| **Straßenüberquerung** | [`AtmosphereRenderer.ts`](../src/game/world/AtmosphereRenderer.ts), [`HearingDetectionSystem.ts`](../src/game/systems/HearingDetectionSystem.ts), [`BarrierSystem.ts`](../src/game/systems/BarrierSystem.ts) | **Neu:** `RoadTrafficSystem` (Fahrspuren, Uhrzeit-abhängiger Verkehr, Motor-Vorwarnung, Scheinwerferkegel, Pixel-Art-Autos, Scheinwerfer-Reflex) |
| **UI, Tagebuch & Finale** | [`UIScene.ts`](../src/game/scenes/UIScene.ts), [`SaveSystem.ts`](../src/game/systems/SaveSystem.ts), [`de.ts`](../src/game/i18n/de.ts) | HUD mit Gewicht (`g`), Wetter-/Wind-Anzeige & Zonenkompass; **27 Natur-Notizen** + Beobachtungen aus Micro Events; **HibernationScene** (Nest polstern + Torpor-Zeitraffer Nov–März + Frühlingserwachen) |
| **Audio (Web Audio)** | [`HearingFeedback.ts`](../src/game/art/HearingFeedback.ts) | Prozedurale Natur- & Gefahren-SFX (Schnüffeln, Schmatzen, Regen, trockenes Laub vs. Kies-Knirschen, Surren, Bellen, Motor, Eulenruf, sanfter Herzschlag im Torpor) |

---

## 9. Inkrementeller Umsetzungsplan (5 spielbare Meilensteine)

Jeder Meilenstein liefert eine **sofort im Browser spielbare, testbare Version**:

- **Meilenstein 1 – Vereinheitlichter Igel, Kletterabschnitt, Tagesschlafplätze & Gewicht (Semi-Levels 1 & 2)**
  - Alle Igel-Mechaniken (Schnüffeln + **Windrichtung**, Wühlen, Klettern mit 15-cm-Maximalhöhe & `climb_fail`, Schwimmen, Einrollen, Deckung) in [`GameScene.ts`](../src/game/scenes/GameScene.ts) vereinen.
  - Gewichtssystem (`250 g → 600 g`), alle Beutetiere (Käfer, Wurm, Larve, Assel, Schnecke, Fallobst-Magnet) und v9-Rotfuchs integrieren.
  - **Geeignete vs. ungeeignete Tagesschlafplätze** (Prüf-Feedback beim Untersuchen, Semi-Level-Abschluss am Totholzhaufen bzw. Gartenhütten-Hohlraum) umsetzen.
  - **Zone 2 (Terrassen- & Mauergarten)** bauen: Beetränder, Stufen, glatte Betonmauer, gestufte Trockenmauer, Einbahn-Absatz, gesicherter Lichtschacht und **13 × 13 cm Igeldurchgänge**.
- **Meilenstein 2 – Vorstadtgarten, Wetter & Öko-Kontraste (Zone 3)**
  - `WeatherSeasonSystem` einführen (u. a. **Regennacht** mit Wurm-Boom & leisem Laub vs. trockene Nacht).
  - **Vorstadtgarten** hinter dem Igeldurchgang anbauen: **Schottergarten**, **Bewegungsmelder-Strahler**, **Mähroboter**, **Hund**, **Teich/Pool mit Holzrampe**, **Lichtschacht**, **tief hängendes vs. hochgebundenes Gartennetz**, **Schneckenkorn-Beet** sowie **Milch- vs. Wasserschale**.
- **Meilenstein 3 – Die Dorfstraße (Zone 4)**
  - `RoadTrafficSystem` bauen: Zweispuriger Asphalt, hohe Bordsteine (`> 15 cm`) vs. abgesenkte Einfahrten, Grüninsel, akustische Motor-Vorwarnung, Scheinwerferkegel, Pixel-Art-Autos, Uhrzeit-Verkehrsdichte und Scheinwerfer-Reflex.
- **Meilenstein 4 – Waldrand, 2. Igel & Winterschlaf-Finale (Zonen 5 & 6)**
  - **Uhu** (Deckung von oben), **Dachs** (gräbt, Wind-Witterung, Einrollen hilft nicht!), Kletter-Baumstamm und die **Einzelgänger-Begegnung** mit dem zweiten wilden Igel am Waldrand einbauen.
  - **Wilde Gartenecke** hinter dem letzten **13-cm-Mauer-Durchlass**, **Frost-Effekt** (Futter nur noch im Totholz/Laub), **Winternest-Polstern** (Laub/Moos sammeln) und die **Torpor-Zeitraffer-Endsequenz (Nov–März) + Auswertung** umsetzen.
- **Meilenstein 5 – Spielspaß-Polish, Audio, Balancing & Menüs**
  - Prozedurale Soundeffekte & Wetter-Atmosphäre, alle **27 Natur-Notizen**, feinabgestimmte Gewichtskurve & Pacing, aufgeräumtes Hauptmenü (Hauptspiel im Fokus, Testgärten sauber unter „Labor / Testgärten“).
