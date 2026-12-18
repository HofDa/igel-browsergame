import type Phaser from 'phaser';
import { makeBarrier, type WorldDefinition, type WorldPoint } from '../config/worldData';
import { waterBody, type ShoreSide, type WaterBody } from '../config/waterGarden';
import { BarrierSystem } from '../systems/BarrierSystem';
import type { Placement } from './Encounters';

// Stable single-character IDs. An empty cell reveals the original generated ground.
export const surfaces = {
  g: ['Gras', 0x42673a], m: ['Blumenwiese', 0x607e43], l: ['Waldboden', 0x58402c],
  e: ['Erde', 0x714e36], b: ['Schlamm', 0x493a30], k: ['Kies', 0x80796b],
  s: ['Sand', 0xc3a574], w: ['Flachwasser', 0x347478], p: ['Weg', 0x89664a],
  r: ['Straße', 0x505358], t: ['Pflaster', 0x8c8274]
} as const;
export type Surface = keyof typeof surfaces;
export const walls = {
  fence: 'Holzzaun', 'dry-stone': 'Steinmauer', concrete: 'Betonmauer', step: 'Kletterstufe',
  hedge: 'Hecke', gate: 'Tor'
} as const;
/** A gate (type 'gate') stays shut until the story flag in `opens` is set.
 *  Steps and stone walls can carry their own height (cm) and grip for climbing routes. */
export interface Wall {
  type: keyof typeof walls; x: number; y: number; dx: number; dy: number; opens?: string;
  heightCm?: number; grip?: number;
}
export const grips = {rough: ['rau', .88], moss: ['moosig', .7], smooth: ['glatt', .25]} as const;
export type Grip = keyof typeof grips;
export const climbable = (type: Wall['type']) => type === 'step' || type === 'dry-stone';
export function gripName(grip: number) {
  return (Object.values(grips).reduce((a, b) => Math.abs(b[1] - grip) < Math.abs(a[1] - grip) ? b : a))[0];
}
export const lakePorts = {
  bank: 'Flachufer', ramp: 'Holzrampe', drop: 'Steilkante · nur hinein', mud: 'Schlammufer · zu rutschig'
} as const;
export interface LakePort { side: ShoreSide; from: number; to: number; kind: keyof typeof lakePorts; goal?: boolean }
/** A swimming challenge: breath runs out after `stamina` seconds (0 = no limit). */
export interface Lake {
  id: string; name: string; x: number; y: number; w: number; h: number;
  ports: LakePort[];
  stamina: number;
  current: '' | 'n' | 'e' | 's' | 'w';
  strength: number;
  /** Story flag set when the hedgehog climbs out at a goal exit. */
  sets: string;
  /** Beetles on lily pads that give back breath. */
  treats: WorldPoint[];
}
export interface Landscape {
  kind: 'landscape';
  chunks: Record<string, string>;
  walls: Wall[];
  lakes?: Lake[];
}

export const portId = (lake: Lake, i: number) => lake.id + '-' + i;

export function lakeBody(lake: Lake): WaterBody {
  return waterBody(lake.id, 'stone-pond', lake.name || 'Teich', {x: lake.x, y: lake.y, width: lake.w, height: lake.h},
    lake.ports.map((port, i) => ({id: portId(lake, i), side: port.side, from: port.from, to: port.to, kind: port.kind})));
}

export const CUSTOM_WORLD_KEY = 'igel.customWorld';

/** Returns the browser-saved custom world in production builds if present, else the bundled `world.json`. */
export function loadWorldData(bundled: unknown): (Placement | Landscape)[] {
  if (!import.meta.env.DEV) {
    try {
      const stored = localStorage.getItem(CUSTOM_WORLD_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed as (Placement | Landscape)[];
      }
    } catch { /* Fall back to bundled world. */ }
  }
  return Array.isArray(bundled) ? structuredClone(bundled) as (Placement | Landscape)[] : [];
}

export function readWorld(data: (Placement | Landscape)[]) {
  const items = data.filter((entry): entry is Placement => !('kind' in entry));
  const land = data.find((entry): entry is Landscape => 'kind' in entry) ??
    {kind:'landscape', chunks:{}, walls:[]} as Landscape;
  land.lakes ??= [];
  return {items, land};
}

export function barrier(w: Wall, index: number) {
  const vertical = !!w.dy;
  const step = w.type === 'step', hedge = w.type === 'hedge', climb = climbable(w.type);
  const heightCm = w.heightCm ?? (step ? 12 : hedge ? 120 : 60);
  const geometry = {
    x: w.x - (vertical ? 5 : 0), y: w.y - (vertical ? 0 : 5),
    width: w.dx || 10, height: w.dy || 10
  };
  return makeBarrier('placed-' + index, geometry, {
    type:w.type === 'gate' ? 'fence' : w.type, label:walls[w.type], axis:vertical ? 'x' : 'y',
    heightCm, surfaceGrip:w.grip ?? (step ? .88 : hedge ? .2 : .3),
    slope:step ? 58 : w.type === 'dry-stone' ? 80 : 90,
    interactionType:climb ? (heightCm <= 10 ? 'automatic' : 'interact') : 'inspect',
    passability:climb ? 'by-properties' : 'blocked'
  });
}

const judge = new BarrierSystem([], {x: -9, y: -6, width: 18, height: 12}, {x: 0, y: 0, width: 1e7, height: 1e7});

/** How the young hedgehog gets over a placed barrier, for editor labels. */
export function climbVerdict(w: Wall) {
  const b = barrier(w, 0);
  const a = judge.assess(b, b.axis === 'x' ? 'right' : 'down');
  if (a.passability === 'free') return '→ begehbar';
  if (a.passability === 'climb') return a.interaction === 'automatic' ? '✓ steigt drüber' : '✓ kletterbar [F]';
  return a.reason === 'grip' ? '✗ zu glatt' : '✗ zu hoch';
}

/** Moss and wet sheen on climbable walls with their own grip. Returns the drawn objects. */
export function decorateWalls(scene: Phaser.Scene, all: Wall[]) {
  const out: Phaser.GameObjects.Graphics[] = [];
  for (const w of all) {
    if (!climbable(w.type) || w.grip === undefined || w.grip >= .8) continue;
    const r = barrier(w, 0).geometry;
    const g = scene.add.graphics().setDepth(r.y + r.height + .5);
    const rise = w.type === 'step' ? 5 : (w.heightCm ?? 60) >= 18 ? 11 : 7;
    const len = Math.max(r.width, r.height);
    for (let i = 2; i < len - 2; i += 5) {
      const [x, y] = w.dy ? [r.x + 1 + (i * 7) % 7, r.y + i] : [r.x + i, r.y - rise + (i * 3) % 5];
      if (w.grip >= .5) g.fillStyle(i % 3 ? 0x5d8a3a : 0x86b04a).fillRect(x, y, 3, 2);
      else g.fillStyle(0xbfe6f0, .55).fillRect(x, y, 3, 1);
    }
    out.push(g);
  }
  return out;
}

const CELL = 8, SIDE = 32, SIZE = SIDE * CELL;
const empty = '0'.repeat(SIDE * SIDE);
const key = (x:number,y:number) => x + ',' + y;
const base = {grass:'g', grass_lush:'g', moss:'g', meadow_flower:'m', leaf_bed:'l',
  soil:'e', path:'p', gravel:'k', patio:'t'} as const;

export class GroundPaint {
  private visible = new Map<string, Phaser.GameObjects.Image>();
  private dirty = new Set<string>();

  constructor(private scene: Phaser.Scene, readonly land: Landscape, private world: WorldDefinition) {}

  sample(x:number, y:number): Surface | undefined {
    if (x < 0 || y < 0) return;
    const chunk = this.land.chunks[key(Math.floor(x/SIZE), Math.floor(y/SIZE))];
    const value = chunk?.[Math.floor(y/CELL)%SIDE * SIDE + Math.floor(x/CELL)%SIDE];
    return value && value !== '0' ? value as Surface : undefined;
  }

  pick({x,y}:WorldPoint) {
    const tile = this.world.groundGrid[Math.floor(y/this.world.tileSize)]?.[Math.floor(x/this.world.tileSize)];
    return this.sample(x,y) ?? (tile ? base[tile] : 'g');
  }

  stroke(a:WorldPoint, b:WorldPoint, radius:number, material:Surface|'0') {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/CELL));
    const updated = new Map<string,string[]>();
    for (let i=0; i<=steps; i++) {
      const px = a.x+(b.x-a.x)*i/steps, py = a.y+(b.y-a.y)*i/steps;
      for (let y=Math.max(0,Math.floor((py-radius)/CELL)); y*CELL<=py+radius; y++) {
        for (let x=Math.max(0,Math.floor((px-radius)/CELL)); x*CELL<=px+radius; x++) {
          const cx = x*CELL+CELL/2, cy = y*CELL+CELL/2;
          if (cx >= this.world.tilesX*this.world.tileSize || cy >= this.world.tilesY*this.world.tileSize ||
              (cx-px)**2+(cy-py)**2 > radius**2) continue;
          const id = key(Math.floor(x/SIDE),Math.floor(y/SIDE));
          let cells = updated.get(id);
          if (!cells) {
            cells = (this.land.chunks[id] ?? empty).split('');
            updated.set(id,cells);
          }
          cells[(y%SIDE)*SIDE+x%SIDE] = material;
        }
      }
    }
    for (const [id,cells] of updated) {
      const text = cells.join('');
      if (text === empty) delete this.land.chunks[id];
      else this.land.chunks[id] = text;
      const [x,y] = id.split(',').map(Number);
      for (let dx=-1;dx<=1;dx++) for (let dy=-1;dy<=1;dy++) this.dirty.add(key(x!+dx,y!+dy));
    }
  }

  // Only allocate textures for edited chunks visible through the camera.
  sync(view: Phaser.Geom.Rectangle) {
    const needed = new Set<string>();
    for (let y=Math.floor(view.y/SIZE); y<=Math.floor(view.bottom/SIZE); y++) {
      for (let x=Math.floor(view.x/SIZE); x<=Math.floor(view.right/SIZE); x++) {
        const id = key(x,y);
        if (!this.land.chunks[id]) continue;
        needed.add(id);
        const name = 'paint-' + id;
        let image = this.visible.get(id);
        if (image && !this.dirty.has(id)) continue;
        const texture = image ? image.texture as Phaser.Textures.CanvasTexture :
          this.scene.textures.createCanvas(name,SIZE,SIZE)!;
        this.render(texture.context,x*SIZE,y*SIZE);
        texture.refresh();
        if (!image) {
          image = this.scene.add.image(x*SIZE,y*SIZE,name).setDepth(.5).setOrigin(0);
          this.visible.set(id,image);
        }
      }
    }
    for (const [id,image] of this.visible) {
      if (needed.has(id)) continue;
      image.destroy();
      this.scene.textures.remove('paint-'+id);
      this.visible.delete(id);
    }
    this.dirty.clear();
  }

  reset() {
    for (const [id,image] of this.visible) {
      image.destroy();
      this.scene.textures.remove('paint-'+id);
    }
    this.visible.clear();
  }

  private render(ctx:CanvasRenderingContext2D, ox:number, oy:number) {
    const pixels = ctx.createImageData(SIZE,SIZE);
    const data = pixels.data;
    // Sample a one-cell margin so feathering is consistent across chunk seams.
    const cells: (Surface|undefined)[] = [];
    for (let y=-1;y<=SIDE;y++) for (let x=-1;x<=SIDE;x++) cells.push(this.sample(ox+x*CELL,oy+y*CELL));
    for (let y=0;y<SIZE;y++) for (let x=0;x<SIZE;x++) {
      const u = x+ox, v = y+oy;
      let seed = Math.imul(u,374761393) ^ Math.imul(v,668265263);
      seed = Math.imul(seed ^ (seed>>>13),1274126177);
      const n = (seed>>>16)/65536;
      const index = ((y>>3)+1)*(SIDE+2)+(x>>3)+1;
      const here = cells[index];
      if (!here) continue;
      const dx = (x%8 < 4 ? -1 : 1), dy = (y%8 < 4 ? -1 : 1)*(SIDE+2);
      const ex = cells[index+dx] !== here ? Math.min(x%8,7-x%8) : 5;
      const ey = cells[index+dy] !== here ? Math.min(y%8,7-y%8) : 5;
      const edge = Math.min(ex,ey);
      let color:number = surfaces[here][1];
      let shade = (n-.5)*18 + Math.sin(u*.085+Math.sin(v*.12))*4;
      if (here==='t' && (v%8===0 || (u+(v&8))%16===0)) shade -= 34;
      if (here==='k') shade += ((Math.imul(u>>1, 7127) ^ Math.imul(v>>1, 3931))%43)-20;
      if (here==='m' && n>.99) color = seed&1 ? 0xffdc83 : 0xffefd6;
      if (here==='l' && n>.92) color = seed&1 ? 0x99512e : 0xbc803b;
      if (here==='g' && n>.94) shade += 24;
      if (here==='w') {
        shade += 9*Math.sin(v*.52+Math.sin(u*.07));
        if (edge < 2 || (v%9===0 && (u+v*7)%29<6)) color = 0x72aca0;
      }
      const i = (y*SIZE+x)*4;
      data[i] = (color>>16)+shade;
      data[i+1] = ((color>>8)&255)+shade;
      data[i+2] = (color&255)+shade;
      data[i+3] = edge < 4 ? 55+edge*48+n*68 : 255;
    }
    ctx.putImageData(pixels,0,0);
  }
}
