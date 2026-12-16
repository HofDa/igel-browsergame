# IGEL – Reise in den Winterschlaf

Ein 2D-Pixel-Art-Exploration-, Survival- und Umweltbildungsspiel im Browser, in dem du einen jungen Europäischen Igel (*Erinaceus europaeus*) in seinen ersten Nächten nach dem Verlassen des Geburtsnests begleitest.

## Lokal starten

```bash
npm ci
npm run dev
```

Der Entwicklungsserver läuft unter [localhost:8080](http://localhost:8080).

`npm run build` erzeugt die spielbare Browserfassung in `dist/`. Mit `npm run preview` kannst du sie lokal öffnen.

## Welt gestalten

Im Entwicklungsserver öffnet **Welt gestalten** den [Karteneditor](http://localhost:8080/?scene=editor). Bei einer SSH-Verbindung kannst du die lokale Portweiterleitung für Port 8080 verwenden. Speichern und Vertonen sind auf lokale Verbindungen beschränkt.

1. Wähle in der Bibliothek ein Tier oder ein Objekt, dann klicke auf der Karte auf den gewünschten Standort. Ziehe das Objekt zum Verschieben. Ziehe eine freie Stelle zum Schwenken oder nutze den oberen Schieberegler für weite Strecken. Das Mausrad zoomt.
2. Unter **Auswahl** kannst du Größe, Blickrichtung und Reichweite ändern. Unten findest du alle platzierten Objekte, auch wenn sie hinter anderen liegen.
3. Schreibe pro Zeile einen kurzen deutschen Satz und wähle den Sprecher. **Mit Qwen vertonen** erzeugt die Audiodateien auf dem Entwicklungsrechner. Grün markierte Zeilen sind fertig. Nach Text- oder Sprecheränderungen erneut vertonen. Bis dahin zeigt das Spiel den Untertitel. Für einen schnellen Versuch gibt es bei leerem Dialog das Beispiel mit Toni und Pippa.
4. Wähle optional ein Mikroereignis und seinen Zeitpunkt. **Begegnung testen** versetzt den Igel in der Vorschau zum Objekt. Manche Ereignisse brauchen einen passenden Lebensraum oder freie Akteure. Der Editor meldet, wenn der Start scheitert.
5. Klicke nach dem Vertonen auf **Speichern** und öffne das Spiel neu. Beim ersten Betreten des Kreises pro Spielszene startet die Begegnung. Ein Klick auf den Untertitel überspringt die aktuelle Zeile.
6. Unter **Boden** malst du mit gedrückter Maustaste Gras, Blumenwiese, Waldboden, Erde, Schlamm, Kies, Sand, Flachwasser, Weg, Straße oder Pflaster. Der Schieberegler ändert die Pinselgröße. Die Pipette übernimmt einen Boden von der Karte. Der Radierer legt den ursprünglichen Untergrund wieder frei. Flachwasser verlangsamt den Igel im Spiel.
7. Unter **Barrieren** ziehst du einen Holzzaun, eine Stein- oder Betonmauer, eine Hecke, ein Tor oder eine Kletterstufe vom Anfang bis zum Ende. Barrieren laufen waagrecht oder senkrecht und sind 16 bis 2048 px lang. Zäune, Mauern und Hecken sperren den Weg. **Entfernen** löscht eine selbst gesetzte Barriere per Klick.

In beiden Modi verschiebt die rechte Maustaste die Karte. Esc beendet den Modus, und **↶ Zurück** nimmt auch Malstriche und Barrieren zurück.

### Labyrinthe und Kletterrouten

- **Form:** **Linie** setzt ein Stück, **Rechteck** einen geschlossenen Rahmen aus vier Stücken. **Labyrinth** füllt die aufgezogene Fläche mit einem lösbaren Irrgarten mit Eingang links und Ausgang rechts. Jedes neue Ziehen ergibt ein anderes Labyrinth. **Gangbreite** stellt 40 bis 96 px ein. Erlaubt sind 3 × 3 bis 30 × 30 Gänge. Tore gibt es nur als Linie.
- **Raster** (8, 16 oder 32 px) lässt Anfang und Ende einrasten, damit Wände sauber aneinanderstoßen. Punkte um den Zeiger zeigen das Raster.
- **Höhe und Oberfläche** gibt es für Kletterstufe und Steinmauer. Höhe 2 bis 40 cm, Oberfläche rau, moosig oder glatt. Der junge Igel läuft bis 5 cm einfach drüber und steigt bis 10 cm selbst hinauf. Bis 15 cm klettert er mit [F], wenn die Oberfläche genug Halt gibt. Was darüber liegt, ist zu hoch. Das Feld unter den Reglern und die Beschriftung auf der Karte zeigen das Ergebnis, zum Beispiel „✗ zu glatt“. So entstehen Kletterrouten mit falschen Fährten: eine glatte 13-cm-Stufe sperrt, die raue daneben führt weiter.
- Ein kurzer Klick auf eine vorhandene Barriere gleicher Art übernimmt die Einstellungen aus dem Feld (Merker, Höhe, Oberfläche).

### Geschichte, Rätsel und Tore

- **Ablauf:** Eine Begegnung startet beim Betreten des Kreises oder mit der Aktionstaste [F]. Ohne **Wiederholbar** läuft sie pro Spielstand nur einmal.
- **Merker** sind kurze Namen wie `eulentor`. **Nur wenn** und **Nicht wenn** steuern, wann eine Begegnung verfügbar ist. **Setzt** vergibt einen Merker am Ende.
- **Antworten:** Bis zu vier Antworten mit eigenen Zeilen. Der Spieler wählt per Klick oder mit den Tasten 1 bis 4. **Nochmal fragen** lässt die Begegnung offen, zum Beispiel bei einer falschen Rätselantwort. Eine Antwort kann einen Merker setzen.
- **Tor und Hecke:** Unter **Barrieren** sperrt die Hecke den Weg, etwa für Labyrinthe. Ein **Tor** bleibt zu, bis sein Merker gesetzt ist, und schwingt dann auf. Ein kurzer Klick auf ein Tor übernimmt den eingetragenen Merker.
- **Beispiel · Eulenrätsel** baut ein fertiges Rätsel. Setze dazu ein Tor mit dem Merker `eulentor`.

Merker und erledigte Begegnungen werden im Spielstand gespeichert. **Begegnung testen** setzt Merker nur für die Vorschau.

### Teiche und Schwimmaufgaben

Unter **Teiche** ziehst du einen Teich als Rechteck auf. Ein Klick in den Teich wählt ihn aus. Ohne Ausstieg kommt der Igel nicht hinein.

- **Flachufer** und **Holzrampe** dienen als Ein- und Ausstieg. Am Ufer entlang ziehen oder einmal klicken.
- **Steilkante:** Der Igel plumpst hinein, kommt hier aber nicht mehr heraus.
- **Schlammufer:** sieht aus wie ein Ausstieg, ist aber zu rutschig. Gut als falsche Fährte.
- **Ziel-Ausstieg** markiert ein Flachufer oder eine Rampe. Dort hinauszuklettern löst die Aufgabe und setzt den **Ziel setzt Merker**, der zum Beispiel ein Tor öffnet.
- **Atemzeit** (0 = unbegrenzt): Ist der Atem verbraucht, landet der Igel wieder dort, wo er hineingeschwommen ist. **Atem-Käfer** auf Seerosen geben 5 Sekunden Atem und 3 g.
- **Strömung** treibt den Igel in eine Richtung. Nah am Ufer ist sie schwächer.

Teiche entfernen keine vorhandene Kulisse. Wähle deshalb eine freie Fläche.

### Tiere, Stimmungen, Sammelstücke und Schilder

- **Bibliothek:** Die Knöpfe **Tiere**, **Spiel**, **Pflanzen** und **Dinge** filtern die Auswahl. Die Suche gilt innerhalb der gewählten Gruppe.
- **Neue Sprecher:** Minka (Katze), Mats (Steinmarder), Berta (Henne), Fritzi (Spatz), Lotte (Schnecke) und Flora (Fledermaus). Sie sprechen wie die übrigen Tiere über Qwen mit Tiereffekt. Käfer, Eidechse, Spinne und andere kleine Tiere lassen sich als stumme Kulisse platzieren.
- **Stimmung:** Jede Dialogzeile hat eine Stimmung: ruhig, neugierig, aufgeregt, ängstlich, müde oder herzlich. Sie färbt die Stimme beim Vertonen. Im Spiel zeigt der Untertitel ein Bild des Sprechers und ein Zeichen für die Stimmung. Über dem Tier erscheint dasselbe Zeichen. Ein Wechsel der Stimmung verlangt ein erneutes Vertonen. Qwen muss dafür nicht neu sprechen, nur der Tiereffekt wird neu berechnet.
- **Sammelstücke** unter **Spiel**: Eichel, Haselnuss, Eichelhäherfeder, Schneckenhaus, Hagebutte, Glasmurmel, Kastanie, Walnuss, Bucheckern, kleiner Pilz und Käferpanzer. Der Igel hebt sie auf, wenn er darüberläuft. Stücke mit demselben Merker bilden eine Sammelaufgabe. Das letzte gefundene Stück setzt den Merker, der zum Beispiel ein Tor öffnet oder eine Begegnung freischaltet. Mit **Erscheint nur wenn** tauchen Stücke erst auf, wenn ein Tier darum gebeten hat. Gefundene Stücke bleiben im Spielstand gespeichert.
- **Neu im Herbstpaket:** Mo, der Maulwurf, spricht brummelig und schaut in der Animation aus seinem Hügel. Unter **Tiere** stehen außerdem Eichhörnchen, Feuersalamander, Grasfrosch, weiße Henne, Küken und alle Vogelarten des Tals als stumme Kulisse. Das Spiel lädt diese Bilder nur, wenn die Karte sie verwendet.
- **Herbstkulissen:** Laubhaufen, hohler Baumstamm, Insektenhotel, Reisighaufen, moosiger Baumstumpf, Fliegenpilze, Steinpilze, Hallimasch, Adlerfarn, Herbstzeitlose, Maulwurfshügel, Fallobst, Brennnesseln, Trittsteine, Seerosenblätter, Holzsteg, Vogeltränke, Kastanienpfanne, Weinfass, Fässerstapel, Laubrechen, Gießkanne, Vogelhäuschen, Laterne, Holzkiste und Rampenbrett. Schwere Stücke wie Kiste, Fass und Insektenhotel sind beim Setzen schon **Fest**. Zum Nachzeichnen: `uv run --with pillow --with numpy python tools/art/make_autumn_props.py`.
- **Aufschrift:** Anschlagbrett, Rätselstein, Wegweiser und andere Kulissen können einen Text tragen. Der Igel liest ihn mit [F]. Danach folgen eventuelle Dialogzeilen. So lassen sich Hinweise für Rätsel verteilen.
- **Fest:** Eine Kulisse mit diesem Häkchen versperrt den Weg. Der rote Streifen in der Auswahl zeigt die feste Grundfläche.

### Beispielkapitel · Unter der großen Linde

`public/created/world.json` enthält ein fertiges Kapitel auf der Lindenwiese. Das Spiel öffnet die Wiese ab der zweiten Nacht. Im Editor ist es sofort zu sehen: Karte zur großen Linde schwenken (etwa x 4300 bis 5900).

1. Das **Anschlagbrett** am Weg verweist auf Minka.
2. **Minka** wünscht sich drei Eicheln. Erst danach liegen sie aus.
3. **Fritzi** bewacht das Heckenlabyrinth mit einem Rätsel. Die richtige Antwort öffnet das Tor. Die Eichel liegt im entferntesten Gang.
4. Die **Steinterrasse** hat drei Stufen: glatt, zu hoch und rau. Der **Rätselstein** daneben verrät, welche trägt.
5. Die dritte Eichel liegt in einer Heckentasche hinter dem **Lindenteich**. Hinein geht es über das Flachufer, hinaus über die Rampe. Das Schlammufer ist eine falsche Fährte.
6. Mit allen drei Eicheln öffnet Minka das Tor zu **Lotte**. Lotte setzt den Merker `kapitel-linde`.

Alle Zeilen sind vertont. Das Kapitel lässt sich im Editor frei umbauen.

Die zusätzlichen Objekte sind Kulissen mit optionalen Begegnungen. Sie haben keine Kollision, außer sie sind als **Fest** markiert. Sonst wirken sich nur Barrieren, Teiche und Flachwasser auf die Bewegung aus. Die Lebensräume der fest eingebauten Welt bleiben unverändert. Der Editor verwendet keinen Spielstand. Die Karte und die fertigen Stimmen liegen unter `public/created/` und werden beim Build mitgeliefert. Zum Vertonen benötigt der Rechner [Qwen und die beiden Piper-Referenzstimmen](tools/voice-audition.md). Für die Wiedergabe reicht der Browser.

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

## Die Lindenwiese

In der zweiten Nacht führt der Weg vom Feldrain über eine nasse, blühende Wiese ins Moos. Auf einem Hügel steht eine riesige alte Linde. Zwischen ihren Wurzeln kannst du rasten. Drei Bäche fließen zum Fluss hinunter. Über den ersten führt ein Brettersteg, über den Quellbach führen Trittsteine, und durch den dritten watest du. Der Fluss am unteren Rand ist zu tief für dich.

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
