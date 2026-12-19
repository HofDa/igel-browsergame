import { MobileTouchOverlay } from '../input/MobileTouchOverlay';
import { isTouchGameplayEnvironment } from '../input/touchDevice';
import { journeyHud } from './JourneyHud';

/**
 * A phone has to prepare every kind of shadow, round corner and picture when it draws the first one. For all signs and
 * buttons of the game together that takes a second or more, and the garden would be ready but not to be seen yet.
 * So they are drawn once beforehand, below the start screen, while the game is still being put together.
 */
export function rehearse(): () => void {
  const stage = document.createElement('div');
  stage.style.cssText = 'position:fixed; inset:0; z-index:44; pointer-events:none';
  stage.setAttribute('aria-hidden', 'true');
  stage.inert = true;
  // Closed, so that neither the page nor a test mistakes these for the real ones.
  const room = stage.attachShadow({ mode: 'closed' }), mobile = isTouchGameplayEnvironment();
  for (const { ownerNode } of document.styleSheets) if (ownerNode) room.append(ownerNode.cloneNode(true));
  const signs = document.createElement('div');
  signs.className = 'journey-ui' + (mobile ? ' mobile' : '');
  // On a phone the signs share one place, which shows only the first of them. So here each has a place of its own.
  const place = (sign: string) => mobile ? `<div class="journey-status">${sign}</div>` : sign;
  signs.innerHTML = [
    '<div class="trail-memory chapter-opening first-chapter"><strong>Nacht 1</strong><div>Igel</div></div>',
    '<div class="tutorial-guide"><div class="tutorial-head"><strong>Igel</strong><span class="tutorial-dots"><i></i><i></i></span></div><p>Igel</p></div>',
    '<div class="journey-hint ready">Igel</div>',
    '<div class="journey-toast">Igel</div>',
    ''
  ].map(place).join('');
  const { bar, card } = journeyHud(() => {}, mobile);
  card.classList.add('shown');
  if (mobile) signs.lastElementChild!.append(card);
  signs.prepend(bar);
  room.append(signs);
  const controls = new MobileTouchOverlay({ events: { emit: () => false } }, room);
  document.body.append(stage);
  return () => {
    controls.destroy();
    stage.remove();
  };
}
