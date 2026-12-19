import * as Phaser from 'phaser';

/**
 * Phaser sends every picture to the graphics card twice: when it creates the texture, and again when it sets the
 * pixel-art filter the new texture already has. Skipping the second upload halves that part of the loading time.
 */
export function skipRepeatedUploads({ renderer }: Phaser.Game): void {
  if (!renderer || renderer.type !== Phaser.WEBGL) return;
  const webgl = renderer as Phaser.Renderer.WebGL.WebGLRenderer;
  const setFilter = webgl.setTextureFilter.bind(webgl);
  webgl.setTextureFilter = (texture, filter) => {
    const wanted = filter === Phaser.Textures.FilterMode.LINEAR ? webgl.gl.LINEAR : webgl.gl.NEAREST;
    return texture.minFilter === wanted && texture.magFilter === wanted ? webgl : setFilter(texture, filter);
  };
}
