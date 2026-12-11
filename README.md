# IGEL – Mein erstes Jahr (Prototyp v0.1)

Ein 2D-Pixel-Art-Exploration-, Survival- und Umweltbildungsspiel im Browser, in dem du einen jungen Europäischen Igel (*Erinaceus europaeus*) in seinen ersten Nächten nach dem Verlassen des Geburtsnests begleitest.

## Lokal starten

```bash
npm ci
npm run dev
```

Der Entwicklungsserver läuft unter [localhost:8080](http://localhost:8080).

`npm run build` erzeugt die spielbare Browserfassung in `dist/`. Mit `npm run preview` kannst du sie lokal öffnen.

## Steuerung

| Taste | Aktion |
| --- | --- |
| `W A S D` / `Pfeiltasten` | In 8 Richtungen bewegen |
| `E` / `Leertaste` | Schnüffeln (hebt Nahrung & Verstecke in der Nähe hervor) |
| `F` | Interagieren (Nahrung fressen, Unterschlupf untersuchen & schlafen) |
| `N` | Natur-Notizen öffnen/schließen (pausiert die Spieluhr) |
| `Esc` / `P` | Pausenmenü öffnen/schließen (pausiert die Spieluhr) |
| `F3` / `^` | Debugmodus ein-/ausschalten |
