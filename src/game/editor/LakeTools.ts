import type Phaser from 'phaser';
import type { WorldPoint } from '../config/worldData';
import { drawPond } from '../world/PondArt';
import { lakeBody, lakePorts, type Lake, type LakePort } from './Landscape';
import { drawTreat } from './Lakes';
import { newId } from './Encounters';
import { cleanFlag } from './StoryFields';

const tools = {
  lake: 'Teich ziehen', bank: 'Flachufer', ramp: 'Holzrampe', drop: 'Steilkante', mud: 'Schlammufer',
  goal: 'Ziel-Ausstieg', treat: 'Atem-Käfer', erase: 'Entfernen'
} as const;
type Tool = keyof typeof tools;
const EDGE = 18, MIN_PORT = 32, PORT = 56;

/** The "Teiche" tab: draw lakes, place exits on their shores and tune the swimming challenge. */
export class LakeTools {
  private tool: Tool = 'lake';
  private selected?: Lake;
  private start?: WorldPoint;
  private previews: Phaser.GameObjects.GameObject[] = [];
  private panel!: HTMLElement;

  constructor(private scene: Phaser.Scene, private lakes: () => Lake[], private cursor: Phaser.GameObjects.Graphics,
              private remember: () => void, private message: (s: string) => void, private flags: () => string[]) {}

  redraw() {
    // After undo the lakes are new objects: drop a stale selection.
    if (this.selected && !this.lakes().includes(this.selected)) this.selected = undefined;
    this.previews.forEach(obj => obj.destroy());
    const list = this.scene.children.list;
    const before = list.length;
    for (const lake of this.lakes()) {
      drawPond(this.scene, lakeBody(lake));
      lake.treats.forEach(t => drawTreat(this.scene, t));
      const g = this.scene.add.graphics().setDepth(4004);
      if (lake === this.selected) g.lineStyle(2, 0xffd675, .9).strokeRect(lake.x - 3, lake.y - 3, lake.w + 6, lake.h + 6);
      lake.ports.forEach(port => {
        const r = this.portRect(lake, port);
        const color = port.goal ? 0xffd34d : port.kind === 'mud' ? 0xc0703e : port.kind === 'drop' ? 0xe46a5a : 0x8fe0a5;
        g.fillStyle(color, .85).fillRect(r.x, r.y, r.width, r.height);
        if (port.goal) this.label(r.x + r.width / 2, r.y + r.height / 2, '🏁 Ziel');
      });
      const info = (lake.name || 'Teich') + ' · ' + (lake.stamina ? lake.stamina + ' s Atem' : 'ohne Zeitlimit') +
        (lake.sets ? ' · setzt ' + lake.sets : '');
      this.label(lake.x + lake.w / 2, lake.y - 30, info);
    }
    this.previews = list.slice(before);
  }

  private label(x: number, y: number, text: string) {
    this.scene.add.text(x, y, text, {
      fontFamily: 'system-ui', fontSize: '11px', color: '#ffe6a3', backgroundColor: '#102e27cc', padding: {x: 4, y: 2}
    }).setOrigin(.5).setDepth(4005).setResolution(2);
  }

  /** A thin strip on the shore, as wide as the exit. */
  private portRect(lake: Lake, port: LakePort) {
    const len = port.to - port.from;
    if (port.side === 'north') return {x: lake.x + port.from, y: lake.y - 4, width: len, height: 6};
    if (port.side === 'south') return {x: lake.x + port.from, y: lake.y + lake.h - 2, width: len, height: 6};
    if (port.side === 'west') return {x: lake.x - 4, y: lake.y + port.from, width: 6, height: len};
    return {x: lake.x + lake.w - 2, y: lake.y + port.from, width: 6, height: len};
  }

  refresh() { if (this.panel) this.render(); }

  open(panel: HTMLElement) {
    this.panel = panel;
    this.render();
    this.message('Teich ziehen, dann Ausstiege an die Ufer setzen. Rechte Maustaste verschiebt die Karte.');
  }

  private render() {
    const panel = this.panel;
    panel.replaceChildren();
    const options = document.createElement('div');
    options.className = 'we-materials';
    for (const [id, title] of Object.entries(tools)) {
      const b = document.createElement('button');
      b.dataset.lake = id;
      b.textContent = title;
      b.classList.toggle('active', id === this.tool);
      b.onclick = () => { this.tool = id as Tool; this.render(); };
      options.append(b);
    }
    panel.append(options);
    const note = document.createElement('p');
    note.textContent = {
      lake: 'Rechteck aufziehen. Ein Klick in einen Teich wählt ihn aus.',
      bank: 'Am Ufer entlang ziehen. Flaches Sandufer: hinein und hinaus.',
      ramp: 'Am Ufer entlang ziehen. Holzrampe: hinein und hinaus.',
      drop: 'Am Ufer entlang ziehen. Steilkante: Der Igel plumpst hinein, kommt hier aber nicht mehr hinaus.',
      mud: 'Am Ufer entlang ziehen. Sieht aus wie ein Ausstieg, ist aber zu rutschig. Gut als falsche Fährte.',
      goal: 'Einen Flachufer- oder Rampen-Ausstieg anklicken. Wer hier hinausklettert, hat die Aufgabe gelöst.',
      treat: 'In den Teich klicken. Jeder Käfer gibt ' + 5 + ' Sekunden Atem zurück.',
      erase: 'Ausstieg, Käfer oder Teich anklicken.'
    }[this.tool];
    panel.append(note);
    const lake = this.selected;
    if (!lake) return;
    const box = document.createElement('div');
    box.id = 'we-lake';
    box.innerHTML = `<h4></h4>
      <label>Name <input id="we-lake-name" maxlength="40"></label>
      <label>Atemzeit · <output></output><input id="we-lake-stamina" type="range" min="0" max="90" step="5"></label>
      <label>Strömung <select id="we-lake-current"><option value="">keine</option><option value="e">nach rechts →</option>
        <option value="w">nach links ←</option><option value="n">nach oben ↑</option><option value="s">nach unten ↓</option></select></label>
      <label>Stärke <input id="we-lake-strength" type="range" min="4" max="40" step="2"></label>
      <label>Ziel setzt Merker <input id="we-lake-sets" list="we-lake-flags" placeholder="z. B. teich-geschafft"></label>
      <datalist id="we-lake-flags"></datalist>`;
    box.querySelector('h4')!.textContent = 'Ausgewählt · ' + lake.ports.length + ' Ausstiege, ' +
      lake.ports.filter(p => p.goal).length + ' Ziel, ' + lake.treats.length + ' Käfer';
    const q = <T extends HTMLElement>(id: string) => box.querySelector<T>('#we-lake-' + id)!;
    const name = q<HTMLInputElement>('name');
    name.value = lake.name;
    name.onchange = () => { this.remember(); lake.name = name.value.trim().slice(0, 40); this.redraw(); };
    const stamina = q<HTMLInputElement>('stamina');
    const out = box.querySelector('output')!;
    const show = () => { out.value = lake.stamina ? lake.stamina + ' s' : 'unbegrenzt'; };
    stamina.value = String(lake.stamina);
    show();
    stamina.oninput = () => { this.remember(); lake.stamina = Number(stamina.value); show(); this.redraw(); };
    const current = q<HTMLSelectElement>('current');
    current.value = lake.current;
    current.onchange = () => { this.remember(); lake.current = current.value as Lake['current']; };
    const strength = q<HTMLInputElement>('strength');
    strength.value = String(lake.strength);
    strength.oninput = () => { this.remember(); lake.strength = Number(strength.value); };
    const sets = q<HTMLInputElement>('sets');
    sets.value = lake.sets;
    for (const flag of this.flags()) q('flags').append(new Option(flag));
    sets.oninput = () => { lake.sets = cleanFlag(sets.value); };
    sets.onchange = () => { this.remember(); sets.value = lake.sets = cleanFlag(sets.value); this.redraw(); };
    panel.append(box);
  }

  private select(lake?: Lake) {
    this.selected = lake;
    this.render();
    this.redraw();
  }

  private lakeAt(p: WorldPoint, margin = 0) {
    return this.lakes().find(l => p.x >= l.x - margin && p.x <= l.x + l.w + margin && p.y >= l.y - margin && p.y <= l.y + l.h + margin);
  }

  /** The shore closest to `p`, with the position along it. */
  private edgeAt(p: WorldPoint) {
    for (const lake of this.lakes()) {
      if (p.x < lake.x - EDGE || p.x > lake.x + lake.w + EDGE ||
          p.y < lake.y - EDGE || p.y > lake.y + lake.h + EDGE) continue;
      const d = {west: Math.abs(p.x - lake.x), east: Math.abs(lake.x + lake.w - p.x),
        north: Math.abs(p.y - lake.y), south: Math.abs(lake.y + lake.h - p.y)};
      const side = (Object.keys(d) as LakePort['side'][]).reduce((a, b) => d[a] <= d[b] ? a : b);
      if (d[side] > EDGE) continue;
      const along = side === 'north' || side === 'south' ? p.x - lake.x : p.y - lake.y;
      return {lake, side, along};
    }
    return undefined;
  }

  private portAt(p: WorldPoint) {
    const edge = this.edgeAt(p);
    if (!edge) return undefined;
    const index = edge.lake.ports.findIndex(port => port.side === edge.side && edge.along >= port.from - 4 && edge.along <= port.to + 4);
    return index >= 0 ? {lake: edge.lake, index} : undefined;
  }

  down(p: WorldPoint) {
    if (this.tool === 'goal') {
      const hit = this.portAt(p);
      if (!hit) return this.message('Einen Ausstieg am Ufer anklicken.');
      const port = hit.lake.ports[hit.index]!;
      if (port.kind !== 'bank' && port.kind !== 'ramp') return this.message('Nur Flachufer oder Holzrampe können Ziel sein.');
      this.remember();
      port.goal = !port.goal;
      if (!port.goal) delete port.goal;
      this.message(port.goal ? 'Ziel-Ausstieg gesetzt.' : 'Ziel entfernt.');
      return this.select(hit.lake);
    }
    if (this.tool === 'treat') {
      const lake = this.lakeAt(p);
      if (!lake) return this.message('Käfer in einen Teich setzen.');
      if (lake.treats.length >= 12) return this.message('Höchstens 12 Käfer pro Teich.');
      this.remember();
      lake.treats.push({x: Math.round(p.x), y: Math.round(p.y)});
      return this.select(lake);
    }
    if (this.tool === 'erase') {
      const hit = this.portAt(p);
      if (hit) {
        this.remember();
        hit.lake.ports.splice(hit.index, 1);
        this.message('Ausstieg entfernt.');
        return this.select(hit.lake);
      }
      for (const lake of this.lakes()) {
        const i = lake.treats.findIndex(t => Math.hypot(t.x - p.x, t.y - p.y) < 14);
        if (i >= 0) { this.remember(); lake.treats.splice(i, 1); this.message('Käfer entfernt.'); return this.select(lake); }
      }
      const lake = this.lakeAt(p);
      if (lake) {
        this.remember();
        this.lakes().splice(this.lakes().indexOf(lake), 1);
        this.message('Teich entfernt. ↶ Zurück holt ihn wieder.');
        return this.select();
      }
      return;
    }
    this.start = p;
    this.move(p);
  }

  private rect(a: WorldPoint, b: WorldPoint) {
    const x = Math.round(Math.min(a.x, b.x)), y = Math.round(Math.min(a.y, b.y));
    return {x, y, w: Math.round(Math.abs(b.x - a.x)), h: Math.round(Math.abs(b.y - a.y))};
  }

  move(p: WorldPoint) {
    const g = this.cursor.clear().lineStyle(1.5, 0xffe6a3);
    if (this.tool === 'lake' && this.start) {
      const r = this.rect(this.start, p);
      g.fillStyle(0x3b8f96, .45).fillRect(r.x, r.y, r.w, r.h).strokeRect(r.x, r.y, r.w, r.h);
      this.message('Teich · ' + r.w + ' × ' + r.h + ' px');
    } else if (this.tool in lakePorts) {
      const edge = this.edgeAt(this.start ?? p);
      if (edge) {
        const port = this.port(edge, this.start ? p : undefined);
        const r = this.portRect(edge.lake, port);
        g.fillStyle(0xffcc66, .6).fillRect(r.x - 2, r.y - 2, r.width + 4, r.height + 4);
      } else g.strokeCircle(p.x, p.y, 5);
    } else g.strokeCircle(p.x, p.y, 5);
  }

  private port(edge: NonNullable<ReturnType<LakeTools['edgeAt']>>, end?: WorldPoint): LakePort {
    const {lake, side} = edge;
    const len = side === 'north' || side === 'south' ? lake.w : lake.h;
    let from = edge.along, to = edge.along;
    if (end) to = side === 'north' || side === 'south' ? end.x - lake.x : end.y - lake.y;
    [from, to] = [Math.min(from, to), Math.max(from, to)];
    if (to - from < MIN_PORT) { from = (from + to) / 2 - PORT / 2; to = from + PORT; }
    from = Math.round(Math.max(8, from));
    to = Math.round(Math.min(len - 8, to));
    if (to - from < MIN_PORT) from = Math.max(8, to - MIN_PORT);
    return {side, from, to, kind: this.tool as LakePort['kind']};
  }

  up(p: WorldPoint) {
    const start = this.start;
    this.cancel();
    if (!start) return;
    if (this.tool === 'lake') {
      const r = this.rect(start, p);
      if (r.w < 24 && r.h < 24) return this.select(this.lakeAt(p));
      if (r.w < 96 || r.h < 64 || r.w > 1600 || r.h > 1000) return this.message('Teiche sind 96–1600 px breit und 64–1000 px hoch.');
      if (this.lakes().some(l => r.x < l.x + l.w + 40 && r.x + r.w + 40 > l.x && r.y < l.y + l.h + 40 && r.y + r.h + 40 > l.y)) {
        return this.message('Zu nah an einem anderen Teich.');
      }
      this.remember();
      const lake: Lake = {id: 'lake-' + newId(), name: 'Teich', ...r, ports: [], stamina: 25, current: '', strength: 12, sets: '', treats: []};
      this.lakes().push(lake);
      this.message('Teich gesetzt. Jetzt Ausstiege an die Ufer ziehen. Ohne Ausstieg kommt der Igel nicht hinein.');
      return this.select(lake);
    }
    const edge = this.edgeAt(start);
    if (!edge) return this.message('Ausstiege am Rand eines Teichs entlang ziehen.');
    const port = this.port(edge, p);
    const len = port.side === 'north' || port.side === 'south' ? edge.lake.w : edge.lake.h;
    if (port.to - port.from < MIN_PORT || port.to > len) return this.message('Dieses Ufer ist zu kurz.');
    if (edge.lake.ports.length >= 16) return this.message('Höchstens 16 Ausstiege pro Teich.');
    this.remember();
    // A new exit replaces the overlapping ones on the same shore.
    edge.lake.ports = edge.lake.ports.filter(o => o.side !== port.side || o.to <= port.from || o.from >= port.to);
    edge.lake.ports.push(port);
    this.message(lakePorts[port.kind] + ' gesetzt · ' + (port.to - port.from) + ' px');
    this.select(edge.lake);
  }

  cancel() { this.start = undefined; this.cursor.clear(); }
}
