import { GAME_CONFIG } from '../config/gameConfig';
import { completedStories, stories, winterMinimum } from '../systems/GardenStories';
import { leaves } from './JourneyHud';
import { statIcon, type StatIcon } from './statIcons';

export function statRow(...items: [StatIcon, number | string, string][]) {
  const row = document.createElement('div');
  row.className = 'stat-row';
  for (const [icon, number, name] of items) {
    const stat = document.createElement('div');
    stat.innerHTML = statIcon(icon);
    const value = document.createElement('b');
    value.textContent = String(number);
    const label = document.createElement('small');
    label.textContent = name;
    stat.append(value, label);
    row.append(stat);
  }
  return row;
}

export function reserves(grams: number, moss: number) {
  const target = GAME_CONFIG.energy.targetWinterWeightGrams;
  const minimum = winterMinimum(moss);
  const el = document.createElement('div');
  el.className = 'winter-stock';
  const status = grams >= target ? 'Winterziel erreicht' : grams >= minimum
    ? 'Genug für den Winter' : `Noch ${minimum - grams} g zum Minimum`;
  el.innerHTML = `<div>${statIcon('weight')}Winterspeck <b>${grams} / ${target} g</b></div>
    <div class="track"><i style="width:${Math.min(100, 100*grams/target)}%"></i><em style="left:${100*minimum/target}%"></em></div>
    <div><small>${status}</small><small>◆ ${minimum} g</small></div>`;
  el.classList.toggle('ready', grams >= target);
  el.classList.toggle('safe', grams >= minimum);
  return el;
}

export function nestStats(count: number, moss: number) {
  const row = document.createElement('div');
  row.className = 'nest-stats';
  row.innerHTML = `Nest <div class="leaf-slots">${leaves(count)}</div>${count}/4
    <span>${statIcon('moss')} Moos × ${completedStories(moss).length}</span>`;
  return row;
}

export function friends(mask: number, portraits: string[]) {
  const list = document.createElement('div');
  list.className = 'story-stamps';
  const label = document.createElement('span');
  label.textContent = 'Begegnungen ' + completedStories(mask).length + '/' + stories.length;
  list.append(label);
  stories.forEach((story, i) => {
    const stamp = document.createElement('span');
    const met = !!(mask & (1 << i));
    stamp.title = met ? story.title : story.place;
    stamp.className = 'stamp' + (met ? ' earned' : '');
    if (met) {
      const img = document.createElement('img');
      img.alt = story.title;
      img.src = portraits[i]!;
      stamp.append(img);
    } else stamp.innerHTML = statIcon('paw');
    list.append(stamp);
  });
  return list;
}
