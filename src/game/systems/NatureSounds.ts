// Short, reusable mono samples. Noise grains give each stroke a different texture.
export type ForageSound = 'sniff' | 'scent_hit' | 'discover' | 'collect' | 'scratch' | 'rummage' | 'wood_rustle' | 'pull';
export type NatureSound =
  | ForageSound
  | 'step' | 'branch' | 'uhu' | 'breath' | 'pulse' | 'ripple' | 'frog' | 'reeds' | 'car'
  | 'waal_bell' | 'cowbell' | 'church_bell' | 'stube_murmur';
export const natureRate = 22050;
const rate = natureRate;
const tau = Math.PI * 2;
const lengths: Record<NatureSound, number> = {
  sniff: .28, scent_hit: .39, discover: .51, collect: .35, scratch: .24, rummage: .43,
  wood_rustle: .39, pull: .32, step: .14, branch: .86, uhu: 1.65, breath: 4.8,
  pulse: .56, ripple: .89, frog: .72, reeds: 1.5, car: 1.55,
  waal_bell: 1.35, cowbell: 1.45, church_bell: 2.8, stube_murmur: 2.2
};

export const natureSounds = Object.keys(lengths) as NatureSound[];

export function natureSample(kind: NatureSound): Float32Array {
  const data = new Float32Array(Math.ceil(rate * lengths[kind]));
  function grain(at: number, duration: number, gain: number, low: number, high: number) {
    let slow = 0, fast = 0;
    const a = 1 - Math.exp(-tau * low / rate), b = 1 - Math.exp(-tau * high / rate);
    const start = Math.floor(at * rate);
    for (let i = 0; i < duration * rate && start + i < data.length; i++) {
      const noise = Math.random() * 2 - 1;
      slow += a * (noise - slow);
      fast += b * (noise - fast);
      data[start+i] = data[start+i]! + (fast - slow) * gain * Math.sin(Math.PI * i / (duration * rate));
    }
  }
  function tone(at: number, duration: number, gain: number, hz: number, drift: number, overtone = .12) {
    let phase = 0;
    const start = Math.floor(at * rate);
    for (let i = 0; i < duration * rate && start + i < data.length; i++) {
      const u = i / (duration * rate);
      phase += tau / rate * (hz + drift * u + .018 * hz * Math.sin(u * tau));
      data[start+i] = data[start+i]! + gain * Math.sin(Math.PI * u) ** 2 * (Math.sin(phase) + overtone * Math.sin(2 * phase));
    }
  }
  function bell(at: number, duration: number, gain: number, hz: number, partials: ReadonlyArray<readonly [number, number, number]>) {
    const start = Math.floor(at * rate);
    const total = Math.floor(duration * rate);
    for (let i = 0; i < total && start + i < data.length; i++) {
      const t = i / rate;
      const u = i / total;
      const edge = Math.min(1, i / (rate * .012)) * Math.min(1, (total - 1 - i) / (rate * .06));
      let sum = 0;
      for (const [ratio, amp, decay] of partials) {
        sum += amp * Math.exp(-t * decay) * Math.sin(tau * hz * ratio * t);
      }
      data[start + i] = data[start + i]! + gain * edge * (1 - u * .15) * sum;
    }
  }
  switch (kind) {
    case 'waal_bell':
      // Wooden hammer tap from the waterwheel followed by a clear small iron bell ring.
      grain(.01, .045, .36, 700, 2400);
      bell(.01, 1.32, .38, 528, [[1, 1, 2.8], [2.71, .42, 4.6], [4.18, .18, 7.2]]);
      break;
    case 'cowbell':
      // Two gentle hollow bronze clanks from a grazing Pinzgauer cow.
      grain(.02, .05, .22, 500, 1800);
      bell(.02, .68, .32, 396, [[1, 1, 4.2], [1.54, .58, 5.4], [2.42, .26, 7.8]]);
      grain(.56, .045, .18, 520, 1900);
      bell(.56, .84, .26, 422, [[1, 1, 3.8], [1.51, .52, 5.1], [2.36, .22, 7.4]]);
      break;
    case 'church_bell':
      // Distant South Tyrolean evening bell (Abendgeläut): deep hum with warm minor-third overtone.
      bell(.02, 2.75, .34, 220, [[1, .9, 1.15], [2, .75, 1.55], [2.38, .45, 1.9], [3, .32, 2.4], [4.02, .16, 3.2]]);
      break;
    case 'stube_murmur':
      // Muffled laughter and a soft Steirische-Harmonikas chord drifting out of the Buschenschank.
      grain(.04, 2.1, .34, 210, 740);
      grain(.35, .75, .24, 340, 1100);
      tone(.12, 1.35, .14, 294, 0, .24);
      tone(.16, 1.32, .11, 370, 0, .2);
      tone(.85, 1.22, .13, 330, 0, .22);
      tone(.88, 1.18, .1, 440, 0, .18);
      break;
    case 'uhu':
      tone(0, .48, .74, 335, -35);
      tone(.39, .87, .55, 292, -44);
      grain(.33, .85, .17, 200, 520);
      tone(.89, .74, .065, 285, -36);
      break;
    case 'breath':
      grain(0, 1.47, 1.5, 210, 910);
      grain(1.7, 2.45, 1.6, 90, 530);
      break;
    case 'pulse':
      tone(0, .18, .8, 92, -38);
      tone(.21, .14, .49, 112, -33);
      break;
    case 'frog':
      for (let i = 0; i < 13; i++) tone(.048*i, .072, .36, 490 + 60*Math.sin(i*.4), -84, .63);
      break;
    case 'reeds':
      grain(0, .74, .41, 1200, 4800);
      grain(.33, 1.09, .29, 650, 3100);
      for (let i = 0; i < 10; i++) grain(.12*i, .093, .22, 1850, 6300);
      break;
    case 'car':
      // Low passing engine hum + tire-on-asphalt whoosh (fades smoothly at both ends).
      tone(0, 1.55, .26, 94, -26, .42);
      grain(0, 1.55, .74, 110, 920);
      grain(.22, 1.08, .38, 420, 1850);
      break;
    case 'ripple':
      grain(0, .84, .45, 290, 2300);
      for (let i = 0; i < 14; i++) tone(.05*i, .057, .12, 340 + Math.random()*970, 210);
      break;
    case 'branch':
      for (let i = 0; i < 23; i++) {
        const at = .016*i + .0007*i*i;
        tone(at, .074, .2, 355 - i*6, -32, .51);
        grain(at, .034, .33, 470, 3400);
      }
      break;
    case 'sniff':
    case 'scent_hit':
      grain(0, .17, .86, 650, 3100);
      grain(.035, .13, .52, 2200, 5800);
      if (kind === 'scent_hit') grain(.19, .16, 1, 950, 3700);
      break;
    case 'discover':
    case 'collect':
    case 'pull':
      grain(0, .21, .73, 230, 2350);
      tone(.12, .095, .48, 240, 260);
      if (kind === 'collect') grain(.17, .14, .7, 500, 3200);
      if (kind === 'discover') tone(.14, .35, .19, 988, 5);
      break;
    default: {
      const length = lengths[kind];
      const woody = kind === 'wood_rustle';
      grain(0, length, .66, 140, woody ? 930 : 2600);
      for (let i = 0; i < length*65; i++) {
        const at = Math.random() * (length - .05);
        grain(at, .009 + Math.random()*.039, .46, 1300, kind === 'scratch' ? 7700 : 4900);
      }
      if (woody) tone(.04, .09, .42, 183, -29);
    }
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i]!);
  return data;
}

// Crossfade the tail into the head so the wind stays continuous at the loop point.
export function canopy(water: boolean): Float32Array[] {
  const length = rate * (water ? 7 : 11);
  return [0, 1].map(ch => {
    const data = new Float32Array(length);
    // The gusts change over seconds: a sine for every sample would cost a phone a second at the start of the game.
    const gust = (t: number) => water ? .42 + .17*Math.sin(7*t+ch)
      : .65 + .22*Math.sin(1.7*t + ch*.43) + .1*Math.sin(4.1*t + ch);
    let low = 0, mid = 0, air = 0, swell = 0, rise = 0;
    for (let i = 0; i < length + rate; i++) {
      if (i % 64 === 0) {
        swell = gust(i/rate);
        rise = (gust((i+64)/rate) - swell)/64;
      } else swell += rise;
      const n = Math.random()*2 - 1;
      low += .015*(n-low);
      mid += .084*(n-mid);
      air += .42*(n-air);
      const sample = (water ? air-mid : low*2 + mid*.29 + air*.055)*swell;
      const j = i < length ? i : i - length;
      const blend = i < rate ? i/rate : i >= length ? 1-j/rate : 1;
      data[j] = data[j]! + sample*blend;
    }
    return data;
  });
}
