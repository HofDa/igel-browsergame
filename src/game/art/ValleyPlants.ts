import { boundDrawing } from '../world/GardenCulling';
import type Phaser from 'phaser';
import type { WorldPoint } from '../config/worldData';
import { valleyFlora } from '../config/valleyFlora';
import { SCENERY_SPRITES } from './scenerySprites';

export class ValleyPlants {
  private readonly pods: Phaser.GameObjects.Image[] = [];

  constructor(private readonly scene: Phaser.Scene) {
    // Keep shadows local so the camera can skip the plants in distant gardens.
    const shadow = (x: number, y: number, width: number) => {
      const g = scene.add.graphics().setDepth(6);
      boundDrawing(g, { x: x - width / 2, y, width, height: 0 });
      return g;
    };
    // A loose verge on the orchard loop, away from the cultivated beds.
    for (const [key,x,y,scale] of [
      [SCENERY_SPRITES.poppy, 605, 385, .77], [SCENERY_SPRITES.cornflower, 627, 394, .89],
      [SCENERY_SPRITES.daisy, 665, 381, .69], [SCENERY_SPRITES.poppy, 704, 388, .52]
    ] as const) {
      scene.add.image(x,y,key).setOrigin(.5,1).setDepth(y).setScale(scale);
      shadow(x, y, 30).fillStyle(0x171d19, .36).fillEllipse(x,y,30*scale,6);
    }
    for (const {key, sites} of valleyFlora) {
      sites.forEach(([x, y, scale], i) => {
        const image = scene.add.image(x, y, key).setOrigin(.5, 1).setScale(scale)
          .setFlipX(i % 3 === 1).setDepth(y);
        if (key === SCENERY_SPRITES.balsam) this.pods.push(image);
        const width = image.displayWidth;
        const ground = shadow(x, y, width);
        ground.fillStyle(0x171d19, .32).fillEllipse(x+2, y-1, width*.91, 8*scale);
        ground.fillStyle(0x181816, .43).fillEllipse(x, y-1, width*.56, 4*scale);
        if (key === SCENERY_SPRITES.cattails) {
          ground.fillStyle(0xa6c9b0, .66).fillRect(x-9,y,13,1).fillRect(x+3,y+3,7,1);
        }
      });
    }
  }

  private scatter(plant: Phaser.GameObjects.Image) {
    plant.setTexture(SCENERY_SPRITES.balsamBurst);
    for (let i = 0; i < 7; i++) {
      const dx = (i%2 ? 1 : -1)*(18 + 5*i);
      const start = plant.y - plant.displayHeight*.7;
      const seed = this.scene.add.ellipse(plant.x, start, 3, 2, 0xf1cf88).setDepth(plant.y + 2);
      this.scene.tweens.addCounter({
        from: 0, to: 1, duration: 450 + 36*i,
        onUpdate: tween => {
          const t = tween.getValue() ?? 0;
          seed.setPosition(plant.x + t*dx, start + (plant.y-start)*t - (58+i*9)*t*(1-t));
          seed.setAlpha(Math.min(1, (1-t)*5));
        },
        onComplete: () => seed.destroy()
      });
    }
  }

  observe(p: WorldPoint, known: number) {
    for (const pod of this.pods) {
      if (pod.texture.key === SCENERY_SPRITES.balsam && Math.hypot(pod.x-p.x, pod.y-p.y) < 27) {
        this.scatter(pod);
      }
    }
    return valleyFlora.find(plant => !(known & plant.bit) &&
      plant.sites.some(([x,y]) => Math.abs(x-p.x) < 94 &&
        Math.hypot(x-p.x,y-p.y) < (plant.key === SCENERY_SPRITES.balsam ? 27 : 94)));
  }
}
