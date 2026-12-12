import { waalDistance, wading } from '../config/valleyHabitats';
import { owlPerch } from '../config/owlOak';
import { GARDEN_POND } from '../config/waterGarden';
import type { WorldPoint } from '../config/worldData';
import type { MicroSoundKind } from './WildlifeMicroEvents';
import { canopy, natureSample, type NatureSound } from './NatureSounds';

type Cue = NatureSound | Extract<MicroSoundKind, 'leaf_rustle_distant' | 'distant_dog_bark' | 'cricket_chirp' | 'dawn_birdsong' | 'sparrow_chirp' | 'hedgehog_snort' | 'rain_patter'>;
type Scene = 'outside' | 'quiet' | 'nest' | 'spring';

export class Soundscape {
  readonly master: GainNode;
  private readonly trees?: GainNode;
  private readonly water?: GainNode;
  private foreground: GainNode;
  private readonly samples = new Map<NatureSound, AudioBuffer>();
  private scene: Scene = 'outside';
  private nextCall = 1;
  private nextStep = 0;
  private nextPulse = 0;
  private nextBreath = 0;
  private nextOwl = 0;
  private nextCar = 0;
  private waterLevel = 0;
  private woods = 0;

  constructor(private ctx: AudioContext, private wildlife: (kind: MicroSoundKind) => AudioBuffer, ambient = true) {
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.foreground = ctx.createGain();
    this.foreground.connect(this.master);
    if (!ambient) return;
    this.trees = this.loop(false);
    this.water = this.loop(true);
    this.mix();
  }

  private loop(water: boolean) {
    const source = this.ctx.createBufferSource();
    source.buffer = canopy(this.ctx, water);
    source.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(this.master);
    source.start();
    return gain;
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
      default: {
        const key = kind;
        let buffer = this.samples.get(key);
        if (!buffer) {
          buffer = natureSample(this.ctx, key);
          this.samples.set(key, buffer);
        }
        return buffer;
      }
    }
  }

  play(kind: Cue, volume: number, pan = 0, delay = 0) {
    const source = this.ctx.createBufferSource();
    source.buffer = this.sample(kind);
    source.playbackRate.value = .94 + Math.random()*.12;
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
    if (scene === 'nest') {
      this.nextPulse = this.nextBreath = t;
    } else if (scene === 'spring') {
      this.music([196, 294, 370, 392, 588], .61);
      this.play('dawn_birdsong', .19, -.46);
      this.play('hedgehog_snort', .32, .24, .83);
    }
  }

  update(p: WorldPoint, speed: number, rain: boolean) {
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
        this.play(Math.random() < .5 ? 'sparrow_chirp' : 'dawn_birdsong', .14, pan());
        this.nextCall = t + 2 + Math.random()*3;
      }
      return;
    }

    const body = GARDEN_POND.geometry;
    const dx = Math.max(0, body.x-p.x, p.x-body.x-body.width);
    const dy = Math.max(0, body.y-p.y, p.y-body.y-body.height);
    const pond = Math.max(0, 1-Math.hypot(dx, dy)/385);
    const stream = p.x > 1300 && p.x < 2090 ? Math.max(0, 1-waalDistance(p)/220) : 0;
    const waterLevel = Math.max(pond, stream*.83);
    const woods = Math.min(1, Math.max(0, (p.x-4300)/305));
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
