# Wildlife Micro Events – Architektur, Asset-Audit, 80-Event-Katalog & Biologische Validierung

Projekt: **Igel – Mein erstes Jahr** (Phaser 4 / TypeScript / Vite, Soft Pixel Art, Top-down mit 3/4-Tiefe, Desktop & Smartphone Landscape)

> **Leitgedanke:** *Der Igel ist nicht der Mittelpunkt der Welt, sondern ein Bewohner dieser Welt.*
> Alle Micro Events laufen autonom im Weltkontext ab – ohne Questmarker, ohne Dialog-Pop-ups, ohne erzwungene Kamerafahrten und ohne Übernahme der Spielerkontrolle.

---

## 1. Technische Architektur (einheitliches System, keine Parallelarchitektur)

Das bestehende Wildlife-System wurde modular erweitert statt neu aufgebaut:

| Modul | Datei | Aufgabe |
|---|---|---|
| Einheitlicher Manager, Registry, Scheduler, Evaluator & Habitat-Index | `src/game/systems/WildlifeMicroEvents.ts` | Steuert Story Events (30–120 s) und Micro Events (3–20 s) gemeinsam; trennt `ambient`, `reactive` und `audioOnly`; verwaltet Seltenheit (`EventRarity`), Event-Typen (`MicroEventKind`), Verlaufslog (`historyLog`), QA-Filter & nicht-persistente Bedingungssimulation. |
| Prioritäten-Arbiter | `src/game/systems/EventActorController.ts` | 5-stufige Akteurs-Reservierung: `ACUTE_THREAT (500) > STORY_EVENT (400) > REACTIVE_MICRO (300) > AMBIENT_MICRO (200) > NORMAL_IDLE (100)`. Verhindert konkurrierende Skripte und garantiert saubere Rückgabe der regulären KI. |
| Artspezifische Abwehr- & Signalmerkmale | `src/game/systems/SpeciesDefenseTraits.ts` | Wiederverwendbare Trait-Definitionen (`conglobation`, `warningPosture`, `withdrawIntoShell`, `bioluminescence`, `chemicalDefense`, `escapeBySilk`, `startleResponse`), streng artspezifisch gekoppelt – keine unzulässige Verallgemeinerung auf ganze Tiergruppen. |
| Wiederverwendbare Bewegungs- & Suchbausteine | `src/game/systems/MicroEventActions.ts` | `stepMicroMoveTo`, `computeLookAt`, `findNearestMicroShelter`, deterministischer Seeded PRNG (`createSeededRng`). |
| Beobachtungen (Story) | `src/game/systems/StoryObservations.ts` | Sieht der Igel ein Micro Event zum ersten Mal aus der Nähe (< 150 px), denkt er einen Satz in Ich-Form, und passende Natur-Notizen werden frei (z. B. `ME-045` → Jungigel ziehen allein los, `ME-023`/`ME-026` → Zersetzer, Bombardierkäfer/Marienkäfer/Schnurfüßer → wehrhafte Winzlinge). Straße, Uhu, Dachs, Igelhaus und Winternest schalten weitere Notizen frei. Kurze Momente warten bis zu 12 s auf eine freie Zeile; gesehene Beobachtungen werden gespeichert (`missions.observed`) und im Tagebuch gesammelt. Test 29 spielt jede Beobachtung ab und beweist, dass der beschriebene Moment vorkommt; Test 30 prüft, dass jedes Tier sichtbar wird, auch wenn der Igel schon daneben steht. |
| Micro-Event-Kataloge | `src/game/systems/MicroEventCatalog.ts`, `MicroEventPaketA.ts` … `MicroEventPaketK.ts`, `MicroEventDogPuddle.ts` | **82 aktive, getestete Micro Events**: Gruppe 1 (9) + Paket A (16) + Paket B (5) + Paket D (`ME-009`, `ME-014`, `ME-029`, `ME-037`) + Paket E (`ME-012`, `ME-035`, `ME-042`, `ME-059`) + **Paket F** Vögel & Kleintiere (`ME-004`, `ME-010`, `ME-015`, `ME-024`, `ME-033`, `ME-034`, `ME-039`, `ME-040`) + **Paket G** Säuger, Wetter & Mensch (`ME-030`, `ME-036`, `ME-047`, `ME-048`, `ME-052`, `ME-054`, `ME-056`, `ME-058`, `ME-067`) + **Paket H** Kröte, Blumentopf & Marder (`ME-032`, `ME-038`, `ME-062`, `ME-066`) + **Hund & Pfütze** (`ME-031`, `ME-050`) + **Paket I** Gießen, Eichel, Igelfamilie & Nestbau (`ME-044`, `ME-045`, `ME-057`, `ME-069`) + **Paket J** Bodenwirbellose mit eigenen Sprites (`ME-017`, `ME-018`, `ME-021`, `ME-023`, `ME-026`, `ME-027`, `ME-028`, `ME-068`) + **Paket K** Igelpflege, Garten und Dorfstraße (7) + Blindschleiche und Ringelnatter (2). |
| Smartphone-optimierter Renderer | `src/game/art/MicroEventRenderer.ts` | Spawnt transiente Sprites nur bei Bedarf und gibt sie sofort frei; Fallobst auf einer gecachten Graphics-Ebene; leichtgewichtige Prozedural-FX für Herbstlaub, Glühwürmchen, Fliegen, Windböen und Heckenrascheln. |
| Räumliches Web-Audio mit Stimm-Limit | `src/game/systems/StoryEventAudio.ts` | Entfernungsabhängige Dämpfung, Stereo-Panning, akustische Varianten (`variant`), max. 6 gleichzeitige Stimmen (plus 3 Sounds/Tick-Deckel im Scheduler). |
| Sensorische Trennung | `src/game/scenes/GameScene.ts` | Unterscheidet `npc_actual`, `ambient_distant`, `environmental` und `gameplay_warning`. Rein atmosphärische Fernklänge (`ambient_distant`) werden als `neutral` geroutet und lösen **kein** falsches Erschrecken und keine falschen Gegner-/Futtermarker aus. |
| Habitat-Signaturen ohne Zweit-Datenbank | `buildMicroHabitatIndex` + `computeLocalHabitatTags` | Leitet Habitat-Tags (`deadwood`, `leafLitter`, `hedge`, `denseVegetation`, `bareSoil`, `moistSoil`, `tallGrass`, `stoneWall`, `orchard`, `waterBody`, `artificialLight`, `animalShelter`, `fruitResource`, `nestSite`, `chicken_coop`, `dog_yard`) direkt einmalig aus `WorldDefinition` ab. |
| QA-Werkzeug (`[F3]` -> Tab *Micro-Events*) | `src/game/scenes/UIScene.ts`, `GameScene.ts`, `SceneEvents.ts` | Zeigt ID, Typ, Seltenheit, Status, Phase, Cooldown, letztes Ergebnis, benötigte & lokale Habitate, nicht erfüllte Trigger, Verlauf; erlaubt Force-Start, Abbruch, Cooldown-Reset, Scheduler-Toggle, Seed-Wechsel, Kategorie-Deaktivierung, Seltenheitsfilter, nicht-persistente Wetter-/Phasen-Simulation und Habitat-Overlay. |

### Ereignisketten (Zustandsgekoppelt statt Monolith)

- **Ereigniskette A – Fallobst (LIVE & GETESTET):** `ME-007` (*Der fallende Apfel*) erzeugt ein persistentes `FallenAppleObject` mit Zeitstempel (`droppedAtNight`) und ökologischer Alterung (`ageSeconds`). Frische Äpfel lösen `ME-070` (*Fliegen am Fallobst*) noch nicht aus; erst nach plausibler Alterung (`ageSeconds >= 20` oder ab der folgenden Nacht) zieht das Fallobst Fruchtfliegen an, die bei Annäherung des Igels auffliegen und nach Abklingen der Störung zurückkehren.
- **Ereigniskette B – Regen (LIVE & GETESTET):** `ME-047` setzt in der Dämmerung einer Regennacht ein (Regen-Overlay blendet ein, Flag im Spielstand); Regenwürmer (`wormBoom`), Schneckenwanderung (`ME-015`, nur feucht) und Amsel-/Dachs-Wurmjagd (`ME-004`, `ME-035`) reagieren auf das Wetter. Nach einer Stunde Regen sammelt sich Wasser in Wegmulden (`ME-050`), aus denen der Igel trinken kann.
- **Ereigniskette C – Gartenbeleuchtung (LIVE & GETESTET, innerhalb eines Events):** `ME-056` Lampe an → Falter sammeln sich → Zwergfledermaus jagt → Lampe aus → Falter zerstreuen sich.
- **Ereigniskette D – Hühnerfütterung (LIVE & GETESTET):** `ME-059` streut in der Dämmerung Körner in den Auslauf; die Reste bleiben die Nacht über (gespeichert) und locken die Waldmaus aus ihrem Versteck unter dem Stall (`ME-037`). Weiter koppelbar an `ME-029` Katze / `ME-032` Marder.
- **Ereigniskette E – Herbstlaub**. Auf freiem Boden bleibt ein Blatt aus `ME-051` bis zur Abholung oder bis zum Nachtwechsel liegen. Der Nestbauer (`ME-044`) bevorzugt dieses Blatt, wenn er in der Nähe Deckung findet. Erst beim Aufnehmen verschwindet es. Ohne frisches Blatt nutzt er die normale Laubstreu.
- **Ereigniskette F – Kompost**. Nach dem Ausleeren des Eimers (`ME-061`) können Ameisen (`ME-018`) bei warmer Dämmerung auf freiem Weg Reste zum Nest tragen.

---

## 2. Asset-Audit-Matrix (Ist-Bestand im Repository)

Stand nach vollständiger Prüfung von `assets/art/characters/`, `assets/art/creatures/`, `assets/art/scenery-v9/` und `src/game/art/artManifest.ts`.

### Kategorie 1: Vollständig vorhanden & direkt spielfertig
- **Hund (`dog_v9`):** `idle`, `trot`, `bark`, `rest`, `lie` (+ `wake` via Reverse-`lie`) → genutzt in `ME-002`, `ME-013`, `ME-063`, Story Event 001.
- **Steinmarder (`marten`):** `idle`, `walk`, `run`, `jump`, `lie`, `rest` → genutzt in `ME-006`, Story Event 001.
- **Laufkäfer (`ground_beetle_v9`):** `idle`, `walk`, `run` → genutzt in `ME-001`, `ME-003`.
- **Regenwurm (`earthworm_v9`):** `idle`, `crawl`, `burrow` → genutzt in `ME-011`.
- **Rollassel (`woodlouse_v9`):** `idle`, `scuttle`, `curl` → genutzt in `ME-016` (echte Conglobation!).
- **Gehäuseschnecke (`garden_snail_v9`):** `idle`, `crawl`, `retract` → genutzt in `ME-020` (echter Rückzug ins Gehäuse!).
- **Nachtfalter (`moth`):** `fly` → genutzt in `ME-008`.
- **Ohrwurm (`earwig`):** `idle`, `scuttle` (neu in `artManifest.ts` & `BootScene.ts` registriert) → genutzt in `ME-019` (inkl. subtiler Drohhaltungs-Neigung).
- **Fuchs (`fox_v9`):** `fox_idle`, `fox_walk`, `fox_run`, `fox_sniff`, `fox_listen`, `fox_alert`, `fox_approach`, `fox_attack`, `fox_rest`, `fox_turn`, `fox_lie` → genutzt in `ME-030` (Animations-Loop-Fix im Renderer: Clips ohne `perDirection` laufen jetzt durch).
- **Dachs (`badger_v9`):** `badger_idle`, `badger_walk`, `badger_run`, `badger_sniff`, `badger_dig`, `badger_listen`, `badger_alert`, `badger_rest`, `badger_lie` → genutzt in `ME-035`.
- **Hauskatze (`cat`):** `idle`, `walk`, `run`, `stalk`, `sit`, `lie`, `rest`, `jump` → genutzt in `ME-029`, `ME-036`, `ME-067`.
- **Eule/Uhu (`owl_v9`):** `owl_perch`, `owl_scan`, `owl_target`, `owl_takeoff`, `owl_dive`, `owl_return`, `owl_land`, `owl_sleep` → genutzt in `ME-012`.
- **Singvögel (`bird_blackbird`, `bird_sparrow`):** `idle`, `hop`, `peck`, `sing`, `fly`, `bath`, `shake` → jetzt im Spiel geladen (`BLACKBIRD_SHEET`, `SPARROW_SHEET`), genutzt in `ME-004`, `ME-010`, `ME-033`, `ME-034`, `ME-040`. (`bird_robin`, `bird_chaffinch`, `bird_great_tit` vorhanden, aber nicht geladen.)
- **Raupe (`caterpillar`):** `crawl`, `idle` → geladen (`CATERPILLAR_SHEET`), genutzt in `ME-024` (Faden prozedural).
- **Eidechse (`lizard`):** `idle`, `dart` → geladen (`LIZARD_SHEET`), genutzt in `ME-039`.
- **Fledermaus (`bat`):** `fly` → geladen (`BAT_SHEET`), genutzt in `ME-056`.

### Kategorie 2: Direkt wiederverwendbar mit leichtgewichtigen FX / Verhalten
- **Hühner (`hen`, `hen_white`):** `walk`, `idle`, `peck`, `lie`, `rest` → genutzt in `ME-001`, `ME-077`, Story Event 001; geeignet für `ME-059`.
- **Kreuzspinne (`garden_spider`: `idle`, `crawl`, `wrap`) + Netz-Props (`spider-web.png`, `spider-web-torn.png`, `silk-parcel.png`)** → genutzt in `ME-009`.
- **Waldmaus (`wood_mouse`: `idle`, `hop`, `eat`)** → genutzt in `ME-005`, `ME-029`, `ME-037`.
- **Hauskatze (`cat`)** jetzt auch im Spiel geladen (`CAT_SHEET`) → genutzt in `ME-029`.
- **Hühnerstall (`chicken-coop.png`, `chicken-wire.png`), Hundehütte (`doghouse.png`), Apfelbaum (`apple-tree.png`), Trockensteinmauer (`stone-wall.png`), Holzzaun (`wooden-fence.png`)** vorhanden.

### Kategorie 3: Transformierbar / Skalierbar als Übergangslösung
- **Haselmaus (`dormouse`):** skaliert (`0.62`) aktuell genutzt für `ME-005` (*Flüchtende Maus*); langfristig durch echtes Waldmaus-/Feldmaus-Sprite (*Apodemus* / *Microtus*) ersetzbar.
- ~~Grasfrosch als Kröten-Platzhalter~~: ersetzt durch eigenes Erdkröten-Sheet `common_toad_v9` (`idle`, `walk`, `strike`, `gulp`; warzig, Ohrdrüsen, kupferne Augen mit waagrechter Pupille), erzeugt mit `tools/animation/garden_bugs.py`.

### Kategorie 4: Spezialanimationen der Tiere
1. **Igel (`hedgehog_juvenile_opt`)** hat `scratch`, `chew` und `anoint` für alle acht Richtungen. Nestlaub und Jungtiere verwenden weiter die Varianten aus Paket I.
2. **Huhn (`hen`):** ~~fehlender `dust_bath` / Gefiederschüttel-Clip~~ erledigt: `dust` + `shake` (`ME-014`).
3. **Steinmarder** trägt die Maus in allen acht Richtungen im Maul. Die Clips `carry`, `carry_wait` und `carry_run` zeigen Gang, Sichern und Flucht in `ME-032`.
4. **Amsel und Sperling** haben jeweils ein eigenes Bad (`bath`, 12 Bilder) und schütteln danach das Gefieder aus (`shake`, 10 Bilder).

### Kategorie 5: Fehlende neue Sprites & Weltobjekte (Priorisierte Asset-Wunschliste)

| Priorität | Fehlendes Asset | Blockierte Events | Begründung |
|---|---|---|---|
| ~~P1~~ erledigt | Waldmaus (`wood_mouse`) | `ME-005`, `ME-029`, `ME-037` (seither auch `ME-030`, `ME-067`; offen: `ME-069`) | Ersetzt das skalierte Haselmaus-Fallback. |
| ~~P1~~ erledigt | Erdkröte (*Bufo bufo*, `common_toad_v9`: `idle`, `walk`, `strike`, `gulp`) | `ME-038`, `ME-066` | Ersetzt den getönten Grasfrosch. |
| P1 erledigt | Igelpflege mit Hinterfuß und Schaum | `ME-041`, `ME-043` | `tools/animation/hedgehog_comfort.py` |
| ~~P2~~ erledigt | Kreuzspinne (*Araneus diadematus*, `garden_spider`) | `ME-009` | Mit Netz, zerrissenem Netz und Seidenpaket. |
| ~~P2~~ erledigt | Schwarze Wegameise (`black_ant_v9`: `idle`, `walk`, `carry` mit Puppe) | `ME-018`, `ME-027` | Brut wird im `carry`-Clip getragen, kein eigenes Brut-Sprite nötig. |
| ~~P2~~ erledigt | Bombardierkäfer (`bombardier_beetle_v9`: `idle`, `run`, `spray`), Marienkäfer (`ladybird_v9`: `idle`, `walk`, `bleed`, `fly`), Schnurfüßer (`millipede_v9`: `crawl`, `coil`) | `ME-017`, `ME-021`, `ME-028`, `ME-068` | Abwehr über `SpeciesDefenseTraits` (neu: `tachypodoiulus_niger` mit `spiralCoiling`). |
| P4 erledigt | Wasserschläge, Sandbad und Beutetransport | `ME-032`, `ME-033`, `ME-034` | `tools/animation/birds.py` und `tools/animation/marten.py` |
| ~~P3~~ erledigt | Mistkäfer (`dung_beetle_v9`) + Kot, Totengräber (`burying_beetle_v9`) + tote Maus, Eichel, Blumentopf | `ME-023`, `ME-026`, `ME-057`, `ME-062`, `ME-069` | Props aus `tools/art/make_props.py` (`dung`, `mouse-carcass`, `flower-pot`). |
| P3 erledigt | Springkraut, Komposthaufen, Ast, Fahrrad und Gartentor | `ME-049`, `ME-055`, `ME-061`, `ME-064`, `ME-065` | Paket K |

---

## 3. Gesamtkatalog aller 82 Micro Events (`ME-001` bis `ME-082`)

**Status-Legende (streng ehrlich, keine Scheinvollständigkeit):**
- `TESTED` – Vollständig implementiert, im `MicroEventRegistry` registriert, automatisiert getestet & im `[F3]` QA-Panel spielbar. (**80 Events**)
- `PLANNED` – Architektur & Assets weitgehend vorhanden, es fehlt eine Design- oder Systementscheidung (siehe Hinweis je Event). (**0 Events**)
- `BLOCKED` – Benötigt noch fehlende Artsprites, Spezialanimationen oder Welt-Subobjekte aus der Asset-Liste oben. (**0 Events**)

### Basisgruppe (`ME-001` – `ME-015`)

| ID | Name | Status | Typ | Seltenheit | Vorhandene / Benötigte Assets | Habitat-Tags | Abhängigkeiten / Hinweise |
|---|---|---|---|---|---|---|---|
| **ME-001** | Das scharrende Huhn | `TESTED` | `predatorPrey` | `uncommon` | `hen`, `ground_beetle_v9`, `dust_puff` | `chicken_coop`, `open_soil` | 3 Ausgänge (Huhn frisst / Käfer flüchtet / Igel frisst zuerst); weicht Story Event 001. |
| **ME-002** | Der aufmerksame Hund | `TESTED` | `ambient` | `common` | `dog_v9` | `dog_yard` | Übergibt bei ungeschütztem Igel nahtlos an reguläre Hund-Bedrohungs-KI. |
| **ME-003** | Der flüchtende Käfer | `TESTED` | `defensiveBehavior` | `common` | `ground_beetle_v9` (live `FoodItem`) | `deadwood`, `leaf_litter` | Reaktiv; flüchtet zu realem Versteck (`microShelters`), kein Duplikat. |
| **ME-004** | Die jagende Amsel | `TESTED` | `predatorPrey` | `uncommon` | `bird_blackbird` (`fly`, `hop`, `idle`, `peck`), echter `earthworm_v9` (`crawl`) | `moistSoil`, `shortGrass` | Paket F. Amsel landet, lauscht/äugt, zieht einen **echten** Regenwurm (`FoodItem`-Override). 4 Ausgänge: Wurm erbeutet (weg für die Nacht) / Wurm rutscht zurück in die Röhre / Igel war schneller / Amsel vom Igel aufgescheucht (Wurm bleibt liegen). Nur Dämmerung, nicht bei Frost. |
| **ME-005** | Die flüchtende Maus | `TESTED` | `ambient` | `common` | `dormouse` (skaliert; Upgrade auf `field_mouse` empfohlen) | `hedge` | Echter Deckungsübergang (`hedgeCrossings`), erzeugt Geräusch & Duftspur. |
| **ME-006** | Der kletternde Marder | `TESTED` | `ambient` | `rare` | `marten` | `stone_wall` | Nutzt reale Mauern & Fluchtbaum (`climbStructures`); weicht Story Event 001. |
| **ME-007** | Der fallende Apfel | `TESTED` | `resourceCreation` | `seasonal` | `apple-tree`, `falling_apple` FX | `apple_tree` | Erzeugt persistentes `FallenAppleObject` (max. 3/Baum) → Start von **Kette A**. |
| **ME-008** | Der Nachtfalter | `TESTED` | `ambient` | `common` | `moth` | `lantern` | Organisch-unregelmäßige Flugbahn an realen Gartenlampen. |
| **ME-009** | Die Spinnenjagd | `TESTED` | `predatorPrey` | `uncommon` | `garden_spider`, `spider-web.png`, `spider-web-torn.png`, `silk-parcel.png`, `moth` | `hedge` | Falter fliegt ins Radnetz; Spinne spinnt ihn ein (oder er reißt sich los). Igel, der durchs Netz rennt, zerreißt es (`web_torn_by_player`). |
| **ME-010** | Der aufgeschreckte Vogel | `TESTED` | `reactive` | `common` | `bird_blackbird` (`fly`, `sing`) + `blackbird_alarm`, `bird_flush` | `hedge`, `denseVegetation` | Paket F. Nur jede dritte Hecke/Busch beherbergt einen Schlafplatz (stabiler Hash). Gehender/rennender Igel (≥ 30 px/s) direkt daneben scheucht die Amsel mit Warnruf auf; Schleichen nicht. Ausgänge: setzt sich in Deckung / wird ein zweites Mal aufgescheucht. |
| **ME-011** | Der verschwindende Regenwurm | `TESTED` | `defensiveBehavior` | `common` | `earthworm_v9` (`burrow` Clip) | `moist_soil` | Reaktiv auf schnelle Schritte (`playerSpeed >= 66 px/s`); verbirgt sich temporär. |
| **ME-012** | Der vorbeifliegende Uhu | `TESTED` | `ambient` | `rare` | `owl_v9` (`owl_return`, `owl_dive`) + Bodenschatten | `shortGrass`, `orchard` | Paket E. Lautloser Gleitflug; stößt über einem **ungedeckten** Igel kurz herab und dreht ab, über einem gedeckten fliegt er vorbei. |
| **ME-013** | Der träumende Hund | `TESTED` | `comfortBehavior` | `uncommon` | `dog_v9` + `dog_twitch` FX | `dog_yard` | Rein atmosphärisches Pfotenzucken & leises Winseln im Schlaf. |
| **ME-014** | Das Staubbad (Huhn) | `TESTED` | `comfortBehavior` | `uncommon` | `hen` (`dust`, `shake`) + `dust_puff` FX | `chicken_coop` | Scharren, Wälzen, Ausschütteln; nur Dämmerung bei trockenem Wetter. Igel an der Mulde schreckt das Huhn auf. |
| **ME-015** | Die Schneckenwanderung | `TESTED` | `ambient` | `uncommon` | echter `garden_snail_v9` (`crawl`, `retract`) + `slime_trail` FX | `moistSoil`, `leafLitter` | Paket F. Nur feucht (Regennacht oder an Laubstreu), nicht bei Trockenheit/Frost. Echte Schnecke kriecht ≤ 46 px zur nächsten Deckung, zieht sich bei Annäherung zurück und bleibt fressbar (`eaten_by_hedgehog`). |

### Kategorie A – Wirbellose & Verteidigungsverhalten (`ME-016` – `ME-028`)

| ID | Name | Status | Typ | Seltenheit | Vorhandene / Benötigte Assets | Habitat-Tags | Abhängigkeiten / Hinweise |
|---|---|---|---|---|---|---|---|
| **ME-016** | Rollassel | `TESTED` | `defensiveBehavior` | `common` | `woodlouse_v9` (`curl` Clip) | `deadwood`, `leafLitter` | `armadillidium_vulgare` + Trait `conglobation` auf realem `woodlouse` `FoodItem`. |
| **ME-017** | Bombardierkäfer | `TESTED` | `defensiveBehavior` | `rare` | `bombardier_beetle_v9` (`run`, `spray`), Angreifer `ground_beetle_v9`, FX `defense_puff`, Ton `bombardier_pop` | `stoneWall`, `bareSoil` | Laufkäfer rennt an, bekommt den Chinon-Schuss, weicht zurück; beide gehen getrennte Wege (`predator_repelled`). Nur wenn `brachinus_crepitans` den Trait `chemicalDefense` hat. Paket J. |
| **ME-018** | Ameisenstraße | `TESTED` | `resourceTransport` | `common` | `black_ant_v9` (`walk`, `carry`), 12 Arbeiterinnen | `bareSoil`, `stoneWall` | Nest unter Stein/Totholz, Futter = Kompostreste, Fallapfel in der Nähe oder Stelle im Gras. Die Spur läuft nur über freien Boden (nie durch Mauer, Zaun oder Teich). Ein laufender Igel quer durch die Spur verwirrt die Ameisen dort (`trail_disrupted`), sonst `trail_ran`. Nur Dämmerung. Paket J. |
| **ME-019** | Ohrwurm | `TESTED` | `defensiveBehavior` | `uncommon` | `earwig` (`idle`, `scuttle`) | `deadwood` | `forficula_auricularia` + Trait `warningPosture` an realen Totholz-Spots (`deadwoodSpots`). |
| **ME-020** | Schneckenabwehr | `TESTED` | `defensiveBehavior` | `common` | `garden_snail_v9` (`retract` Clip) | `moistSoil`, `leafLitter` | `cepaea_nemoralis` + Trait `withdrawIntoShell` auf realem `garden_snail` `FoodItem`. |
| **ME-021** | Schnurfüßer | `TESTED` | `defensiveBehavior` | `uncommon` | `millipede_v9` (`crawl`, `coil`) | `deadwood`, `leafLitter` | *Tachypodoiulus niger*: rollt sich bei Igel < 34 px zur flachen Spirale (`spiralCoiling`, neu in `SpeciesDefenseTraits`), kriecht weiter sobald es ruhig ist. Nur Doppelfüßer. Paket J. |
| **ME-022** | Glühwürmchen | `TESTED` | `ambient` | `seasonal` | `firefly_signal` (prozedurales Leuchtsignal) | `tallGrass`, `denseVegetation` | `lampyris_noctiluca` + Trait `bioluminescence`; streng `late_summer` & `NIGHT`. |
| **ME-023** | Mistkäfer | `TESTED` | `resourceTransport` | `rare` | `dung_beetle_v9` (`walk`, `dig`), Prop `dung` | `shortGrass`, `bareSoil` | Fuchskot (Duftspur), *Geotrupes* gräbt einen Schacht daneben und verschwindet (`buried_itself`). Bis dahin 1×/Nacht als Bonus-Käfer fressbar (`eaten_by_player`). Stark zeitgerafft. Paket J. |
| **ME-024** | Raupe am Faden | `TESTED` | `defensiveBehavior` | `uncommon` | `caterpillar` (`idle`, `crawl`) + prozeduraler Seidenfaden | `hedge`, `denseVegetation` | Paket F. Reaktiv: Igel streift (≥ 18 px/s) einen Strauch mit Raupen (jeder zweite) → Raupe seilt sich ab, pendelt, klettert zurück; bleibt hängen, solange der Igel darunter steht. Trait `escapeBySilk` (`geometridae_larva`). Nur Spätsommer/Frühherbst. |
| **ME-025** | Grille | `TESTED` | `environmental` | `common` | Räumliches Zirpen (`cricket_chirp`) | `tallGrass` | Zirpt in Wildblumen/hohem Gras und verstummt sofort bei Annäherung (`< 62 px`). |
| **ME-026** | Totengräber | `TESTED` | `resourceTransport` | `very_rare` | `burying_beetle_v9` ×2 (`walk`, `dig`), Prop `mouse-carcass` | `leafLitter`, `hedge` | Aasgeruch, zwei *Nicrophorus* graben, die Maus sinkt ein (`carcass_buried`). Wühlender Igel unterbricht sie kurz (`interrupted`). Zweimal graben sie danach weiter, beim dritten Mal (oder wenn der Igel bleibt) graben sie die Maus versteckt fertig ein. Stark zeitgerafft. Paket J. |
| **ME-027** | Ameisennest | `TESTED` | `defensiveBehavior` | `rare` | `black_ant_v9` (`carry` mit Puppe) | `deadwood`, `stoneWall` | Reaktiv: nur wenn der Igel sich wirklich über einen Stein/Totholz schiebt (< 18 px, in Bewegung). 8 Arbeiterinnen tragen Puppen vom Igel weg (`brood_moved`). Paket J. |
| **ME-028** | Marienkäfer | `TESTED` | `defensiveBehavior` | `uncommon` | `ladybird_v9` (`walk`, `bleed`, `fly`) | `tallGrass`, `hedge` | Nur Dämmerung/Morgen an Blumen. Berührt der Igel ihn: Reflexbluten (bitterer Duft), Totstellen, dann Abflug (`reflex_bleeding`); sonst `flew_off`. Paket J. |

### Kategorie B – Interaktionen zwischen Wirbeltieren (`ME-029` – `ME-040`)

| ID | Name | Status | Typ | Seltenheit | Vorhandene / Benötigte Assets | Habitat-Tags | Abhängigkeiten / Hinweise |
|---|---|---|---|---|---|---|---|
| **ME-029** | Lauernde Katze | `TESTED` | `predatorPrey` | `uncommon` | `cat` (`stalk`, `jump`, `sit`), `wood_mouse` | `hedge` | Fang (~1/3) oder Flucht ins Versteck; lauter Igel in Mausnähe warnt die Maus (`mouse_warned_by_player`). Nie am Hundezwinger. |
| **ME-030** | Fuchssprung | `TESTED` | `predatorPrey` | `rare` | `fox_v9` (`fox_walk`, `fox_listen`, `fox_approach`, `fox_attack`, `fox_alert`), `wood_mouse` | `tallGrass` | Paket G. Fuchs lauscht, schleicht, springt ins Gras. Ausgänge: Maus gefangen / Maus entkommt / rennender Igel warnt die Maus / ungedeckter Igel in < 75 px → Fuchs bricht ab und geht. Nie in Hörweite des Revierfuchses (`getRealFoxPosition`, > 650 px) und nicht im Vorstadt-Kern. |
| **ME-031** | Neugieriger Hund | `TESTED` | `reactive` | `uncommon` | `dog_v9` (`idle`, `trot` als Nasenstupser) + `dust_puff`, `dog_sniff`, `dog_whimper`, `hedgehog_snort` | `dog_yard` | `MicroEventDogPuddle.ts`. **Eingerollt ist nicht automatisch sicher:** Die reguläre Hunde-KI (`GardenDogHazard` + `DogCurlEncounter`) bleibt über der Kugel stehen, stupst sie alle 1,25 s an; Pfotenhieb = −4 Energie, Öffnen innerhalb 46 px = Biss (normaler Hunde-Treffer), Stich in die Nase oder Desinteresse nach 6,5 s beenden die Begegnung. ME-031 **beobachtet nur** (keine Story-Übernahme) und liefert Geräusche, Laub-Wölkchen und den Verlaufseintrag. |
| **ME-032** | Marder mit Beute | `TESTED` | `resourceTransport` | `rare` | `marten` (`carry`, `carry_run`, `carry_wait`) | `stoneWall`, `hedge` | Trägt die Maus von Deckung zu Deckung, quert dabei das Blickfeld des Igels; ungedeckter Igel in < 80 px → Marder hastet vorbei (`hurried_past_hedgehog`), sonst Sichern-Pause und `carried_to_cover`. Paket H. |
| **ME-033** | Sandbad (Sperlinge) | `TESTED` | `comfortBehavior` | `uncommon` | `bird_sparrow` (`bath`, `shake`, `idle`, `fly`) + `dust_puff` | `bareSoil`, `chicken_coop` | Paket F. Die Vögel beginnen ihr Sandbad zeitversetzt. 3 Sperlinge vor dem Auslauf, nur Abend-/Morgenrand bei trockenem Wetter; fliegen bei Annäherung auf. |
| **ME-034** | Badende Amsel | `TESTED` | `comfortBehavior` | `uncommon` | `bird_blackbird` (`bath`, `shake`, `idle`, `fly`) + `water_ripple` | `waterBody` | Paket F. Bad am flachen Rand des nächstgelegenen Gewässers (Teich/Becken), Ausschütteln, Abflug; nicht bei Frost. |
| **ME-035** | Nahrungssuchender Dachs | `TESTED` | `predatorPrey` | `very_rare` | `badger_v9` (`badger_sniff`, `badger_dig`, `badger_alert`) | `leafLitter`, `hedge` | Paket E. Gräbt einen **echten** Regenwurm aus (für die Nacht weg) oder findet ihn schon gefressen; prüft einen ungedeckten Igel kurz und verliert das Interesse. |
| **ME-036** | Erschrockene Katze | `TESTED` | `predatorPrey` | `uncommon` | `dog_v9` (Story-Override `wake`/`trot`/`bark`), `cat` (`walk`, `run`, `jump`) | `dog_yard`, `stoneWall` | Paket G. Katze streift am Hof, Hund wacht auf, jagt sie wenige Sätze; Katze flieht auf Mauer/Baum (`climbStructures`) oder in die Hecke. **Ungedeckter Igel < 70 px → Override endet, `forceDetectPlayer`: die reguläre Hundegefahr bleibt aktiv.** |
| **ME-037** | Fressende Maus | `TESTED` | `ambient` | `common` | `wood_mouse` (`eat`, `idle`, `hop`) | `fruitResource`, `chicken_coop` | Nagt an Fallobst/Falläpfeln (Kette A) oder Körnerresten am Stall (Kette D), sichert regelmäßig, flieht vor rennendem Igel. |
| **ME-038** | Krötenjagd | `TESTED` | `predatorPrey` | `uncommon` | `common_toad_v9` (`walk`, `strike`, `gulp`, `idle`), echte `woodlouse_v9` / `earthworm_v9` | `waterBody`, `moistSoil` | Gemeinsame Fabrik `makeToadHunt` mit `ME-066`; echte Assel/Regenwurm (reserviert), Treffer = Beute für die Nacht weg, Fehlschlag = Flucht in Deckung. Paket H. |
| **ME-039** | Eidechse | `TESTED` | `ambient` | `uncommon` | `lizard` (`idle`, `dart`) | `stoneWall` | Paket F. Sonnt sich auf der Mauerkrone nur `DUSK`/`SUNRISE_WARNING` bei trockenem Wetter, nie nachts; zieht sich beim Abkühlen in die Fuge zurück oder flieht bei Annäherung (< 85 px). |
| **ME-040** | Vogelschwarm | `TESTED` | `ambient` | `uncommon` | `bird_sparrow` (`peck`, `hop`, `idle`, `fly`) | `hedge`, `orchard` | Paket F. 4 Sperlinge picken an der Hecke und wechseln gestaffelt (kein Formationsflug) zum Schlafbaum (Dämmerung) bzw. weiter; fliegen bei Annäherung gemeinsam auf. |

### Kategorie C – Artspezifisches Igelverhalten (`ME-041` – `ME-045`)

| ID | Name | Status | Typ | Seltenheit | Vorhandene / Benötigte Assets | Habitat-Tags | Abhängigkeiten / Hinweise |
|---|---|---|---|---|---|---|---|
| **ME-041** | Einspeicheln | `TESTED` | `comfortBehavior` | `very_rare` | `sniff`, `chew`, `anoint` | `hedge`, `leafLitter` | Ein anderer Igel kaut und leckt Schaum auf die Stacheln. Die Funktion ist ungeklärt. |
| **ME-042** | Nächtliche Begegnung | `TESTED` | `socialBehavior` | `rare` | `hedgehog_juvenile_opt` (NPC-Igel, getönt) | `hedge`, `leafLitter` | Paket E. Fremder Igel nähert sich, beschnuppert, schnauft; Ausgänge: Weiterziehen / Schnauf-Karussell / Einrollen, wenn der Spieler auf ihn zurennt / Vorbeiziehen. Schnüffelt der Spieler aus der Nähe in Ruhe, schnauft der Besucher einmal zurück. Rollt sich der Spieler ein, hält der Besucher kurz inne und zieht weiter. |
| **ME-043** | Kratzen | `TESTED` | `comfortBehavior` | `uncommon` | `scratch` | *(alle)* | Der ruhende Spielerigel kratzt sich kurz. Bewegung und andere Aktionen haben Vorrang. |
| **ME-044** | Nestbau (NPC-Igel) | `TESTED` | `resourceTransport` | `rare` | `hedgehog_juvenile_opt` (getönt) + gezeichnetes Laubbündel im Maul (kein eigener `carry_leaf`-Clip) | `leafLitter`, `nestSite` | Kette E: zwei Gänge Laubstreu → Deckung, danach gilt das Nest als gepolstert (`me044_nest_<x>_<y>`, gespeichert). Erschreckt: Bündel fällt, Igel rollt sich ein. Nur trockene Herbstnächte. Paket I. |
| **ME-045** | Jungigel am Nest | `TESTED` | `socialBehavior` | `very_rare` | `hedgehog_juvenile_opt`: Mutter ×1,25, drei Junge ×0,62 (getönt) | `nestSite`, `denseVegetation` | Jedes Junge mit eigenem Ziel, Tempo und Pausen (kein Gänsemarsch); ein neugieriges beschnuppert den ruhigen Spieler. Anstürmen → alle rollen sich ein, dann zurück ins Nest. Spätsommer/früher Herbst. Paket I. |

### Kategorie D – Wetter, Pflanzen & natürliche Prozesse (`ME-046` – `ME-055`)

| ID | Name | Status | Typ | Seltenheit | Vorhandene / Benötigte Assets | Habitat-Tags | Abhängigkeiten / Hinweise |
|---|---|---|---|---|---|---|---|
| **ME-046** | Windböe | `TESTED` | `environmental` | `common` | `wind_gust` FX + `wind_gust` Audio | `hedge` | Akustische Überlagerung + leichter Windzug. |
| **ME-047** | Erste Regentropfen | `TESTED` | `environmental` | `seasonal` | `rain_splash` FX + `rain_patter` Audio; Regen-Overlay blendet über die Dämmerung ein | *(alle)* | Paket G, **Start Kette B**. Nur `rain_night` + `DUSK`, einmal pro Nacht (Flag `me047_rain_n{Nacht}` im Spielstand). `WeatherVisualOverlay.setRainIntensity` lässt den Regen in der Dämmerung einsetzen statt sofort voll. |
| **ME-048** | Blitz und Donner | `TESTED` | `environmental` | `rare` | additiver Lichtblitz (gedämpft, keine Stroboskop-Wirkung) + `thunder` Audio | *(alle)* | Paket G. Nur `rain_night` + `NIGHT`. Donner 1–3,5 s nach dem Blitz (Gewitter 0,3–1,2 km entfernt); naher Donner kann den Igel erschrecken, ferner grollt nur. |
| **ME-049** | Fallender Ast | `TESTED` | `environmental` | `rare` | `fallen-branch`, `branch_snap` | `orchard`, `deadwood` | Ein Ast fällt unter einem Baum auf freien Boden und verblasst nach 18 Sekunden. Er blockiert keinen Weg. |
| **ME-050** | Pfütze | `TESTED` | `resourceCreation` | `seasonal` | prozedurale Pfütze (eigene Bodenebene) + `rain_patter` | `bareSoil` (Weg-/Terrassenmulden) | `MicroEventDogPuddle.ts`, Kette B. Nur `rain_night` (auch bei Force), frühestens 60 Spielminuten nach Regenbeginn; die nächstgelegene von 50 festen Bodenmulden läuft in 22 s voll. Max. 2 Pfützen pro Nacht; **Trinken** (`[F]`, +15 Energie, einmal pro Pfütze) über das normale Interaktionssystem. Pfütze & „getrunken“ werden pro Nacht gespeichert und verschwinden in der nächsten Nacht. |
| **ME-051** | Herbstblatt | `TESTED` | `environmental` | `seasonal` | `autumn_leaf` Partikel-FX | `leafLitter` | Streng herbstgekoppelt (`clear_autumn`, `dry_autumn`, `first_frost`); kein Ressourcen-Spam! |
| **ME-052** | Morgentau | `TESTED` | `environmental` | `common` | `dew_sparkle` FX (bei Frost als Raureif) | `tallGrass`, `shortGrass` | Paket G. Nur `DAWN`/`SUNRISE_WARNING` nach klaren Nächten (nicht Regen, nicht trockener Herbst); rein atmosphärisch. |
| **ME-053** | Raschelnde Hecke | `TESTED` | `environmental` | `common` | `hedge_rustle_fx` + `hedge_rustle` Audio | `hedge` | Unspezifischer Windreiz (`soundClass: 'environmental'`), kein Fake-Prädator. |
| **ME-054** | Löwenzahnsamen | `TESTED` | `environmental` | `seasonal` | `dandelion_seed` FX, driftet mit dem echten Wind (`WindSystem`) | `tallGrass` | Paket G. Nur `late_summer`, nur bei Wind (Stärke ≥ 0,15), an echten Wiesen-/Grasflecken; rein atmosphärisch. |
| **ME-055** | Springkraut | `TESTED` | `environmental` | `seasonal` | `balsam`, `balsam-burst`, Samenflug | `moistSoil`, `hedge` | Im Wildgarten und am Teich platzen die Kapseln bei Annäherung im Spätsommer und Frühherbst einmal pro Pflanze und Nacht. |

### Kategorie E – Menschliche Aktivitäten (`ME-056` – `ME-065`)

| ID | Name | Status | Typ | Seltenheit | Vorhandene / Benötigte Assets | Habitat-Tags | Abhängigkeiten / Hinweise |
|---|---|---|---|---|---|---|---|
| **ME-056** | Außenlicht | `TESTED` | `humanActivity` | `uncommon` | `lamp_glow` (additiv) + `moth` + `bat` (Zwergfledermaus, Flug) + `lamp_click` | `artificialLight` | Paket G, **Kette C**: Lampe am Hausfenster an → 3 Falter sammeln sich → Zwergfledermaus jagt in Durchflügen (Fang oder nicht) → Lampe aus → Falter zerstreuen sich. Kein Gameplay-Effekt auf Sichtbarkeit des Igels (bewusst offen). |
| **ME-057** | Abendliches Gießen | `TESTED` | `humanActivity` | `uncommon` | Wasserbogen, nasses Beet (gezeichnet), `earthworm_v9` | `bareSoil`, `shortGrass` | Tür, 6 s Gießen am hausnächsten Beet, Beet bleibt die Nacht feucht (`me057_watered_n<Nacht>`); danach kommt 1 Bonus-Regenwurm hoch. Rennender Igel → Wurm zieht sich zurück (Regel `ME-011`). Nur trockene Dämmerung. Paket I. |
| **ME-058** | Wasserschale | `TESTED` | `humanActivity` | `uncommon` | vorhandene Wasserschale (`water_bowl_friendly`) + `water_ripple` + `water_pour` | `artificialLight` | Paket G. Abends Tür, Wasser wird nachgefüllt → die Schale ist in dieser Nacht **wieder trinkbar** (`refillWaterBowl`). Einmal pro Abend, gespeichert. Wasser, niemals Milch. |
| **ME-059** | Hühnerfütterung | `TESTED` | `humanActivity` | `uncommon` | `hen` + `grain_scatter` FX + Tür-/Gluck-Audio | `chicken_coop` | Paket E, **Kette D**: Körnerreste bleiben die Nacht über liegen (gespeichert) und locken die Waldmaus (`ME-037`). |
| **ME-060** | Gartentür | `TESTED` | `humanActivity` | `uncommon` | `garden_door_shut` Audio am Hausrand | `artificialLight` | Menschliche Aktivität ohne animierten Menschen-NPC über räumlichen Klang. |
| **ME-061** | Komposteimer | `TESTED` | `humanActivity` | `uncommon` | `compost-heap`, Eimer und Regenwurm | `compost` | Bei der Hütte wird in der Dämmerung Kompost nachgefüllt. Der angereicherte Haufen liefert auch in späteren Nächten jeweils höchstens einen fressbaren Wurm. Vorher ist frische Erde zu riechen. Bei schnellen Schritten in der Nähe zieht sich der Wurm kurz zurück. |
| **ME-062** | Blumentopf | `TESTED` | `humanActivity` | `uncommon` | Topf gezeichnet (Terrakotta-Grafik + `geranium`), `woodlouse_v9` | `stoneWall`, `artificialLight` | Tür, Topf wird angehoben und abgestellt; drei Asseln flüchten, eine bleibt eingerollt liegen = 1 Bonus-Assel pro Nacht (`me062_woodlouse_n<Nacht>`), rollt sich nach 7 s und 1,5 s Ruhe aus und kriecht weg; bleibt der Igel 10 s daneben, rollt die Kugel in eine Ritze (`rolled_into_crack`). Paket H. |
| **ME-063** | Hund wird gerufen | `TESTED` | `humanActivity` | `uncommon` | `dog_v9` + `human_call_dog` Pfiff | `dog_yard` | Hund trabt real zum Hausrand (kein Teleport!), Rasen vorübergehend sicherer; weicht Story Event 001. |
| **ME-064** | Fahrrad | `TESTED` | `humanActivity` | `uncommon` | `cyclist-a`, `cyclist-b`, Lichtkegel und Rollgeräusch | Dorfstraße | Am östlichen Rand der Dorfstraße fährt ein Fahrrad nach Norden. |
| **ME-065** | Gartentor | `TESTED` | `humanActivity` | `rare` | Schwenktor mit schaltbarer Kollision | Gartenzaun zur Benjeshecke | Nach der Mäher-Aufgabe öffnet sich südlich des Igeldurchlasses ein zweiter Weg zur Benjeshecke für zwölf Sekunden. Das Tor wartet, bis der Igel den Durchgang verlassen hat. |

### Kategorie F – Ereignisse mit mehreren Ausgängen (`ME-066` – `ME-070`)

| ID | Name | Status | Typ | Seltenheit | Vorhandene / Benötigte Assets | Habitat-Tags | Abhängigkeiten / Hinweise |
|---|---|---|---|---|---|---|---|
| **ME-066** | Kröte und Käfer | `TESTED` | `predatorPrey` | `rare` | `common_toad_v9`, `ground_beetle_v9` (echt) | `waterBody`, `moistSoil` | Teilt `makeToadHunt` mit `ME-038`. Ausgänge: `caught` / `missed` / `prey_noticed` (Käfer flieht vorher) / `stolen_by_player` (Igel frisst den echten Käfer zuerst); schnelle Schritte < 46 px → `toad_disturbed`. Paket H. |
| **ME-067** | Zwei Jäger, eine Maus | `TESTED` | `predatorPrey` | `very_rare` | `cat`, `marten`, `wood_mouse` | `hedge` | Paket G. Reserviert dieselben Akteure wie `ME-029`/`ME-006` (`ambient_cat`, `marten_wild`, `ambient_mouse`). Ausgänge: Katze weicht / Marder weicht / gegenseitiges Belauern (Maus nutzt den Moment) → Fang durch den verbleibenden Jäger oder Flucht; rennender Igel warnt die Maus. |
| **ME-068** | Wehrhafter Käfer | `TESTED` | `defensiveBehavior` | `uncommon` | `bombardier_beetle_v9`, FX `defense_puff`, Ton `bombardier_pop` | `stoneWall`, `bareSoil` | Bonus-Käfer an Stein. Igelnase < 26 px → ein Schuss (begrenzter Vorrat), 1,6 s nicht fressbar (Fluchtfenster), dann rennt er in Deckung (`escaped_after_spray` / `eaten_after_spray`); kein Schaden für den Igel. 1×/Nacht fressbar. Paket J. |
| **ME-069** | Eichel | `TESTED` | `resourceCreation` | `seasonal` | Eichel gezeichnet, `wood_mouse` | `orchard`, `leafLitter` | Zwei entkoppelte Teile über gespeicherten Weltzustand: Eichel fällt (feste Stelle pro Baum & Nacht, `me069_fell_…`), später holt eine Waldmaus genau diese Eichel in ihr Versteck (`me069_cached_…`); manchmal sofort nach dem Aufprall. Zwischen den Teilen ist die Eichel nicht gezeichnet. Paket I. |
| **ME-070** | Fliegen am Fallobst | `TESTED` | `environmental` | `uncommon` | `fruit_flies` FX + `fly_buzz` Audio | `fruitResource` | **Kette A live:** Verknüpft mit gealtertem `ME-007`-Apfel oder Fallobst-Spot; Fliegen stieben bei `< 64 px` auf und kehren bei `> 78 px` zurück. |

### Kategorie G – Rein akustische Micro Events (`ME-071` – `ME-080`)

| ID | Name | Status | Typ | Seltenheit | Sound-ID & Klasse | Habitat-Tags | Trigger & Sicherheit |
|---|---|---|---|---|---|---|---|
| **ME-071** | Waldkauz ruft | `TESTED` | `audioOnly` | `common` | `tawny_owl_call` (`ambient_distant`) | `orchard`, `denseVegetation` | Nur `NIGHT` bei Bäumen; täuscht keinen greifbaren Gegner vor. |
| **ME-072** | Fuchs bellt | `TESTED` | `audioOnly` | `uncommon` | `fox_distant_bark` (`ambient_distant`) | `hedge`, `denseVegetation` | Nur `NIGHT` außerhalb Vorstadt-Kern; rein atmosphärischer Fernruf. |
| **ME-073** | Igel schnaubt | `TESTED` | `audioOnly` | `uncommon` | `hedgehog_snort` (`ambient_distant`) | `hedge`, `denseVegetation` | `DUSK`/`NIGHT` an Heckenstruktur. |
| **ME-074** | Maus nagt | `TESTED` | `audioOnly` | `common` | `mouse_gnaw` (`ambient_distant`) | `deadwood`, `fruitResource` | Nur bei vorhandenem Totholz oder Fallobst! |
| **ME-075** | Rascheln im Laub | `TESTED` | `audioOnly` | `common` | `leaf_rustle_distant` (`environmental`) | `leafLitter` | Nur nahe echter `leafZones`. |
| **ME-076** | Erdkröte ruft | `TESTED` | `audioOnly` | `seasonal` | `toad_call` (`ambient_distant`) | `waterBody`, `moistSoil` | Nur `late_summer` / `rain_night` nahe Wasserstelle oder feuchtem Boden. |
| **ME-077** | Huhn gackert im Stall | `TESTED` | `audioOnly` | `common` | `coop_muffled_cluck` (`npc_actual`) | `chicken_coop` | Reales Stallgeräusch am Hühnerstall; pausiert während Story Event 001. |
| **ME-078** | Hund bellt in der Ferne | `TESTED` | `audioOnly` | `common` | `distant_dog_bark` (`ambient_distant`) | `artificialLight` | Nur in Siedlungsnähe (`area_e_terrace_garden`..`area_i_suburb_shelter`). |
| **ME-079** | Katzen fauchen | `TESTED` | `audioOnly` | `rare` | `cat_hiss_distant` (`ambient_distant`) | `stoneWall`, `artificialLight` | Nur `NIGHT` in Siedlungsnähe. |
| **ME-080** | Morgendlicher Vogelgesang | `TESTED` | `audioOnly` | `common` | `dawn_birdsong` (`ambient_distant`) | `hedge`, `orchard` | Streng `DAWN` / `SUNRISE_WARNING`! |
| **ME-081** | Blindschleiche | `TESTED` | `reactive` | `uncommon` | Prozedurale Körperbewegung | Laub, Totholz, Kompost | Bei warmem, trockenem Wetter in Ruhe schnüffeln. Die Echse hält kurz inne und schlängelt sich bei schnellen Schritten ins Versteck. Eintrag im Naturtagebuch. |
| **ME-082** | Ringelnatter am Teich | `TESTED` | `reactive` | `rare` | Pixelgrafik mit zwei gelben Nackenflecken | Flachufer am Seerosenteich | Bei trockenem Wetter in der Dämmerung oder bei Sonnenaufgang. Die Ringelnatter sonnt sich am Ufer, züngelt und gleitet bei Annäherung ins Wasser. Kielspur, Abtauchen und Naturtagebuch. |

---

## 4. Biologische Validierung (alle 82 Micro Events)

**Evidenzgrade (ohne erfundene Literaturzitate!):**
- **A** – Etabliertes biologisches/verhaltensökologisches Grundlagenwissen mitteleuropäischer Gartenfauna.
- **B** – Biologisch plausibel, jedoch stark art-, witterungs- oder situationsabhängig (klare Einschränkungen dokumentiert).
- **C** – Dramaturgisch zeitlich stark verkürzt oder spielmechanisch vereinfacht, biologischer Kern aber korrekt.
- **Unverified** – Offene Artfestlegung oder empirisch nicht abschließend geklärter Funktionsmechanismus.

| ID | Art (Deutsch) | Wissenschaftlicher Name | Kernverhalten & Auslöser | Aktivität / Saison | Grad | Dramaturgische Vereinfachung & Grenzen |
|---|---|---|---|---|---|---|
| ME-001 | Haushuhn & Laufkäfer | *Gallus gallus domesticus* & *Carabus* sp. | Scharrt offenen Boden auf, legt Käfer frei | Tag/Dämmerung, frostfrei | **A** | Auf 6–12 s verdichtet; Bonus-Käfer 1×/Nacht zur Ressourcenkontrolle. |
| ME-002 | Haushund | *Canis lupus familiaris* | Lausch-/Schnüffelreaktion auf schwachen Reiz | Tag & Nacht, ganzjährig | **A** | Übergang in Bedrohungs-KI nur bei offen sichtbarem Igel. |
| ME-003 | Hainlaufkäfer | *Carabus nemoralis* | Schnelle Flucht in bodennahe Deckung bei Annäherung | Dämmerung/Nacht, Frühjahr–Herbst | **A** | Nutzt feste `microShelters` statt beliebig kleiner Bodenritzen. |
| ME-004 | Amsel & Regenwurm | *Turdus merula* & *Lumbricus terrestris* | Bodenhorchen, Picken & Herausziehen eines Wurms | Tag/Dämmerung, feuchter Boden | **A** | Zeitlich auf 6–15 s gerafft. |
| ME-005 | Waldmaus / Feldmaus | *Apodemus sylvaticus* (offen: *Microtus arvalis*) | Kurzes Sichern am Deckungsrand, schneller Sprint über offene Fläche | Dämmerung/Nacht, ganzjährig | **A** | Übergangsweise skaliertes `dormouse`-Sprite bis `field_mouse` vorliegt. |
| ME-006 | Steinmarder | *Martes foina* | Geschicktes Erklettern von Mauern/Bäumen, Sichern, Abgang | Nacht, ganzjährig | **A** | Fixe `climbStructures`-Wegpunkte; jagt Igel während Micro Event nicht. |
| ME-007 | Kulturapfel | *Malus domestica* | Reife Frucht löst sich und fällt zu Boden | Spätsommer/Herbst | **A** | Apfel ist **kein** Hauptfutter des Igels; ökologischer Wert über angelockte Wirbellose. |
| ME-008 | Nachtfalter | *Offene Artentscheidung* (Noctuidae / Geometridae) | Unregelmäßiger Anflug an künstliche Lichtquelle | Nacht, warme Jahreszeit | **A** | Organische Zickzack-Steuerung statt perfekter Kreisbahn. |
| ME-009 | Gartenkreuzspinne | *Araneus diadematus* | Beute verfängt sich im Radnetz, Spinne läuft hinzu | Dämmerung/Nacht, Spätsommer–Herbst | **A** | Verkürzte 5–15 s Sequenz (`C` im Timing). |
| ME-010 | Singvogel | *Turdus merula* / *Erithacus rubecula* | Plötzliches Auffliegen mit Warnruf aus Gebüsch | Dämmerung/Tag | **A** | Reaktiv auf Annäherung an Ruheplatz. |
| ME-011 | Gemeiner Regenwurm | *Lumbricus terrestris* | Rückzug in Wohnröhre bei Bodenerschütterung | Nacht/Feuchte, frostfrei | **A** | Nur bei rascher Bewegung (`>= 66 px/s`); langsames Schleichen erlaubt Fang. |
| ME-012 | Uhu | *Bubo bubo* | Lautloser Gleitflug über offene Fläche | Nacht, ganzjährig | **A** | Einer der wenigen natürlichen Igel-Prädatoren; im Event ohne erzwungene Attacke. |
| ME-013 | Haushund | *Canis lupus familiaris* | REM-Schlaf-Zucken der Pfoten, leises Winseln | Nacht/Ruhephase | **A** | Rein atmosphärisch ohne Gameplay-Effekt. |
| ME-014 | Haushuhn | *Gallus gallus domesticus* | Staubbad in trockener Bodenmulde zur Gefiederpflege | Tag, trocken | **A** | In Realität 15–30 min, im Spiel auf 15–20 s verkürzt (**C**). |
| ME-015 | Hain-Bänderschnecke | *Cepaea nemoralis* | Langsame Wanderung über Weg bei Feuchte | Dämmerung/Nacht, feucht | **A** | Darf organisch in normale Schneckenbewegung übergehen. |
| ME-016 | Gemeine Rollassel | *Armadillidium vulgare* | Vollständiges Einrollen zur Kugel (Conglobation) | Nacht/Feuchte, frostfrei | **A** | Streng auf Rollasseln begrenzt (flache Kellerasseln *Oniscus* können dies nicht!). |
| ME-017 | Großer Bombardierkäfer | *Brachinus crepitans* | Chemisches Chinon-Abwehrsekret bei direkter Bedrohung | Warm, trocken-steinig | **A** | Nur Art *Brachinus*; begrenzter Vorrat (`easilyRepeatable: false`), keine pauschale Käfer-Fähigkeit. |
| ME-018 | Wegameise | *Lasius niger* (offen: *Formica* sp.) | Gemeinsamer Nahrungstransport entlang Duftspur | Warm, Tag/Abend | **A** | Benötigt optimiertes Instancing. |
| ME-019 | Gemeiner Ohrwurm | *Forficula auricularia* | Anheben des Hinterleibs mit Zangen (Cerci) als Drohhaltung | Nacht, Totholz/Rinde | **A** | Kurze Drohhaltung, anschließend Flucht unter Rinde. |
| ME-020 | Hain-Bänderschnecke | *Cepaea nemoralis* | Rückzug von Fühlern & Weichkörper ins Gehäuse bei Berührung | Feucht/Nacht | **A** | Nach 3–4 s erneutes vorsichtiges Ausfahren. |
| ME-021 | Schnurfüßer | *Offene Artentscheidung* (*Julus* / *Tachypodoiulus*) | Spiralförmiges Einrollen bei Bedrohung | Nacht/Feucht, Laub/Totholz | **A** | Nur Doppelfüßer (Diplopoda), nicht auf Hundertfüßer übertragen! |
| ME-022 | Großer Leuchtkäfer | *Lampyris noctiluca* | Stationäre gelbgrüne Biolumineszenz der Weibchen in niedriger Vegetation | Nacht, streng saisonal (Früh-/Spätsommer) | **A** | Im Spiel strikt auf `late_summer` & `NIGHT` begrenzt; kein wild umherfliegendes Neonlicht. |
| ME-023 | Gemeiner Mistkäfer | *Geotrupes stercorarius* | Eingraben neben Kot zur Brutvorsorge | Dämmerung/Tag, warme Monate | **A** | Stark zeitgerafft (**C**). |
| ME-024 | Spannerraupe (Art offen) | *Geometridae* sp. – **offene Artentscheidung** | Abseilen am Seidenfaden bei Erschütterung des Strauchs, Rückkehr am Faden | Spätsommer/Frühherbst, Dämmerung/Nacht | **A** (Verhalten) / **Unverified** (Art) | Ersetzt *Operophtera brumata*, dessen Raupen im Frühjahr fressen und nicht in die Spielsaison passen. Welche spätsommerliche Spannerart gemeint ist, ist noch festzulegen. |
| ME-025 | Feldgrille / Heimchen / Laubheuschrecke | *Offene Artentscheidung* (*Gryllus* / *Tettigonia*) | Stridulation (Zirpen) und plötzliches Verstummen bei Annäherung | Warme Abende/Nächte | **A** | Sofortiges Verstummen bei `< 62 px` Spielerabstand. |
| ME-026 | Gemeiner Totengräber | *Nicrophorus vespillo* | Aufsuchen und Bearbeiten kleiner Wirbeltierkadaver | Warm, Nacht/Dämmerung | **A** | Eingrabeprozess real mehrstündig, im Spiel stark verkürzt (**C**). |
| ME-027 | Schwarze Wegameise | *Lasius niger* | Bruttransport in Sicherheit nach Störung eines Steins/Totholzes | Warm | **A** | Nur bei realer Störung einer Deckungsstruktur. |
| ME-028 | Siebenpunkt-Marienkäfer | *Coccinella septempunctata* | Reflexbluten (bittere Hämolymphe) bei direkter Bedrohung | Warm, Tag/Abend | **A** | Kostenintensive Notabwehr (`easilyRepeatable: false`), kein wiederholbarer Angriff. |
| ME-029 | Hauskatze & Maus | *Felis catus* & *Apodemus* sp. | Anschleichen und Sprungversuch; häufig erfolgreiche Flucht der Maus | Dämmerung/Nacht | **A** | Mehrere Ausgänge über Beutereservierung. |
| ME-030 | Rotfuchs & Maus | *Vulpes vulpes* & *Microtus* / *Apodemus* | Akustische Ortung und steiler Mäusesprung | Nacht/Dämmerung | **A** | Nutzt echte Fuchs-KI mit Priorität unter akuter Spieler-Jagd. |
| ME-031 | Haushund & Igel | *Canis lupus familiaris* & *Erinaceus europaeus* | Beschnüffeln, Anstupsen und Bepföteln eines eingerollten Igels; Rückzug nach Stich in die Nase | Nacht | **A** | Hunde verletzen Igel tatsächlich (Bisse, Herumrollen) – deshalb kein Freifahrtschein durch Einrollen. Wahrscheinlichkeiten und Dauer sind Spielwerte (**C**). |
| ME-032 | Steinmarder | *Martes foina* | Abtransport einer bereits erbeuteten Maus | Nacht | **A** | Keine grafische Tötungsdarstellung nötig. |
| ME-033 | Haussperling / Italiensperling | *Passer domesticus* / *Passer italiae* – **offene Artentscheidung** (Sprite: Italiensperling; Südtirol liegt im Übergangsgebiet) | Gemeinsames Staubbad auf trockenem, lockerem Boden | Tag, im Spiel nur Abend-/Morgenrand, trocken | **A** | Abwechselnde Flügelschläge wirbeln Staub auf. |
| ME-034 | Amsel | *Turdus merula* | Gefiederbad an flacher Wasserstelle | Tag/Dämmerung | **A** | Benötigt flache Uferzone (`waterBody`). |
| ME-035 | Europäischer Dachs | *Meles meles* | Nächtliches Durchschnüffeln und Umgraben von Laub/Boden | Nacht, frostfrei | **A** | Dachse sind potenzielle Nahrungskonkurrenten und gelegentliche Igel-Prädatoren. |
| ME-036 | Haushund & Hauskatze | *Canis lupus familiaris* & *Felis catus* | Bellender Hund vertreibt Katze über Mauer/Zaun | Dämmerung/Nacht | **A** | Nutzt reale `stoneWall`-Fluchtstruktur. |
| ME-037 | Waldmaus | *Apodemus sylvaticus* | Fressen von Samen/Futterresten im Schutz einer Hecke | Dämmerung/Nacht | **A** | Koppelt an Kette D (Hühnerfutterreste). |
| ME-038 | Erdkröte | *Bufo bufo* | Visuelle Erfassung und Zungenfang eines Wirbellosen | Dämmerung/Nacht, feucht | **A** | Gemeinsame Codebasis mit `ME-066`. |
| ME-039 | Mauereidechse | *Podarcis muralis* (Alternative: *Lacerta agilis*) | Sonnen auf warmem Stein, Flucht in Mauerfugen | Tagaktiv; im Spiel nur `DUSK`/`SUNRISE_WARNING`, trocken | **A** | Am Abend auf noch warmer Mauer bzw. in der ersten Sonne; nachts nie. Fluchtdistanz 85 px. |
| ME-040 | Haus-/Italiensperling | *Passer domesticus* / *P. italiae* | Gemeinsamer Wechsel einer kleinen Gruppe zum Schlafplatz (Abend) bzw. vom Schlafplatz weg (Morgen) | Dämmerung | **A** | Lose, gestaffelt abfliegende Gruppe statt Formation. |
| ME-041 | Braunbrustigel | *Erinaceus europaeus* | Einspeicheln nach neuartigem Geruchs-/Geschmacksreiz | Nacht | **Unverified** (Funktion) / **A** (Verhalten) | Die evolutionäre Funktion des Einspeichelns ist wissenschaftlich **nicht abschließend geklärt** → keinerlei Schutzbuffs oder Gameplay-Boni ableiten! |
| ME-042 | Braunbrustigel | *Erinaceus europaeus* | Solitäre Begegnung: Beschnuppern, Schnauben, Ausweichen | Nacht | **A** | Igel sind Einzelgänger; keine erzwungene Spieler-Interaktion. |
| ME-043 | Braunbrustigel | *Erinaceus europaeus* | Kratzen zwischen den Stacheln mit Hinterbein | Nacht | **A** | Nur seltene, jederzeit durch Eingabe abbrechbare Idle-Animation. |
| ME-044 | Braunbrustigel | *Erinaceus europaeus* | Sammeln und Eintragen trockenen Laubs in Neststandort | Spätsommer/Herbst, Nacht | **A** | Koppelt an Kette E; reales Nestmaterial als Weltobjekt. |
| ME-045 | Braunbrustigel (Weibchen & Junge) | *Erinaceus europaeus* | Mobile Jungigel erkunden eigenständig Nestumfeld | Spätsommer, Nacht | **A** | Vermeidet bewusst das fehlerhafte Klischee einer permanent in Reihe laufenden Familie. |
| ME-046 | Wetterphänomen | *(abiotisch)* | Windböe bewegt Zweige/Laub und überlagert leise Geräusche | Ganzjährig | **A** | Umweltreiz (`environmental`), kein falsches Gegner-Signal. |
| ME-047 | Wetterphänomen | *(abiotisch)* | Einsetzender Regen: erst einzelne schwere Tropfen, dann gleichmäßiger Regen | Regennacht, Dämmerung | **A** | Startpunkt Kette B; einmal pro Regennacht. Pfütze (`ME-050`) folgt noch. |
| ME-048 | Wetterphänomen | *(abiotisch)* | Lichtblitz + zeitversetzter Donner | Gewitter/Regen | **A** | Schall ~340 m/s → 1–3,5 s Verzögerung = 0,3–1,2 km. Blitz bewusst gedämpft (Fotosensibilität). |
| ME-049 | Baumstruktur | *(abiotisch/pflanzlich)* | Kleiner morscher Ast bricht bei Wind/Alterung | Wind/Herbst | **A** | Maximale Anzahl pro Gebiet begrenzt. |
| ME-050 | Wasseransammlung | *(abiotisch)* | Pfützenbildung in Mulden verdichteten Bodens nach ausreichendem Niederschlag; Igel trinken aus Pfützen | Regen | **A** | Nie ohne Regen, erst nach einer Stunde Regen; begrenzt auf 2 pro Nacht. |
| ME-051 | Laubbaum | *Offene Artentscheidung* (Laubbäume) | Einzelnes Herbstblatt löst sich und segelt zu Boden | Herbst (`clear_autumn`, `dry_autumn`, `first_frost`) | **A** | Kette E, höchstens ein nutzbares Blatt pro Baum und Nacht. |
| ME-052 | Tau / Raureif | *(abiotisch)* | Kondensation (bei Frost Resublimation) an Gras nach klarer, ruhiger Nacht | Morgendämmerung | **A** | Rein atmosphärisch; bei `first_frost` als Raureif. |
| ME-053 | Hecke im Wind | *(abiotisch/pflanzlich)* | Unspezifisches Rascheln durch Windstoß | Ganzjährig | **A** | Vermittelt Sinnesambiguität ohne falschen Gegnermarker. |
| ME-054 | Gewöhnlicher Löwenzahn | *Taraxacum* sect. *Ruderalia* | Windverbreitung reifer Achänen (Schirmchenflieger) | Hauptblüte im Frühjahr, Nachblüte bis Herbst; Fruchtstände öffnen bei trockener Luft | **B** | Nur `late_summer` mit Wind; Samenflug real vor allem tagsüber, hier am Tagesrand. |
| ME-055 | Springkraut | *Impatiens parviflora* / *I. glandulifera* | Ballochorie: reife Samenkapsel schleudert Samen fort | Spätsommer | **A** | Kurzer Bewegungs- und Knackreiz. |
| ME-056 | Mensch (indirekt), Nachtfalter, Zwergfledermaus | *Homo sapiens*, Lepidoptera (Art offen), *Pipistrellus pipistrellus* | Künstliches Licht zieht Nachtfalter an; Fledermäuse jagen an Lampen | Dämmerung/Nacht, mild | **A** | Echoortungsrufe sind Ultraschall – daher bewusst **kein** Fledermaus-Geräusch. Lichtwirkung auf die Sichtbarkeit des Igels ist nicht modelliert. |
| ME-057 | Menschliche Aktivität | *Homo sapiens* (indirekt) | Bewässerung eines Beets erhöht lokal Bodenfeuchte | Abenddämmerung, trocken | **A** | Kein animierter Mensch nötig. |
| ME-058 | Mensch (indirekt) | *Homo sapiens* | Frisches Wasser in einer flachen Schale | Abend, trocken | **A** | Wasser, niemals Milch (Laktoseunverträglichkeit). Füllen macht die Schale in derselben Nacht erneut nutzbar. |
| ME-059 | Menschliche Aktivität & Hühner | *Homo sapiens* & *Gallus gallus* | Ausgestreutes Körnerfutter sammelt Hühner; Reste bleiben liegen | Dämmerung | **A** | Startpunkt Kette D (lockt nachts Mäuse an). |
| ME-060 | Menschliche Aktivität | *Homo sapiens* (indirekt) | Gartentür fällt hörbar ins Schloss | Dämmerung/Nacht | **A** | Räumlicher Siedlungsreiz am Hausrand. |
| ME-061 | Menschliche Aktivität | *Homo sapiens* (indirekt) | Zufuhr organischen Materials auf Komposthaufen | Dämmerung | **A** | Fördert langfristig Wirbellosen-Mikrohabitat. |
| ME-062 | Menschliche Aktivität | *Homo sapiens* (indirekt) | Anheben eines Blumentopfs scheucht Asseln/Käfer auf | Dämmerung | **A** | Kurzzeitiges Nahrungsfenster. |
| ME-063 | Menschliche Aktivität & Hund | *Homo sapiens* & *Canis lupus familiaris* | Rufen/Pfiff vom Haus → Hund läuft zum Hauseingang | Dämmerung/Nacht | **A** | Senkt Gefahr im Garten zeitweise realistisch ohne Teleportation. |
| ME-064 | Menschliche Aktivität | *Homo sapiens* (indirekt) | Vorbeifahrendes Fahrrad erzeugt kurz Lichtkegel & Rollgeräusch | Dämmerung/Nacht | **A** | Nur am angrenzenden Weg/Straßenrand. |
| ME-065 | Menschliche Aktivität | *Homo sapiens* (indirekt) | Geöffnetes Gartentor schafft temporären Wanderkorridor | Dämmerung/Nacht | **A** | Vermittelt Bedeutung von Gartenvernetzung. |
| ME-066 | Erdkröte & Laufkäfer | *Bufo bufo* & *Carabus* sp. | Erdkröte versucht Käfer zu erbeuten; 4 mögliche Ausgänge | Dämmerung/Nacht, feucht | **A** | Keine Code-Duplikation mit `ME-038`. |
| ME-067 | Hauskatze, Steinmarder & Waldmaus | *Felis catus*, *Martes foina*, *Apodemus sylvaticus* | Zwei Prädatoren nehmen dieselbe Beute wahr; Ausweichen, Belauern, Fang oder Flucht | Nacht | **B** | Verdichtet (**C**); Ausgänge zufällig gewichtet, über gemeinsame Akteursreservierung. |
| ME-068 | Bombardierkäfer & Igel | *Brachinus crepitans* & *Erinaceus europaeus* | Abwehrsekret verschafft Käfer Fluchtfenster | Nacht, steinig-warm | **B** | Keine pauschale Vergiftung/Schädigung des Igels; Variante von `ME-017`. |
| ME-069 | Stieleiche & Waldmaus | *Quercus robur* & *Apodemus sylvaticus* | Fallende Eichel wird später von Maus geborgen | Herbst, Nacht | **A** | Zwei entkoppelte Micro Events über persistenten Weltzustand. |
| ME-070 | Fruchtfliegen / Fliegen | *Drosophila* sp. (u. a. Diptera) | Besiedeln beschädigtes/gealtertes Fallobst; fliegen bei Störung auf | Spätsommer/Herbst | **A** | Teil von **Kette A** (`ME-007` → Alterung → `ME-070`). |
| ME-071 | Waldkauz | *Strix aluco* | Nächtlicher Revierruf aus Baumbestand | Nacht, ganzjährig | **A** | `ambient_distant`; erzeugt keinen greifbaren Feind. |
| ME-072 | Rotfuchs | *Vulpes vulpes* | Entferntes Bellen im wilden Randgebiet | Nacht | **A** | `ambient_distant`; nur außerhalb des Vorstadtkerns. |
| ME-073 | Braunbrustigel | *Erinaceus europaeus* | Entferntes Schnauben eines Artgenossen in Hecke | Dämmerung/Nacht | **A** | `ambient_distant`. |
| ME-074 | Waldmaus / Hausmaus | *Apodemus* / *Mus* sp. | Leises Nagen an Totholz oder Fallobst | Nacht | **A** | Nur wenn reale Ressource/Totholz vorhanden. |
| ME-075 | Wirbellose / Kleintiere | *(gemischt)* | Rascheln in realen Laubstreuzonen | Dämmerung/Nacht | **A** | Nur an echten `leafZones`. |
| ME-076 | Erdkröte | *Bufo bufo* | Leiser Paarungs-/Kontaktlaut bei Feuchte | Spätsommer/Regen (im Spiel angepasst) | **B** | Hauptrufzeit real im Frühjahr (März–Mai); im Spätsommer-/Regen-Setting saisonal adaptiert (**C**). |
| ME-077 | Haushuhn | *Gallus gallus domesticus* | Gedämpftes Gackern im Hühnerstall | Nacht/Dämmerung | **A** | `npc_actual` am echten Hühnerstall; pausiert bei Story Event 001. |
| ME-078 | Haushund | *Canis lupus familiaris* | Entferntes Bellen aus Nachbargärten | Dämmerung/Nacht | **A** | `ambient_distant`; nur in Siedlungszonen. |
| ME-079 | Hauskatze | *Felis catus* | Entferntes Revier-Fauchen zweier Katzen | Nacht | **A** | `ambient_distant`; selten, nur in Siedlungszonen. |
| ME-080 | Singvögel (Amsel/Rotkehlchen) | *Turdus merula* / *Erithacus rubecula* | Einsetzender Morgengesang in der Morgendämmerung | Streng `DAWN` / `SUNRISE_WARNING` | **A** | Natürliches akustisches Signal für den nahenden Tagesanbruch. |
| ME-081 | Blindschleiche | *Anguis* sp. | Ruhiges Gleiten zum Versteck | Dämmerung, Nacht | **B** | Das Schnüffeln dient als Auslöser im Spiel. [Artporträt](https://www.stadtwildtiere.de/artportraet/blindschleiche) |
| ME-082 | Ringelnatter | *Natrix* sp. | Sonnenbad und Flucht ins Wasser | Dämmerung, Sonnenaufgang | **B** | Die hellen Nackenflecken sind bei vielen Ringelnattern erkennbar. [Naturkundemuseum inatura](https://rheindelta.org/wp-content/uploads/Merkblatt-Ringelnatter.pdf) |

---

## 5. Verifikation & Mobile-Performance-Richtwerte

- **Automatisierte Tests:** `npm run test:micro` (40 Tests) prüft deterministischen Seed, Prioritäten-Verdrängung durch Story Event 001, artspezifische Abwehr-Traits (`ME-016`, `ME-019`, `ME-020`, `ME-022`, `ME-024`), die Hunde-Begegnung mit eingerolltem Igel (`DogCurlEncounter`: Stich, Pfote, Desinteresse, Biss beim Öffnen; `ME-031` übernimmt den Hund nie), Pfützen nur bei Regen, max. 2 pro Nacht, Trinken gespeichert (`ME-050`), alle Pakete, Ereignisketten A, B (Regen-Flag), C (Lampe/Fledermaus), D, E (Herbstlaub) und F (Kompost), Ressourcen ohne Duplikat (Amsel/Dachs entnehmen genau einen echten Wurm), Wetter-/Tageszeit-/Saison-Sperren, gemeinsame Akteursreservierung (`ME-067` sperrt `ME-006`/`ME-029`), Rückgabe des Hundes an die reguläre KI inkl. Gefahrenübergabe (`ME-036`), Paket I (Gießen → 1 Bonus-Wurm & feuchtes Beet gespeichert, Eichel-Fall → spätere Maus an genau derselben Stelle, Igelfamilie, Nestbau mit gespeichertem Nestlaub), Paket J (Bombardierkäfer-Schuss mit Fluchtfenster und Knall, Laufkäfer wird abgewehrt, Marienkäfer blutet nur bei Berührung und nur in der Dämmerung, Schnurfüßer rollt sich ein, Ameisenstraße wird durch den Igel unterbrochen, Brutrettung nur nach echter Störung eines Steins, Mistkäfer & Totengräber mit Props), `ambient_distant`-Audio-Sicherheit, QA-Filter/Simulation/Historie einen **Stresstest** (jedes Event endet von selbst mit stehendem, rennendem und sofort fressendem Igel: kein Timeout, keine Doppel-Beute, keine hängenden Reservierungen) sowie einen **1.000-Tick-Mobile-Performance-Benchmark**.
- **Performance vorher/nachher (Node, gleiche Maschine, 1.000 Ticks à 50 ms):** 38 Events: 333 ms (Ø 0,33 ms/Tick); 55 Events: 264–269 ms (Ø 0,26–0,27 ms/Tick, drei Läufe). Kein messbarer Mehraufwand; die Unterschiede liegen im Rauschen. 61 Events: 0,45–0,73 ms/Tick, gemessen bei stark ausgelasteter Maschine (Load ≈ 9, parallele Builds); im direkten Vergleich im selben Prozess kosten `ME-031`/`ME-050` ≈ 0,02 ms/Tick, also im Rauschen. Grenze bleibt < 1,0 ms/Tick.
- **Neue Texturen:** Amsel und Sperling (je 2016×1408 px ≈ 11 MB GPU), Raupe (≈ 3 MB), Eidechse (≈ 3,6 MB), Fledermaus (≈ 1,5 MB) – zusammen ≈ 31 MB zusätzlich beim Start geladen. Für schwache Smartphones ein Kandidat für Nachladen bei Bedarf.
- **Keine Ressourcenlecks:** Alle transienten Sprites werden beim Event-Ende sofort zerstört; Fallobst ist auf maximal 3 Äpfel pro Apfelbaum begrenzt; Herbstlaub (`ME-051`) wird strikt als flüchtiger Partikeleffekt gerendert.
