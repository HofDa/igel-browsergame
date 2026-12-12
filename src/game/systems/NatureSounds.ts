// Short, reusable mono samples. Noise grains give each stroke a different texture.
export type ForageSound = 'sniff' | 'scent_hit' | 'discover' | 'collect' | 'scratch' | 'rummage' | 'wood_rustle' | 'pull';
export type NatureSound = ForageSound | 'step' | 'branch' | 'uhu' | 'breath' | 'pulse' | 'ripple' | 'frog' | 'reeds' | 'car';
const rate = 22050;
const tau = Math.PI * 2;
const lengths: Record<NatureSound, number> = {
  sniff: .28, scent_hit: .39, discover: .51, collect: .35, scratch: .24, rummage: .43,
  wood_rustle: .39, pull: .32, step: .14, branch: .86, uhu: 1.65, breath: 4.8,
  pulse: .56, ripple: .89, frog: .72, reeds: 1.5, car: 1.55
};

export function natureSample(ctx: BaseAudioContext, kind: NatureSound) {
  const buffer = ctx.createBuffer(1, Math.ceil(rate * lengths[kind]), rate);
  const data = buffer.getChannelData(0);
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
  switch (kind) {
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
  return buffer;
}

// Crossfade the tail into the head so the wind stays continuous at the loop point.
export function canopy(ctx: BaseAudioContext, water: boolean) {
  const length = rate * (water ? 7 : 11);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let low = 0, mid = 0, air = 0;
    for (let i = 0; i < length + rate; i++) {
      const n = Math.random()*2 - 1;
      low += .015*(n-low);
      mid += .084*(n-mid);
      air += .42*(n-air);
      const t = i/rate;
      const swell = .65 + .22*Math.sin(1.7*t + ch*.43) + .1*Math.sin(4.1*t + ch);
      const sample = water ? (air-mid)*(.42 + .17*Math.sin(7*t+ch)) : (low*2 + mid*.29 + air*.055)*swell;
      const j = i % length;
      const blend = i < rate ? i/rate : i >= length ? 1-j/rate : 1;
      data[j] = data[j]! + sample*blend;
    }
  }
  return buffer;
}
