import { wx } from '../config/worldLayout';

export const stories = [
  {
    x: 323, y: 742, title: 'Rosi und der letzte Apfel', place: 'Streuobstwiese',
    intro: 'Plumps! Der letzte Apfel trifft das Dach von Rosis Baumhöhle. Die Haselmaus klopft von innen. „Klopf genauso zurück, sonst glaube ich, der Marder ist noch da!“',
    instruction: 'Merke dir die Reihenfolge der leuchtenden Äste. Tippe sie danach nach.',
    ending: 'Ein verschlafenes Gesicht schaut heraus. „Du bist ja noch kleiner als der Apfel!“ Rosi deutet zur Hecke. „Da ist schon einer von euch durch. Der hat auch so geschnauft.“ Unter der Rinde findet sie Käfer und weiches Moos für mich.',
    fact: 'Echt: Haselmäuse schlafen von Oktober bis April, oft in einem Nest am Boden. Erfunden: Klopfzeichen gibt es bei ihnen nicht.'
  },
  {
    x: wx(1712), y: 746, title: 'Die Insel im Waal', place: 'Am Bewässerungsgraben',
    intro: 'Das Wasser steigt. Auf einem Stein sitzt Pippa, die Waldmaus, mit einer Haselnuss im Maul. Sie kann den Weg ans Ufer nicht sehen. Vom Rand aus kann ich ihr die Tritte zeigen.',
    instruction: 'Führe Pippa von der Maus zum Ufer. Besuche jeden Stein genau einmal. Nur waagrecht oder senkrecht springen.',
    ending: 'Pippa landet im weichen Gras. Die Nuss rollt unter den Zaun. „Da passt du auch durch“, sagt Pippa. „Auf der anderen Seite steht die alte Hütte.“',
    fact: 'Echt: Waldmäuse vergraben Nüsse und Samen als Vorrat. Was sie vergessen, kann keimen. So pflanzen sie Hecken und Wälder. Erfunden: Waldmäuse sprechen natürlich nicht.'
  },
  {
    x: wx(2900), y: 703, title: 'Auf leisen Pfoten', place: 'Am Teichsaum',
    intro: 'Nachbars Hund Bruno liegt zusammengerollt im Gras am Rand des Schotters und träumt. Erst zuckt eine Pfote, dann beide. Hinter ihm raschelt ein Käfer im Laub. Immer wenn Bruno ein Ohr hebt, halte ich den Atem an.',
    instruction: 'Schleiche sechs Schritte. Tippe nur bei „Schläft“. Bei „Lauscht“ verlierst du zwei Schritte.',
    ending: 'Bruno dreht sich auf den Rücken und schnarcht leise weiter. Ich schlüpfe vorsichtig am Grasrand vorbei. Drüben im Schilf wackelt etwas. Für einen Augenblick sehe ich eine kleine schwarze Nase.',
    fact: 'Echt: Hunde riechen viel besser als Menschen und zucken im Traum mit den Pfoten. Für Igel sind neugierige Hunde gefährlich, auch wenn sie nur spielen wollen. Erfunden: So leicht schleicht man nicht an einem Hund vorbei. Seine Nase wacht oft mit.'
  },
  {
    x: wx(4595), y: 541, title: 'Ein Stück Dunkelheit', place: 'Am Dorfrand',
    intro: 'Nachtfalter Leni kreist benommen um die Weglampe am Dorfrand. „Ich fliege und fliege, aber der Mond kommt immer wieder!“ Drüben im letzten Haus stehen Kinder am Fenster – es riecht nach demselben frischen Holz wie am Igelhaus. Ich zeige ihnen, welche Schalter sie drücken sollen.',
    instruction: 'Schalte alle Lampen aus. Jeder Schalter kippt auch die direkt benachbarten Lampen, außer diagonal.',
    ending: 'Klack – das Licht geht aus. Zum ersten Mal sehe ich die Sterne zwischen den Lärchen, und am Fenster winkt ein kleiner Schatten. Leni flattert an mein Ohr. „Siehst du die beiden Zipfel oben in der Eiche? Das sind keine Zweige.“ Ein gelbes Auge geht auf.',
    fact: 'Echt: Künstliches Licht lockt Nachtfalter an, bis sie erschöpft sind. Dann fehlen Bestäuber und Futter für Igel und Fledermäuse. Erfunden: Mit dem Mond verwechseln Falter Lampen wohl nicht. Sie drehen ihren Rücken zum hellsten Licht und verlieren so die Richtung.'
  },
  {
    x: wx(5360), y: 625, title: 'Zwei Nasen im Laub', place: 'Unter den Kastanien',
    intro: '„Du schnaufst genau wie ich!“ Der junge Igel Toni schaut aus dem Laub. Kurz hoffe ich auf den vertrauten Apfelduft aus dem alten Nest, aber er riecht nach Kastanien und fremdem Moos. Auch er ist dieses Jahr geboren, und seine Geschwister sind fort wie meine. Der Wind hat unsere Spuren durcheinandergewirbelt. Wir suchen zwei getrennte Schlafplätze, bevor es hell wird.',
    instruction: 'Decke gleiche Spuren paarweise auf. Finde alle vier Paare in höchstens acht Versuchen.',
    ending: 'Toni nimmt die Kastanienwurzel drüben im Hain, ich folge dem Duft der Kürbisse. „Wenn die Apfelbäume blühen, sehen wir uns wieder!“',
    fact: 'Echt: Igel sind Einzelgänger. Jeder hat sein eigenes Revier und sein eigenes Winternest. Erfunden: Verabredungen für den Frühling treffen sie nicht.'
  }
] as const;

export const completedStories = (mask: number) => stories.filter((_, i) => mask & (1 << i));
export const winterMinimum = (moss: number) => 480 - completedStories(moss).length * 10;

// Each lamp toggles itself and the four neighbours sharing an edge.
export function switchLamp(state: number, index: number) {
  for (let i = 0; i < 9; i++) {
    if (Math.abs(i % 3 - index % 3) + Math.abs(Math.floor(i / 3) - Math.floor(index / 3)) <= 1) {
      state ^= 1 << i;
    }
  }
  return state;
}
