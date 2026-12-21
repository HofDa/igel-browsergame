import { LandscapeTools } from './LandscapeTools';
import { CUSTOM_WORLD_KEY, loadWorldData, readWorld, type GroundPaint } from './Landscape';
import type Phaser from 'phaser';
import type { MicroEventDefinition } from '../systems/WildlifeMicroEvents';
import type { AnimalVoiceId } from '../systems/AnimalVoices';
import { allLines, assets, animals, categories, restFrame, category, collectibles, drawPlacement, label, moods, newId, readables, sheets, solidByDefault,
  type Category, type Line, type Placement } from './Encounters';
import { footprint } from './Portraits';
import { framePicture } from '../art/framePicture';
import type { VoiceMood } from '../systems/AnimalVoices';
import { cleanFlag, knownFlags, owlRiddle } from './StoryFields';
import './editor.css';

async function post<T>(path: string, value: unknown): Promise<T> {
  const res = await fetch('/api/editor/' + path, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(value) });
  const result = await res.json();
  if (!res.ok) throw Error(result);
  return result;
}
type Job = {id:string; state:string; done:number; files:string[]};

export interface WorldEditorOptions {
  worldTarget?: 'classic' | 'beutezug';
  title?: string;
  cacheKey?: string;
  storageKey?: string;
  quickJumps?: readonly { label: string; x: number; y: number }[];
}

export class WorldEditor {
  private tools: LandscapeTools;
  private panel = document.createElement('aside');
  private images = new Map<Placement, Phaser.GameObjects.Image>();
  private ring: Phaser.GameObjects.Graphics;
  private selected?: Placement;
  private brush = '';
  private previous: string;
  private readonly worldTarget: 'classic' | 'beutezug';
  private readonly storageKey: string;
  private history: string[] = [];
  private working = false;
  private saving = false;
  private pointers = new AbortController();
  private camera: Phaser.Cameras.Scene2D.Camera;
  private el<T extends HTMLElement = HTMLElement>(key: string) { return this.panel.querySelector<T>('#we-' + key)!; }
  message(text: string) { this.el('status').textContent = text; }

  constructor(private scene: Phaser.Scene, private items: Placement[], private paint: GroundPaint, private width: number, private height: number,
              private events: MicroEventDefinition[], private preview: (item: Placement) => void, options: WorldEditorOptions = {}) {
    this.worldTarget = options.worldTarget ?? 'classic';
    this.storageKey = options.storageKey ?? CUSTOM_WORLD_KEY;
    const cacheKey = options.cacheKey ?? 'created-world';
    const title = options.title ?? (this.worldTarget === 'beutezug' ? 'Südtirol gestalten' : 'Welt gestalten');
    const switchHref = this.worldTarget === 'beutezug' ? '?scene=editor' : '?scene=editor&mode=beutezug';
    const switchLabel = this.worldTarget === 'beutezug' ? 'Jahr 1' : 'Südtirol';
    this.previous = JSON.stringify(loadWorldData(scene.cache.json.get(cacheKey), this.storageKey));
    this.camera = scene.cameras.main;
    this.ring = scene.add.graphics().setDepth(4000);
    this.panel.className = 'world-editor';
    this.panel.innerHTML = `
      <header><a href="./">← Menü</a><strong>${title}</strong><a class="we-switch" href="${switchHref}" title="Welt wechseln">⇄ ${switchLabel}</a><button id="we-save">Speichern</button></header>
      <div class="we-tools"><button id="we-undo">↶ Zurück</button><button id="we-minus">−</button><button id="we-plus">+</button>
      <button id="we-export" title="Karte als Datei herunterladen">⤓ Export</button><button id="we-import" title="Karte aus einer Datei laden">⤒ Import</button>
      <input id="we-file" type="file" accept=".json,application/json" hidden>
      <input type="range" min="0" max="${width}" aria-label="Kartenposition" id="we-scroll"></div>
      <div id="we-jumps" class="we-jumps" hidden></div>
      <nav><button id="we-library">Bibliothek</button><button id="we-edit">Auswahl</button><button id="we-terrain">Boden</button><button id="we-barriers">Barrieren</button><button id="we-lakes">Teiche</button></nav>
      <section id="we-paint" hidden></section>
      <section id="we-assets"><input id="we-search" type="search" placeholder="Tier oder Objekt suchen …">
      <div id="we-categories"></div><div id="we-grid"></div></section>
      <section id="we-detail" hidden></section>
      <footer><select id="we-list" aria-label="Platzierte Objekte"></select><p id="we-status"></p></footer>`;
    document.body.classList.add('editing-world');
    document.body.append(this.panel);
    if (options.quickJumps?.length) {
      const jumpBar = this.el('jumps');
      jumpBar.hidden = false;
      for (const j of options.quickJumps) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = j.label;
        btn.onclick = () => {
          this.camera.centerOn(j.x, j.y);
          this.el<HTMLInputElement>('scroll').value = String(Math.round(this.camera.scrollX + this.camera.width / 2));
          this.message(`Ansicht: ${j.label}`);
        };
        jumpBar.append(btn);
      }
    }
    scene.scale.getParentBounds();
    scene.scale.refresh();
    for (const p of items) this.draw(p);
    this.list();
    this.tools = new LandscapeTools(scene,paint,this.el('paint'),width,height,()=>this.remember(),s=>this.message(s),
      () => knownFlags(this.items, this.paint.land.walls, this.paint.land.lakes));
    for (const mode of ['terrain','barriers','lakes'] as const) {
      this.el(mode).onclick = () => {
        this.select();
        this.el('assets').hidden = true;
        this.el('library').classList.remove('active');
        this.el(mode).classList.add('active');
        this.tools.open(mode);
      };
    }
    this.el('library').onclick = () => this.library(true);
    this.el('edit').onclick = () => this.library(false);
    this.el('save').onclick = () => void this.save();
    this.el('undo').onclick = () => {
      const snapshot = this.history.pop();
      if (!snapshot) return;
      this.load(snapshot);
      this.message('Änderung zurückgenommen.');
    };
    this.el('export').onclick = () => this.exportFile();
    const file = this.el<HTMLInputElement>('file');
    this.el('import').onclick = () => file.click();
    file.onchange = () => {
      const chosen = file.files?.[0];
      file.value = '';
      if (chosen) void this.importFile(chosen);
    };
    this.el<HTMLSelectElement>('list').onchange = e => {
      const p = this.items[(e.target as HTMLSelectElement).selectedIndex - 1];
      if (p) this.camera.centerOn(p.x, p.y);
      this.select(p);
    };
    const slider = this.el<HTMLInputElement>('scroll');
    slider.value = String(this.camera.scrollX + this.camera.width / 2);
    slider.oninput = () => this.camera.centerOnX(Number(slider.value));
    this.el('plus').onclick = () => this.zoom(1.25);
    this.el('minus').onclick = () => this.zoom(.8);
    const search = this.el<HTMLInputElement>('search');
    const grid = this.el('grid');
    let shown: Category | 'all' = 'all';
    const filter = () => {
      grid.querySelectorAll('button').forEach(b => {
        b.hidden = (shown !== 'all' && b.dataset.category !== shown) ||
          !(b.textContent + ' ' + b.dataset.key).toLowerCase().includes(search.value.toLowerCase());
      });
    };
    for (const [id, title] of Object.entries(categories)) {
      const chip = document.createElement('button');
      chip.dataset.category = id;
      chip.textContent = title;
      chip.classList.toggle('active', id === 'all');
      chip.onclick = () => {
        shown = id as Category | 'all';
        this.el('categories').querySelectorAll('button').forEach(b => b.classList.toggle('active', b === chip));
        filter();
      };
      this.el('categories').append(chip);
    }
    for (const key of assets) {
      const texture = sheets.get(key)?.key ?? key;
      if (!scene.textures.exists(texture)) continue;
      const button = document.createElement('button');
      button.dataset.key = key;
      button.dataset.category = category(key);
      const icon = document.createElement('img');
      const sheet = sheets.get(key);
      icon.src = framePicture(scene.textures, texture, sheet ? restFrame(scene, sheet) : undefined);
      icon.alt = '';
      button.append(icon, label(key));
      button.onclick = () => {
        this.brush = key;
        grid.querySelector('.active')?.classList.remove('active');
        button.classList.add('active');
        this.message(label(key) + ' · Zum Platzieren auf die Karte klicken. Esc bricht ab.');
      };
      grid.append(button);
    }
    search.oninput = filter;
    this.bindCanvas();
    this.library(true);
    this.message('Objekt auswählen und auf die Karte klicken. Leere Fläche ziehen zum Verschieben.');
    window.addEventListener('beforeunload', e => {
      if (this.previous !== this.snapshot()) { e.preventDefault(); e.returnValue = true; }
    }, {signal:this.pointers.signal});
  }

  private zoom(factor: number) {
    this.camera.setZoom(Math.max(1, Math.min(6, this.camera.zoom * factor)));
  }

  private library(show: boolean) {
    this.tools.open();
    for (const mode of ['terrain','barriers','lakes']) this.el(mode).classList.remove('active');
    this.el('assets').hidden = !show;
    this.el('detail').hidden = show;
    this.el('library').classList.toggle('active', show);
    this.el('edit').classList.toggle('active', !show);
    if (!show) {
      this.brush = '';
      this.el('grid').querySelector('.active')?.classList.remove('active');
      this.detail();
    }
  }

  private bindCanvas() {
    const canvas = this.scene.game.canvas;
    const signal = this.pointers.signal;
    let drag: {id:number; x:number; y:number; item?:Placement; moved:boolean} | undefined;
    const touches = new Map<number, {x:number; y:number}>();
    let pinch: {dist:number; cx:number; cy:number} | undefined;
    const point = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return this.camera.getWorldPoint((e.clientX-rect.left)*canvas.width/rect.width, (e.clientY-rect.top)*canvas.height/rect.height);
    };
    const startPinch = () => {
      const [a, b] = [...touches.values()];
      if (!a || !b) return;
      this.tools.cancel();
      drag = undefined;
      pinch = { dist: Math.max(10, Math.hypot(b.x - a.x, b.y - a.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    };
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touches.size >= 2) {
          canvas.setPointerCapture(e.pointerId);
          startPinch();
          return;
        }
      }
      const pos = point(e);
      canvas.setPointerCapture(e.pointerId);
      if (this.tools.mode && !e.button) {
        this.tools.down(pos);
        return;
      }
      if (this.brush && !e.button) {
        this.remember();
        const p: Placement = {id:newId(), asset:this.brush, x:Math.round(pos.x), y:Math.round(pos.y), scale:1,
          flip:false, radius:75, event:'', after:false, lines:[]};
        // Collectibles are picked up, signs are read with the action key.
        if (collectibles.includes(p.asset)) { p.collect = true; p.radius = 30; }
        if (solidByDefault.includes(p.asset)) p.solid = true;
        if (readables.includes(p.asset)) { p.trigger = 'interact'; p.radius = 60; }
        this.items.push(p);
        this.draw(p);
        this.select(p);
        return;
      }
      const hit = [...this.images].sort((a,b) => b[0].y-a[0].y).find(([, image]) => {
        const bounds = image.getBounds();
        return bounds.contains(pos.x,pos.y) && (this.scene.textures.getPixelAlpha(
          Math.floor((image.flipX ? bounds.right-pos.x : pos.x-bounds.left)/image.scaleX),
          Math.floor((pos.y-bounds.top)/image.scaleY), image.texture.key, image.frame.name) ?? 0) > 10;
      });
      const item = !e.button ? hit?.[0] : undefined;
      if (item) this.select(item);
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, item, moved:false};
    }, {signal});
    canvas.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touches.size >= 2 && pinch) {
          const [a, b] = [...touches.values()];
          const dist = Math.max(10, Math.hypot(b!.x - a!.x, b!.y - a!.y));
          const cx = (a!.x + b!.x) / 2;
          const cy = (a!.y + b!.y) / 2;
          const rect = canvas.getBoundingClientRect();
          this.zoom(dist / pinch.dist);
          this.camera.scrollX -= (cx - pinch.cx) * this.camera.displayWidth / rect.width;
          this.camera.scrollY -= (cy - pinch.cy) * this.camera.displayHeight / rect.height;
          this.el<HTMLInputElement>('scroll').value = String(this.camera.scrollX + this.camera.width / 2);
          pinch = { dist, cx, cy };
          return;
        }
      }
      if (pinch) return;
      if (!drag) {
        if (this.tools.mode) this.tools.move(point(e));
        return;
      }
      if (drag.id !== e.pointerId) return;
      const rect = canvas.getBoundingClientRect();
      const dx = (e.clientX-drag.x)*this.camera.displayWidth/rect.width;
      const dy = (e.clientY-drag.y)*this.camera.displayHeight/rect.height;
      if (drag.item) {
        if (!drag.moved) this.remember();
        const p = drag.item;
        p.x = Math.min(this.width,Math.max(0,p.x+dx));
        p.y = Math.min(this.height,Math.max(0,p.y+dy));
        this.draw(p);
      } else {
        this.camera.scrollX -= dx;
        this.camera.scrollY -= dy;
        this.el<HTMLInputElement>('scroll').value = String(this.camera.scrollX+this.camera.width/2);
      }
      drag.moved = true;
      drag.x = e.clientX;
      drag.y = e.clientY;
    }, {signal});
    const finishPointer = (e: PointerEvent) => {
      if (touches.delete(e.pointerId) && touches.size < 2) pinch = undefined;
      if (drag?.id === e.pointerId) {
        if (drag.item && drag.moved) {
          drag.item.x = Math.round(drag.item.x);
          drag.item.y = Math.round(drag.item.y);
          this.draw(drag.item);
          this.select(drag.item);
        }
        drag = undefined;
      }
    };
    canvas.addEventListener('pointerup', e => {
      if (this.tools.mode && !drag && !pinch) this.tools.up(point(e));
      finishPointer(e);
    }, {signal});
    canvas.addEventListener('pointercancel', e => {
      this.tools.cancel();
      finishPointer(e);
    }, {signal});
    canvas.addEventListener('contextmenu', e => e.preventDefault(), {signal});
    canvas.addEventListener('pointerleave', e => { if (!e.buttons) this.tools.cancel(); }, {signal});
    canvas.addEventListener('lostpointercapture', e => {
      this.tools.cancel();
      finishPointer(e);
    }, {signal});
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY < 0 ? 1.15 : 1/1.15); }, {signal, passive:false});
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') { this.select(); this.message('Auswahl aufgehoben.'); }
    }, {signal});
  }

  private snapshot() {
    const {lakes, ...rest} = this.paint.land;
    // Leave out empty parts so an untouched world matches the saved file exactly.
    const land = lakes?.length ? this.paint.land : rest;
    return JSON.stringify(rest.walls.length || Object.keys(rest.chunks).length || lakes?.length ? [...this.items, land] : this.items);
  }

  private remember() {
    this.history.push(this.snapshot());
    if (this.history.length > 40) this.history.shift();
    this.el('save').textContent = 'Speichern *';
  }

  private draw(item: Placement) {
    this.images.get(item)?.destroy();
    this.images.set(item, drawPlacement(this.scene, item));
    if (this.selected === item) this.highlight();
  }

  private highlight() {
    this.ring.clear();
    const p = this.selected;
    if (!p) return;
    this.ring.lineStyle(1.5, 0xffd675, .95).strokeCircle(p.x, p.y, p.collect ? 22 : p.radius)
      .fillStyle(0xffd675).fillCircle(p.x, p.y, 3);
    const image = this.images.get(p);
    if (p.solid && image && !sheets.has(p.asset)) {
      const r = footprint(p, image.displayWidth, image.displayHeight);
      this.ring.fillStyle(0xfa6354, .35).fillRect(r.x, r.y, r.width, r.height).lineStyle(1, 0xfa6354).strokeRect(r.x, r.y, r.width, r.height);
    }
  }

  private list() {
    const list = this.el<HTMLSelectElement>('list');
    list.replaceChildren(new Option('Auf der Karte · ' + this.items.length));
    for (const p of this.items) list.add(new Option(label(p.asset) + ' · ' + p.x + ', ' + p.y));
    list.selectedIndex = this.selected ? this.items.indexOf(this.selected)+1 : 0;
  }

  private select(p?: Placement) {
    this.brush = '';
    this.el('grid').querySelector('.active')?.classList.remove('active');
    this.selected = p;
    this.list();
    this.highlight();
    this.library(!p);
    if (p) this.message('Objekt ziehen oder Begegnung bearbeiten. Der Kreis zeigt die Reichweite.');
  }

  private lineRows(box: HTMLElement, lines: Line[]) {
    lines.forEach((line,i) => {
      const row = document.createElement('div');
      row.innerHTML = '<select></select><select class="we-mood" title="Stimmung"></select><button title="Nach oben">↑</button><button title="Zeile löschen">×</button><textarea maxlength="180" rows="2" placeholder="Was sagt das Tier?"></textarea>';
      const [who, mood] = row.querySelectorAll('select');
      for (const id of animals.keys()) who!.add(new Option(label(id), id));
      who!.value = line.speaker;
      for (const [id, [name, glyph]] of Object.entries(moods)) mood!.add(new Option((glyph ? glyph + ' ' : '') + name, id));
      mood!.value = line.mood ?? 'neutral';
      mood!.onchange = () => {
        this.remember();
        if (mood!.value === 'neutral') delete line.mood; else line.mood = mood!.value as VoiceMood;
        delete line.audio;
        row.classList.remove('ready');
      };
      const text = row.querySelector('textarea')!;
      text.value = line.text;
      const change = () => {
        this.remember();
        line.text = text.value;
        line.speaker = who!.value as AnimalVoiceId;
        delete line.audio;
        row.classList.remove('ready');
      };
      text.oninput = who!.onchange = change;
      row.classList.toggle('ready', !!line.audio);
      const [up, remove] = row.querySelectorAll('button');
      up!.disabled = !i;
      up!.onclick = () => { this.remember(); lines.splice(i,1); lines.splice(i-1,0,line); this.detail(); };
      remove!.onclick = () => { this.remember(); lines.splice(i,1); this.detail(); };
      box.append(row);
    });
  }

  private addLine(p: Placement, lines: Line[], box: HTMLElement) {
    this.remember();
    const other = animals.has(p.asset) && p.asset !== 'hedgehog' ? p.asset as AnimalVoiceId : 'wood_mouse';
    // Dialog lines start with the hedgehog, answer lines with the animal it talks to.
    const first = lines === p.lines ? 'hedgehog' : other;
    lines.push({speaker:lines.length % 2 ? (first === 'hedgehog' ? other : 'hedgehog') : first, text:''});
    this.detail();
    const where = box.dataset.box ? '[data-box="' + box.dataset.box + '"]' : '#we-lines';
    const area = this.el('detail').querySelector<HTMLTextAreaElement>(where + ' > div:last-child textarea');
    area?.scrollIntoView({block:'nearest'});
    area?.focus();
  }

  private flagField(input: HTMLInputElement, get: () => string | undefined, put: (flag: string) => void) {
    input.value = get() ?? '';
    input.onchange = () => {
      this.remember();
      input.value = cleanFlag(input.value);
      put(input.value);
      this.flagList();
    };
  }

  private flagList() {
    this.el('flags').replaceChildren(...knownFlags(this.items, this.paint.land.walls, this.paint.land.lakes).map(f => new Option(f)));
  }

  private detail() {
    const box = this.el('detail');
    const p = this.selected;
    if (!p) { box.textContent = 'Wähle ein platziertes Objekt auf der Karte.'; return; }
    const scroll = box.scrollTop;
    box.innerHTML = `
      <h3></h3><div class="we-tools"><button id="we-flip">Spiegeln</button><button id="we-copy">Kopie</button><button id="we-delete">Entfernen</button></div>
      <label>Größe <input id="we-size" type="range" min=".2" max="4" step=".1"></label>
      <label id="we-reach">Reichweite <input id="we-radius" type="range" min="20" max="300" step="5"></label>
      <div id="we-game"><h4>Spiel</h4>
      <label class="we-check"><input id="we-collect" type="checkbox"> Sammelstück · der Igel hebt es beim Drüberlaufen auf</label>
      <label class="we-check"><input id="we-solid" type="checkbox"> Fest · der Igel kommt nicht hindurch</label>
      <label id="we-note-box">Aufschrift · mit [F] lesen <textarea id="we-note" maxlength="240" rows="3" placeholder="z. B. Wer viermal klopft, dem öffnet die Eule."></textarea></label></div>
      <h4>Ablauf</h4>
      <label class="we-talk">Auslöser <select id="we-trigger"><option value="near">Beim Betreten</option><option value="interact">Aktionstaste [F]</option></select></label>
      <label><span id="we-requires-label">Nur wenn</span> <input id="we-requires" list="we-flags" placeholder="Merker gesetzt ist"></label>
      <label>Nicht wenn <input id="we-unless" list="we-flags" placeholder="Merker gesetzt ist"></label>
      <label><span id="we-sets-label">Setzt</span> <input id="we-sets" list="we-flags" placeholder="Merker am Ende"></label>
      <small class="we-note" id="we-collect-help"></small>
      <label class="we-check we-talk"><input id="we-repeat" type="checkbox"> Wiederholbar · sonst nur einmal pro Spielstand</label>
      <datalist id="we-flags"></datalist>
      <div class="we-talk">
      <h4>Dialog</h4><div id="we-lines" class="we-lines"></div><button id="we-add">+ Zeile</button>
      <h4>Antworten</h4><small class="we-note">Der Igel wählt eine Antwort. Danach folgen ihre Zeilen.</small>
      <div id="we-choices"></div><button id="we-add-choice">+ Antwort</button>
      <button id="we-voice">Mit Qwen vertonen</button>
      <div class="we-tools" id="we-examples"><button id="we-example">Beispiel · Igel Pop und Elon Maus</button><button id="we-riddle">Beispiel · Eulenrätsel</button></div>
      <h4>Mikroereignis</h4><select id="we-event"></select><small id="we-help"></small>
      <select id="we-when"><option>Bei Annäherung</option><option>Nach dem Dialog</option></select>
      <button id="we-play">▶ Begegnung testen</button></div>`;
    box.querySelector('h3')!.textContent = label(p.asset) + ' · ' + p.x + ', ' + p.y;
    this.el('flip').onclick = () => { this.remember(); p.flip = !p.flip; this.draw(p); };
    this.el('delete').onclick = () => {
      this.remember();
      this.items.splice(this.items.indexOf(p), 1);
      this.images.get(p)?.destroy();
      this.images.delete(p);
      this.select();
    };
    this.el('copy').onclick = () => {
      this.remember();
      const copy = structuredClone(p);
      copy.id = newId();
      copy.x = Math.min(this.width, p.x+30);
      this.items.push(copy);
      this.draw(copy);
      this.select(copy);
    };
    for (const [id, key] of [['size','scale'],['radius','radius']] as const) {
      const field = this.el<HTMLInputElement>(id);
      field.value = String(p[key]);
      field.oninput = () => { this.remember(); p[key] = Number(field.value); this.draw(p); };
    }
    const mode = () => {
      box.querySelectorAll<HTMLElement>('.we-talk').forEach(el => { el.hidden = !!p.collect; });
      this.el('reach').hidden = !!p.collect;
      const noteBox = box.querySelector<HTMLElement>('#we-note-box');
      if (noteBox) noteBox.hidden = !!p.collect;
      this.el('requires-label').textContent = p.collect ? 'Erscheint nur wenn' : 'Nur wenn';
      this.el('sets-label').textContent = p.collect ? 'Gruppe · setzt Merker' : 'Setzt';
      const same = p.sets ? this.items.filter(q => q.collect && q.sets === p.sets).length : 1;
      this.el('collect-help').textContent = !p.collect ? ''
        : p.sets ? 'Alle ' + same + ' Sammelstücke mit dem Merker „' + p.sets + '“ bilden eine Gruppe. Das letzte setzt den Merker.'
        : 'Ohne Merker zählt das Stück allein. Gleicher Merker auf mehreren Stücken ergibt eine Sammelaufgabe.';
      this.highlight();
    };
    // Collectibles, notes and solidity are for scenery only; animals talk.
    if (sheets.has(p.asset)) this.el('game').remove();
    else {
      const collect = this.el<HTMLInputElement>('collect'), solid = this.el<HTMLInputElement>('solid');
      const note = this.el<HTMLTextAreaElement>('note');
      collect.checked = !!p.collect;
      collect.onchange = () => { this.remember(); if (collect.checked) p.collect = true; else delete p.collect; mode(); };
      solid.checked = !!p.solid;
      solid.onchange = () => { this.remember(); if (solid.checked) p.solid = true; else delete p.solid; this.highlight(); };
      note.value = p.note ?? '';
      note.oninput = () => {
        this.remember();
        if (note.value.trim()) p.note = note.value; else delete p.note;
        if (p.note && !p.trigger) { p.trigger = 'interact'; this.el<HTMLSelectElement>('trigger').value = 'interact'; }
      };
    }
    const trigger = this.el<HTMLSelectElement>('trigger');
    trigger.value = p.trigger ?? 'near';
    trigger.onchange = () => { this.remember(); p.trigger = trigger.value as 'near' | 'interact'; };
    const repeat = this.el<HTMLInputElement>('repeat');
    repeat.checked = !!p.repeat;
    repeat.onchange = () => { this.remember(); if (repeat.checked) p.repeat = true; else delete p.repeat; };
    for (const key of ['requires','unless','sets'] as const) {
      this.flagField(this.el<HTMLInputElement>(key), () => p[key], flag => { if (flag) p[key] = flag; else delete p[key]; mode(); });
    }
    mode();
    this.flagList();
    const event = this.el<HTMLSelectElement>('event');
    event.add(new Option('Keines',''));
    for (const def of this.events) event.add(new Option(def.id + ' · ' + def.title, def.id));
    event.value = p.event;
    const help = () => {
      const def = this.events.find(d => d.id === p.event);
      this.el('help').textContent = def ? 'Benötigt: ' + (def.requiredWorldObjects.join(', ') || 'passenden Lebensraum') : '';
    };
    help();
    event.onchange = () => { this.remember(); p.event = event.value; help(); };
    const when = this.el<HTMLSelectElement>('when');
    when.selectedIndex = Number(p.after);
    when.onchange = () => { this.remember(); p.after = !!when.selectedIndex; };
    const rows = this.el('lines');
    this.lineRows(rows, p.lines);
    this.el<HTMLButtonElement>('add').disabled = p.lines.length >= 32;
    this.el('add').onclick = () => this.addLine(p, p.lines, rows);
    const choices = this.el('choices');
    (p.choices ?? []).forEach((choice, ci) => {
      const div = document.createElement('div');
      div.className = 'we-choice';
      div.innerHTML = `<input class="we-answer" maxlength="80">
        <div class="we-tools"><select><option>Danach fertig</option><option>Nochmal fragen</option></select>
        <input list="we-flags" placeholder="Setzt Merker"><button title="Antwort löschen">×</button></div>
        <div class="we-lines" data-box="choice-${ci}"></div><button>+ Antwortzeile</button>`;
      const answer = div.querySelector<HTMLInputElement>('.we-answer')!;
      answer.placeholder = 'Antwort ' + (ci + 1) + ' des Igels';
      answer.value = choice.text;
      answer.oninput = () => { this.remember(); choice.text = answer.value; };
      const again = div.querySelector('select')!;
      again.selectedIndex = Number(choice.again);
      again.onchange = () => { this.remember(); choice.again = !!again.selectedIndex; };
      this.flagField(div.querySelector<HTMLInputElement>('.we-tools input')!, () => choice.set, flag => { choice.set = flag; });
      div.querySelector<HTMLButtonElement>('.we-tools button')!.onclick = () => {
        this.remember();
        p.choices!.splice(ci, 1);
        if (!p.choices!.length) delete p.choices;
        this.detail();
      };
      const lines = div.querySelector<HTMLElement>('.we-lines')!;
      this.lineRows(lines, choice.lines);
      const add = div.querySelector<HTMLButtonElement>(':scope > button')!;
      add.disabled = choice.lines.length >= 8;
      add.onclick = () => this.addLine(p, choice.lines, lines);
      choices.append(div);
    });
    this.el<HTMLButtonElement>('add-choice').disabled = (p.choices?.length ?? 0) >= 4;
    this.el('add-choice').onclick = () => {
      this.remember();
      (p.choices ??= []).push({text:'', set:'', again:false, lines:[]});
      this.detail();
      this.el('choices').querySelector<HTMLInputElement>('.we-choice:last-child .we-answer')?.focus();
    };
    this.el('examples').hidden = !!p.lines.length || !!p.choices?.length;
    this.el('example').onclick = () => {
      this.remember();
      p.lines.push(
        {speaker:'hedgehog', who:'Igel Pop', text:'Elon Maus, hast du meinen Apfel gesehen?'},
        {speaker:'wood_mouse', who:'Elon Maus', text:'Den roten? Den hab ich in mein Vorrats-Portfolio aufgenommen.'}
      );
      this.detail();
      this.message('Mit Qwen vertonen erzeugt die Stimmen. Das Beispiel ist bereits im Zwischenspeicher.');
    };
    this.el('riddle').onclick = () => {
      this.remember();
      owlRiddle(p);
      this.detail();
      this.message('Eulenrätsel eingefügt. Unter Barrieren ein Tor mit Merker „eulentor“ setzen, dann im Spiel mit [F] ansprechen.');
    };
    const voiceBtn = this.el<HTMLButtonElement>('voice');
    voiceBtn.hidden = !import.meta.env.DEV;
    voiceBtn.disabled = this.working || !allLines(p).length;
    voiceBtn.onclick = () => void this.voices(p);
    this.el('play').onclick = () => {
      this.camera.centerOn(p.x,p.y);
      this.message('Vorschau · Unvertonte Zeilen erscheinen als Text.');
      this.preview(p);
    };
    box.scrollTop = scroll;
  }

  private async voices(p: Placement) {
    this.working = true;
    this.el<HTMLButtonElement>('voice').disabled = true;
    const lines = allLines(p);
    const request = lines.map(({speaker,text,mood}) => mood ? {speaker,text,mood} : {speaker,text});
    try {
      let job = await post<Job>('voices',request);
      while (job.state === 'running') {
        this.message('Qwen · ' + job.done + '/' + lines.length + ' fertig. Neue Zeilen können mehrere Minuten dauern.');
        await new Promise(resolve => setTimeout(resolve,2000));
        job = await post<Job>('status',{id:job.id});
      }
      if (job.state !== 'ready') throw Error('Vertonung fehlgeschlagen. Qwen-Installation prüfen.');
      this.remember();
      lines.forEach((line,i) => {
        const asked = request[i]!;
        if (line.text === asked.text && line.speaker === asked.speaker && line.mood === asked.mood) line.audio = job.files[i];
      });
      this.message('Vertonung fertig. Grüne Zeilen haben Ton. Jetzt speichern.');
    } catch (e) { this.message(String(e)); }
    finally { this.working = false; if (this.selected) this.detail(); }
  }

  /** Shows a stored state: the undo history and imported files go through here. */
  private load(snapshot: string) {
    this.images.forEach(image => image.destroy());
    this.images.clear();
    const state = readWorld(JSON.parse(snapshot));
    this.items.splice(0, this.items.length, ...state.items);
    this.paint.reset();
    Object.assign(this.paint.land, state.land);
    this.tools.redraw();
    for (const p of this.items) this.draw(p);
    if (!this.tools.mode) this.select();
    else this.list();
    this.el('save').textContent = this.snapshot() === this.previous ? 'Speichern' : 'Speichern *';
  }

  /** The map as it stands, unsaved changes included, in the same form as the files in public/created. */
  private exportFile() {
    const day = new Date().toISOString().slice(0, 10);
    const name = (this.worldTarget === 'beutezug' ? 'suedtirol-karte-' : 'welt-karte-') + day + '.json';
    const url = URL.createObjectURL(new Blob([JSON.stringify(JSON.parse(this.snapshot()), null, 2) + '\n'], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.message(`${name} heruntergeladen. Diese Datei kannst du weitergeben oder später wieder importieren.`);
  }

  private async importFile(file: File) {
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      this.message(`${file.name} ist keine lesbare Kartendatei.`);
      return;
    }
    const entries = Array.isArray(data) ? data : [];
    const fits = Array.isArray(data) && entries.every(e => e && typeof e === 'object' &&
      ((e as {kind?: unknown}).kind === 'landscape' || typeof (e as {asset?: unknown}).asset === 'string'));
    if (!fits) {
      this.message(`${file.name} ist keine Karte aus diesem Editor.`);
      return;
    }
    this.remember();
    this.load(JSON.stringify(entries));
    this.message(`${file.name} geladen. Mit Speichern übernimmst du sie, ↶ Zurück stellt die vorige Karte wieder her.`);
  }

  private async save() {
    if (this.saving) return;
    this.saving = true;
    const snapshot = this.snapshot();
    try {
      if (import.meta.env.DEV) {
        await post('save', { items: JSON.parse(snapshot), previous: this.previous, target: this.worldTarget });
        this.message(
          this.worldTarget === 'beutezug'
            ? 'In Südtirol (beutezug-world.json) gespeichert.'
            : 'Gespeichert. Im Spiel startet die Begegnung beim Betreten des Kreises.'
        );
      } else {
        localStorage.setItem(this.storageKey, snapshot);
        this.message('Im Browser gespeichert. Zurück im Menü kannst du deine Welt direkt spielen.');
      }
      this.previous = snapshot;
      if (snapshot === this.snapshot()) this.el('save').textContent = 'Speichern';
    } catch (e) { this.message(String(e)); }
    finally { this.saving = false; }
  }

  destroy() {
    this.pointers.abort();
    this.panel.remove();
    document.body.classList.remove('editing-world');
  }
}
