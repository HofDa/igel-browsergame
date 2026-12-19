import { ALL_NOTE_IDS } from '../config/gameConfig';
import { formatText, getDictionary } from '../i18n';
import { setText } from '../pageWrites';
import { winterMinimum } from '../systems/GardenStories';
import type { HudSnapshot, ModalAction } from './SceneEvents';
import { statIcon } from './statIcons';
import './journey-stats.css';
import './mobile-hud.css';

function tooltip(el: HTMLElement, value: string) {
  if (el.dataset.tip !== value) el.dataset.tip = value;
}

export function leaves(count: number, carrying = false) {
  return Array.from({length: 4}, (_, i) =>
    `<span class="${i < count ? 'stored' : carrying && i === count ? 'carried' : ''}">${statIcon('leaf')}</span>`).join('');
}

/** Same instruments for touch and keyboard. Only update the parts that changed. */
export function journeyHud(send: (action: ModalAction) => void, mobile = false) {
  const bar = document.createElement('header');
  bar.className = 'journey-bar';
  bar.innerHTML = `
    <div class="vitals game-frame">
      <div class="hero-coin"><img alt=""></div>
      <div class="gauge energy" role="meter" aria-label="Energie">
        ${statIcon('energy')}<div class="track"><i></i></div><b></b>
      </div>
      <div class="gauge weight" role="meter" aria-label="Winterspeck">
        ${statIcon('weight')}<div class="track"><i></i><em></em></div><b></b>
      </div>
      <span class="hedgehog-state" hidden></span>
    </div>
    <div class="nest-pill game-frame" hidden><div class="leaf-slots"></div></div>
    <div class="sky game-frame">
      <div class="clock"><span>${statIcon('moon')}${statIcon('sun')}</span><b></b><time></time></div>
      <div class="night-track"><i></i></div>
      <div class="weather"></div>
    </div>
    <button class="journal-button" aria-label="Notizen">${statIcon('book')}<b></b></button>
    <button class="pause-button" aria-label="Pause">${statIcon('pause')}</button>
    <div class="place-card" aria-live="polite"><small>&nbsp;</small><strong>&nbsp;</strong><span>&nbsp;</span></div>`;
  const find = (selector: string) => bar.querySelector<HTMLElement>(selector)!;
  const hero = bar.querySelector('img')!;
  const energy = find('.energy'), weight = find('.weight');
  const energyValue = find('.energy b'), weightValue = find('.weight b');
  const energyFill = find('.energy i'), weightFill = find('.weight i'), minimum = find('.weight em');
  const state = find('.hedgehog-state'), nestPill = find('.nest-pill'), slots = find('.leaf-slots');
  const clock = find('.clock'), night = find('.clock b'), time = find('time'), sky = find('.sky');
  const skyFill = find('.night-track i'), weather = find('.weather');
  const notes = find('.journal-button'), count = find('.journal-button b'), pause = find('.pause-button');
  const dict = getDictionary();
  const hud = dict.hud;
  const phases = {DUSK: dict.phases.dusk, NIGHT: dict.phases.night, DAWN: dict.phases.dawn,
    SUNRISE_WARNING: dict.phases.sunriseWarning, DAYBREAK_EXPIRED: dict.phases.daybreak};
  const open = (button: HTMLElement, type: 'open_notes' | 'open_pause') => {
    button.onclick = () => {
      button.blur();
      send({type});
    };
  };
  open(notes, 'open_notes');
  open(pause, 'open_pause');
  tooltip(pause, hud.tooltips.pause);
  const card = find('.place-card'), cardKicker = find('.place-card small');
  const cardTitle = find('.place-card strong'), cardSubtitle = find('.place-card span');
  let cardTimer = 0;
  let previous: HudSnapshot | undefined;
  function update(s: HudSnapshot) {
    const old = previous;
    previous = s;
    if (s.hero !== old?.hero) hero.src = s.hero;
    if (s.placeCard && s.placeCard.key !== old?.placeCard?.key) {
      setText(cardKicker, formatText(hud.nightLabel, {night: s.night}));
      setText(cardTitle, s.placeCard.title);
      setText(cardSubtitle, s.placeCard.subtitle);
      card.classList.remove('shown');
      void card.offsetWidth;
      card.classList.add('shown');
      window.clearTimeout(cardTimer);
      cardTimer = window.setTimeout(() => card.classList.remove('shown'), 4200);
    }
    const power = Math.round(s.energy / s.maxEnergy * 100);
    if (!old || power !== Math.round(old.energy / old.maxEnergy * 100) || s.isLowEnergy !== old.isLowEnergy || s.isExhausted !== old.isExhausted) {
      energyFill.style.width = power + '%';
      energy.classList.toggle('low', s.isLowEnergy);
      energy.classList.toggle('empty', s.isExhausted);
      energy.setAttribute('aria-valuenow', String(power));
      setText(energyValue, power + ' %');
      tooltip(energy, formatText(hud.tooltips.energy, {value: power}));
    }
    if (!old || s.weightGrams !== old.weightGrams || s.moss !== old.moss) {
      const grams = s.weightGrams, target = s.targetWinterWeightGrams, threshold = winterMinimum(s.moss);
      weightFill.style.width = Math.min(100, 100 * grams / target) + '%';
      minimum.style.left = 100 * threshold / target + '%';
      weight.classList.toggle('ready', s.isWinterReady);
      weight.classList.toggle('safe', grams >= threshold);
      weight.setAttribute('aria-valuemax', String(target));
      weight.setAttribute('aria-valuenow', String(Math.min(grams, target)));
      weight.setAttribute('aria-valuetext', grams + ' g');
      setText(weightValue, grams + ' g');
      tooltip(weight, formatText(hud.tooltips.weight, {grams, target, minimum: threshold}));
    }
    const stateLabel = s.isEntangled ? hud.entangled : s.isIlluminated ? hud.illuminated : s.isSwimming ? hud.swimming
      : s.isCurled ? hud.curled : s.isExhausted ? hud.exhausted : s.isSluggish ? hud.sluggish
      : s.isInCover ? hud.inCover : s.isSniffing ? hud.sniffing : '';
    const label = mobile ? stateLabel.replace(/ \[[A-Z]\]/g, '') : stateLabel;
    if (state.textContent !== label) {
      state.hidden = !label;
      setText(state, label);
      state.classList.toggle('alert', s.isEntangled || s.isIlluminated || s.isExhausted);
    }
    if (!old || s.nestLeaves !== old.nestLeaves || s.carryingLeaf !== old.carryingLeaf || s.buildingNest !== old.buildingNest) {
      nestPill.hidden = !s.buildingNest;
      slots.innerHTML = leaves(s.nestLeaves, s.carryingLeaf);
      slots.setAttribute('aria-label', 'Winternest · ' + s.nestLeaves + ' von 4 Laubbüscheln');
      slots.title = slots.getAttribute('aria-label')!;
    }
    if (s.clockFormatted !== old?.clockFormatted || s.night !== old?.night || s.phase !== old?.phase || s.remainingSimulatedMinutes !== old?.remainingSimulatedMinutes) {
      const nightLabel = formatText(hud.nightLabel, {night:s.night});
      setText(night, mobile ? String(s.night) : nightLabel);
      if (mobile && s.night !== old?.night) night.setAttribute('aria-label', nightLabel);
      setText(time, s.clockFormatted);
      const minutes = s.remainingSimulatedMinutes;
      const remaining = formatText(minutes >= 60 ? hud.remainingHours : hud.remainingMinutes,
        {hours:Math.floor(minutes / 60), mins: String(minutes % 60).padStart(2, '0')});
      tooltip(clock, formatText(hud.tooltips.clock, {phase: phases[s.phase], remaining}));
      sky.classList.toggle('sunrise', s.phase === 'SUNRISE_WARNING' || s.phase === 'DAYBREAK_EXPIRED');
      sky.classList.toggle('moonlit', s.phase === 'NIGHT');
      skyFill.style.width = 100 * s.nightProgress + '%';
    }
    if (s.windLabel !== old?.windLabel || s.windArrow !== old?.windArrow || s.weatherLabel !== old?.weatherLabel) {
      setText(weather, formatText(hud.windBadge, {weather:s.weatherLabel, arrow: mobile ? s.windArrow : 'Wind ' + s.windArrow}));
      tooltip(weather, formatText(hud.tooltips.wind, {weather:s.weatherLabel, wind:s.windLabel}));
    }
    if (s.discoveredNotes.length !== old?.discoveredNotes.length) {
      setText(count, String(s.discoveredNotes.length));
      tooltip(notes, formatText(hud.tooltips.notes, {found:s.discoveredNotes.length, total: ALL_NOTE_IDS.length}));
    }
  }
  return { bar, card, update, destroy: () => window.clearTimeout(cardTimer) };
}
