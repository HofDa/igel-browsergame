import type { BirdSong } from '../systems/BirdSongs';

/** Frame size and ground anchor of the bird sheets (see `tools/animation/birds.py`). */
export const BIRD_FRAMES = {
  small: { frame: [96, 88], anchor: [48, 68] },
  large: { frame: [176, 136], anchor: [88, 108] }
} as const;

interface Species {
  /** German name shown in the game. */
  title: string;
  /** Its call in BirdSongs. */
  song: BirdSong;
  /** Distance of one hop in world pixels. */
  hop: number;
  /** Pigeon-sized and larger birds have a larger frame so their wings fit. */
  large?: true;
}

/**
 * Every bird whose call plays in the valley, drawn by `tools/animation/birds.py` into creatures/bird_<name>.
 * The order follows the tracks of BirdSongs.
 */
export const BIRD_SPECIES = {
  blackbird: { title: 'Amsel', song: 'blackbird', hop: 11 },
  great_tit: { title: 'Kohlmeise', song: 'great_tit', hop: 8 },
  robin: { title: 'Rotkehlchen', song: 'robin', hop: 9 },
  chaffinch: { title: 'Buchfink', song: 'chaffinch', hop: 8 },
  sparrow: { title: 'Italiensperling', song: 'italian_sparrow', hop: 8 },
  blue_tit: { title: 'Blaumeise', song: 'blue_tit', hop: 7 },
  song_thrush: { title: 'Singdrossel', song: 'song_thrush', hop: 11 },
  wren: { title: 'Zaunkönig', song: 'wren', hop: 6 },
  chiffchaff: { title: 'Zilpzalp', song: 'chiffchaff', hop: 7 },
  nuthatch: { title: 'Kleiber', song: 'nuthatch', hop: 8 },
  cuckoo: { title: 'Kuckuck', song: 'cuckoo', hop: 12, large: true },
  wood_pigeon: { title: 'Ringeltaube', song: 'wood_pigeon', hop: 13, large: true },
  green_woodpecker: { title: 'Grünspecht', song: 'green_woodpecker', hop: 13, large: true },
  goldfinch: { title: 'Stieglitz', song: 'goldfinch', hop: 7 },
  kingfisher: { title: 'Eisvogel', song: 'kingfisher', hop: 7 },
  grey_wagtail: { title: 'Gebirgsstelze', song: 'grey_wagtail', hop: 9 },
  mallard: { title: 'Stockente', song: 'mallard', hop: 12, large: true },
  scops_owl: { title: 'Zwergohreule', song: 'scops_owl', hop: 8 },
  little_owl: { title: 'Steinkauz', song: 'little_owl', hop: 9 },
  nightjar: { title: 'Ziegenmelker', song: 'nightjar', hop: 8, large: true },
  tawny_owl: { title: 'Waldkauz', song: 'tawny_owl', hop: 12, large: true },
  long_eared_owl: { title: 'Waldohreule', song: 'long_eared_owl', hop: 12, large: true },
  great_spotted_woodpecker: { title: 'Buntspecht', song: 'great_spotted_woodpecker', hop: 9 },
  black_woodpecker: { title: 'Schwarzspecht', song: 'black_woodpecker', hop: 14, large: true },
  coal_tit: { title: 'Tannenmeise', song: 'coal_tit', hop: 7 },
  crested_tit: { title: 'Haubenmeise', song: 'crested_tit', hop: 7 },
  eurasian_jay: { title: 'Eichelhäher', song: 'eurasian_jay', hop: 13, large: true },
  raven: { title: 'Kolkrabe', song: 'raven', hop: 16, large: true },
  white_throated_dipper: { title: 'Wasseramsel', song: 'white_throated_dipper', hop: 9 },
  white_wagtail: { title: 'Bachstelze', song: 'white_wagtail', hop: 9 },
  coot: { title: 'Blässhuhn', song: 'coot', hop: 12, large: true },
  moorhen: { title: 'Teichhuhn', song: 'moorhen', hop: 12, large: true },
  greenfinch: { title: 'Grünfink', song: 'greenfinch', hop: 8 },
  black_redstart: { title: 'Hausrotschwanz', song: 'black_redstart', hop: 9 },
  common_redstart: { title: 'Gartenrotschwanz', song: 'common_redstart', hop: 9 },
  blackcap: { title: 'Mönchsgrasmücke', song: 'blackcap', hop: 8 },
  collared_dove: { title: 'Türkentaube', song: 'collared_dove', hop: 12, large: true },
  starling: { title: 'Star', song: 'starling', hop: 10 },
  barn_swallow: { title: 'Rauchschwalbe', song: 'barn_swallow', hop: 6 },
  common_swift: { title: 'Mauersegler', song: 'common_swift', hop: 5 }
} as const satisfies Record<string, Species>;

export type BirdName = keyof typeof BIRD_SPECIES;
export const BIRD_NAMES = Object.keys(BIRD_SPECIES) as BirdName[];

export function birdSheet(name: BirdName) {
  const species: Species = BIRD_SPECIES[name];
  const { frame, anchor } = BIRD_FRAMES[species.large ? 'large' : 'small'];
  return { ...species, key: `art_bird_${name}`, path: `creatures/bird_${name}`, frame, anchor };
}
