import * as Phaser from 'phaser';

type Clip = Phaser.Animations.Animation;
type State = Phaser.Animations.AnimationState & { anims: Phaser.Structs.Map<string, Clip> | null };

/**
 * An animal cuts every clip it knows out of its sheet when it appears: hundreds of frames, which a phone notices.
 * This does it once per sheet. Each animal still gets clips of its own, because some are changed to loop.
 */
export function reuseSheetClips(): void {
  const state = Phaser.Animations.AnimationState.prototype;
  const cut = state.createFromAseprite;
  const sheets = new Map<string, Clip[]>();
  state.createFromAseprite = function (this: State, key: string, tags?: string[]) {
    if (tags) return cut.call(this, key, tags);
    let clips = sheets.get(key);
    if (!clips) {
      const { animationManager, textureManager } = this as unknown as Record<string, unknown>;
      const scissors = { create: (clip: { key: string }) => new Phaser.Animations.Animation({ textureManager } as never, clip.key, clip as never) };
      clips = (animationManager as Phaser.Animations.AnimationManager).createFromAseprite(key, undefined, { anims: scissors } as never);
      if (clips.length) sheets.set(key, clips);
    }
    const own = this.anims ??= new Phaser.Structs.Map<string, Clip>([]);
    return clips.map(clip => {
      if (!own.has(clip.key)) own.set(clip.key, Object.assign(Object.create(Phaser.Animations.Animation.prototype), clip, { manager: this }) as Clip);
      return own.get(clip.key)!;
    });
  };
}
