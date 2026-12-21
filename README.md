# IGEL & STONEY – Der große Südtirol-Beutezug (Jahr 2) · & Reise in den Winterschlaf (Jahr 1)

Ein 2D-Pixel-Art-Open-World-Abenteuer in Südtirol:

- **Jahr 2 (Hauptspiel · „IGEL & STONEY – Der große Südtirol-Beutezug“):** Dein Igel hat seinen ersten Winter überlebt – doch in **Sexten an den Drei Zinnen** sind alle Laubhaufen als Glamping-Decks oder überteuerte Zweitwohnsitze besetzt. Gemeinsam mit seinem besten Freund **Stoney** (einem tiefenentspannten, herrlich streng riechenden Steinmarder mit Schwäche für warme Automotoren und fremde Marder-Duftmarken an Zündkabeln) zieht ihr von **Osten nach Westen** durch ganz Südtirol (**Sexten → Pustertal → Eisacktal/Säben → Kalterer See → Meran/Tappeinerweg → Vinschgau** plus geheimes Bonusgebiet am **Reschensee**), räumt 6 Hauptcoups samt Heist-Only **Hof-Alarm (★1–★5)** ab, tauscht Glitzerkram bei Stefan Rabe & Elon Maus und richtet euch im mietfreien Vinschgau eure **Villa Sonnenschein** ein. Steuerung: `WASD`/Stick, `[F]`/`Aktion`, `[C]`/`Einrollen` (+ **Kugel-Schub**), **`[Q]`/`Stoney-Taste`**, **`[M]`/`Minimap`**. Siehe [docs/vinschgau-beutezug-plan.md](docs/vinschgau-beutezug-plan.md).
- **Jahr 1 („Jahr 1: Klassisch“ / `?mode=classic`):** Die ursprüngliche Natur- und Überlebensreise (*IGEL – Reise in den Winterschlaf*) bleibt direkt über das Hauptmenü vollständig spielbar.

## Der erste Coup in Sexten

- **Stoney schicken** · Ein Tipp auf die grüne Taste oder `Q` schickt Stoney zum markierten Ziel. Mit **•••** oder `T` hältst du das Spiel an und wählst einen Auftrag aus der Nähe. **Spur zeigen** markiert zwölf Sekunden lang den Weg zum Ziel.
- **Schnell raus** · Knacke beide Kisten kurz hintereinander. Mit Kombobonus reicht die Beute für die Flucht. Im Versteck sicherst du sie mit der goldenen Taste.
- **Leise raus** · Lass Stoney vor dem ersten Alarm das Bewegungsmelder-Kabel kappen. Hol die Beute und bring sie unentdeckt ins Versteck. Ein lautloser Coup ohne Festnahme bringt 12 ★ extra.
- **Am Handy** · Unter **Pause → Touch-Steuerung** kannst du Seite, Größe und festen oder beweglichen Stick einstellen. Vibration gibt es auf unterstützten Geräten. Beim Drehen während einer Geste pausiert das Spiel.

## Zwei Spuren im Hauptcoup

In Sexten lädt dich Kuno zum Waldkegeln ein, im Pustertal fordert dich Gitti die Fuchs-Wirtin zum Moos-Snooker heraus. Spiel das jeweilige Duell zu Ende, auch wenn du zurückliegst. Stoney bekommt den Wartungscode für die jeweilige Kasse. Warst du bis zum Einsammeln der Beute unentdeckt, bleibt der automatische Alarm aus. Die Wachen bleiben auf ihrem Posten.

Mit **Später** geht der Coup direkt weiter. Auf der Südtirol-Karte kannst du die Duelle unter **Hauptcoups** nachholen und die gefundenen Belege nachlesen. Beide Belege verändern die Begegnung in Meran und den Ausgang in Glurns.

## Duelle mit Kuno und Gitti

Wähle vor dem ersten Wurf oder Stoß **Gegen Kuno** oder **Gegen Gitti**. Beim Waldkegeln spielt jeder eine eigene Raute pro Runde. Beim Moos-Snooker wechselt ihr nach jedem Stoß, außer wenn du Rot versenkst und noch die Bonusfarbe spielen darfst. Ein Sieg bringt 10 ★. Deine Solo-Bestwerte bleiben getrennt.

## Waldkegeln

In Jahr 2 findest du die Kegelbahn oberhalb des Verstecks in Sexten oder über **Pause → Waldkegeln**. Wische zu den Zapfen oder tippe zum Zielen auf die Bahn, stell den Schwung ein und drücke **Rollen**. Mit den Pfeiltasten und der Leertaste geht es auch. Der Igel rollt sich ein und kegelt selbst.

Drei Runden, je zwei Würfe und neun Tannenzapfen in einer Raute. Räumst du alle auf einmal ab, geht es sofort zur nächsten Runde. Ab neun Holz insgesamt gibt es beim ersten Erfolg 20 ★ und danach 5 ★. Der Bestwert liegt bei 27 Holz.

## Moos-Snooker

In Jahr 2 steht der Moostisch links oberhalb des Verstecks in Sexten. Du erreichst ihn auch über **Pause → Moos-Snooker**. Tippe eine Kugelassel an, stell die Stärke ein und drücke **Stoßen**. Alternativ ziehst du auf dem Tisch zurück und lässt los. Am Rechner kannst du mit ← und → zielen, mit Umschalt feiner nachjustieren und mit der Leertaste stoßen.

Versenke zuerst Rot. Nach jedem erfolgreichen roten Stoß darfst du eine Farbe spielen, die danach zurückkehrt. Räume zum Schluss Gelb, Blau und Violett ab. Die erste abgeschlossene Runde bringt 20 ★, jede weitere 5 ★. Dein Bestwert bleibt gespeichert.

## Lokal starten

```bash
npm ci
npm run dev
```

Der Entwicklungsserver läuft unter [localhost:8080](http://localhost:8080).

`npm run build` erzeugt die spielbare Browserfassung in `dist/`. Mit `npm run preview` kannst du sie lokal öffnen.

Das Spiel lädt seine Bilder nicht aus `assets/art`, sondern in gepackter Form aus `assets/packed`. Beide Befehle packen geänderte Bilder von selbst neu, einzeln geht es mit `npm run pack:art`. Committe beide Ordner zusammen. Was du bei neuen Inhalten beachten solltest, damit das Spiel auf Handys flüssig bleibt, steht in [docs/phones.md](docs/phones.md).

## Welt gestalten

Im Entwicklungsserver öffnet **Welt gestalten** den [Karteneditor](http://localhost:8080/?scene=editor). Bei einer SSH-Verbindung kannst du die lokale Portweiterleitung für Port 8080 verwenden. Speichern und Vertonen sind auf lokale Verbindungen beschränkt.

1. Wähle in der Bibliothek ein Tier oder ein Objekt, dann klicke auf der Karte auf den gewünschten Standort. Ziehe das Objekt zum Verschieben. Ziehe eine freie Stelle zum Schwenken oder nutze den oberen Schieberegler für weite Strecken. Das Mausrad zoomt.
2. Unter **Auswahl** kannst du Größe, Blickrichtung und Reichweite ändern. Unten findest du alle platzierten Objekte, auch wenn sie hinter anderen liegen.
3. Schreibe pro Zeile einen kurzen deutschen Satz und wähle den Sprecher. **Mit Qwen vertonen** erzeugt die Audiodateien auf dem Entwicklungsrechner. Grün markierte Zeilen sind fertig. Nach Text- oder Sprecheränderungen erneut vertonen. Bis dahin zeigt das Spiel den Untertitel. Für einen schnellen Versuch gibt es bei leerem Dialog das Beispiel mit Igel Pop und Elon Maus.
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
- **Sprecher:** Katzy Perry (Katze), Marder Moroder (Steinmarder), Hennifer Lopez (Henne), Käpt’n Jack Spatz (Spatz), Dalai Lahm (Schnecke), Fledi Mercury (Fledermaus), Buddel Spencer (Maulwurf), Bill Murmel (Alpenmurmeltier), Stefan Rabe (Kolkrabe), Grab Pitt (Totengräber), Salamandra Bullock (Feuersalamander), Echsl Rose (Mauereidechse), Reinhold Eichhörner (Eichhörnchen) und Jannik Spinner (Kreuzspinne). Sie sprechen wie die übrigen Tiere über Qwen mit Tiereffekt. Weitere kleine Tiere lassen sich als stumme Kulisse platzieren.
- **Stimmung:** Jede Dialogzeile hat eine Stimmung: ruhig, neugierig, aufgeregt, ängstlich, müde oder herzlich. Sie färbt die Stimme beim Vertonen. Im Spiel zeigt der Untertitel ein Bild des Sprechers und ein Zeichen für die Stimmung. Über dem Tier erscheint dasselbe Zeichen. Ein Wechsel der Stimmung verlangt ein erneutes Vertonen. Qwen muss dafür nicht neu sprechen, nur der Tiereffekt wird neu berechnet.
- **Sammelstücke** unter **Spiel**: Eichel, Haselnuss, Eichelhäherfeder, Schneckenhaus, Hagebutte, Glasmurmel, Kastanie, Walnuss, Bucheckern, kleiner Pilz und Käferpanzer. Der Igel hebt sie auf, wenn er darüberläuft. Stücke mit demselben Merker bilden eine Sammelaufgabe. Das letzte gefundene Stück setzt den Merker, der zum Beispiel ein Tor öffnet oder eine Begegnung freischaltet. Mit **Erscheint nur wenn** tauchen Stücke erst auf, wenn ein Tier darum gebeten hat. Gefundene Stücke bleiben im Spielstand gespeichert.
- **Neu im Herbstpaket:** Buddel Spencer, der Maulwurf, spricht brummelig und schaut in der Animation aus seinem Hügel; Bill Murmel, das Alpenmurmeltier, richtet sich auf der Alm auf und pfeift. Unter **Tiere** stehen außerdem Eichhörnchen, Grasfrosch, weiße Henne, Küken und alle Vogelarten des Tals als Kulisse. Das Spiel lädt diese Bilder nur, wenn die Karte sie verwendet.
- **Herbstkulissen:** Laubhaufen, hohler Baumstamm, Insektenhotel, Reisighaufen, moosiger Baumstumpf, Fliegenpilze, Steinpilze, Hallimasch, Adlerfarn, Herbstzeitlose, Maulwurfshügel, Fallobst, Brennnesseln, Trittsteine, Seerosenblätter, Holzsteg, Vogeltränke, Kastanienpfanne, Weinfass, Fässerstapel, Laubrechen, Gießkanne, Vogelhäuschen, Laterne, Holzkiste und Rampenbrett. Schwere Stücke wie Kiste, Fass und Insektenhotel sind beim Setzen schon **Fest**. Zum Nachzeichnen: `uv run --with pillow --with numpy python tools/art/make_autumn_props.py`.
- **Aufschrift:** Anschlagbrett, Rätselstein, Wegweiser und andere Kulissen können einen Text tragen. Der Igel liest ihn mit [F]. Danach folgen eventuelle Dialogzeilen. So lassen sich Hinweise für Rätsel verteilen.
- **Fest:** Eine Kulisse mit diesem Häkchen versperrt den Weg. Der rote Streifen in der Auswahl zeigt die feste Grundfläche.

### Beispielkapitel · Unter der großen Linde

`public/created/world.json` enthält ein fertiges Kapitel auf der Lindenwiese. Das Spiel öffnet die Wiese ab der zweiten Nacht. Im Editor ist es sofort zu sehen: Karte zur großen Linde schwenken (etwa x 4300 bis 5900).

1. Das **Anschlagbrett** am Weg verweist auf Katzy Perry.
2. **Katzy Perry** wünscht sich drei Eicheln. Erst danach liegen sie aus.
3. **Käpt’n Jack Spatz** bewacht das Heckenlabyrinth mit einem Rätsel. Die richtige Antwort öffnet das Tor. Die Eichel liegt im entferntesten Gang.
4. Die **Steinterrasse** hat drei Stufen: glatt, zu hoch und rau. Der **Rätselstein** daneben verrät, welche trägt.
5. Die dritte Eichel liegt in einer Heckentasche hinter dem **Lindenteich**. Hinein geht es über das Flachufer, hinaus über die Rampe. Das Schlammufer ist eine falsche Fährte.
6. Mit allen drei Eicheln öffnet Katzy Perry das Tor zu **Dalai Lahm**. Dalai Lahm setzt den Merker `kapitel-linde`.

Alle Zeilen sind vertont. Das Kapitel lässt sich im Editor frei umbauen.

Die zusätzlichen Objekte sind Kulissen mit optionalen Begegnungen. Sie haben keine Kollision, außer sie sind als **Fest** markiert. Sonst wirken sich nur Barrieren, Teiche und Flachwasser auf die Bewegung aus. Die Lebensräume der fest eingebauten Welt bleiben unverändert. Der Editor verwendet keinen Spielstand. Die Karte und die fertigen Stimmen liegen unter `public/created/` und werden beim Build mitgeliefert. Zum Vertonen benötigt der Rechner [Qwen und die beiden Piper-Referenzstimmen](tools/voice-audition.md). Für die Wiedergabe reicht der Browser.

## Vom Geburtsnest bis zum Frühling

Folge dem Pfeil durch die Gärten. Friss unterwegs und schlafe nacheinander im Totholz, unter der Hütte, im Igelhaus und in der Wurzelhöhle. Warte an der Straße auf eine Lücke und nutze die Mittelinsel. Im Wintergarten trägst du mindestens drei Laubbüschel einzeln zum Nest. Das Spielziel sind 600 g. Ohne Moos brauchst du zum Überwintern mindestens 480 g. Bei zu wenig Gewicht kannst du ab der Wurzelhöhle erneut auf Futtersuche gehen.

Mama hat gesagt: „Such dir ein Nest, bevor der Winter kommt.“ Dein Igel hat noch nie einen Winter gesehen und hält ihn für jemanden. Darum fragt er unterwegs jedes Tier: „Hast du den Winter gesehen?“ Rosi Haselhoff, Buddel Spencer, Katzy Perry, Käpt’n Jack Spatz, Dalai Lahm, Elon Maus, Fledi Mercury, Salamandra Bullock, Hasi Hilton & Bad Bunny, Kläff Bezos, Hennifer Lopez, Jannik Spinner, Falter White, Herbert Krötemeyer, Adi Dax, Igel Pop, Reinhold Eichhörner, Bill Murmel, Stefan Rabe, Grab Pitt, die Kuhdashians (Kim Kuhdashian & Milka Kunis) und Echsl Rose antworten. Jede Antwort ist eine echte Art, durch den Winter zu kommen. In den Notizen sammelt die Seite „Was ich über den Winter weiß“ alle Antworten. Am Hühnerstall hält der Igel den Fuchs für den Winter, bis Kläff Bezos ihn aufklärt. Am fertigen Nest fällt die erste Schneeflocke auf seine Nase.

Die sieben Kapitel heißen „Das leere Nest“, „Alle wissen Bescheid“, „Ein roter Schatten“, „Zwei Ahnungslose“, „Noch nicht“, „Bergab ist auch eine Richtung“ und „Das war’s schon?“. Die vierte Nacht endet bei Igel Pop unter den Kastanien; Lärchenhohlweg, Almwiese und Windwurf liegen in der fünften Nacht, Kuhweide, Weinleite und Tappeinerweg in der sechsten, der Aufstieg über Säben zum Laubhaufen in der siebten.

Goldene Ausrufezeichen markieren fünf optionale Geschichten. Bring mit Rosi Haselhoff deinen Puls herunter, führe Elon Maus über den Waal, schleiche an Kläff Bezos vorbei, lösche die Laterne für Falter White und sortiere mit Igel Pop die Spuren im Laub. Für jede gelöste Aufgabe gibt es einen Käfer oder Moos. Jedes Stück Moos senkt im Spiel den Gewichtsverlust und das Mindestgewicht um 10 g. Nach „Später“ kannst du die Begegnung erneut starten, wenn du dich ein Stück entfernst und zurückkommst.

Der Spielstand bleibt lokal im Browser. Über „Weiter“ setzt du die Reise fort. Nach dem Winter kannst du die Bilanz öffnen oder neu anfangen.

Die Raute auf der Gewichtsleiste zeigt das aktuelle Mindestgewicht für den Winter. Beim Nestbau siehst du die bereits abgelegten Blätter. Ein blinkendes Blatt trägst du gerade zum Nest. Die Nachtbilanz zeigt deine Mahlzeiten und die Gewichtsänderung seit dem Aufwachen.

## Erzählung

Im Hauptmenü und in der Pause kannst du zwischen **Text**, **Sprache** und **Sprache + Text** wählen. Bei eingeschalteter Sprachausgabe kannst du unter **Stimme** zwischen **Thorsten** und **Kerstin** wechseln. Mit **Hörprobe** hörst du jeweils dieselbe kurze Szene mit Rosi. Das Spiel startet mit Sprache + Text und merkt sich beide Einstellungen in diesem Browser.

Die gewählte Stimme erzählt aus Sicht des Igels. Rosi Haselhoff, Elon Maus, Falter White, Igel Pop und die Tiere, die vom Winter erzählen, behalten ihre eigenen Stimmen. Bedienhinweise, Warnungen und Sachinformationen bleiben lesbar. In den Natur-Notizen unter „Meine Reise“ kannst du die Kapitel erneut anhören.

Im Textmodus lädt das Spiel keine Sprachaufnahmen. Bei ausgeschaltetem Ton oder fehlenden Aufnahmen erscheint der Erzähltext. Karten, Notizen und Gedanken kommen als eine fertige MP3-Datei je Szene vom Spielserver, einschließlich der Rollenwechsel. Comic-Szenen spielen Zeile für Zeile aus `zeilen/`. Ort- und Zeitangaben bleiben dort Text.

### Stimmen

Die Aufnahmen wurden lokal mit [Piper](https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE) synthetisiert. Die Modelle werden zum Spielen nicht benötigt.

| Rolle | Piper-Modell | Sprachdaten |
| --- | --- | --- |
| Thorsten | `de_DE-thorsten-high` | [Thorsten-Voice](https://www.thorsten-voice.de/) |
| Kerstin | `de_DE-kerstin-medium` | [OHF Voice](https://github.com/OHF-Voice/voice-datasets) |
| Rosi Haselhoff | `de_DE-eva_k-x_low` | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/eva_k/x_low/MODEL_CARD) |
| Elon Maus | `de_DE-kerstin-low`, höhere Tonlage | [Kerstin](https://github.com/rhasspy/dataset-voice-kerstin) |
| Falter White | `de_DE-ramona-low` | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/ramona/low/MODEL_CARD) |
| Igel Pop, Grab Pitt, Echsl Rose | `de_DE-karlsson-low`, je eigene Tonlage/Geschwindigkeit | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/karlsson/low/MODEL_CARD) |
| Katzy Perry, Hennifer Lopez | `de_DE-kerstin-low`, angepasste Tonlage | [Kerstin](https://github.com/rhasspy/dataset-voice-kerstin) |
| Käpt’n Jack Spatz, Fledi Mercury | `de_DE-eva_k-x_low`, höher und schneller | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/eva_k/x_low/MODEL_CARD) |
| Dalai Lahm, Salamandra Bullock | `de_DE-ramona-low`, langsam | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/ramona/low/MODEL_CARD) |
| Bill Murmel | `de_DE-karlsson-low`, höhere Tonlage | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/karlsson/low/MODEL_CARD) |
| Kläff Bezos, Buddel Spencer, Stefan Rabe | `de_DE-thorsten_emotional-medium`, Sprecher „neutral“, tiefer | [Thorsten-Voice](https://www.thorsten-voice.de/) |
| Adi Dax, Herbert Krötemeyer, Kuhdashians | `de_DE-thorsten_emotional-medium`, Sprecher „sleepy“ | [Thorsten-Voice](https://www.thorsten-voice.de/) |
| Sau’l Goodman | `de_DE-thorsten_emotional-medium`, Sprecher „amused“, schnell | [Thorsten-Voice](https://www.thorsten-voice.de/) |
| Rehhanna | `de_DE-ramona-low`, langsam und etwas tiefer | [M-AILABS](https://huggingface.co/rhasspy/piper-voices/blob/main/de/de_DE/ramona/low/MODEL_CARD) |

[M-AILABS Speech Dataset](https://github.com/i-celeste-aurora/m-ailabs-dataset), Copyright © 2017–2019 by the original creators @ M-AILABS.

### Sprachdateien für geänderte Dialoge erzeugen

Für neue Aufnahmen brauchst du FFmpeg, eine Python-Umgebung mit `piper-tts==1.9.1` und die sieben oben genannten Modelle. Lege je Modell die Dateien `.onnx` und `.onnx.json` unter ihrem ursprünglichen Namen im selben Ordner ab. Ordne neue wörtliche Rede in `tools/narration.mjs` der passenden Rolle zu.

```bash
node tools/narration.mjs | python tools/record-narration.py /pfad/zu/den/modellen
node tools/narration.mjs --check
```

Die Dateinamen in `public/voice/de/` und `public/voice/de/kerstin/` hängen vom Wortlaut ab. Der Generator überspringt vorhandene Dateien. Bei geänderter Besetzung müssen beide betroffenen Aufnahmen neu erzeugt werden. Die Prüfung meldet fehlende und veraltete Dateien. Sprüche der Tiere liegen nur einmal in `public/voice/de/zeilen/`, weil sie bei beiden Erzählstimmen gleich klingen. Für zwei parallele Prozesse hängst du `1/2` und `2/2` als zweites Argument an.

## Spurenbuch und Hühnerstall

In den Notizen kannst du deinem Igel einen Namen geben. Folge den kleinen Pfotenabdrücken und schnüffle dort, wo die Spur endet. Die fünf Erinnerungen findest du später im Spurenbuch. Auf zwei kurze Schnaufer hinter einem Zaun kannst du mit der Nase antworten.

Den Fuchs triffst du auf der ganzen Reise nur ein einziges Mal: nachts am Hühnerstall im Vorstadtgarten. Er schleicht zum offenen Stall, die Hühner schlagen Alarm, und Kläff Bezos jagt ihn bis in die Hecke. Dein Igel hält ihn erst für den Winter und erzählt vorher und nachher, was er sieht. Danach steht die Begegnung im Kapitel dieser Nacht, in einer neuen Natur-Notiz, im Gedanken am Igelhaus und im Frühlingsende.

Wenn du den Hinweis auf den Hühnerstall siehst, schnüffle. Ein kleines Bild zeigt sieben Sekunden lang, was gerade am Hof passiert. Du kannst weiterlaufen und mit einem erneuten Schnüffeln länger zuschauen. Verliert der Fuchs das Ei, kannst du es am Boden aufspüren. Die Marder-Variante des Überfalls ist nur noch im Code für Tests enthalten.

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

### Handy und Tablet

Du kannst hochkant und quer spielen. Unter **Pause → Steuerung** wechselst du die Stick-Seite, stellst den Stick fest oder vergrößerst die Tasten. Auf unterstützten Geräten kannst du auch Vibration einschalten. Das Spiel merkt sich deine Einstellungen.

- **Laufen** – Ziehe den Daumen unten links in die gewünschte Richtung. Mit einer kleinen Bewegung schleichst du. Lass los, um stehen zu bleiben.
- **Schnüffeln** – Tippe auf die Nase oder halte sie beim Laufen gedrückt, um leise einer Spur zu folgen.
- **Aktion** – Die große Taste leuchtet gold, sobald du etwas tun kannst. Das Bild und der Text zeigen dir, was passiert. Beim Wühlen darf dein Daumen auf dem Stick ruhen.
- **Einrollen** – Tippe bei Gefahr auf die Igelkugel. Tippe erneut, wenn du dich wieder ausrollen willst.
- **Gespräche** – Tippe auf **Weiter** für den nächsten Satz. Nach einer Pause oder einem Blick in die Notizen hörst du den letzten Satz noch einmal. Offene Fragen warten auf deine Antwort.

Auf Handys startet das Spiel im Vollbild. Du kannst es auch über das Browser-Menü zum Startbildschirm hinzufügen. Auf dem iPhone ist das der einzige Weg zum Vollbild. Hast du das veröffentlichte Spiel einmal vollständig geladen, läuft es auch ohne Internet. Nur die gesprochenen Zeilen brauchen eine Verbindung, ihr Text erscheint trotzdem.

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
