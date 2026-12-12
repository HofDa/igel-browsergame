/** A change to a line must never play an older recording with a different meaning. */
export function narrationFile(line: string): string {
  // Keep the new dialogue mixes distinct from cached single-speaker recordings.
  if (line.includes('„')) line = 'dialogue:' + line;
  let hash = 2166136261;
  for (let i = 0; i < line.length; i++) hash = Math.imul(hash ^ line.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0') + '.mp3';
}

export const narrationSample = 'Ein verschlafenes Gesicht schaut heraus. „Du bist ja noch kleiner als der Apfel!“';

export const roadQuill = 'Am Straßenrand liegt ein einzelner Igelstachel. Auf dem Asphalt rieche ich gar nichts mehr – nur Gummi und kaltes Licht. Hoffentlich ist die kleine Spur sicher hinübergekommen.';
export const nestThoughts = [
  'Erst die großen Blätter nach unten. So hat es im alten Nest auch angefangen.',
  'Ich drehe mich einmal im Kreis. Noch zieht es am Rücken.',
  'Jetzt passt die Mulde genau zu meinem Bauch. Für den Winter bin ich fast bereit.',
  'Das letzte Blatt kommt vor den Eingang. Jetzt darf der Wind ruhig pfeifen.'
];

export const winterThoughts = [
  'Nur noch die kalten Monate. Dann sehe ich Toni wieder.',
  'Ich hoffe, der Igel vom Teich hat auch ein warmes Nest.',
  'Ich schnaufe zweimal in die Dunkelheit. Dann ziehe ich das letzte Blatt über die Nase.',
  'Für vier wäre hier viel zu wenig Platz. Für mich allein ist es genau richtig.'
];

export const winterDreams = [
  ['November', 'Ein letztes Rascheln. Dann steckt die Nase tief im Bauchfell.'],
  ['Dezember', 'Schnee deckt den Eingang zu. Kein Wind kommt mehr herein.'],
  ['Januar', 'Ein Fuchs läuft über die Mulde. Unter seinen Pfoten schläft ein Igel.'],
  ['Februar', 'Tropfen fallen von der Hecke. Erst einer. Dann zwei.'],
  ['März', 'Ein Sonnenstrahl findet die kleine Lücke zwischen zwei Blättern.']
] as const;
