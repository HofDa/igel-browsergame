/** The grazing animals of Year 2 who have a name and something to say. No quest, no reward: just a chat over the fence. */
import type { DialogueBeat } from './QuestSystem';

export type MeadowName = 'Gwen Stutefani' | 'Schafkira' | 'Mähdonna' | 'Elton Schur';

/** What each of them says, one chat per visit; after the last it starts again. */
export const MEADOW_TALKS: Record<MeadowName, readonly (readonly DialogueBeat[])[]> = {
  'Gwen Stutefani': [
    [
      { who: 'Gwen Stutefani', text: 'Ja, die Mähne ist echt. Blond ab Werk. Gwen Stutefani, Haflingerin. Das Dorf zum Namen liegt gleich da oben.', mood: 'smug' },
      { who: 'Ich', text: 'Ich heiße Igel. Mehr Mühe hat sich da keiner gemacht.', mood: 'dry' },
      { who: 'Stoney', text: 'Bruder, fast eins fünfzig Schulterhöhe und kein einziges Kabel. So eine Verschwendung.', mood: 'chill' }
    ],
    [
      { who: 'Gwen Stutefani', text: 'Alle Haflinger der Welt gehen auf einen einzigen Hengst zurück. Folie, Schluderns, 1874. Ein Vater für alle.', mood: 'smug' },
      { who: 'Ich', text: 'Meiner war vor der Geburt weg. Bei Igeln zählt das als Anwesenheit.', mood: 'dry' },
      { who: 'Gwen Stutefani', text: 'Unserer hängt wenigstens gerahmt im Stall.', mood: 'chill' }
    ],
    [
      { who: 'Gwen Stutefani', text: 'Elon Maus wollte hier eine Reithalle mit Lichtshow. Er hat mir sogar das Modell gezeigt. Ich hab mich draufgesetzt.', mood: 'smug' },
      { who: 'Stoney', text: 'Und auf den Architekten?', mood: 'chill' },
      { who: 'Gwen Stutefani', text: 'Der war schneller. Leider.', mood: 'dry' }
    ],
    [
      { who: 'Ich', text: 'Schläfst du wirklich im Stehen?', mood: 'dry' },
      { who: 'Gwen Stutefani', text: 'Dösen geht im Stehen. Zum Träumen muss ich mich hinlegen. In Meran kostet das extra.', mood: 'smug' }
    ]
  ],
  Schafkira: [
    [
      { who: 'Schafkira', text: 'Schafkira. Meine Hüften lügen nicht. Meine Wolle schon: Darunter bin ich halb so breit.', mood: 'smug' },
      { who: 'Stoney', text: 'Bei mir ist alles echt, Schwester. Auch der Geruch.', mood: 'chill' }
    ],
    [
      { who: 'Schafkira', text: 'Ich sehe fast rundherum, ohne den Kopf zu drehen. Dich hab ich schon vor der Kurve bemerkt. Aber gehört, nicht gesehen. Du schnaufst.', mood: 'dry' },
      { who: 'Ich', text: 'Das ist mein Schleichen.', mood: 'dry' }
    ]
  ],
  Mähdonna: [
    [
      { who: 'Ich', text: 'Schlecht geschlafen? Wegen der Augenringe.', mood: 'dry' },
      { who: 'Mähdonna', text: 'Das ist eine Brille. Villnösser Brillenschaf, das gehört zur Rasse. Bei dir ist es Schlafmangel.', mood: 'smug' },
      { who: 'Stoney', text: 'Bruder, ich hab die Herde gezählt. Bei drei bin ich fast weggenickt.', mood: 'chill' }
    ],
    [
      { who: 'Mähdonna', text: 'Uns hätte es fast nicht mehr gegeben. Die Falschen fanden, wir passen nicht ins Zuchtprogramm. Wir sind noch da. Das Programm nicht.', mood: 'dry' },
      { who: 'Ich', text: 'Rache durch Weiterkauen. Merk ich mir.', mood: 'dry' }
    ]
  ],
  'Elton Schur': [
    [
      { who: 'Elton Schur', text: 'Elton Schur. Ja, die Brille trage ich auch nachts. Nein, sie hilft nicht.', mood: 'dry' },
      { who: 'Ich', text: 'Eine Brille, durch die man nichts sieht. Bei ImmoMaus wärst du längst Gutachter.', mood: 'dry' }
    ],
    [
      { who: 'Elton Schur', text: 'Zweimal im Jahr kommt einer, nimmt mir den Mantel weg und sagt, ich soll mich nicht so anstellen. Bei uns heißt das Schur.', mood: 'dry' },
      { who: 'Ich', text: 'Bei uns heißt es Miete.', mood: 'dry' }
    ]
  ]
};
