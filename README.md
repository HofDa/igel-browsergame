# IGEL – Reise in den Winterschlaf

Ein 2D-Pixel-Art-Exploration-, Survival- und Umweltbildungsspiel im Browser, in dem du einen jungen Europäischen Igel (*Erinaceus europaeus*) in seinen ersten Nächten nach dem Verlassen des Geburtsnests begleitest.

## Lokal starten

```bash
npm ci
npm run dev
```

Der Entwicklungsserver läuft unter [localhost:8080](http://localhost:8080).

`npm run build` erzeugt die spielbare Browserfassung in `dist/`. Mit `npm run preview` kannst du sie lokal öffnen.

## Vom Geburtsnest bis zum Frühling

Folge dem Pfeil durch die Gärten. Friss unterwegs und schlafe nacheinander im Totholz, unter der Hütte, im Igelhaus und in der Wurzelhöhle. Warte an der Straße auf eine Lücke und nutze die Mittelinsel. Im Wintergarten trägst du mindestens drei Laubbüschel einzeln zum Nest. Das Spielziel sind 600 g. Ohne Moos brauchst du zum Überwintern mindestens 480 g. Bei zu wenig Gewicht kannst du ab der Wurzelhöhle erneut auf Futtersuche gehen.

Goldene Ausrufezeichen markieren fünf optionale Geschichten. Klopfe Rosis Muster nach, hilf Pippa über den Waal, schleiche an Bruno vorbei, lösche die Lampen für Leni und sortiere mit Toni die Spuren im Laub. Für jede gelöste Aufgabe gibt es einen Käfer oder Moos. Jedes Stück Moos senkt im Spiel den Gewichtsverlust und das Mindestgewicht um 10 g. Nach „Später“ kannst du die Begegnung erneut starten, wenn du dich ein Stück entfernst und zurückkommst.

Der Spielstand bleibt lokal im Browser. Über „Weiter“ setzt du die Reise fort. Nach dem Winter kannst du die Bilanz öffnen oder neu anfangen.

Die Raute auf der Gewichtsleiste zeigt das aktuelle Mindestgewicht für den Winter. Beim Nestbau siehst du die bereits abgelegten Blätter. Ein blinkendes Blatt trägst du gerade zum Nest. Die Nachtbilanz zeigt deine Mahlzeiten und die Gewichtsänderung seit dem Aufwachen.

## Erzählung

Im Hauptmenü und in der Pause kannst du zwischen **Text**, **Sprache** und **Sprache + Text** wählen. Bei eingeschalteter Sprachausgabe kannst du unter **Stimme** zwischen **Thorsten** und **Kerstin** wechseln. Mit **Hörprobe** hörst du jeweils dieselbe kurze Szene mit Rosi. Das Spiel startet mit Text und merkt sich beide Einstellungen in diesem Browser.

Die gewählte Stimme erzählt aus Sicht des Igels. Rosi, Pippa, Leni und Toni behalten ihre eigenen Stimmen. Bedienhinweise, Warnungen und Sachinformationen bleiben lesbar. In den Natur-Notizen unter „Meine Reise“ kannst du die Kapitel erneut anhören.

Im Textmodus lädt das Spiel keine Sprachaufnahmen. Bei ausgeschaltetem Ton oder fehlenden Aufnahmen erscheint der Erzähltext. Jede Szene kommt als fertige MP3-Datei vom Spielserver, einschließlich der Rollenwechsel.

### Stimmen

Die Aufnahmen wurden lokal mit [Piper](https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE) synthetisiert. Die Modelle werden zum Spielen nicht benötigt.

| Rolle | Piper-Modell | Sprachdaten |
| --- | --- | --- |
| Thorsten | `de_DE-thorsten-high` | [Thorsten-Voice](https://www.thorsten-voice.de/) |
| Kerstin | `de_DE-kerstin-medium` | [OHF Voice](https://github.com/OHF-Voice/voice-datasets) |
| Rosi | `de_DE-eva_k-x_low` | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/eva_k/x_low/MODEL_CARD) |
| Pippa | `de_DE-kerstin-low`, höhere Tonlage | [Kerstin](https://github.com/rhasspy/dataset-voice-kerstin) |
| Leni | `de_DE-ramona-low` | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/ramona/low/MODEL_CARD) |
| Toni | `de_DE-karlsson-low` | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/karlsson/low/MODEL_CARD) |

[M-AILABS Speech Dataset](https://github.com/i-celeste-aurora/m-ailabs-dataset), Copyright © 2017–2019 by the original creators @ M-AILABS.

### Sprachdateien für geänderte Dialoge erzeugen

Für neue Aufnahmen brauchst du FFmpeg, eine Python-Umgebung mit `piper-tts==1.9.1` und die sechs oben genannten Modelle. Lege je Modell die Dateien `.onnx` und `.onnx.json` unter ihrem ursprünglichen Namen im selben Ordner ab. Ordne neue wörtliche Rede in `tools/narration.mjs` der passenden Rolle zu.

```bash
node tools/narration.mjs | python tools/record-narration.py /pfad/zu/den/modellen
node tools/narration.mjs --check
```

Die Dateinamen in `public/voice/de/` und `public/voice/de/kerstin/` hängen vom Wortlaut ab. Der Generator überspringt vorhandene Dateien. Bei geänderter Besetzung müssen beide betroffenen Aufnahmen neu erzeugt werden. Die Prüfung meldet fehlende und veraltete Dateien.

## Spurenbuch und Hühnerstall

In den Notizen kannst du deinem Igel einen Namen geben. Folge den kleinen Pfotenabdrücken und schnüffle dort, wo die Spur endet. Die fünf Erinnerungen findest du später im Spurenbuch. Auf zwei kurze Schnaufer hinter einem Zaun kannst du mit der Nase antworten.

Wenn du im Vorstadtgarten den Hinweis auf den Hühnerstall siehst, schnüffle. Ein kleines Bild zeigt sieben Sekunden lang, was gerade am Hof passiert. Du kannst weiterlaufen und mit einem erneuten Schnüffeln länger zuschauen. Verliert der Steinmarder das Ei, kannst du es am Boden aufspüren.

## Der Seerosenteich

Im Vorgarten führt der Weg durch einen Teich. Schwimme vom sandigen Einstieg zur anderen Seite und suche ein niedriges Ufer. An den hohen Steinen kannst du mit der Aktionstaste prüfen, ob du Halt findest. Am flachen Ufer genügt es, weiter Richtung Land zu schwimmen. Du hast 25 Sekunden pro Versuch. Wenn die Zeit abläuft, kannst du direkt vom Ausgangsufer neu starten.

## Boss I · Der rote Mäher

Im dritten Garten zeigt der rote Streifen die nächste Mähspur. Warte, bis der Mäher vorbeigefahren ist, und erreiche die drei grünen Kreise der Reihe nach. Der Mäher wird mit jeder Spur schneller. Einrollen hilft hier nicht. Bei einem Treffer startest du an der letzten Zuflucht. Vom dritten Kreis aus bleiben 4,5 Sekunden für den Sprint durch das Igeltor. Läuft die Zeit ab, wiederholst du nur die letzte Spur.

## Dorfstraße und Waldrand

Laufe bei freier Spur zügig zur Mittelinsel. Halte dort an und warte auf eine zweite Lücke in der Gegenrichtung. Ein Treffer auf der zweiten Spur setzt dich auf die Insel zurück.

- **Uhu** – Bewege den Stick nur ein wenig oder halte im Wald die Nase gedrückt. Auf der Tastatur hältst du die Umschalttaste. Bleib beim Lauschen und an beiden Lichtungen stehen. Wenn der Uhu anfliegt, verlasse den Kreis.
- **Dachs** – Warte, bis die rote Spur erscheint, und weiche seitlich aus. Beim zweiten Anlauf bleibt weniger Zeit. Geschaffte Begegnungen bleiben im Spielstand erhalten.

## Steuerung

Auf dem Handy spielst du hochkant oder quer. Ziehe links zum Laufen, halte rechts die Nase zum Schnüffeln und tippe auf die leuchtende Aktionstaste. Mit der Igelkugel schützt du dich vor dem Fuchs. Die Pause enthält eine kurze Anleitung.

### Tastatur

| Taste | Aktion |
| --- | --- |
| `W A S D` / `Pfeiltasten` | In 8 Richtungen bewegen |
| `Umschalt` | Schleichen |
| `E` / `Leertaste` | Schnüffeln (hebt Nahrung & Verstecke in der Nähe hervor) |
| `F` | Interagieren (Nahrung fressen, Unterschlupf untersuchen & schlafen) |
| `C` | Einrollen |
| `N` | Natur-Notizen öffnen/schließen (pausiert die Spieluhr) |
| `Esc` / `P` | Pausenmenü öffnen/schließen (pausiert die Spieluhr) |
| `F3` / `^` | Debugmodus ein-/ausschalten |
