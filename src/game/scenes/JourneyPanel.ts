import { narrationPicker } from '../systems/Narration';
import { FOX_COOP_CHAPTER, foxCoopJournal } from '../systems/FoxCoopStory';
import { roadQuill, winterDreams, winterThoughts } from '../systems/NarrationLines';
import { MAMA_WARNING, WINTER_JOURNAL_SIZE, winterJournal } from '../systems/WinterQuestion';
import { journeyHud } from './JourneyHud';
import { friends, nestStats, reserves, statRow } from './TravelStats';
import { landscapes } from '../config/valleyHabitats';
import type * as Phaser from 'phaser';
import { framePicture } from '../art/framePicture';
import { invasiveMask, valleyFlora } from '../config/valleyFlora';
import type { StoryEventAudio } from '../systems/StoryEventAudio';
import { answerText, chapterJournal, chapterOpening } from '../systems/AutumnChapters';
import { sceneProse } from '../story/Script';
import { LIVED_FLAGS, memories, memoryText, names, springLines } from '../systems/TrailMemories';
import { stories, completedStories, winterMinimum } from '../systems/GardenStories';
import { storyChallenge } from './StoryChallenge';
import { ALL_NOTE_IDS, GAME_CONFIG } from '../config/gameConfig';
import { OBSERVATIONS } from '../systems/StoryObservations';

// One entry per distinct scene: both toad events share their text, so either one counts for it
const OBSERVATION_TITLES: ReadonlyArray<readonly [string[], string, string]> = Object.entries(OBSERVATIONS)
  .filter(([, o], i, all) => all.findIndex(([, other]) => other.text === o.text) === i)
  .map(([, o]) => [Object.keys(OBSERVATIONS).filter((id) => OBSERVATIONS[id]!.text === o.text), o.title, o.text] as const);
import { formatText, getDictionary } from '../i18n';
import { setShown, setText } from '../pageWrites';
import { canRequestFullscreen, requestGameFullscreen } from '../input/touchDevice';
import type { MobileTouchOverlay } from '../input/MobileTouchOverlay';
import './mobile-cards.css';
import { mobilePause } from './MobilePause';
import { statIcon } from './statIcons';
import type { HudSnapshot, ModalAction, ModalPayload, ToastPayload } from './SceneEvents';

const plain = (s: string) => s.replace(/\[[^\]]+\]\s*/g, '').replace(/\s*\(\)/g, '').trim();

export class JourneyPanel {
  private readonly root = document.createElement('div');
  private readonly coop = document.createElement('aside');
  private readonly memory = document.createElement('aside');
  private readonly tutorial = document.createElement('aside');
  private readonly banner = document.createElement('div');
  private readonly dialog = document.createElement('section');
  private readonly hud: ReturnType<typeof journeyHud>;
  private lastSnapshot?: HudSnapshot;
  private spokenThought?: string;
  private lastTutorialKey = '';
  private readonly hint = document.createElement('div');
  private readonly toast = document.createElement('div');
  private toastTimer = 0;
  private stopChallenge?: () => void;
  private winterTimer = 0;

  constructor(
    private readonly send: (action: ModalAction) => void,
    private readonly mobile: MobileTouchOverlay | null,
    private readonly audio: StoryEventAudio,
    private readonly textures: Phaser.Textures.TextureManager
  ) {
    this.root.className = 'journey-ui' + (mobile ? ' mobile' : '');
    this.hud = journeyHud(send, Boolean(mobile));
    this.root.append(this.hud.bar);
    this.dialog.className = 'journey-dialog';
    this.dialog.setAttribute('role', 'dialog');
    this.dialog.hidden = true;
    this.banner.hidden = true;
    this.banner.className = 'encounter';
    this.banner.innerHTML = '<b></b><span></span><i></i>';
    this.memory.className = 'trail-memory';
    this.memory.hidden = true;
    this.memory.setAttribute('aria-live', 'polite');
    this.memory.innerHTML = '<strong></strong><div></div>';
    this.tutorial.className = 'tutorial-guide';
    this.tutorial.hidden = true;
    this.tutorial.setAttribute('aria-live', 'polite');
    this.tutorial.innerHTML =
      '<div class="tutorial-head"><strong></strong><span class="tutorial-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></div><p></p>';
    this.coop.className = 'coop-shot';
    this.coop.hidden = true;
    this.coop.append(document.createElement('span'));
    // The first time a sign turns up, the browser searches every font of the device for it. Better here, while
    // the game still loads, than when the wind turns.
    const signs = document.createElement('div');
    signs.className = 'first-signs';
    signs.setAttribute('aria-hidden', 'true');
    signs.innerHTML = '←↖↑↗→↘↓↙ 💭☁️ ✓◆◇ <b>Ä „“</b><i>ä „“</i>';
    if (mobile) {
      this.hint.className = 'journey-hint';
      this.toast.className = 'journey-toast';
      this.toast.setAttribute('aria-live', 'polite');
      // One message under the instruments. The first active item wins, even when a
      // narration track or a notification finishes between HUD updates.
      const status = document.createElement('div');
      status.className = 'journey-status';
      status.append(this.banner, this.memory, this.toast, this.hud.card, this.tutorial, this.hint);
      this.root.append(status);
    } else {
      this.root.append(this.banner, this.memory, this.tutorial);
    }
    this.root.append(this.coop, this.dialog, signs);
    document.body.append(this.root);
  }

  private button(parent: HTMLElement, label: string, action: ModalAction) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => this.send(action);
    parent.append(b);
    return b;
  }

  discovery(info: HudSnapshot['discovery']) {
    if (!this.dialog.hidden) return;
    if (info?.text !== this.spokenThought) {
      this.spokenThought = info?.text;
      if (info) void this.audio.narration.read(info.text, this.memory);
    }
    setShown(this.memory, Boolean(info));
    if (!info) return;
    this.memory.classList.toggle('chapter-opening', Boolean(info.chapter));
    setText(this.memory.firstElementChild as HTMLElement, info.title);
    setText(this.memory.lastElementChild as HTMLElement, info.text);
  }

  encounter(info: HudSnapshot['encounter']) {
    setShown(this.banner, Boolean(info));
    if (!info) return;
    const [name, cue, progress] = Array.from(this.banner.children) as HTMLElement[];
    setText(name!, info.name);
    setText(cue!, this.mobile ? plain(info.cue) : info.cue);
    progress!.style.transform = 'scaleX(' + info.progress + ')';
    if (this.banner.dataset.side !== (info.bannerSide ?? '')) this.banner.dataset.side = info.bannerSide ?? '';
    this.banner.classList.toggle('danger', info.danger);
    this.banner.classList.toggle('intro', Boolean(info.intro));
  }

  private renderTutorial(info: HudSnapshot['tutorial']) {
    const show = Boolean(info && this.dialog.hidden);
    setShown(this.tutorial, show);
    if (!show || !info) return;
    const key = `${info.stepIndex}|${info.completedMask}|${info.title}|${info.instruction}|${Boolean(info.urgent)}`;
    if (key === this.lastTutorialKey) return;
    this.lastTutorialKey = key;
    this.tutorial.classList.toggle('urgent', Boolean(info.urgent));
    const title = this.tutorial.querySelector('strong')!;
    title.textContent = info.title;
    const dots = this.tutorial.querySelectorAll<HTMLElement>('.tutorial-dots i');
    dots.forEach((dot, idx) => {
      const done = Boolean(info.completedMask & (1 << idx));
      dot.classList.toggle('done', done);
      dot.classList.toggle('active', !done && idx === info.stepIndex);
    });
    const textEl = this.tutorial.querySelector('p')!;
    textEl.replaceChildren();
    const parts = info.instruction.split(/(\[[A-Z]+\])/g);
    for (const part of parts) {
      if (/^\[[A-Z]+\]$/.test(part)) {
        const kbd = document.createElement('kbd');
        kbd.textContent = part.slice(1, -1);
        textEl.append(kbd);
      } else if (part) {
        textEl.append(document.createTextNode(part));
      }
    }
  }

  update(s: HudSnapshot) {
    const previous = this.lastSnapshot;
    const shot = s.coopShot;
    const prev = previous?.coopShot;
    if (shot) {
      if (shot.caption !== prev?.caption) this.coop.firstElementChild!.textContent = shot.caption;
      if (!prev || shot.left !== prev.left || shot.top !== prev.top || shot.width !== prev.width || shot.height !== prev.height) {
        Object.assign(this.coop.style, {left: shot.left + 'px', top: shot.top + 'px',
          width: shot.width + 'px', height: shot.height + 'px'});
      }
    }
    setShown(this.coop, Boolean(shot));
    this.lastSnapshot = s;
    this.hud.update(s);
    this.encounter(s.encounter);
    this.discovery(s.discovery);
    this.renderTutorial(s.tutorial);
    if (!this.mobile) return;
    if (previous?.interactionPrompt !== s.interactionPrompt || previous?.goalText !== s.goalText) {
      setText(this.hint, plain(s.interactionPrompt || s.goalText));
      this.hint.classList.toggle('context', Boolean(s.interactionPrompt));
    }
    if (previous?.interaction !== s.interaction) this.hint.classList.toggle('ready', Boolean(s.interaction));
  }

  notify(payload: ToastPayload) {
    this.toast.textContent = plain(payload.message);
    this.toast.dataset.tone = payload.tone ?? 'info';
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.textContent = '', payload.durationMs ?? 2500);
  }

  close() {
    this.audio.narration.stop();
    this.stopChallenge?.();
    this.stopChallenge = undefined;
    window.clearTimeout(this.winterTimer);
    this.dialog.hidden = true;
    this.hud.bar.inert = false;
    this.dialog.replaceChildren();
  }

  destroy() {
    this.close();
    this.hud.destroy();
    window.clearTimeout(this.toastTimer);
    this.root.remove();
  }

  show(p: ModalPayload) {
    this.close();
    this.dialog.hidden = false;
    this.hud.bar.inert = true;
    const card = document.createElement('article');
    card.dataset.modal = p.type;
    this.dialog.append(card);
    const dict = getDictionary();
    const line = (value: string, tag = 'p') => {
      const node = document.createElement(tag);
      node.textContent = value;
      card.append(node);
      return node;
    };
    const title = (s: string) => line(s, 'h2');
    const narrate = (text: string | string[], thought = false) => {
      const content = Array.isArray(text) ? text.join(' ') : text;
      const caption = line(thought ? '„' + content + '“' : content);
      if (thought) caption.className = 'night-thought';
      void this.audio.narration.read(text, caption);
      return caption;
    };
    const action = (label: string, type: Exclude<ModalAction['type'], 'sleep_at_shelter' | 'story_reward' | 'story_later' | 'name'>) =>
      this.button(card, label, {type});
    const namePicker = (current: string, hero: string) => {
      const row = line('', 'div');
      row.className = 'name-picker';
      const face = document.createElement('img');
      face.alt = '';
      face.src = hero;
      const label = document.createElement('label');
      label.textContent = 'Dein Igel';
      const select = document.createElement('select');
      for (const name of names) select.add(new Option(name, name, false, name === current));
      select.onchange = () => this.send({type:'name', index:select.selectedIndex});
      label.append(select);
      row.append(face, label);
    };
    switch (p.type) {
      case 'story':
        this.stopChallenge = storyChallenge(card, p.index, p.portrait, p.trails, p.answered, this.audio.narration,
          moss => this.send({type:'story_reward', index:p.index, moss}),
          () => this.send({type:'story_later', index:p.index}));
        break;
      case 'pause': {
        const heading = title('Pause');
        const label = line('', 'label');
        const level = document.createElement('span');
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.step = '5';
        slider.value = String(this.audio.volume);
        slider.setAttribute('aria-label', 'Lautstärke');
        label.className = 'pause-volume';
        label.append(level, slider);
        const refresh = () => { level.textContent = this.audio.volume ? 'Ton ' + this.audio.volume + ' %  ' : 'Ton aus  '; };
        slider.oninput = () => {
          this.audio.setVolume(slider.valueAsNumber);
          refresh();
        };
        refresh();
        const picker = narrationPicker(() => this.audio.narration);
        picker.addEventListener('change', () => { this.spokenThought = undefined; });
        card.append(picker);
        const resume = action('Weiterspielen', 'resume');
        const stock = this.lastSnapshot && reserves(this.lastSnapshot.weightGrams, this.lastSnapshot.moss);
        if (stock) card.append(stock);
        const goal = line(plain(p.goalText));
        if (!this.mobile) {
          line('Folge kleinen Pfotenabdrücken und schnüffle am Ende der Spur. Im Spurenbuch unter Notizen findest du deine Erinnerungen.');
          line('Goldene Ausrufezeichen markieren fünf Begegnungen. Jedes Abenteuer bringt dir Futter oder Moos.');
          line('WASD / Pfeile: Laufen · Shift: Schleichen · E / Leertaste: Schnüffeln & Kompass · F: Fressen, Klettern, Schlafen · C: Einrollen · N: Notizen · Esc: Pause');
        }
        const notes = action(`Natur-Notizen (${p.discoveredNotes.length}/${ALL_NOTE_IDS.length})`, 'open_notes');
        let fullscreen: HTMLButtonElement | undefined;
        if (canRequestFullscreen()) {
          const fsBtn = fullscreen = document.createElement('button');
          const syncFs = () => {
            fsBtn.textContent = document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild';
            if (this.mobile) fsBtn.insertAdjacentHTML('afterbegin', statIcon('fullscreen'));
          };
          syncFs();
          fsBtn.onclick = () => {
            const pFs = document.fullscreenElement
              ? document.exitFullscreen()
              : requestGameFullscreen();
            void Promise.resolve(pFs).then(syncFs, syncFs);
          };
          card.append(fsBtn);
        }
        if (!this.mobile) {
          let resetArmed = false;
          const resetBtn = document.createElement('button');
          resetBtn.textContent = dict.pause.resetSave;
          resetBtn.onclick = () => {
            if (!resetArmed) {
              resetArmed = true;
              resetBtn.textContent = dict.pause.resetConfirm;
              return;
            }
            this.send({ type: 'reset_save' });
          };
          card.append(resetBtn);
        }
        const menu = action('Zum Hauptmenü', 'return_to_menu');
        if (this.mobile) mobilePause(card, this.mobile, {
          title: heading, resume, goal, stock, volume: label, narration: picker, notes, fullscreen, menu
        });
        break;
      }
      case 'notes': {
        const heading = title(`Natur-Notizen · ${p.discoveredNotes.length}/${ALL_NOTE_IDS.length}`);
        const resume = action('Zurück ins Spiel', 'resume');
        if (this.mobile) {
          const header = document.createElement('header');
          header.append(heading, resume);
          card.append(header);
        }
        namePicker(p.name, p.hero);
        const journal = document.createElement('details');
        journal.className = 'chapter-journal';
        const summary = document.createElement('summary');
        summary.textContent = 'Meine Reise · Kapitel ' + (p.stage + 1);
        journal.append(summary);
        for (let i = 0; i <= p.stage; i++) {
          const chapter = chapterOpening(i, {trails: p.trails, stories: p.stories, answeredCalls: p.answered});
          const heading = document.createElement('h3');
          heading.textContent = chapter.title;
          journal.append(heading);
          const passages = [chapterJournal(i)];
          if (p.answered & (1 << i)) passages.push(answerText(i, p.answered));
          if (i === 3 && (p.lived & LIVED_FLAGS.ROAD_QUILL)) passages.push(roadQuill);
          if (i === FOX_COOP_CHAPTER && (p.lived & LIVED_FLAGS.FOX_COOP)) passages.push(foxCoopJournal);
          for (const text of passages) {
            const page = document.createElement('p');
            page.textContent = text;
            journal.append(page);
          }
          if (this.audio.narration.enabled) {
            const listen = document.createElement('button');
            listen.textContent = 'Kapitel ' + (i + 1) + ' anhören';
            listen.onclick = async () => {
              if (listen.dataset.playing) return this.audio.narration.stop();
              listen.dataset.playing = 'true';
              listen.textContent = 'Anhalten';
              await this.audio.narration.read(passages);
              delete listen.dataset.playing;
              listen.textContent = 'Kapitel ' + (i + 1) + ' anhören';
            };
            journal.append(listen);
          }
        }
        journal.ontoggle = () => { if (!journal.open) this.audio.narration.stop(); };
        card.append(journal);
        {
          // „Wer ist der Winter?“ One line per answer, in the order the hedgehog heard them.
          const known = winterJournal(p.winter ?? 0, p.winter2 ?? 0);
          const page = document.createElement('details');
          page.className = 'chapter-journal';
          const head = document.createElement('summary');
          head.textContent = `Was ich über den Winter weiß · ${known.length}/${WINTER_JOURNAL_SIZE}`;
          const intro = document.createElement('p');
          intro.textContent = MAMA_WARNING;
          page.append(head, intro);
          if (!known.length) {
            const hint = document.createElement('p');
            hint.textContent = 'Frag die Tiere unterwegs. Irgendwer hat ihn bestimmt schon gesehen.';
            page.append(hint);
          }
          for (const text of known) {
            const item = document.createElement('p');
            item.textContent = '✓ ' + text;
            page.append(item);
          }
          card.append(page);
        }
        if (p.conversations?.length) {
          const comicLog = document.createElement('details');
          comicLog.className = 'chapter-journal comic-log';
          const logHead = document.createElement('summary');
          logHead.textContent = `Gespräche unterwegs · ${p.conversations.length}`;
          comicLog.append(logHead);
          for (const convo of p.conversations) {
            const block = document.createElement('div');
            block.className = 'comic-log-entry';
            const heading = document.createElement('h4');
            heading.textContent = convo.title;
            const stack = document.createElement('div');
            stack.className = 'story-beats';
            for (const beat of convo.beats) {
              const b = document.createElement('p');
              b.className = 'story-beat story-beat-' + beat.kind;
              if (beat.kind === 'say' || beat.kind === 'memory') {
                if (beat.kind === 'say' && beat.self) b.dataset.self = 'true';
                if (beat.who) {
                  const whoEl = document.createElement('b');
                  whoEl.textContent = (beat.kind === 'memory' ? '☁️ ' : '') + beat.who + ': ';
                  b.append(whoEl, '„' + beat.text + '“');
                } else {
                  b.textContent = beat.text;
                }
              } else {
                b.textContent = (beat.kind === 'think' ? '💭 ' : '') + beat.text;
              }
              stack.append(b);
            }
            block.append(heading, stack);
            comicLog.append(block);
          }
          card.append(comicLog);
        }
        const walk = document.createElement('details');
        walk.className = 'chapter-journal';
        const route = document.createElement('summary');
        route.textContent = 'Durch Südtirol · Meine Lebensräume';
        walk.append(route);
        for (const place of Object.values(landscapes)) {
          if (!(p.landscapes & place.bit)) continue;
          const name = document.createElement('h3');
          name.textContent = place.title;
          const observation = document.createElement('p');
          observation.textContent = place.story;
          walk.append(name, observation);
        }
        card.append(walk);
        if (p.flora) {
          const book = document.createElement('details');
          book.className = 'chapter-journal';
          const heading = document.createElement('summary');
          heading.textContent = 'Pflanzen am Weg · Südtirol';
          book.append(heading);
          for (const plant of valleyFlora) {
            if (!(p.flora & plant.bit)) continue;
            const entry = document.createElement('div');
            entry.className = 'valley-plant';
            const image = document.createElement('img');
            image.src = framePicture(this.textures, plant.key);
            image.alt = '';
            const text = document.createElement('p');
            const name = document.createElement('strong');
            name.textContent = plant.name + (plant.bit & invasiveMask ? ' · invasiver Neophyt' : '');
            text.append(name, document.createElement('br'), plant.note);
            entry.append(image, text);
            book.append(entry);
          }
          if (p.flora & invasiveMask) {
            const definition = document.createElement('p');
            definition.textContent = 'Neophyten sind Pflanzen, die Menschen seit 1492 in neue Gebiete gebracht haben, oft unabsichtlich. Nur ein Teil davon breitet sich so stark aus, dass heimische Arten darunter leiden.';
            book.append(definition);
          }
          card.append(book);
        }
        line(`Spurenbuch · ${memories.filter((_, i) => p.trails & (1 << i)).length}/${memories.length}`, 'h3');
        line('Folge den Pfotenabdrücken und schnüffle am Ende der Spur.');
        memories.forEach((entry, i) => {
          if (!(p.trails & (1 << i))) line('◇ ' + entry.clue);
          else {
            line('✓ ' + entry.title, 'strong');
            line(memoryText(i, p.stories));
          }
        });
        {
          // Watched up close in the garden (StoryObservations); the same scene twice counts once
          const seen = OBSERVATION_TITLES.filter(([ids]) => ids.some((id) => p.observed?.includes(id)));
          line(`Beobachtungen · ${seen.length}/${OBSERVATION_TITLES.length}`, 'h3');
          if (!seen.length) line('Bleib stehen, wenn sich im Garten etwas regt, und schau genau hin.');
          for (const [, title, text] of seen) {
            line('✓ ' + title, 'strong');
            line(text);
          }
        }
        line(`Begegnungen · ${completedStories(p.stories).length}/${stories.length}`, 'h3');
        stories.forEach((s, i) => {
          const bit = 1 << i;
          const reward = p.moss & bit ? 'Moos' : 'Käfer';
          line(p.stories & bit ? `✓ ${s.title} · ${reward}` : `◇ ${s.place}`);
        });
        for (const id of p.discoveredNotes) {
          line(dict.notes.entries[id].title, 'h3');
          line(dict.notes.entries[id].body);
        }
        break;
      }
      case 'shelter':
        title(dict.shelters[p.shelterId]);
        narrate(dict.shelters[`${p.shelterId}_desc`]);
        if (p.isTopShelter) line(dict.shelters.topShelterBonus, 'strong');
        if (p.isNight1BirthNest) line(dict.shelters.birthNestHint);
        this.button(card, 'Bis zum Abend schlafen', {type:'sleep_at_shelter', shelterId:p.shelterId});
        action('Weiter erkunden', 'resume');
        break;
      case 'night_transition':
        title(dict.shelters[p.shelterId]);
        narrate(p.tip, true);
        card.append(statRow(
          ['moon', p.completedNight, 'Nacht'],
          ['meal', p.foodCollectedThisNight, p.foodCollectedThisNight === 1 ? 'Mahlzeit' : 'Mahlzeiten'],
          ['weight', (p.gramsGainedThisNight > 0 ? '+' : '') + p.gramsGainedThisNight + ' g', 'Gewicht']
        ), reserves(p.weightGrams, p.moss));
        if (p.completedNight === 1) namePicker(p.name, p.hero);
        if (p.nextChapter) line('Am nächsten Abend · ' + p.nextChapter, 'h3');
        action(`Nacht ${p.nextNight} beginnen`, 'confirm_night_transition');
        break;
      case 'daybreak_penalty':
        title(dict.events.daybreakTitle);
        line(formatText(dict.events.daybreakBody, { penalty: p.energyPenalty }));
        action('Erneut versuchen', 'confirm_daybreak_restart');
        break;
      case 'hazard_hit':
      case 'fox_caught': {
        const heading = p.type === 'fox_caught'
          ? dict.events.foxCatchTitle
          : p.source === 'dog'
            ? dict.events.dogCatchTitle
            : dict.events.mowerHitTitle;
        const body = p.type === 'fox_caught'
          ? dict.events.foxCatchBody
          : p.source === 'dog'
            ? dict.events.dogCatchBody
            : dict.events.mowerHitBody;
        title(heading);
        line(formatText(body, { penalty: p.energyPenalty, weightPenalty: p.weightPenaltyGrams }));
        line(`Zurück ins Versteck · −${p.energyPenalty} Energie · −${p.weightPenaltyGrams} g`, 'strong');
        action('Weiter', 'confirm_fox_recover');
        break;
      }
      case 'winter': {
        const possessive = /[sßxz]$/i.test(p.name) ? `${p.name}’` : `${p.name}s`;
        title(`${possessive} Winternest`);
        narrate(winterThoughts.join(' '), true);
        card.append(reserves(p.grams, p.moss), nestStats(p.insulation, p.moss));
        const short = p.grams < winterMinimum(p.moss);
        if (short) line('Unter Laub und morschem Holz finde ich auch bei Frost noch Futter.');
        else if (p.grams < GAME_CONFIG.energy.targetWinterWeightGrams) line('Das reicht knapp. Mit 600 g wachst du im Frühling kerngesund auf.');
        if (p.insulation === 3) line('Ein weiteres Büschel spart im Winter 10 g.');
        if (short) action('Weiter sammeln', 'resume');
        action('Winterschlaf beginnen', 'hibernate');
        if (!short) action('Weiter sammeln', 'resume');
        break;
      }
      case 'spring': {
        card.classList.add('winter-card');
        const month = title('November');
        const dream = line('');
        dream.className = 'night-thought';
        const values = line('', 'strong');
        line('Im Winterschlaf sinken Puls und Körpertemperatur. Jedes Aufwachen kostet wertvolle Reserven.');
        const minimum = winterMinimum(p.moss);
        const loss = 145 - p.insulation * 10 - (480 - minimum);
        let step = 0;
        const finish = () => {
          window.clearTimeout(this.winterTimer);
          this.audio.narration.stop();
          card.replaceChildren();
          card.scrollTop = 0;
          this.audio.winterEnd(p.grams >= minimum);
          card.classList.remove('winter-card');
          card.classList.add('winter-summary');
          title(p.grams >= GAME_CONFIG.energy.targetWinterWeightGrams ? 'Willkommen im Frühling!' : p.grams >= minimum ? 'Knapp durch den Winter!' : 'Zu früh aufgewacht');
          if (p.grams >= minimum) {
            const meadow = line('', 'div');
            meadow.className = 'spring-meadow';
            for (const src of [p.hero, p.portraits[4]!]) {
              const img = document.createElement('img');
              img.alt = '';
              img.src = src;
              meadow.append(img);
            }
            const caption = narrate(springLines(p.name, p.trails, p.stories, p.answered, {
              observedCount: p.observedCount,
              eggsEaten: p.eggsEaten,
              foxDeterred: p.foxDeterred,
              usedPassage: p.usedPassage,
              metToni: p.metToni,
              lived: p.lived
            }));
            const epilogue = line('', 'section');
            epilogue.className = 'epilogue';
            epilogue.append(meadow, caption);
          } else {
            narrate(sceneProse('7.12'));
            line(p.name + ' braucht mehr Winterspeck. Das Laub bleibt im Nest.');
          }
          card.append(statRow(
            ['moon', p.night, p.night === 1 ? 'Nacht' : 'Nächte'],
            ['meal', p.meals, p.meals === 1 ? 'Mahlzeit' : 'Mahlzeiten'],
            ['book', p.notes + '/' + ALL_NOTE_IDS.length, 'Notizen']
          ), nestStats(p.insulation, p.moss), friends(p.stories, p.portraits));
          line(`Herbst ${p.grams} g → Aufwachen ${p.grams - loss} g`).className = 'winter-result';
          const helped = completedStories(p.stories);
          if (helped.length || p.trails) {
            const details = line('', 'details');
            const head = document.createElement('summary');
            head.textContent = 'Meine Erinnerungen';
            details.append(head);
            const titles = [...helped, ...memories.filter((_, i) => p.trails & (1 << i))];
            details.append(titles.map(s => s.title).join(' · '));
          }
          line('Lass Laub liegen, schaffe Lücken im Zaun, schalte Mähroboter nachts aus und stelle Wasser bereit.');
          const recap = line('', 'section');
          recap.append(...card.querySelectorAll(':scope > :is(div, p, details)'));
          if (p.grams < minimum) action('Noch eine Nacht Futter suchen', 'retry_winter');
          else action('Neue Reise', 'reset_save');
          action('Hauptmenü', 'return_to_menu');
          const controls = line('', 'footer');
          controls.append(...card.querySelectorAll(':scope > button'));
        };
        const tick = () => {
          if (step === winterDreams.length) return finish();
          const [label, text] = winterDreams[step]!;
          month.textContent = label;
          dream.textContent = text;
          const sleeping = step > 0 && step < 4;
          values.textContent = `${Math.round(p.grams - loss * step / 4)} g · ${sleeping ? '5 °C · 8' : '36 °C · 200'} Schläge/min`;
          step++;
          void this.audio.narration.read(text, dream).then(spoken => {
            if (dream.isConnected) this.winterTimer = window.setTimeout(tick, spoken ? 350 : 1250);
          });
        };
        tick();
        const skip = line('Zur Bilanz', 'button');
        skip.onclick = finish;
        break;
      }
    }
    if (this.mobile) {
      const buttons = card.querySelectorAll(':scope > button');
      if (buttons.length) {
        const actions = document.createElement('footer');
        actions.className = 'rest-actions';
        actions.append(...buttons);
        card.append(actions);
      }
    }
  }
}
