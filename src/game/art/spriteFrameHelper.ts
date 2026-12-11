import type * as Phaser from 'phaser';
import type { HedgehogBehaviorSnapshot } from '../systems/HedgehogBehavior';
import {
  HEDGEHOG_CURL_SHEET,
  HEDGEHOG_OPT_SHEET,
  HEDGEHOG_REACTION_SHEET,
  resolveDirectionalTag,
  type SpriteSheetSpec
} from './artManifest';
import { atlasResolution } from './assetValidation';

interface CachedAsepriteJson {
  frames?: Record<string, { duration?: number }> | Array<{ duration?: number }>;
  meta?: {
    frameTags?: Array<{ name: string; from: number; to: number }>;
  };
}

export function spriteTextureResolution(sprite: Phaser.GameObjects.Sprite): number {
  return atlasResolution(sprite.scene.cache.json.get(sprite.texture.key));
}

export function setSpriteWorldScale(sprite: Phaser.GameObjects.Sprite, worldScale = 1): void {
  const scale = worldScale / spriteTextureResolution(sprite);
  if (sprite.scaleX !== scale || sprite.scaleY !== scale) sprite.setScale(scale);
}

function extractClipDurationsFromJson(
  json: CachedAsepriteJson | undefined,
  clipPrefix: string
): number[] | undefined {
  const tags = json?.meta?.frameTags;
  const frames = json?.frames;
  if (!tags || !frames) return undefined;

  const preferredTag =
    tags.find((t) => t.name === `${clipPrefix}_w`) ??
    tags.find((t) => t.name === `${clipPrefix}_s`) ??
    tags.find((t) => t.name.startsWith(`${clipPrefix}_`)) ??
    tags.find((t) => t.name === clipPrefix);
  if (!preferredTag) return undefined;

  const out: number[] = [];
  for (let fi = preferredTag.from; fi <= preferredTag.to; fi++) {
    const entry = Array.isArray(frames) ? frames[fi] : frames[String(fi)];
    out.push(Math.max(16, entry?.duration ?? 100));
  }
  return out.length > 0 ? out : undefined;
}

/**
 * Liest exakte Frame-Dauern (ms) pro Animationsclip aus dem geladenen Aseprite-Sheet,
 * damit Original (v4) und Optimiert (v5) jeweils ihr natives Timing beibehalten.
 */
export function readSheetClipDurations(
  sprite: Phaser.GameObjects.Sprite,
  sheet: SpriteSheetSpec
): {
  idle?: readonly number[];
  sniff?: readonly number[];
  walkFrameCount?: number;
} {
  const json = sprite.scene.cache.json.get(sheet.key) as CachedAsepriteJson | undefined;
  const idle = extractClipDurationsFromJson(json, 'idle');
  const sniff = extractClipDurationsFromJson(json, 'sniff');
  const walkDurations = extractClipDurationsFromJson(json, 'walk');

  if (idle || sniff || walkDurations) {
    return {
      idle,
      sniff,
      walkFrameCount: walkDurations?.length
    };
  }

  const walkTag = resolveDirectionalTag('walk', 's', sheet.mirrorWestFromEast).tag;
  const walkAnim = sprite.anims.get(walkTag);
  return {
    walkFrameCount: walkAnim?.frames.length
  };
}

/**
 * Überträgt einen Verhaltens-Snapshot exakt und ohne Phasensprünge auf ein Phaser-Sprite.
 * Unterstützt sowohl Basis-Clips (`sheet`) als auch separat versionierte Suchanimationen (`forageSheet`).
 */
export function applyBehaviorFrameToSprite(
  sprite: Phaser.GameObjects.Sprite,
  sheet: SpriteSheetSpec,
  snapshot: HedgehogBehaviorSnapshot,
  forageSheet?: SpriteSheetSpec | null
): { tag: string; flipX: boolean } {
  let clipBase: string = snapshot.clip;
  let frameIdx = snapshot.frameIndex;
  let activeSheet = sheet;
  let facing = snapshot.visualFacing8;

  if (snapshot.clip === 'forage_sniff') {
    clipBase = 'sniff';
  } else if (snapshot.clip === 'forage_reveal') {
    if (frameIdx === 0) {
      const twitchTag = resolveDirectionalTag('idle_twitch', snapshot.visualFacing8, sheet.mirrorWestFromEast);
      if (sprite.anims.exists(twitchTag.tag)) {
        clipBase = 'idle_twitch';
        frameIdx = 1;
      } else {
        clipBase = 'idle';
        frameIdx = 0;
      }
    } else {
      clipBase = 'idle';
      frameIdx = 0;
    }
  } else if (snapshot.clip.startsWith('forage_')) {
    if (forageSheet) activeSheet = forageSheet;
  } else if (snapshot.clip.startsWith('curl')) {
    activeSheet = HEDGEHOG_CURL_SHEET;
  } else if (snapshot.clip.startsWith('react_')) {
    if (sheet.key === HEDGEHOG_OPT_SHEET.key &&
        sprite.scene.textures.exists(HEDGEHOG_REACTION_SHEET.key)) {
      activeSheet = HEDGEHOG_REACTION_SHEET;
      facing = snapshot.baseFacing8;
    } else {
      clipBase = snapshot.state === 'look_around' ? 'idle' : 'idle_twitch';
    }
  }

  let { tag, flipX } = resolveDirectionalTag(clipBase, facing, activeSheet.mirrorWestFromEast);

  if (!sprite.anims.exists(tag)) {
    activeSheet = sheet;
    const fallback = snapshot.clip.startsWith('forage_') ? 'sniff' : 'idle';
    ({ tag, flipX } = resolveDirectionalTag(fallback, snapshot.visualFacing8, sheet.mirrorWestFromEast));
    if (!sprite.anims.exists(tag)) {
      ({ tag, flipX } = resolveDirectionalTag('idle', snapshot.visualFacing8, sheet.mirrorWestFromEast));
    }
  }

  applyDirectionalSpriteFrame(sprite, activeSheet, tag, flipX, frameIdx);
  return { tag, flipX };
}

function resolveAvailableAnim(sprite: Phaser.GameObjects.Sprite, tag: string) {
  const direct = sprite.anims.get(tag);
  if (direct && direct.frames.length > 0) return direct;
  const dirMatch = /_(s|sw|w|nw|n|ne|e|se)$/.exec(tag);
  if (!dirMatch) return undefined;
  const dir = dirMatch[1]!;
  const prefix = tag.startsWith('fox_') ? 'fox_'
    : tag.startsWith('badger_') ? 'badger_'
    : tag.startsWith('owl_') ? 'owl_'
    : '';
  const moving = /(walk|run|approach|turn|trot|crawl|scuttle)/.test(tag);
  const fallbacks = prefix === 'owl_'
    ? [`owl_perch_${dir}`]
    : moving
      ? [`${prefix}walk_${dir}`, `${prefix}idle_${dir}`]
      : [`${prefix}idle_${dir}`, `${prefix}walk_${dir}`];
  for (const candidate of fallbacks) {
    const found = sprite.anims.get(candidate);
    if (found && found.frames.length > 0) return found;
  }
  return undefined;
}

export function applyDirectionalSpriteFrame(
  sprite: Phaser.GameObjects.Sprite,
  sheet: SpriteSheetSpec,
  tag: string,
  flipX: boolean,
  frameIdx: number,
  worldScale = 1
): void {
  const anim = resolveAvailableAnim(sprite, tag);
  if (anim && anim.frames.length > 0) {
    if (sprite.anims.isPlaying) {
      sprite.anims.stop();
    }
    const safeIdx = ((frameIdx % anim.frames.length) + anim.frames.length) % anim.frames.length;
    const targetFrame = anim.frames[safeIdx];
    if (targetFrame) {
      const targetTexKey = targetFrame.textureKey || sheet.key;
      if (sprite.texture.key !== targetTexKey) {
        sprite.setTexture(targetTexKey, targetFrame.frame.name);
      } else if (sprite.frame.name !== targetFrame.frame.name) {
        sprite.setFrame(targetFrame.frame.name);
      }
    }
  }
  sprite.setFlipX(flipX);
  setSpriteWorldScale(sprite, worldScale);
}
