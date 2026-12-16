import type Phaser from 'phaser';
import type { WorldPoint } from '../config/worldData';
import { drawWorldBarriers } from '../world/GardenWorldBuilder';
import { barrier, climbable, climbVerdict, decorateWalls, gripName, grips, walls, type Grip, type Wall } from './Landscape';
import { drawGate } from './Gates';
import { maze } from './Maze';
import { cleanFlag } from './StoryFields';

const shapes = {line: 'Linie', rect: 'Rechteck', maze: 'Labyrinth'} as const;
type Shape = keyof typeof shapes;
const MAX_WALLS = 1000;

/** The "Barrieren" tab: lines, rectangles and generated labyrinths of fences, walls, hedges, steps and gates. */
export class WallTools {
  private start?: WorldPoint;
  private wall: Wall['type'] | 'erase' = 'fence';
  private shape: Shape = 'line';
  private snap = 16;
  private cell = 48;
  private gateFlag = '';
  private props: Record<'step' | 'dry-stone', {heightCm: number; grip: Grip}> = {
    step: {heightCm: 12, grip: 'rough'}, 'dry-stone': {heightCm: 40, grip: 'rough'}
  };
  private previews: Phaser.GameObjects.GameObject[] = [];
  private panel?: HTMLElement;

  constructor(private scene: Phaser.Scene, private all: () => Wall[], private cursor: Phaser.GameObjects.Graphics,
              private width: number, private height: number, private remember: () => void,
              private message: (s: string) => void, private flags: () => string[]) {}

  redraw() {
    this.previews.forEach(obj => obj.destroy());
    const list = this.scene.children.list;
    const before = list.length;
    const all = this.all();
    drawWorldBarriers(this.scene, all.map(barrier).filter((_, i) => all[i]!.type !== 'gate'));
    decorateWalls(this.scene, all);
    for (const w of all) {
      if (w.type === 'gate') {
        drawGate(this.scene, w, 0);
        this.label(w.x, w.y - 44, '🔒 ' + (w.opens || 'kein Merker'));
      } else if (climbable(w.type) && w.heightCm !== undefined) {
        const [x, y] = w.dy ? [w.x, w.y + w.dy / 2] : [w.x + w.dx / 2, w.y];
        this.label(x, y - 26, w.heightCm + ' cm · ' + gripName(w.grip ?? .88) + ' · ' + climbVerdict(w));
      }
    }
    this.previews = list.slice(before);
  }

  private label(x: number, y: number, text: string) {
    this.scene.add.text(x, y, text, {
      fontFamily: 'system-ui', fontSize: '11px', color: '#ffe6a3', backgroundColor: '#102e27cc', padding: {x: 4, y: 2}
    }).setOrigin(.5, 1).setDepth(4005).setResolution(2);
  }

  open(panel: HTMLElement) {
    this.panel = panel;
    this.render();
    this.message('Karte verschieben: rechte Maustaste ziehen. Esc beendet den Modus.');
  }

  private render() {
    const panel = this.panel!;
    panel.replaceChildren();
    const group = (items: [string, string][], active: string, pick: (id: string) => void, attr: string) => {
      const box = document.createElement('div');
      box.className = 'we-materials';
      for (const [id, title] of items) {
        const b = document.createElement('button');
        b.dataset[attr] = id;
        b.textContent = title;
        b.classList.toggle('active', id === active);
        b.onclick = () => { pick(id); this.render(); };
        box.append(b);
      }
      panel.append(box);
    };
    group([...Object.entries(walls), ['erase', 'Entfernen']], this.wall, id => { this.wall = id as typeof this.wall; }, 'material');
    const settings = document.createElement('div');
    settings.id = 'we-wall-settings';
    panel.append(settings);
    const field = (html: string) => {
      const label = document.createElement('label');
      label.innerHTML = html;
      settings.append(label);
      return label;
    };
    if (this.wall !== 'erase') {
      const shape = document.createElement('div');
      shape.className = 'we-shapes';
      settings.append(shape);
      for (const [id, title] of Object.entries(shapes)) {
        const b = document.createElement('button');
        b.dataset.shape = id;
        b.textContent = title;
        b.classList.toggle('active', id === this.shape);
        b.onclick = () => { this.shape = id as Shape; this.render(); };
        shape.append(b);
      }
      const snap = field('Raster <select id="we-snap"><option value="0">aus</option><option value="8">8 px</option>' +
        '<option value="16">16 px</option><option value="32">32 px</option></select>').querySelector('select')!;
      snap.value = String(this.snap);
      snap.onchange = () => { this.snap = Number(snap.value); };
      if (this.shape === 'maze') {
        const cell = field('Gangbreite · <output></output><input id="we-cell" type="range" min="40" max="96" step="8">');
        const input = cell.querySelector('input')!, out = cell.querySelector('output')!;
        input.value = String(this.cell);
        out.value = this.cell + ' px';
        input.oninput = () => { this.cell = Number(input.value); out.value = this.cell + ' px'; };
      }
    }
    if (this.wall === 'gate') {
      const gate = field('Öffnet bei Merker <input id="we-gate-flag" list="we-gate-flags" placeholder="z. B. eulentor"><datalist id="we-gate-flags"></datalist>');
      gate.id = 'we-gate';
      const input = gate.querySelector('input')!;
      for (const flag of this.flags()) gate.querySelector('datalist')!.append(new Option(flag));
      this.gateFlag ||= this.flags()[0] ?? 'tor';
      input.value = this.gateFlag;
      input.oninput = () => { this.gateFlag = cleanFlag(input.value) || 'tor'; };
      input.onchange = () => { input.value = this.gateFlag; };
    }
    if (this.wall === 'step' || this.wall === 'dry-stone') {
      const props = this.props[this.wall];
      const verdict = document.createElement('p');
      verdict.id = 'we-verdict';
      const update = () => {
        verdict.textContent = 'Für den jungen Igel: ' + climbVerdict(this.sample()) +
          '. Bis 5 cm läuft er drüber, bis 10 cm steigt er selbst, bis 15 cm klettert er mit [F], wenn der Halt reicht.';
      };
      const height = field('Höhe · <output></output><input id="we-height" type="range" min="2" max="40" step="1">');
      const input = height.querySelector('input')!, out = height.querySelector('output')!;
      input.value = String(props.heightCm);
      out.value = props.heightCm + ' cm';
      input.oninput = () => { props.heightCm = Number(input.value); out.value = props.heightCm + ' cm'; update(); };
      const grip = field('Oberfläche <select id="we-grip"></select>').querySelector('select')!;
      for (const [id, [name]] of Object.entries(grips)) grip.add(new Option(name, id));
      grip.value = props.grip;
      grip.onchange = () => { props.grip = grip.value as Grip; update(); };
      settings.append(verdict);
      update();
    }
    const note = document.createElement('p');
    note.textContent = this.wall === 'erase' ? 'Eine selbst gesetzte Barriere anklicken.'
      : this.shape === 'rect' ? 'Rechteck aufziehen: vier Barrieren als Rahmen.'
      : this.shape === 'maze' ? 'Fläche aufziehen. Es entsteht ein lösbares Labyrinth mit Eingang links und Ausgang rechts. Erneut ziehen ergibt ein anderes.'
      : 'Vom Anfang bis zum Ende ziehen. Ein kurzer Klick auf eine Barriere gleicher Art übernimmt die Einstellungen (Merker, Höhe, Oberfläche).';
    panel.append(note);
  }

  /** A wall of the selected type with the panel's settings. */
  private sample(base: Omit<Wall, 'type'> = {x: 0, y: 0, dx: 32, dy: 0}): Wall {
    const type = this.wall === 'erase' ? 'fence' : this.wall;
    const w: Wall = {type, ...base};
    if (type === 'gate') w.opens = this.gateFlag || 'tor';
    if (type === 'step' || type === 'dry-stone') {
      w.heightCm = this.props[type].heightCm;
      w.grip = grips[this.props[type].grip][1];
    }
    return w;
  }

  private snapped(p: WorldPoint): WorldPoint {
    const s = this.snap;
    const x = s ? Math.round(p.x / s) * s : Math.round(p.x), y = s ? Math.round(p.y / s) * s : Math.round(p.y);
    return {x: Math.max(5, Math.min(this.width - 5, x)), y: Math.max(5, Math.min(this.height - 5, y))};
  }

  private segment(a: WorldPoint, b: WorldPoint): Wall {
    a = this.snapped(a);
    b = this.snapped(b);
    const vertical = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
    return this.sample({x: vertical ? a.x : Math.min(a.x, b.x), y: vertical ? Math.min(a.y, b.y) : a.y,
      dx: vertical ? 0 : Math.abs(b.x - a.x), dy: vertical ? Math.abs(b.y - a.y) : 0});
  }

  private shapeWalls(a: WorldPoint, b: WorldPoint): Wall[] | string {
    if (this.shape === 'line') {
      const w = this.segment(a, b);
      return w.dx + w.dy < 16 || w.dx + w.dy > 2048 ? 'Länge zwischen 16 und 2048 px wählen.' : [w];
    }
    if (this.wall === 'gate') return 'Tore nur als Linie setzen.';
    const p = this.snapped(a), q = this.snapped(b);
    const x = Math.min(p.x, q.x), y = Math.min(p.y, q.y), w = Math.abs(q.x - p.x), h = Math.abs(q.y - p.y);
    if (this.shape === 'rect') {
      if (w < 16 || h < 16 || w > 2048 || h > 2048) return 'Rechtecke sind 16 bis 2048 px groß.';
      return [{x, y, dx: w, dy: 0}, {x, y: y + h, dx: w, dy: 0}, {x, y, dx: 0, dy: h}, {x: x + w, y, dx: 0, dy: h}]
        .map(base => this.sample(base));
    }
    const cols = Math.floor(w / this.cell), rows = Math.floor(h / this.cell);
    if (cols < 3 || rows < 3) return 'Für ein Labyrinth mindestens 3 × 3 Gänge aufziehen.';
    if (cols > 30 || rows > 30) return 'Höchstens 30 × 30 Gänge.';
    return maze(x, y, cols, rows, this.cell).walls.map(base => this.sample(base));
  }

  private hit(p: WorldPoint) {
    const all = this.all();
    for (let i = all.length - 1; i >= 0; i--) {
      const r = barrier(all[i]!, i).geometry;
      if (p.x >= r.x - 2 && p.x <= r.x + r.width + 2 && p.y >= r.y - 18 && p.y <= r.y + r.height + 2) return i;
    }
    return -1;
  }

  down(p: WorldPoint) {
    if (this.wall === 'erase') {
      const i = this.hit(p);
      if (i !== -1) {
        this.remember();
        this.all().splice(i, 1);
        this.redraw();
      }
      this.cursor.clear();
      return;
    }
    this.start = p;
    this.move(p);
  }

  move(p: WorldPoint) {
    const g = this.cursor.clear().lineStyle(1.5, 0xffe6a3);
    if (this.wall === 'erase') {
      const i = this.hit(p);
      if (i >= 0) {
        const r = barrier(this.all()[i]!, i).geometry;
        g.fillStyle(0xfa6354, .65).fillRect(r.x, r.y - 16, r.width, r.height + 16);
      }
      return;
    }
    if (this.snap) {
      // Grid dots around the pointer.
      const s = this.snap, c = this.snapped(p);
      g.fillStyle(0xffe6a3, .5);
      for (let gx = -4; gx <= 4; gx++) for (let gy = -4; gy <= 4; gy++) {
        if (gx * gx + gy * gy <= 16) g.fillRect(c.x + gx * s - 1, c.y + gy * s - 1, 2, 2);
      }
    }
    if (!this.start) { const c = this.snapped(p); g.strokeCircle(c.x, c.y, 5); return; }
    const result = this.shapeWalls(this.start, p);
    if (typeof result === 'string') {
      const a = this.snapped(this.start), b = this.snapped(p);
      g.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      return;
    }
    g.fillStyle(0xffcc66, .5);
    for (const w of result) {
      const r = barrier(w, 0).geometry;
      g.fillRect(r.x, r.y, r.width, r.height);
    }
    this.message(walls[result[0]!.type] + ' · ' + (this.shape === 'line' ? (result[0]!.dx + result[0]!.dy) + ' px' : result.length + ' Teile'));
  }

  up(p: WorldPoint) {
    const start = this.start;
    this.cancel();
    if (!start || this.wall === 'erase') return;
    const all = this.all();
    const a = this.snapped(start), b = this.snapped(p);
    const old = this.hit(p);
    if (Math.hypot(b.x - a.x, b.y - a.y) < 12 && old >= 0 && all[old]!.type === this.wall) {
      // A short click copies the panel's settings onto an existing barrier of the same kind.
      const w = all[old]!, sample = this.sample();
      this.remember();
      if (sample.opens) w.opens = sample.opens;
      if (sample.heightCm !== undefined) { w.heightCm = sample.heightCm; w.grip = sample.grip; }
      this.redraw();
      this.message(walls[w.type] + ' übernimmt die Einstellungen' + (w.opens ? ' · öffnet bei Merker ' + w.opens : '') +
        (w.heightCm !== undefined ? ' · ' + climbVerdict(w) : ''));
      return;
    }
    const result = this.shapeWalls(start, p);
    if (typeof result === 'string') return this.message(result);
    if (all.length + result.length > MAX_WALLS) return this.message('Zu viele Barrieren. Höchstens ' + MAX_WALLS + ' insgesamt.');
    this.remember();
    all.push(...result);
    this.redraw();
    const w = result[0]!;
    this.message((this.shape === 'line' ? walls[w.type] + ' gesetzt' : shapes[this.shape] + ' gesetzt · ' + result.length + ' Teile') +
      ' · ' + all.length + ' Barrieren' + (w.opens ? ' · öffnet bei Merker ' + w.opens : '') +
      (w.heightCm !== undefined ? ' · ' + climbVerdict(w) : ''));
  }

  cancel() { this.start = undefined; }
}
