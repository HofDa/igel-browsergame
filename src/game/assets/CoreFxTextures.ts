import type * as Phaser from 'phaser';
import { FX_KEYS } from './AssetRegistry';

function createFxCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  draw(ctx);
  tex.refresh();
}

/** Fast lightweight FX-only subset needed by Year-2 BeutezugScene (~1ms, zero Year-1 procedural atlas code). */
export function generateCoreFxTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists(FX_KEYS.LIGHT_HALO_WARM) && scene.textures.exists(FX_KEYS.PARTICLE_SPARK)) return;

  createFxCanvas(scene, FX_KEYS.PARTICLE_SOFT, 8, 8, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 1, 4, 6);
    ctx.fillRect(1, 2, 6, 4);
    ctx.fillStyle = '#fffbe8';
    ctx.fillRect(3, 3, 2, 2);
  });

  createFxCanvas(scene, FX_KEYS.PARTICLE_SPARK, 8, 8, (ctx) => {
    ctx.fillStyle = '#ffe588';
    ctx.fillRect(3, 1, 2, 6);
    ctx.fillRect(1, 3, 6, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 3, 2, 2);
  });

  createFxCanvas(scene, FX_KEYS.PARTICLE_LEAF, 8, 8, (ctx) => {
    ctx.fillStyle = '#c87e36';
    ctx.fillRect(2, 3, 4, 3);
    ctx.fillStyle = '#e0a24f';
    ctx.fillRect(3, 2, 2, 1);
  });

  createFxCanvas(scene, FX_KEYS.LIGHT_HALO_MOON, 256, 256, (ctx) => {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(255, 244, 214, 0.22)');
    grad.addColorStop(0.5, 'rgba(196, 218, 255, 0.09)');
    grad.addColorStop(1, 'rgba(196, 218, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  });

  createFxCanvas(scene, FX_KEYS.LIGHT_HALO_WARM, 256, 256, (ctx) => {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 124);
    grad.addColorStop(0, 'rgba(255, 224, 150, 0.65)');
    grad.addColorStop(0.35, 'rgba(255, 186, 92, 0.30)');
    grad.addColorStop(0.72, 'rgba(235, 140, 62, 0.10)');
    grad.addColorStop(1, 'rgba(235, 140, 62, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  });
}
