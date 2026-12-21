export type TouchIcon = keyof typeof GRIDS;

/** Icon grid size; the buttons show icons at whole multiples of it, so every pixel stays square. */
export const TOUCH_ICON_PX = 20;

/** Palette of the HUD (statIcons.ts): dark pine ink, warm chestnut and gold, so the icons read by dusk and deep night. */
const PALETTE: Readonly<Record<string, string>> = {
  E: '#84c96d',
  F: '#d9b48c',
  G: '#2f6a3c',
  K: '#141e19',
  O: '#e39d45',
  R: '#8a5a22',
  S: '#b2a892',
  W: '#6ed0e6',
  Y: '#c8962e',
  b: '#3e2416',
  c: '#6d4229',
  d: '#12221c',
  e: '#4b8c58',
  f: '#f2dbb8',
  g: '#f3d388',
  h: '#fff3c8',
  i: '#e0fbff',
  m: '#a46c41',
  n: '#5d7f6e',
  o: '#a95a2d',
  p: '#e8a0a0',
  r: '#c88d42',
  s: '#7c7566',
  t: '#d8a26a',
  w: '#2d7b93',
  y: '#ffdc7a'
};

/** 20x20 pixel icons, one character per pixel ('.' is clear), kept as plain grids so they are easy to touch up. */
const GRIDS = {
  // Rolled into a spiky ball, the face just peeping out below
  curl: [
    '....................',
    '.......K..K.........',
    '....K.KmKKmK.K......',
    '...KbKKbhKbbKmK.....',
    '....KgbbccccbbKKK...',
    '...KKhcmmmmmccbbmK..',
    '..KgbmmttgmmmccbKK..',
    '..KbcmttttmgmcccbmK.',
    '..KbcmtgtttmmgccbbK.',
    '.KgbcmttttmmmmccKK..',
    '..KbcmgmtmmmmmccbmK.',
    '..KbcmmmmmmmmbccbbK.',
    '.KgbccmbmmmmccccKK..',
    '..KKbccmmfffcccbmK..',
    '...KbbccfKffFcbKK...',
    '..KgKKbcFffFKbbK....',
    '...K.KbbbbbbbKgK....',
    '.....KgKKgKbgKK.....',
    '......K..K.KbK......',
    '............K.......'
  ],
  // Standing on its paws again, spines laid back, nose forward
  uncurl: [
    '....................',
    '....................',
    '....................',
    '....................',
    '........K...........',
    '.....KKKbKKK.K......',
    '...KKbgbbKgbKbK.....',
    '..KbKcmmmmcccgKK....',
    '.KKgmmtttmmmccbbK...',
    'KbbmtttttttmmccKK...',
    'KKcmtttttttmmfccbK..',
    'bbgmmttttttmmfffK...',
    'KKcmmmmttmmmmffKfKK.',
    '.KccmmmmmmmmmffffffK',
    '..KccmmmmmmccFFFFFK.',
    '...KcccccccccFFFKK..',
    '....KcccccccccKK....',
    '....KttKKKKKttK.....',
    '.....KK.....KK......',
    '....................'
  ],
  // Head low, the snout up in the air, scent arcs fanning out above the nose
  sense: [
    '....................',
    '....................',
    '....................',
    '...........YY.YY....',
    '..........Y.....YY..',
    '........YY..yyh...Y.',
    '..........yy...yy..Y',
    '.......Y.y..yyy..y..',
    '.K.......y.yy..y..y.',
    'KbKKKKK....y...yy.y.',
    'KbbccccKK.KKKKK.y...',
    'bcmmgmmccKffKK......',
    'cmgmmmfffffffK......',
    'cmmmmmffKfffK.......',
    'mmmmmmffffFK........',
    'cgmmmmffFFK.........',
    'cmmmmmfFFcK.........',
    'ccmmmmfcccK.........',
    'bcccmccccK..........',
    'bccccccccK..........'
  ],
  // A fat green ground beetle seen from above
  eat: [
    '....................',
    '......K......KK.....',
    '......KKKKKKKK......',
    '.......KGGGGK.......',
    '.......KGGGGK.......',
    '.......KGGGGK.......',
    '......KGeeeGGK......',
    '..KKKKeeeeKeGGKKKK..',
    '..K..KehEeKeGGK..K..',
    '..K.KGeEEeKeEGGK..K.',
    '....KeeEEeKeEGGK....',
    '..KKKeeEEeKeeGGKKK..',
    '..K.KGeEEeKeeGGK.K..',
    '..K.KGeeeeKeGGGK..K.',
    '...KKGeeeeKeGGGKK...',
    '..KK.KGGeeKGGGK..K..',
    '..K..KGGGGKGGGK..K..',
    '..K...KGGGKGGK....K.',
    '.......KKKKKK.......',
    '....................'
  ],
  // Loose soil thrown up and an earthworm coming out of it
  dig: [
    '....................',
    '....................',
    '....................',
    '....................',
    '............KKK.....',
    '...........KhppK....',
    '....K.....KppKppK...',
    '...KmK...KhpKKpKcK..',
    '...KK....KppK.K.KK..',
    '..KcK...KhpK....KmK.',
    '...K.KKKKppKKK...K..',
    '....KbbbbppbbbKK....',
    '...KbccccmcccbbbK...',
    '..KbcccccccccccbbK..',
    '.KbccmcccccccmccbbK.',
    '.KbccccccccmccccbbK.',
    'KbcccccmcccccccccbbK',
    'KbbbbbbbbbbbbbbbbbbK',
    'bbbbbbbbbbbbbbbbbbbb',
    'KKKKKKKKKKKKKKKKKKKK'
  ],
  // Dry-stone steps with a golden arrow up
  climb: [
    '....................',
    '....................',
    '...KK...............',
    '..KyhK..............',
    '.KyyyyK.............',
    'KyyhyyyK...KKKKKKKK.',
    '.KyyyyK...KSSSSSSSSK',
    '.KyyyyK...KssssssssK',
    '.KyyyyK...KssssssssK',
    '.KyyyyKKKKKsssSssssK',
    '.KyyyySSSSSssssssssK',
    '..KKKKsssssssssssssK',
    '.....KsssssssssssssK',
    '.KKKKKsssSsssssssssK',
    'KSSSSSsssssssssssssK',
    'KssssssssssssssssssK',
    'KssssssssssssssssssK',
    'KsssSssssssssssssssK',
    'KssssssssssssssssssK',
    '.KKKKKKKKKKKKKKKKKK.'
  ],
  // One dry leaf to carry back to the nest
  leaf: [
    '....................',
    '...............KKKK.',
    '...........KKKKyhhK.',
    '.........KKyyyhhygK.',
    '.......KKyyhyygyOgK.',
    '......KyygyyyhyOOgK.',
    '.....KygyOyyhyOgOrK.',
    '....KygyOOyhyggOrK..',
    '....KygOyyhggOOrOK..',
    '...KygOOyhOOOOrOK...',
    '...KyOOyhOgOOorOK...',
    '...KOgyhggggorOK....',
    '...KOyhOOooorKK.....',
    '...KyhoooorKK.......',
    '...KroorKKK.........',
    '...KrKKK............',
    '..KrK...............',
    '.KrK................',
    '.KK.................',
    '....................'
  ],
  // A mound of autumn leaves with a dark way in
  nest: [
    '....................',
    '....................',
    '....................',
    '.........K..........',
    '........KhKKK.......',
    '.......KKoOooK......',
    '......KooOOOoyK.....',
    '.....KOoooOoyyyK....',
    '....KOOOoooooyooK...',
    '...KooOoyoooOooooK..',
    '..KooooyyyoOOOoOoK..',
    '..KoOoooyoooOoOOOoK.',
    '..KOOOoooooooooOooK.',
    '.KooOoooddddoooooooK',
    '.KoooooddddddooooyoK',
    '.KoOoooddddddoooyyyK',
    'KoOOOoddddddddoooyoK',
    'KooOooddddddddoooooK',
    '.KKKKKKddddddKKKKKK.',
    '.......KKddKK.......'
  ],
  // A brass magnifying glass
  inspect: [
    '....................',
    '.....KKKKKK.........',
    '...KKrrrrrrKK.......',
    '..KrrrWWWWrrrK......',
    '..KrrWWWWWWrrK......',
    '.KrrWhiiiWWWrrK.....',
    '.KrWiiiWWWWWWrK.....',
    '.KrWiiWWWWWWWrK.....',
    '.KrWWiWWWWWWWrK.....',
    '.KrWWWWWWWWWWrK.....',
    '.KrrWWWWWWWWrrK.....',
    '..KrrWWWWWWrrK......',
    '..KrrrWWWWrrrKK.....',
    '...KKrrrrrrKKRRK....',
    '.....KKKKKK.KrRRK...',
    '.............KrRRK..',
    '..............KrRRK.',
    '...............KrRRK',
    '................KrRR',
    '.................KrK'
  ],
  // A clear water drop
  drink: [
    '....................',
    '.........KK.........',
    '........KwwK........',
    '.......KwwwK........',
    '.......KwWWwK.......',
    '......KwwWWwwK......',
    '......KwWWWWwK......',
    '.....KwwWWWWWwK.....',
    '.....KwWiWWWWwK.....',
    '....KwwWWWWWWWwK....',
    '...KwwWiWWWWWWwwK...',
    '...KwwWiWWWWWWwwK...',
    '...KwwWiWWWWWWwwK...',
    '....KwWiWWWWWWwK....',
    '....KwwWWWWWWwwK....',
    '.....KwWWiWWWwK.....',
    '.....KwwwWWwwwK.....',
    '......KKwwwwKK......',
    '........KKKK........',
    '....................'
  ],
  // Waves, the wooden ramp out and an arrow up
  swim_exit: [
    '..........KyK.......',
    '.........KyyhK......',
    '........KyyyyyKK....',
    '.......KyyyyyyyyK...',
    '......KyyyyyyyyyK...',
    '.......KKKyyyyKK....',
    '.........KyyyyK.....',
    '.........KyyyyK.....',
    '..........KKKK....KK',
    '................KKtt',
    '...............KttmK',
    '..............KttmmK',
    '.............KttmcmK',
    'KKKKKKKK...KKtKmmcmK',
    'WWWWWWWWK.KttmmmmcmK',
    'WwwwWwwwWKttmmcmmcmK',
    'wwwwwwwwwttmmmcmmcmK',
    'wwWwwwWwwKmcmmcmmcmK',
    'wwwwwwwwwmmcmmcmmcmK',
    'KKKKKKKKKKKcKKcKKcK.'
  ],
  // Garden netting tearing open in a golden burst
  struggle: [
    '.KKKKKKKKKKKKKKKKKK.',
    'KnnnnnnnnnnnnnnnnnnK',
    'KnKKKnKKKnKKKKnKKKnK',
    'KnK.KnK.KnK..KnK.KnK',
    'KnKKKnKKKnKKKKnKKKnK',
    'KnnnnnnnnyynnnnnnnnK',
    'KnKKKnKKKyyKKKnKKKnK',
    'KnK.KnKKKyyKKKnK.KnK',
    'KnKKKnKyyhhyyKnKKKnK',
    'KnnyyyyyhhhhyyyyynnK',
    'KnKKKnyyhhhhyynKKKnK',
    'KnK.KnKKyhhyKKnK.KnK',
    'KnK.KnK.KyyK.KnK.KnK',
    'KnKKKnKKKyyKKKnKKKnK',
    'KnnnnnnnnyynnnnnnnnK',
    'KnKKKnKKKnKKKKnKKKnK',
    'KnK.KnK.KnK..KnK.KnK',
    'KnKKKnKKKnKKKKnKKKnK',
    'KnnnnnnnnnnnnnnnnnnK',
    '.KKKKKKKKKKKKKKKKKK.'
  ],
  // A comic speech bubble with three warm dots: talk to an animal
  talk: [
    '....................',
    '....................',
    '....KKKKKKKKKKKK....',
    '..KKhhhhhhhhhhhhKK..',
    '.KhhffffffffffffhhK.',
    '.KhffffffffffffffhK.',
    '.KhffffffffffffffhK.',
    '.KhffbbffbbffbbffhK.',
    '.KhffbbffbbffbbffhK.',
    '.KhffffffffffffffhK.',
    '.KhffggggggggggffhK.',
    '..KKggggggggggggKK..',
    '....KKKKKgggKKKK....',
    '........KggK........',
    '.......KggK.........',
    '......KggK..........',
    '......KKK...........',
    '....................',
    '....................',
    '....................'
  ],
  // A wooden notice board with a parchment note: read a sign
  read: [
    '....................',
    '..KKKKKKKKKKKKKKKK..',
    '.KmmmmmmmmmmmmmmmmK.',
    '.KmhhhhhhhhhhhhhhmK.',
    '.KmhffffffffffffhmK.',
    '.KmhfbbbbbbbbbbffmK.',
    '.KmhffffffffffffhmK.',
    '.KmhfbbbbbbbbffffmK.',
    '.KmhffffffffffffhmK.',
    '.KmhfbbbbbbffffffmK.',
    '.KmhffffffffffffhmK.',
    '.KmccccccccccccccmK.',
    '..KKKKKKKKKKKKKKKK..',
    '........KmcK........',
    '........KmcK........',
    '........KmcK........',
    '........KmcK........',
    '.......KKmcKK.......',
    '......KbbbbbbK......',
    '......KKKKKKKK......'
  ],
  // A paw marks the action key even when nothing is in reach.
  none: [
    '....................',
    '....................',
    '......ff....ff......',
    '.....ffff..ffff.....',
    '.....ffff..ffff.....',
    '.....ffff..ffff.....',
    '..ff..ff....ff..ff..',
    '.ffff..........ffff.',
    '.ffff...ffff...ffff.',
    '.ffff..ffffff..ffff.',
    '..ff..ffffffff..ff..',
    '.....ffffffffff.....',
    '....ffffffffffff....',
    '...ffffffffffffff...',
    '...ffffffffffffff...',
    '...ffffffffffffff...',
    '....fffff..fffff....',
    '.....fff....fff.....',
    '....................',
    '....................'
  ]
};

/** One <rect> per run of equal pixels in a row. */
function gridSvg(rows: readonly string[]): string {
  const rects: string[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const ch = row[x]!;
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== '.') rects.push(`<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${PALETTE[ch]}"/>`);
      x = end;
    }
  });
  return rects.join('');
}

const pictures = new Map<TouchIcon, HTMLImageElement>();

/**
 * A crisp pixel-art touch icon. The browser keeps reading its picture ready for as long as the element exists.
 * Reading it only when the first beetle turns up would hold up the game at that very moment.
 */
function picture(icon: TouchIcon): HTMLImageElement {
  let image = pictures.get(icon);
  if (!image) {
    image = new Image();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TOUCH_ICON_PX} ${TOUCH_ICON_PX}" shape-rendering="crispEdges">${gridSvg(GRIDS[icon])}</svg>`;
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    pictures.set(icon, image);
  }
  return image;
}

/** Has the browser read all icons ahead of their first use. */
export function prepareTouchIcons(): void {
  for (const icon of Object.keys(GRIDS) as TouchIcon[]) picture(icon);
}

/** CSS background value. */
export const touchIconUrl = (icon: TouchIcon): string => `url("${picture(icon).src}")`;
