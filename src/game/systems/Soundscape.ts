import { morningBirds, nightBirds, type BirdSong } from './BirdSongs';
import type { NightPhase } from './TimeSystem';
import { waalDistance, lindenWaterDistance, waalPathDistance, wading } from '../config/valleyHabitats';
import { owlPerch } from '../config/owlOak';
import { stretchAt, stretchById, wx } from '../config/worldLayout';
import { GARDEN_POND } from '../config/waterGarden';
import type { WorldPoint } from '../config/worldData';
import type { MicroSoundKind } from './WildlifeMicroEvents';
import { eventSounds } from './EventSounds';
import { natureSounds, type NatureSound } from './NatureSounds';
import { prepareSounds, soundBuffer, soundReady } from './SoundBank';

type Cue = BirdSong | NatureSound | Extract<MicroSoundKind, 'leaf_rustle_distant' | 'distant_dog_bark' | 'cricket_chirp' | 'dawn_birdsong' | 'sparrow_chirp' | 'hedgehog_snort' | 'rain_patter'>;
type Scene = 'outside' | 'quiet' | 'nest' | 'spring';

const waterBirds: BirdSong[] = ['kingfisher', 'grey_wagtail', 'mallard', 'white_throated_dipper', 'white_wagtail', 'coot', 'moorhen'];
const woodlandBirds: BirdSong[] = [
  'nuthatch', 'green_woodpecker', 'cuckoo', 'song_thrush', 'wren', 'great_spotted_woodpecker',
  'black_woodpecker', 'coal_tit', 'crested_tit', 'eurasian_jay', 'raven'
];
const gardenBirds = morningBirds.filter(b => !waterBirds.includes(b) && !woodlandBirds.includes(b));
const duskBirds: BirdSong[] = ['blackbird', 'robin', 'song_thrush', 'wood_pigeon', 'black_redstart', 'common_swift', ...nightBirds];

export class Soundscape {
  readonly master: GainNode;
  private readonly trees?: GainNode;
  private readonly water?: GainNode;
  private foreground: GainNode;
  private scene: Scene = 'outside';
  private nextCall = 1;
  private nextBird = 2;
  private lastBird?: BirdSong;
  private nextStep = 0;
  private nextPulse = 0;
  private nextBreath = 0;
  private nextOwl = 0;
  private nextCar = 0;
  private nextLocal = 0;
  private waterLevel = 0;
  private woods = 0;

  constructor(private ctx: AudioContext, private wildlife: (kind: MicroSoundKind) => AudioBuffer, ambient = true) {
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.foreground = ctx.createGain();
    this.foreground.connect(this.master);
    if (!ambient) return;
    this.trees = this.silence();
    this.water = this.silence();
    this.mix();
    void this.startLoops();
  }

  private silence() {
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.master);
    return gain;
  }

  /** Wind and water come in as soon as they are rendered; everything else follows before it is needed. */
  private async startLoops() {
    await prepareSounds(['wind', 'water']);
    if (this.ctx.state === 'closed') return;
    for (const [name, gain] of [['wind', this.trees], ['water', this.water]] as const) {
      const source = this.ctx.createBufferSource();
      source.buffer = soundBuffer(this.ctx, name);
      source.loop = true;
      source.connect(gain!);
      source.start();
    }
    void prepareSounds([...eventSounds, ...natureSounds, ...gardenBirds, ...nightBirds, ...waterBirds, ...woodlandBirds]);
  }

  private mix() {
    const t = this.ctx.currentTime;
    const outside = this.scene === 'outside';
    const wind = outside ? .099 + .054*this.woods : this.scene === 'spring' ? .083 : .037;
    this.trees?.gain.setTargetAtTime(wind, t, .45);
    this.water?.gain.setTargetAtTime(outside ? this.waterLevel*.115 : 0, t, .32);
  }

  private sample(kind: Cue) {
    switch (kind) {
      case 'leaf_rustle_distant': case 'distant_dog_bark': case 'cricket_chirp':
      case 'dawn_birdsong': case 'sparrow_chirp': case 'hedgehog_snort': case 'rain_patter':
        return this.wildlife(kind);
      default:
        return soundBuffer(this.ctx, kind);
    }
  }

  play(kind: Cue, volume: number, pan = 0, delay = 0, steadyPitch = false) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.sample(kind);
    source.playbackRate.value = steadyPitch ? 1 : .94 + Math.random()*.12;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    if (pan && this.ctx.createStereoPanner) {
      const stereo = this.ctx.createStereoPanner();
      stereo.pan.value = Math.max(-1, Math.min(1, pan));
      gain.connect(stereo).connect(this.foreground);
    } else gain.connect(this.foreground);
    source.start(this.ctx.currentTime + delay);
  }

  // A shared phrase, resolved an octave higher when Toni returns.
  music(notes: number[], beat = .53, level = .045) {
    const ctx = this.ctx;
    notes.forEach((hz, i) => {
      const start = ctx.currentTime + beat*i;
      for (const [ratio, amp, decay] of [[1, 1, 3.6], [2.002, .29, 2], [3.01, .1, 1]] as const) {
        const voice = ctx.createOscillator();
        const gain = ctx.createGain();
        voice.frequency.value = hz*ratio;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(level*amp, start + .024);
        gain.gain.exponentialRampToValueAtTime(.0001, start + decay*beat);
        voice.connect(gain).connect(this.foreground);
        voice.start(start);
        voice.stop(start + decay*beat);
      }
    });
  }

  change(scene: Scene) {
    if (this.scene === scene) return;
    this.scene = scene;
    const t = this.ctx.currentTime;
    // Fade out even scheduled notes and long breaths from the previous scene.
    const old = this.foreground;
    old.gain.setTargetAtTime(0, t, .04);
    this.foreground = this.ctx.createGain();
    this.foreground.connect(this.master);
    this.mix();
    this.nextCall = t + 1.6;
    this.nextBird = t + 2;
    this.nextLocal = t + 2.4;
    if (scene === 'nest') {
      this.nextPulse = this.nextBreath = t;
    } else if (scene === 'spring') {
      this.music([196, 294, 370, 392, 588], .61);
      this.bird(morningBirds, .19, -.46);
      this.nextCall = t + 3;
      this.play('hedgehog_snort', .32, .24, .83);
    }
  }

  private bird(pool: BirdSong[], volume: number, pan: number) {
    const choices = pool.filter(b => b !== this.lastBird && soundReady(b));
    const song = choices[Math.floor(Math.random()*choices.length)];
    if (!song) return;
    this.lastBird = song;
    this.play(song, volume, pan);
  }

  update(p: WorldPoint, speed: number, rain: boolean, phase: NightPhase = 'NIGHT') {
    const t = this.ctx.currentTime;
    if (this.scene === 'quiet') return;
    if (this.scene === 'nest') {
      if (t >= this.nextPulse) {
        this.play('pulse', .095);
        this.nextPulse = t + 7.5;
      }
      if (t >= this.nextBreath) {
        this.play('breath', .15);
        this.nextBreath = t + 5.2;
      }
      return;
    }
    const pan = () => Math.random()*1.5 - .75;
    if (this.scene === 'spring') {
      if (t >= this.nextCall) {
        this.bird(morningBirds, .14, pan());
        this.nextCall = t + 2 + Math.random()*3;
      }
      return;
    }

    const body = GARDEN_POND.geometry;
    const dx = Math.max(0, body.x-p.x, p.x-body.x-body.width);
    const dy = Math.max(0, body.y-p.y, p.y-body.y-body.height);
    const pond = Math.max(0, 1-Math.hypot(dx, dy)/385);
    const stream = Math.max(p.x > 1300 && p.x < wx(2090) ? Math.max(0, 1-waalDistance(p)/220) : 0,
      Math.max(0, 1-waalPathDistance(p)/200), Math.max(0, 1-lindenWaterDistance(p)/220));
    const waterLevel = Math.max(pond, stream*.83);
    const woods = Math.min(1, Math.max(0, (p.x-wx(4300))/305));
    if (Math.abs(waterLevel-this.waterLevel) > .02 || Math.abs(woods-this.woods) > .02) {
      this.waterLevel = waterLevel;
      this.woods = woods;
      this.mix();
    }
    if (stream > .8 && speed > 3 && t >= this.nextStep && wading(p)) {
      this.play('ripple', .14, pan()*.18);
      this.nextStep = t + .52;
    }
    if (woods > .3 && speed > 3 && t >= this.nextStep) {
      this.play('step', .067*woods, pan()*.15);
      this.nextStep = t + Math.max(.19, 17/speed);
    }
    // South Tyrolean local soundmarks along the stretches: Waalschelle, cowbells, distant church bell, Törggelen Stube.
    if (t >= this.nextLocal) {
      const s = stretchAt(p.x);
      if (s?.id === 'waal_path') {
        const wheelX = s.left + s.gap * .59;
        const prox = Math.max(0, 1 - Math.abs(p.x - wheelX) / 560);
        if (prox > .08) {
          this.play('waal_bell', .06 + .12 * prox, (wheelX - p.x) / 460, 0, true);
          this.nextLocal = t + 3.4;
        }
      } else if (s?.id === 'cow_pasture') {
        this.play('cowbell', .09 + Math.random() * .04, pan() * .65);
        this.nextLocal = t + 5.5 + Math.random() * 5.5;
      } else if (s?.id === 'village_edge' || s?.id === 'saeben_path') {
        const bellX = s.left + s.gap * (s.id === 'saeben_path' ? .48 : .62);
        this.play('church_bell', .085, (bellX - p.x) / 700, 0, true);
        this.nextLocal = t + 14 + Math.random() * 9;
      } else if (s?.id === 'vineyard_terrace') {
        const hutX = s.left + s.gap * .5;
        const prox = Math.max(0, 1 - Math.abs(p.x - hutX) / 520);
        if (prox > .1) {
          this.play('stube_murmur', .07 + .09 * prox, (hutX - p.x) / 420, 0, true);
          this.nextLocal = t + 6 + Math.random() * 5;
        }
      } else {
        const waal = stretchById('waal_path');
        const wheelX = waal.left + waal.gap * .59;
        if (Math.abs(p.x - wheelX) < 560) {
          const prox = Math.max(0, 1 - Math.abs(p.x - wheelX) / 560);
          this.play('waal_bell', .05 + .09 * prox, (wheelX - p.x) / 460, 0, true);
          this.nextLocal = t + 3.4;
        }
      }
    }
    // A long nighttime pause should never swallow the start of the dawn chorus.
    if (phase === 'DAWN') this.nextBird = Math.min(this.nextBird, t + 3);
    if (t >= this.nextBird && phase !== 'DAYBREAK_EXPIRED') {
      const night = phase === 'NIGHT';
      const dusk = phase === 'DUSK';
      const local = waterLevel > .2 ? waterBirds : woods > .4 ? woodlandBirds : gardenBirds;
      const pool = night ? nightBirds : dusk ? duskBirds : local;
      this.bird(pool, (night ? .075 : dusk ? .105 : .14)*(rain ? .52 : 1), pan());
      this.nextBird = t + (night ? 18 : dusk ? 7 : 3) * (1 + Math.random());
    }
    if (t < this.nextCall) return;
    const roll = Math.random();
    if (rain && roll < .35) this.play('rain_patter', .14, pan());
    else if (stream > .2) this.play('ripple', .13*stream, pan());
    else if (pond > .22) {
      this.play(roll < .42 ? 'ripple' : roll < .76 ? 'frog' : 'reeds', .17*pond,
        (body.x + body.width/2 - p.x)/490);
    } else if (woods > .4) {
      if (t >= this.nextOwl && roll < .28 && Math.abs(owlPerch.x-p.x) < 730) this.owl(p, .089);
      else this.play(roll < .55 ? 'branch' : 'leaf_rustle_distant', .13, pan());
    } else {
      this.play(roll < .13 ? 'distant_dog_bark' : roll < .45 ? 'leaf_rustle_distant' : 'cricket_chirp', .11, pan());
    }
    this.nextCall = t + 3 + Math.random()*5;
  }

  owl(p: WorldPoint, volume = .25) {
    this.play('uhu', volume, (owlPerch.x-p.x)/430);
    this.nextOwl = this.ctx.currentTime + 24;
  }

  car(pan: number, volume = .22) {
    const t = this.ctx.currentTime;
    if (this.scene !== 'outside' || t < this.nextCar) return;
    this.play('car', volume, pan);
    this.nextCar = t + 1.05;
  }
}
