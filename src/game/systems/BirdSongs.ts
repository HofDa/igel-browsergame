// Stylized calls for the valley. Each stroke follows a pitch contour in Hz.
// Times are seconds. Roughness adds a second voice and breath to harsher calls.
type Stroke = (at: number, length: number, contour: number[], level?: number, roughness?: number) => void;

const songs = {
  blackbird(s) {
    s(0, .28, [1550, 2020, 1980, 1650]);
    s(.32, .16, [2200, 2520, 2210], .8);
    s(.52, .31, [1800, 1560, 1540, 2080]);
    s(.92, .17, [2500, 3100, 2300], .65);
    for (let i=0; i<5; i++) s(1.13+i*.057, .05, [3400+i*180, 2600], .39, .25);
  },
  great_tit(s) {
    for (let i=0; i<4; i++) {
      s(i*.39, .105, [4650, 4500, 4150], .78);
      s(i*.39+.15, .16, [3150, 2890, 2830]);
    }
  },
  robin(s) {
    s(0, .19, [5100, 5330, 5070], .52);
    s(.28, .13, [3600, 4050, 3010]);
    for (let i=0; i<7; i++) s(.44+i*.048, .042, [3800-i*180, 2700-i*100], .68);
    s(.94, .17, [2450, 2750, 3540]);
    s(1.16, .22, [4330, 4100, 4650, 4200], .6);
  },
  chaffinch(s) {
    for (let i=0; i<14; i++) {
      const high = 4850 - Math.floor(i/5)*850;
      s(.106*i-.002*i*i, .049, [high, high+140, high-790], .78, .12);
    }
    s(1.13, .14, [2150, 3270, 2020]);
    s(1.3, .23, [2700, 1850, 4300, 3600], 1, .32);
  },
  italian_sparrow(s) {
    s(0, .135, [2600, 3800, 3200, 2800], 1, .76);
    s(.29, .11, [3300, 4180, 3000], .73, .68);
    s(.79, .16, [2450, 3670, 3310, 2750], .94, .8);
  },
  blue_tit(s) {
    s(0, .105, [6600, 6020], .62);
    s(.17, .11, [6560, 5900], .65);
    for (let i=0; i<11; i++) s(.35+i*.045, .041, [5100, 4150-i*48], .68-i*.027, .22);
  },
  song_thrush(s) {
    for (let i=0; i<3; i++) {
      s(i*.53, .14, [1980, 3150, 3100]);
      s(i*.53+.16, .2, [2460, 2120, 1870, 2900], .9);
    }
  },
  wren(s) {
    s(0, .1, [3850, 6150, 5420]);
    s(.13, .13, [4700, 3070, 4920]);
    for (let i=0; i<16; i++) s(.29+i*.038, .034, [5300, 2950, 4260], .76, .23);
    for (let i=0; i<4; i++) s(.94+i*.104, .082, [3250, 5700-i*240, 3700]);
  },
  chiffchaff(s) {
    [0, 1, 0, 0, 1, 0, 1].forEach((low, i) =>
      s(i*.31, .12, low ? [3650, 3260, 2610] : [4320, 4850, 3260], .86, .17));
  },
  nuthatch(s) {
    for (let i=0; i<5; i++) s(i*.225, .156, [1630, 1860, 2510+i*38], 1, .21);
  },
  cuckoo(s) {
    for (const t of [0, 1.24]) {
      s(t, .21, [625, 660, 614]);
      s(t+.25, .34, [532, 520, 485], .9);
    }
  },
  wood_pigeon(s) {
    s(0, .2, [430, 460, 412], .68);
    s(.23, .48, [455, 540, 523, 420], 1, .18);
    s(.76, .24, [421, 405], .65);
    s(1.24, .26, [395, 430, 399], .83);
    s(1.62, .32, [392, 378, 345], .72);
  },
  green_woodpecker(s) {
    for (let i=0; i<10; i++) s(i*.152, .116, [1650-i*54, 2090-i*65, 1380-i*52], 1-i*.045, .53);
  },
  goldfinch(s) {
    [3250, 4900, 4100, 3150, 4550, 3920, 4980, 3350].forEach((hz, i) =>
      s(i*.101+(i>3 ? .18 : 0), .086, [hz, hz+820, hz-340], .8, .26));
    s(1.07, .19, [3600, 2840, 3920, 3200], .85, .62);
  },
  kingfisher(s) {
    s(0, .23, [4850, 6010, 5790, 4940], .75);
    s(.42, .17, [4980, 5850, 5220], .55);
  },
  grey_wagtail(s) {
    for (const t of [0, .71]) {
      s(t, .074, [4300, 5630, 4680], .88, .22);
      s(t+.103, .091, [4550, 5020, 3320], .77, .31);
    }
  },
  mallard(s) {
    for (let i=0; i<5; i++) s(i*.33, .25-i*.018, [410, 595-i*22, 428, 335], .87-i*.12, 1);
  },
  scops_owl(s) {
    s(0, .28, [1460, 1410, 1380, 1270]);
    s(2.23, .29, [1450, 1400, 1360, 1260], .86);
  },
  little_owl(s) {
    s(0, .46, [790, 940, 1190, 1140, 870], 1, .32);
    s(1.02, .38, [850, 1240, 1170, 1030], .74, .28);
  },
  nightjar(s) {
    for (let i=0; i<58; i++) {
      const hz = i<32 ? 1670 : 1320;
      s(i<32 ? i*.031 : .992+(i-32)*.043, .03, [hz, hz+260, hz-190],
        .58*Math.sin(Math.PI*(i+1)/59), .92);
    }
  },
  tawny_owl(s) {
    s(0, .51, [415, 475, 493, 456, 385], 1, .14);
    s(1.09, .12, [435, 491, 467], .7);
    s(1.29, .16, [455, 508, 470], .85);
    s(1.48, 1.15, [490, 512, 491, 501, 470, 416, 358], .98, .21);
  },
  long_eared_owl(s) {
    for (const t of [0, 2.15]) s(t, .35, [294, 338, 332, 308, 278], 1, .12);
  },
  great_spotted_woodpecker(s) {
    // A sharp contact call followed by an accelerating drum roll.
    s(0, .074, [1900, 3180, 1670], .87, .83);
    for (let i=0; i<13; i++) {
      s(.43+i*.059-i*i*.00081, .033, [1560, 740, 410], .94-i*.046, .86);
    }
  },
  black_woodpecker(s) {
    for (let i=0; i<7; i++) {
      s(i*.162, .119, [1320, 1890-i*43, 1390, 980], .92-i*.039, .4);
    }
  },
  coal_tit(s) {
    for (let i=0; i<5; i++) {
      s(i*.28, .089, [3950, 5470, 5280], .73);
      s(i*.28+.118, .097, [5500, 5020, 4130], .85);
    }
  },
  crested_tit(s) {
    s(0, .082, [6350, 7220, 6030], .6);
    s(.137, .076, [6100, 6900, 5840], .7);
    for (const t of [.29, .77]) {
      for (let i=0; i<8; i++) s(t+i*.036, .032, [2920-i*74, 1730, 2070], .8, .68);
    }
  },
  eurasian_jay(s) {
    s(0, .51, [980, 1520, 1340, 1470, 1040, 760], .84, 1);
    s(.82, .42, [1170, 1610, 1390, 1230, 890], .72, 1);
  },
  raven(s) {
    s(0, .49, [510, 620, 480, 350, 290], .88, .94);
    s(.83, .36, [415, 546, 408, 275], .77, .87);
  },
  white_throated_dipper(s) {
    for (const t of [0, .24, .93]) s(t, .118, [4350, 5520, 4870, 4030], .8, .47);
    s(1.13, .091, [4600, 5360, 4260], .64, .37);
  },
  white_wagtail(s) {
    for (const t of [0, .86]) {
      s(t, .094, [3440, 4820, 4320], .88, .36);
      s(t+.111, .138, [3990, 3030, 2740, 3730], .74, .19);
    }
  },
  coot(s) {
    s(0, .16, [1040, 2090, 1720, 1440], .92, .57);
    s(.52, .108, [1380, 2240, 1600], .83, .49);
    s(.78, .122, [1420, 2180, 1740], .73, .52);
  },
  moorhen(s) {
    s(0, .38, [640, 790, 1310, 1770, 1860, 1530], .85, .64);
    for (let i=0; i<4; i++) s(.64+i*.195, .116, [790, 1140, 718], .85-i*.09, .73);
  },
  greenfinch(s) {
    for (let i=0; i<4; i++) s(i*.125, .094, [2820, 3640, 2670], .7, .23);
    s(.7, .83, [2810, 3110, 2870, 2510, 2020, 1630], .78, .96);
  },
  black_redstart(s) {
    s(0, .177, [3420, 4380, 3940]);
    s(.23, .144, [3870, 2760, 3620]);
    for (let i=0; i<17; i++) s(.72+i*.026, .024, [4500, 2410+i*85], .46, .97);
    s(1.27, .139, [3570, 2660, 3310]);
    s(1.48, .18, [4520, 3160, 2590]);
  },
  common_redstart(s) {
    s(0, .24, [4210, 4400, 4150], .78);
    for (let i=0; i<3; i++) s(.31+i*.113, .09, [3610, 2470, 2840], .88);
    s(.78, .136, [2570, 3480, 4190]);
    s(.96, .184, [3610, 2840, 4090, 3250], .82, .31);
  },
  blackcap(s) {
    for (let i=0; i<6; i++) s(i*.073, .064, [2460+i*170, 4180, 2880], .46, .39);
    s(.51, .16, [2050, 2810, 2380]);
    s(.71, .195, [2480, 1810, 2220, 3310]);
    s(.94, .137, [3160, 2470, 2700]);
    s(1.13, .26, [1860, 2580, 3160, 2570, 2010]);
  },
  collared_dove(s) {
    for (const t of [0, 1.42]) {
      s(t, .23, [492, 531, 499], .78);
      s(t+.265, .51, [542, 601, 589, 546], 1, .1);
      s(t+.93, .204, [508, 487, 469], .56);
    }
  },
  starling(s) {
    s(0, .48, [1780, 2200, 3540, 4520, 4930], .87);
    for (let i=0; i<6; i++) s(.62+i*.071, .044, [2280, 1050, 690], .75, .85);
    s(1.21, .29, [5230, 4700, 3750, 1880], .72);
    s(1.56, .13, [1350, 2310, 1590], .8, .68);
  },
  barn_swallow(s) {
    [3520, 4710, 2690, 3340, 4350, 2930, 3860, 2520].forEach((hz, i) =>
      s(i*.118, .099, [hz, hz+820, hz-540, hz+190], .8, .17));
    for (let i=0; i<12; i++) s(.99+i*.032, .029, [3180-i*72, 1720], .71-i*.029, .72);
  },
  common_swift(s) {
    s(0, .69, [4130, 5790, 6720, 6570, 5490, 3680], .67, .59);
    s(.84, .56, [4680, 6130, 6390, 5870, 4170], .55, .51);
  }
} satisfies Record<string, (stroke: Stroke) => void>;

export type BirdSong = keyof typeof songs;
export const nightBirds: BirdSong[] = ['scops_owl', 'little_owl', 'nightjar', 'tawny_owl', 'long_eared_owl'];
export const birdTracks = Object.keys(songs) as BirdSong[];
export const morningBirds = birdTracks.filter(key => !nightBirds.includes(key));
export const birdRate = 24000;
export const isBird = (name: string): name is BirdSong => Object.hasOwn(songs, name);

export function renderBird(song: BirdSong) {
  const strokes: Parameters<Stroke>[] = [];
  songs[song]((...stroke) => strokes.push(stroke));
  const end = Math.max(...strokes.map(([at, length]) => at + length));
  const data = new Float32Array(Math.ceil((end + .04)*birdRate));
  const tau = Math.PI*2;
  for (const [at, length, pitch, level = 1, rough = .04] of strokes) {
    const start = Math.round(at*birdRate);
    const count = Math.round(length*birdRate);
    let phase = 0, second = 0;
    for (let i=0; i<count; i++) {
      const t = i/birdRate, u = i/count;
      const pos = u*(pitch.length-1), j = Math.floor(pos);
      const hz = pitch[j]! + (pitch[j+1]! - pitch[j]!)*(pos-j);
      const breath = Math.random()*2-1;
      const step = tau*hz/birdRate;
      phase += step*(1 + .007*Math.sin(tau*19*t) + rough*.09*breath);
      second += step*(1.042 + rough*.037*Math.sin(tau*37*t));
      const envelope = Math.sin(Math.PI*u)**.65 * (1.24-.48*u);
      let voice = Math.sin(phase) + rough*(.55*Math.sin(second) + .11*breath);
      // Fade upper harmonics before Nyquist on high whistles.
      for (let h=2; h<=5; h++) {
        const weight = Math.min(1, (11000-h*hz)/1500);
        if (weight <= 0) break;
        voice += weight*(.08+rough*1.25)/h*Math.sin(h*phase);
      }
      data[start+i] = data[start+i]! + .36*level*envelope*voice;
    }
  }
  return data;
}
