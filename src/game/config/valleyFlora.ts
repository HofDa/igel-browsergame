import { stretchById, wtuples, type StretchId } from './worldLayout';
import { stretchPathY } from './journeyStretches';

export const valleySprites = {
  yarrow: 'yarrow', knapweed: 'knapweed', vernatsch: 'vernatsch',
  cattails: 'cattails', ragwort: 'ragwort', keschtn: 'keschtn',
  balsam: 'balsam', balsamBurst: 'balsam-burst'
} as const;

// Stable bits in MissionProgress. Positions are the bases of clumps, in world pixels.
interface Plant {
  bit: number;
  key: typeof valleySprites[keyof typeof valleySprites];
  name: string;
  note: string;
  thought?: string;
  sites: readonly (readonly [number, number, number])[];
}

// Sites in legacy pixels (see worldLayout.ts).
const legacyFlora: readonly Plant[] = [
  {
    bit: 1, key: valleySprites.yarrow, name: 'Schafgarbe',
    note: 'Am Wiesenrand bei Kaltern stehen viele kleine Blütenkörbchen so dicht zusammen, dass sie von oben wie ein weißer Schirm aussehen.',
    thought: 'Meine Nase kitzelt. Die Blätter am Wegrand sind fein wie kleine Federn.',
    sites: [[203,678,.77],[342,651,.59],[467,632,.9],[605,741,.78],[759,664,.67],
      [785,674,.86],[862,388,.66],[1176,755,.83],[1590,590,.65],[1812,337,.82],
      [2142,650,.65],[3730,574,.76],[3992,763,.92],[4540,611,.6],[5724,586,.72]]
  },
  {
    bit: 2, key: valleySprites.knapweed, name: 'Flockenblumen',
    note: 'An den Feldwegen rund um Kaltern finden Falter hier Nektar. Jedes violette Köpfchen besteht aus vielen kleinen Röhrenblüten.',
    sites: [[240,690,.96],[267,679,.62],[493,646,.72],[634,756,.95],[676,765,.67],
      [790,381,.8],[836,382,.64],[922,515,.88],[1187,769,.6],[1690,496,.8],
      [2025,277,.92],[2158,656,.83],[3753,565,.6],[4021,748,.68],[5739,593,.55]]
  },
  {
    bit: 4, key: valleySprites.vernatsch, name: 'Vernatsch an der Pergl',
    note: 'Am Kalterer See wächst die alte Südtiroler Rebsorte Vernatsch oft an einem Holzgerüst. Die Triebe bilden ein schräges Dach. Darunter hängen die Trauben.',
    thought: 'Über mir hängen dunkle Trauben. Durch das Blätterdach der Pergl tropft der Tau auf meinen Rücken.',
    sites: [[1629,472,.89],[1735,467,.87],[2010,184,.9],[2116,184,.9],[2206,281,.84],[2049,289,.9],[1936,295,.9],[1992,462,.92]]
  },
  {
    bit: 8, key: valleySprites.balsam, name: 'Drüsiges Springkraut',
    note: 'Am Waal ist der Boden feucht. Hier kann das Springkraut aus dem Himalaja dichte Bestände bilden und heimische Pflanzen verdrängen. Seine reifen Kapseln schleudern die Samen fort.',
    thought: 'Plipp! Eine Kapsel springt auf, und schon prasseln mir die Samen auf die Stacheln.',
    sites: [[1652,776,.8],[1673,794,1],[1825,731,.72],[2714,766,.84],[2740,759,1],
      [2766,773,.66],[2861,790,.85],[2945,642,.98],[2922,630,.68],[3203,772,.9]]
  },
  {
    bit: 16, key: valleySprites.cattails, name: 'Breitblättriger Rohrkolben',
    note: 'Die braunen Kolben stehen im flachen Wasser. Auch im Südtiroler Biotop Wangerau bei Naturns wächst die Art zusammen mit Schilf.',
    sites: [[2979,592,.83],[2982,626,1],[2981,807,.75],[3008,862,.94],[3130,858,.8],
      [3163,737,.96],[3157,760,.68],[3142,549,.84]]
  },
  {
    bit: 32, key: valleySprites.ragwort, name: 'Schmalblättriges Greiskraut',
    note: 'Aus Südafrika kam es bis nach Südtirol. Auf offenen Böden entlang der Straßen breitet es sich rasch aus. Im Vinschgau werden seine Bestände gezielt eingedämmt.',
    sites: [[4147,497,.74],[4169,505,.95],[4193,480,.66],[4186,640,.83],[4506,497,.68],[4528,488,.92],[4502,668,.86]]
  },
  {
    bit: 64, key: valleySprites.keschtn, name: 'Edelkastanie · Keschtn',
    note: 'Am Keschtnweg am Ritten liegen im Herbst stachelige Fruchthüllen auf dem Boden. In Südtirol heißen sie auch Keschtnigln.',
    thought: 'Ein kleiner Igel im Laub! Er rührt sich gar nicht. Ach, das ist ja eine leere Kastanienhülle.',
    sites: [[5306,593,.75],[5394,583,.62],[5468,606,.95],[5579,484,.68],[5663,558,.98],
      [5683,567,.54],[5926,450,.87],[6010,579,.73],[6148,490,.9],[6259,546,.68]]
  }
];

// Wild plants along the journey stretches: [stretch, t along it, offset from the path, scale].
const stretchSites: Record<number, readonly (readonly [StretchId, number, number, number])[]> = {
  1: [['field_margin', .08, -46, .8], ['field_margin', .27, 52, .9], ['field_margin', .55, -60, .7],
    ['village_edge', .1, 50, .76], ['apple_rows', .9, -44, .72], ['dry_slope', .12, -48, .7],
    ['cow_pasture', .3, -52, .8], ['cow_pasture', .86, 48, .72], ['farm_orchard', .36, 54, .84],
    ['farm_orchard', .8, -50, .76], ['vegetable_field', .06, -50, .7]],
  2: [['field_margin', .18, 48, .86], ['field_margin', .46, -52, .74], ['field_margin', .9, 44, .9],
    ['village_edge', .64, -46, .8], ['dry_slope', .48, -50, .8], ['cow_pasture', .64, -46, .86]],
  4: [['vineyard_terrace', .18, -52, .9], ['vineyard_terrace', .4, 50, .84], ['vineyard_terrace', .64, -48, .92],
    ['vineyard_terrace', .79, -42, .8]],
  8: [['gravel_bed', .2, 52, .8], ['gravel_bed', .32, -56, .9], ['gravel_bed', .76, 50, .76]],
  16: [['wet_meadow', .1, 56, .86], ['wet_meadow', .3, -60, .9], ['wet_meadow', .66, 58, .8],
    ['wet_meadow', .84, -54, .92]],
  32: [['village_edge', .93, 44, .8], ['village_edge', .88, -50, .66], ['dry_slope', .86, -46, .76]],
  64: [['chestnut_path', .1, 46, .8], ['chestnut_path', .34, -44, .9], ['chestnut_path', .62, 50, .7],
    ['chestnut_path', .8, -48, .85]]
};

export const valleyFlora: readonly Plant[] = legacyFlora.map(plant => ({
  ...plant,
  sites: [
    ...wtuples(plant.sites),
    ...(stretchSites[plant.bit] ?? []).map(([id, t, dy, scale]) => {
      const s = stretchById(id);
      const x = Math.round(s.left + 36 + (s.gap - 72) * t);
      return [x, Math.round(stretchPathY(s, x) + dy), scale] as const;
    })
  ]
}));

export const floraMask = valleyFlora.reduce((mask, plant) => mask | plant.bit, 0);
export const invasiveMask = 8 | 32;
