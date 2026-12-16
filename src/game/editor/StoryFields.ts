import type { Placement } from './Encounters';
import type { Lake, Wall } from './Landscape';

/** Story flags are short ASCII ids: "Eulen Tor" becomes "eulen-tor". */
export function cleanFlag(value: string) {
  return value.trim().toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/\s+/g, '-').replace(/[^\w-]/g, '').slice(0, 40);
}

export function knownFlags(items: Placement[], walls: Wall[], lakes: Lake[] = []) {
  const flags = new Set<string>();
  for (const p of items) {
    for (const flag of [p.requires, p.unless, p.sets, ...(p.choices ?? []).map(c => c.set)]) if (flag) flags.add(flag);
  }
  for (const w of walls) if (w.opens) flags.add(w.opens);
  for (const l of lakes) if (l.sets) flags.add(l.sets);
  return [...flags].sort();
}

/** The owl guards a gate. The right answer sets 'eulentor', wrong answers let the hedgehog try again. */
export function owlRiddle(p: Placement) {
  p.trigger = 'interact';
  p.lines.push(
    {speaker: 'owl', text: 'Halt, kleiner Igel! Durch mein Tor kommt nur, wer mein Rätsel löst.'},
    {speaker: 'owl', text: 'Ich trage mein Haus auf dem Rücken und hinterlasse eine glänzende Spur. Wer bin ich?'}
  );
  p.choices = [
    {text: 'Eine Schnecke!', set: 'eulentor', again: false,
      lines: [{speaker: 'owl', text: 'Uhuu, richtig! Das Tor steht dir offen.'}]},
    {text: 'Ein Maulwurf?', set: '', again: true,
      lines: [{speaker: 'owl', text: 'Nein, nein. Der gräbt nur Gänge. Denk noch einmal nach!'}]},
    {text: 'Ein Igel!', set: '', again: true,
      lines: [{speaker: 'hedgehog', text: 'Ich trage doch Stacheln, kein Haus.'}, {speaker: 'owl', text: 'Eben! Versuch es noch einmal.'}]}
  ];
}
