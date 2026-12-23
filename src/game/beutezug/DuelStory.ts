import type { BeutezugSaveData } from './BeutezugState';
import type { DialogueBeat } from './QuestSystem';

export const KUNO = 'Kuno Blitzigel';
export const GITTI = 'Gitti die Fuchs-Wirtin';
export const DUEL_CASES = [
  {
    quest: 'hq_sexten', region: 'sexten', game: 'kegel', who: KUNO, name: 'Kuno', title: 'Waldkegeln',
    flag: 'kunoSexten', document: 'Bauschein 17 · Sextner Glamping-Deck',
    invitation: 'He, das war auch meine Wiese. Ich hab den Papierkorb der Bauleitung geplündert, da ist ein Code für den Kassenalarm dabei. Drei Runden Kegeln, dann zeig ich ihn euch. Egal, wer gewinnt. Ich kegle nur ungern allein.',
    reveal: 'Auf der Rückseite steht „Bauschein 17 · Sexten“. Darunter der Wartungscode für die Hüttenkasse. Stoney tippt ihn ein, sobald ihr die Beute habt.',
    victory: 'Siebzehn … die Nummer kenn ich. Frag Gitti im Pustertal, die Fuchswirtin hat so einen Zettel unter ihren Snookertisch geklemmt. Und lass ihr keine freie Bahn auf Violett.'
  },
  {
    quest: 'hq_pustertal', region: 'pustertal', game: 'moss', who: GITTI, name: 'Gitti', title: 'Moos-Snooker',
    // Keep the original save key so existing players retain the permit.
    flag: 'kunoPustertal', document: 'Bauschein 17 · Pustertaler Lindenwiese',
    invitation: 'In meiner Wirtsstube spielt man um Geheimnisse. Unter dem kurzen Tischbein steckt ein Bauantrag mit dem Code für den Hühnerstall. Versenken wir die letzte Assel, gehört er euch.',
    reveal: 'Unter dem Tisch liegt „Bauschein 17 · Lindenwiese“. Stoney hat den Wartungscode für den Stall. Bleibt ungesehen, dann bleibt die Kasse stumm.',
    victory: 'Den Schein kriegt die Dolomiten-Klatsche. Und falls Elon Maus ihn zurückwill, soll er erst mal gegen mich spielen.'
  }
] as const;
export type DuelCase = typeof DUEL_CASES[number];

export function caseForQuest(quest:string) {
  return DUEL_CASES.find(c=>c.quest===quest);
}

export function recordDuelClue(save:BeutezugSaveData,game:DuelCase['game']) {
  const clue=DUEL_CASES.find(c=>c.game===game)!;
  if(save[clue.flag] || !save.unlockedRegions.includes(clue.region)) return;
  save[clue.flag]=true;
  return clue;
}

export function duelConfrontation(save:BeutezugSaveData,quest:string):DialogueBeat[] {
  if (quest !== 'hq_meran' || !save.kunoSexten || !save.kunoPustertal) return [];
  return [
    {who:'Elon Maus',text:'Wenn ihr schon in meiner Villa seid … für die zwei Zettel mit der Siebzehn zahl ich euch das Doppelte.'},
    {who:'Ich',text:'Das Doppelte? Eine Genehmigung für zwei Wiesen, das hast du ja schon gemacht. Morgen steht es in der Zeitung.'}
  ];
}

export function duelVictory(save:BeutezugSaveData,quest:string):DialogueBeat[] {
  const clue=caseForQuest(quest);
  const both=save.kunoSexten && save.kunoPustertal;
  if(quest==='hq_vinschgau' && both) return [
    {who:KUNO,text:'Hier, die Sonderausgabe. Zwei Fotos, zwei Wiesen, zweimal Bauschein 17. Das Original hat Elon geschreddert. Unsere Spielzettel hat er vergessen.'},
    {who:'Ich',text:'„Ermittlungen von Kuno Blitzigel und Gitti der Fuchs-Wirtin“. Und wo stehen wir?'},
    {who:GITTI,text:'Auf der Rückseite, direkt über meiner Getränkerechnung. Die erlass ich euch, wenn ihr mich beim Snooker schlagt.'}
  ];
  if(!clue || !save[clue.flag]) return [];
  if(both) return [
    {who:'Stoney',text:'Leg die Zettel nebeneinander. Dieselbe Nummer, derselbe Kaffeefleck. Elon hat eine einzige Genehmigung für zwei Wiesen kopiert.'},
    {who:clue.who,text:'Ich bringe beide zur Dolomiten-Klatsche. Ihr holt euch die Akte in Glurns.'}
  ];
  return [{who:clue.who,text:clue.victory}];
}
