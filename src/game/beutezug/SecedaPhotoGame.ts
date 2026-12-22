import { BLACKBIRD_SHEET, COMMON_TOAD_SHEET, DORMOUSE_SHEET, HEN_SHEET, MARMOT_SHEET, MARTEN_SHEET, PEACOCK_SHEET, type SpriteSheetSpec } from '../art/artManifest';
import { SCENERY_SPRITES } from '../art/scenerySprites';
import { PHOTO_HEIGHT, PHOTO_LABELS, PHOTO_SPOTS, PHOTO_WIDTH, PHOTO_WORLD, PhotoSession, photoSubject, viewerText } from './SecedaStory';
import './seceda-photo.css';

export interface PhotoArt {
  /** Draws an animal with its feet at x, y; `size` is the number of canvas pixels per world pixel. */
  animal(ctx: CanvasRenderingContext2D, sheet: SpriteSheetSpec, tag: string, frame: number, x: number, y: number, size: number): void;
  prop(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, size: number): void;
  portrait: string | null;
  shutter(): void;
  reducedMotion: boolean;
}

/** Canvas pixels per picture pixel: the animals are drawn twice as fine as the scenery. */
const Z = 2;
const GROUND = 124;
const HALF = PHOTO_WIDTH / 2;

/** Everything that never moves, painted once: evening sky, far ranges, meadow. */
function backdrop(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PHOTO_WORLD;
  canvas.height = PHOTO_HEIGHT;
  const c = canvas.getContext('2d')!;
  const bands = ['#5f7fa8', '#7a95b6', '#97abc0', '#b7bfc6', '#d6cdc0', '#ecd6b2', '#f3d59c'];
  bands.forEach((col, i) => {
    c.fillStyle = col;
    c.fillRect(0, i * 15, PHOTO_WORLD, PHOTO_HEIGHT);
  });
  let seed = 4110;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = '#f7ead2';
  for (let i = 0; i < 9; i++) {
    const x = rnd() * PHOTO_WORLD, y = 12 + rnd() * 40, w = 24 + rnd() * 40;
    for (let k = 0; k < 4; k++) c.fillRect(Math.round(x + k * 4 - rnd() * 6), Math.round(y + k * 2), Math.round(w - k * 7), 2);
  }
  const range = (base: number, height: number, step: number, col: string) => {
    c.fillStyle = col;
    let y = base - height * rnd();
    for (let x = 0; x < PHOTO_WORLD; x += 2) {
      y += (rnd() - 0.5) * step + (base - height * 0.55 - y) * 0.05;
      c.fillRect(x, Math.round(y), 2, PHOTO_HEIGHT);
    }
  };
  range(104, 42, 9, '#a5a9bb');
  range(112, 26, 5, '#7f92a0');
  range(118, 14, 2.4, '#5c7a5e');
  c.fillStyle = '#5b7c42';
  c.fillRect(0, GROUND - 10, PHOTO_WORLD, PHOTO_HEIGHT);
  for (let i = 0; i < 2600; i++) {
    const t = rnd();
    c.fillStyle = ['#46633a', '#527040', '#6b8c4c', '#7d9c56', '#92ad64'][Math.floor(rnd() * 5)]!;
    c.fillRect(Math.floor(rnd() * PHOTO_WORLD), Math.floor(GROUND - 9 + t * (PHOTO_HEIGHT - GROUND + 8)), 1, 1 + Math.round(t * 2));
  }
  for (let i = 0; i < 150; i++) {
    c.fillStyle = ['#f4f0e0', '#ecc84c', '#8a6cc8', '#e07ca8'][i % 4]!;
    c.fillRect(Math.floor(rnd() * PHOTO_WORLD), Math.floor(GROUND + rnd() * 24), 1, 1);
  }
  // The trodden trail along the queue.
  for (let x = 0; x < 330; x++) {
    c.fillStyle = x % 3 ? '#8a6c46' : '#9c7d54';
    c.fillRect(x, Math.round(GROUND + 5 + Math.sin(x / 30) * 2), 1, x > 230 ? Math.max(1, 6 - Math.floor((x - 230) / 18)) : 6);
  }
  return canvas;
}

/** The camera in Chiara's stead. `finish` runs once, when the third true picture is out and the camera is handed back. */
export function mountPhotoGame(body: HTMLElement, art: PhotoArt, finish: () => void): () => void {
  body.classList.add('seceda-photo');
  body.innerHTML = `
    <div class="sp-view">
      <canvas tabindex="0" width="${PHOTO_WIDTH * Z}" height="${PHOTO_HEIGHT * Z}" aria-label="Sucher der Kamera. Mit den Pfeiltasten schwenken, mit der Leertaste abdrücken."></canvas>
      <span class="bz-live-pill"></span>
      <span class="sp-label"></span>
    </div>
    <div class="sp-side">
      <div class="sp-controls">
        <button type="button" class="bz-btn" aria-label="Kamera nach links">◀</button>
        <button type="button" class="bz-btn primary sp-shoot">📸 Abdrücken</button>
        <button type="button" class="bz-btn" aria-label="Kamera nach rechts">▶</button>
      </div>
      <button type="button" class="bz-btn primary sp-done" hidden>Kamera zurückgeben</button>
      <div class="bz-activity-hero"><p aria-live="polite">„Nur ich und die Berge! Sonst NICHTS!“</p></div>
      <div class="bz-live-chat">💬 Chat: „Erste!!“</div>
      <div class="sp-strip" aria-label="Echte Bilder"></div>
    </div>`;
  const $ = <T extends HTMLElement>(sel: string) => body.querySelector<T>(sel)!;
  const canvas = $<HTMLCanvasElement>('canvas'), c = canvas.getContext('2d')!;
  const live = $('.bz-live-pill'), label = $('.sp-label'), says = $('.bz-activity-hero p'), chat = $('.bz-live-chat');
  const strip = $('.sp-strip'), shoot = $<HTMLButtonElement>('.sp-shoot'), done = $<HTMLButtonElement>('.sp-done');
  const [left, right] = [...body.querySelectorAll<HTMLButtonElement>('.sp-controls [aria-label]')] as [HTMLButtonElement, HTMLButtonElement];
  if (art.portrait) {
    const img = document.createElement('img');
    img.src = art.portrait;
    img.alt = 'Chiara Pfauragni';
    $('.bz-activity-hero').prepend(img);
  }
  for (let i = 0; i < 3; i++) {
    const slot = document.createElement('figure');
    slot.innerHTML = '<div>?</div><figcaption>Echtes Bild</figcaption>';
    strip.append(slot);
  }

  const session = new PhotoSession();
  const back = backdrop();
  let x: number = PHOTO_SPOTS.chiara, target = x, pan = 0, flash = 0, raf = 0, last = performance.now(), clock = 0, weasel = false;
  const clamp = (v: number) => Math.max(HALF, Math.min(PHOTO_WORLD - HALF, v));

  const paint = () => {
    const cam = Math.round((x - HALF) * Z) / Z;
    c.imageSmoothingEnabled = false;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(back, cam, 0, PHOTO_WIDTH, PHOTO_HEIGHT, 0, 0, canvas.width, canvas.height);
    c.setTransform(1, 0, 0, 1, -cam * Z, 0);
    const animal = (sheet: SpriteSheetSpec, tag: string, px: number, py: number, fps: number, off = 0) =>
      art.animal(c, sheet, tag, Math.floor((art.reducedMotion ? 0 : clock) * fps + off), px * Z, py * Z, Z);
    const prop = (key: string, px: number, py: number, size = 1) => art.prop(c, key, px * Z, py * Z, Z * size);
    // The mountain is far away: it turns with the camera a little.
    prop(SCENERY_SPRITES.secedaRidge, 372 + (cam + HALF - 400) * 0.3, GROUND + 2);
    // Its foot disappears behind the meadow in front.
    const front = GROUND - 5;
    c.drawImage(back, cam, front, PHOTO_WIDTH, PHOTO_HEIGHT - front, cam * Z, front * Z, canvas.width, (PHOTO_HEIGHT - front) * Z);
    prop(SCENERY_SPRITES.larchTree, 268, GROUND - 2, 0.55);
    prop(SCENERY_SPRITES.larchTree, 610, GROUND - 3, 0.6);
    prop(SCENERY_SPRITES.hayBarn, 726, GROUND - 1, 0.5);
    animal(HEN_SHEET, 'idle_e', 18, GROUND + 4, 4);
    animal(DORMOUSE_SHEET, 'idle_e', 48, GROUND + 9, 4, 4);
    animal(COMMON_TOAD_SHEET, 'idle_e', 82, GROUND + 5, 4, 2);
    animal(HEN_SHEET, 'idle_se', 118, GROUND + 9, 4, 6);
    animal(BLACKBIRD_SHEET, 'idle_e', 152, GROUND + 6, 4, 1);
    prop(SCENERY_SPRITES.secedaTurnstile, PHOTO_SPOTS.turnstile, GROUND + 12);
    animal(MARMOT_SHEET, 'idle_sw', PHOTO_SPOTS.turnstile + 38, GROUND + 14, 4);
    animal(PEACOCK_SHEET, 'idle_s', PHOTO_SPOTS.chiara, GROUND + 14, 4);
    prop(SCENERY_SPRITES.ringLight, PHOTO_SPOTS.contract - 32, GROUND + 6);
    prop(SCENERY_SPRITES.pfauBag, PHOTO_SPOTS.contract, GROUND + 18, 1.25);
    animal(MARTEN_SHEET, 'idle_sw', PHOTO_SPOTS.stoney, GROUND + 14, 4);
    c.setTransform(1, 0, 0, 1, 0, 0);
  };
  const viewfinder = () => {
    const w = canvas.width, h = canvas.height, m = 16, l = 34;
    c.fillStyle = '#fff8e4d8';
    for (const [px, py, sx, sy] of [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]] as const) {
      c.fillRect(px, py, l * sx, 3 * sy);
      c.fillRect(px, py, 3 * sx, l * sy);
    }
    c.fillRect(w / 2 - 9, h / 2 - 1, 18, 2);
    c.fillRect(w / 2 - 1, h / 2 - 9, 2, 18);
    if (flash > 0) {
      c.fillStyle = `rgba(255,255,255,${flash})`;
      c.fillRect(0, 0, w, h);
    }
  };
  const texts = () => {
    live.textContent = session.done ? `⚫ ${session.viewers} Zuschauer` : `🔴 LIVE · ${viewerText(session.viewers)} Zuschauer`;
    const subject = photoSubject(x);
    label.textContent = subject === 'stoney' && weasel ? 'Stoney, beleidigt: „WIESEL?!“' : PHOTO_LABELS[subject];
  };
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    target = clamp(target + pan * 190 * dt);
    x = art.reducedMotion ? target : x + (target - x) * (1 - Math.exp(-14 * dt));
    flash = Math.max(0, flash - dt * 3.4);
    paint();
    viewfinder();
    texts();
    raf = requestAnimationFrame(tick);
  };

  const take = () => {
    if (session.done) return;
    x = target;
    const shot = session.shoot(x);
    weasel ||= shot.subject === 'stoney';
    art.shutter();
    paint();
    if (shot.isNew) {
      const slot = strip.children[session.found.length - 1]!, thumb = document.createElement('canvas');
      thumb.width = canvas.width / 2;
      thumb.height = canvas.height / 2;
      thumb.getContext('2d')!.drawImage(canvas, 0, 0, thumb.width, thumb.height);
      slot.firstElementChild!.replaceWith(thumb);
      slot.lastElementChild!.textContent = PHOTO_LABELS[shot.subject];
      slot.classList.add('is-true');
    }
    if (!art.reducedMotion) flash = 0.85;
    says.textContent = `„${shot.chiara}“`;
    chat.textContent = `💬 Chat: „${shot.chat}“`;
    texts();
    if (!session.done) return;
    says.textContent = `„${shot.chiara} … Moment. Wo sind alle hin?“`;
    // The way out takes the place of the shutter, so it is in sight on every screen.
    $('.sp-controls').hidden = true;
    pan = 0;
    done.hidden = false;
    done.focus();
  };

  // Dragging moves the meadow, like a map: pull it to the left to look to the right.
  let drag: { id: number; from: number; at: number } | null = null;
  canvas.onpointerdown = e => {
    if (session.done) return;
    drag = { id: e.pointerId, from: e.clientX, at: target };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = e => {
    if (drag?.id === e.pointerId) target = clamp(drag.at - (e.clientX - drag.from) * PHOTO_WIDTH / canvas.clientWidth);
  };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  for (const [btn, dir] of [[left, -1], [right, 1]] as const) {
    btn.onpointerdown = e => {
      btn.setPointerCapture(e.pointerId);
      pan = dir;
    };
    btn.onpointerup = btn.onpointercancel = () => { pan = 0; };
    // Reached by keyboard or screen reader, the button jumps a good step.
    btn.onclick = e => { if (!e.detail) target = clamp(target + dir * 60); };
  }
  shoot.onclick = take;
  const keys: Record<string, number> = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
  const down = (e: KeyboardEvent) => {
    if (session.done) return;
    if (keys[e.key]) {
      pan = keys[e.key]!;
      e.preventDefault();
    } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
      if (!e.repeat) take();
      e.preventDefault();
    }
  };
  const up = (e: KeyboardEvent) => { if (keys[e.key] === pan) pan = 0; };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  done.onclick = finish;
  raf = requestAnimationFrame(tick);
  canvas.focus({ preventScroll: true });
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}
