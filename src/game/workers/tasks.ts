import {
  renderConversation, renderUtterance, type AnimalVoiceId, type ConversationTurn, type VoiceMood
} from '../systems/AnimalVoices';
import { birdRate, isBird, renderBird, type BirdSong } from '../systems/BirdSongs';
import { eventRate, eventSample, isEventSound } from '../systems/EventSounds';
import { canopy, natureRate, natureSample, type NatureSound } from '../systems/NatureSounds';
import type { MicroSoundKind } from '../systems/WildlifeMicroEvents';
import type { ShelterId } from '../config/gameConfig';
import type { StretchContent } from '../config/journeyStretches';
import type { WorldDefinition } from '../config/worldData';

/** Work that takes long enough to make the game stutter, but needs nothing from the running game. */
export interface Tasks {
  /** A fresh garden, before any game has changed it. The helper goes on with the ground around these shelters by itself. */
  garden(shelters: readonly ShelterId[]): GardenPlan;
  /** One piece of the garden's ground (see GroundChunks). */
  ground(chunk: number): Uint8Array;
  sound(name: SoundName): Sound;
  utterance(speaker: AnimalVoiceId, text: string, mood: VoiceMood): Sound;
  conversation(turns: readonly ConversationTurn[]): Sound;
}

export type SoundName = BirdSong | NatureSound | MicroSoundKind | 'wind' | 'water';

/** The garden as data, with the stretches it was laid out from. */
export interface GardenPlan {
  world: WorldDefinition;
  stretches: readonly StretchContent[];
}

/** Samples as they go into an AudioBuffer. */
export interface Sound {
  rate: number;
  channels: Float32Array[];
}

export function renderSound(name: SoundName): Sound {
  if (name === 'wind' || name === 'water') return { rate: natureRate, channels: canopy(name === 'water') };
  if (isBird(name)) return { rate: birdRate, channels: [renderBird(name)] };
  if (isEventSound(name)) return { rate: eventRate, channels: [eventSample(name)] };
  return { rate: natureRate, channels: [natureSample(name)] };
}

export function speak(speaker: AnimalVoiceId, text: string, mood: VoiceMood): Sound {
  const { sampleRate, samples } = renderUtterance(speaker, text, { mood });
  return { rate: sampleRate, channels: [samples] };
}

export function converse(turns: readonly ConversationTurn[]): Sound {
  const { sampleRate, left, right } = renderConversation(turns);
  return { rate: sampleRate, channels: [left, right] };
}
