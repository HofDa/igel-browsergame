import type { InteractionAction } from '../systems/InteractionTargets';

export type TouchIcon = InteractionAction | 'curl' | 'uncurl' | 'sense' | 'none';

/** Pixel icons: '#' light, 'o' gold, '.' empty. A dark rim is added so they read by day and by night. */
const ART: Readonly<Record<TouchIcon, readonly string[]>> = {
  // Spiny ball
  curl: ['....#..#....', '.#..##.#.#..', '..########..', '#.#oo##oo##.', '.##########.', '##o##oo##o##', '.##########.', '##oo##oo###.', '.##########.', '..#######.#.', '.#.##.##....', '....#..#....'],
  // Hedgehog on its feet
  uncurl: ['............', '...#.#.#....', '..#######...', '.#########..', '##########o.', '#########ooo', '########o#oo', '########oooo', '.#######ooo.', '..oo..oo....', '............', '............'],
  // Snout from the side, with scent rising
  sense: ['........o..o', '.......o..o.', '........o..o', '.......o..o.', '#...........', '####........', '#######.....', '#########ooo', '#########ooo', '#######.....', '####........', '#...........'],
  // Beetle
  eat: ['...#....#...', '....#..#....', '.....oo.....', '#...oooo...#', '.#.######.#.', '..###oo###..', '###.#oo#.###', '..###oo###..', '.#.##oo##.#.', '#..######..#', '....####....', '............'],
  // Paw
  dig: ['............', '...##..##...', '...##..##...', '.#..#..#..#.', '##........##', '##..####..##', '...######...', '..########..', '..########..', '..###..###..', '............', '............'],
  // Arrow over a wall
  climb: ['.....o......', '....ooo.....', '...ooooo....', '.....o......', '.....o......', '............', '############', '#..#..#..#.#', '############', '##..#..#..##', '############', '............'],
  // Leaf nest
  nest: ['............', '......#.....', '.....##.....', '....####....', '...######...', '..###oo###..', '.###oooo###.', '.##oooooo##.', '###oooooo###', '##oooooooo##', '............', '............'],
  // Magnifying glass
  inspect: ['...####.....', '..#oooo#....', '.#oooooo#...', '.#oooooo#...', '.#oooooo#...', '.#oooooo#...', '..#oooo#....', '...######...', '.......###..', '........###.', '.........##.', '............'],
  // Drop
  drink: ['.....##.....', '.....##.....', '....####....', '....####....', '...######...', '..########..', '..#o######..', '..#o######..', '..##o#####..', '...######...', '....####....', '............'],
  // Out of the water
  swim_exit: ['.......o....', '......ooo...', '.....ooooo..', '.......o....', '.......o....', '.......o....', '............', '.##...##...#', '#..###..###.', '............', '.##...##...#', '#..###..###.'],
  // Net
  struggle: ['#..#..#..#..', '.##.##.##.#.', '.##.##.##.#.', '#..#oo#..#..', '.##oooo##.#.', '.#oooooo#.#.', '#.oooooo.#..', '.#oooooo#.#.', '.##oooo##.#.', '#..#oo#..#..', '.##.##.##.#.', '#..#..#..#..'],
  none: ['............', '............', '............', '............', '............', '....####....', '....####....', '............', '............', '............', '............', '............']
};

const cache = new Map<TouchIcon, string>();

/** CSS background value for an icon. */
export function touchIconUrl(icon: TouchIcon): string {
  const cached = cache.get(icon);
  if (cached) return cached;
  const rows = ART[icon];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 14;
  const pen = canvas.getContext('2d');
  if (!pen) return 'none';
  const paint = (colour: string, offsets: ReadonlyArray<readonly [number, number]>): void => {
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      pen.fillStyle = colour || (ch === 'o' ? '#f3c860' : '#fbf3d8');
      for (const [dx, dy] of offsets) pen.fillRect(x + 1 + dx, y + 1 + dy, 1, 1);
    }));
  };
  paint('#14211a', [[-1, 0], [1, 0], [0, -1], [0, 1]]);
  paint('', [[0, 0]]);
  const url = `url(${canvas.toDataURL()})`;
  cache.set(icon, url);
  return url;
}
