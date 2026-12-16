import type Phaser from 'phaser';
import type { WorldPoint } from '../config/worldData';
import { surfaces, type GroundPaint, type Surface } from './Landscape';
import { LakeTools } from './LakeTools';
import { WallTools } from './WallTools';

/** Ground painting, and the barrier and lake tabs, which have their own tools. */
export class LandscapeTools {
  private cursor: Phaser.GameObjects.Graphics;
  private start?: WorldPoint;
  private radius = 32;
  private surface: Surface|'0'|'pick' = 'g';
  mode?: 'terrain'|'barriers'|'lakes';
  private lakes: LakeTools;
  private walls: WallTools;

  constructor(scene: Phaser.Scene, private ground: GroundPaint, private panel: HTMLElement,
              width:number, height:number, private remember:()=>void, private message:(s:string)=>void,
              flags:()=>string[] = () => []) {
    this.cursor = scene.add.graphics().setDepth(4010);
    this.lakes = new LakeTools(scene, () => this.ground.land.lakes ??= [], this.cursor, remember, message, flags);
    this.walls = new WallTools(scene, () => this.ground.land.walls, this.cursor, width, height, remember, message, flags);
    this.redraw();
  }

  redraw() {
    this.walls.redraw();
    this.lakes.redraw();
    if (this.mode === 'lakes') this.lakes.refresh();
  }

  open(mode?: 'terrain'|'barriers'|'lakes') {
    this.mode = mode;
    this.cancel();
    this.panel.hidden = !mode;
    this.panel.replaceChildren();
    if (!mode) return;
    if (mode === 'lakes') return this.lakes.open(this.panel);
    if (mode === 'barriers') return this.walls.open(this.panel);
    const options = document.createElement('div');
    options.className = 'we-materials';
    const button = (id:string, title:string, color?:number) => {
      const b = document.createElement('button');
      b.dataset.material = id;
      b.classList.toggle('active', id === this.surface);
      if (color) {
        const swatch = document.createElement('span');
        swatch.style.backgroundColor = '#' + color.toString(16).padStart(6,'0');
        b.append(swatch);
      }
      b.append(title);
      b.onclick = () => {
        this.surface = id as typeof this.surface;
        options.querySelector('.active')?.classList.remove('active');
        b.classList.add('active');
      };
      options.append(b);
    };
    this.panel.append(options);
    for (const [id,[title,color]] of Object.entries(surfaces)) button(id,title,color);
    button('0','Radierer');
    button('pick','Pipette');
    const size = document.createElement('label');
    size.innerHTML = 'Pinselgröße · <output></output><input type="range" min="8" max="128" step="4">';
    const input = size.querySelector('input')!;
    input.value = String(this.radius);
    const update = () => {
      this.radius = Number(input.value);
      size.querySelector('output')!.value = 2*this.radius + ' px';
    };
    input.oninput = update;
    update();
    this.panel.append(size);
    const note = document.createElement('p');
    note.textContent = 'Zum Malen ziehen. Die Pipette übernimmt den Boden. Der Radierer legt den ursprünglichen Untergrund frei. Flachwasser verlangsamt den Igel.';
    this.panel.append(note);
    this.message('Karte verschieben: rechte Maustaste ziehen. Esc beendet den Modus.');
  }

  down(p:WorldPoint) {
    if (this.mode === 'lakes') return this.lakes.down(p);
    if (this.mode === 'barriers') return this.walls.down(p);
    if (this.surface === 'pick') {
      const id = this.ground.pick(p);
      this.panel.querySelector<HTMLButtonElement>('[data-material="'+id+'"]')!.click();
      this.message('Boden übernommen · '+surfaces[id][0]);
      return;
    }
    this.remember();
    this.start = p;
    this.move(p);
  }

  move(p:WorldPoint) {
    if (this.mode === 'lakes') return this.lakes.move(p);
    if (this.mode === 'barriers') return this.walls.move(p);
    const g = this.cursor.clear().lineStyle(1.5,0xffe6a3);
    if (this.start && this.surface !== 'pick') {
      this.ground.stroke(this.start,p,this.radius,this.surface);
      this.start = p;
    }
    g.strokeCircle(p.x,p.y,this.surface==='pick' ? 5 : this.radius);
  }

  up(p:WorldPoint) {
    if (this.mode === 'lakes') return this.lakes.up(p);
    if (this.mode === 'barriers') return this.walls.up(p);
    if (this.start) this.move(p);
    this.cancel();
  }

  cancel() { this.start = undefined; this.lakes.cancel(); this.walls.cancel(); this.cursor.clear(); }
}
