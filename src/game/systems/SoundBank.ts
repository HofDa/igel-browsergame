import { ask, hasHelper } from '../workers/helper';
import { renderSound, type Sound, type SoundName } from '../workers/tasks';

/** Rendered ahead of time, but not heard yet. */
const rendered = new Map<SoundName, Sound>();
/** The helper is at work on these, whoever asked for them. */
const ordered = new Map<SoundName, Promise<Sound | null>>();
/** Shared by every game and menu: an AudioBuffer is not tied to the context it was made with. */
const buffers = new Map<SoundName, AudioBuffer>();

export function toBuffer(ctx: BaseAudioContext, { rate, channels }: Sound): AudioBuffer {
  const buffer = ctx.createBuffer(channels.length, channels[0]!.length, rate);
  channels.forEach((data, i) => buffer.getChannelData(i).set(data));
  return buffer;
}

/** The sound right now. One that is not prepared yet is rendered on the spot, which takes a phone up to a third of a second. */
export function soundBuffer(ctx: BaseAudioContext, name: SoundName): AudioBuffer {
  let buffer = buffers.get(name);
  if (!buffer) {
    buffer = toBuffer(ctx, rendered.get(name) ?? renderSound(name));
    rendered.delete(name);
    buffers.set(name, buffer);
  }
  return buffer;
}

/** Whether a sound is there or never will be prepared. A bird can wait until the helper has rendered its song. */
export const soundReady = (name: SoundName): boolean => buffers.has(name) || rendered.has(name) || !hasHelper();

/** Has sounds rendered by the helper, one after the other. Without one each is rendered when it is first heard. */
export async function prepareSounds(names: readonly SoundName[]): Promise<void> {
  for (const name of names) {
    if (rendered.has(name) || buffers.has(name)) continue;
    const order = ordered.get(name) ?? ask('sound', name);
    ordered.set(name, order);
    const sound = await order;
    ordered.delete(name);
    if (!sound) return;
    if (!buffers.has(name)) rendered.set(name, sound);
  }
}
