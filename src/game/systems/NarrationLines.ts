/** A change to a line must never play an older recording with a different meaning. */
export function narrationFile(line: string): string {
  // Keep the new dialogue mixes distinct from cached single-speaker recordings.
  if (line.includes('„')) line = 'dialogue:' + line;
  let hash = 2166136261;
  for (let i = 0; i < line.length; i++) hash = Math.imul(hash ^ line.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0') + '.mp3';
}

/** Speakers the chosen narrator voices: thoughts and sound words have no name. Everyone else has one fixed voice. */
export const narratorSpeaks = (who: string) => ['', 'Ich', 'Mama', 'Die Nase'].includes(who);

/** Recording of one line of a comic scene, below the narrator's folder. */
export function lineFile(who: string, text: string): string {
  return 'zeilen/' + narrationFile(`zeile:${narratorSpeaks(who) ? '' : who}:${text}`);
}

export const narrationSample = 'Zwanzig Gramm Maus schicken mich in eine Atemübung. Die Nacht fängt großartig an.';

// Night 4 at the kerb (master script 4.6).
export const roadQuill = 'Am Straßenrand liegt ein einzelner Igelstachel. Auf dem Asphalt riecht es nur nach Gummi. Ich schaue nicht genauer hin.';
// One thought per leaf laid in the winter nest (7.4).
export const nestThoughts = [
  'Mama: „Erst die großen Blätter nach unten.“ Hat sie gesagt, glaube ich. Ich habe nicht zugehört.',
  'Ich drehe mich einmal im Kreis. Noch zieht es am Rücken. Wie in jeder Wohnung, die man selbst gebaut hat.',
  'Igel Pops Blatt kommt ganz oben drauf. Es ist zwei Nächte mitgereist. Das ist mehr, als meine Geschwister geschafft haben.',
  'Zum Schluss ein Blatt vor den Eingang. Das erste Mal, dass ich ein Blatt vor den Mund nehme.'
];

// Falling asleep in the winter nest (7.6).
export const winterThoughts = [
  'Für vier wäre hier viel zu wenig Platz. Für mich allein ist es genau richtig.',
  'Das ist entweder Weisheit oder Einsamkeit. Ich entscheide das im März.'
];

// November to March (7.7).
export const winterDreams = [
  ['November', 'Ein letztes Rascheln. Nase ins Bauchfell, Puls runter. Rosi wäre fast stolz auf mich.'],
  ['Dezember', 'Schnee deckt den Eingang zu. Kein Wind, keine Menschen, keine Nachrichten. Traumhaft.'],
  ['Januar', 'Ein Fuchs läuft über die Mulde. Unter seinen Pfoten schläft ein Igel. Keiner von beiden merkt es.'],
  ['Februar', 'Über der Mulde kreist ein Rabe. Er wartet auf jemanden. Nicht auf mich.'],
  ['März', 'Ein Sonnenstrahl findet die Lücke zwischen zwei Blättern. Ich habe ihn nicht eingeladen.']
] as const;
