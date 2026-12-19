export async function requestGameFullscreen(): Promise<boolean> {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
    return Boolean(document.fullscreenElement);
  } catch {
    return false;
  }
}

export function canRequestFullscreen(): boolean {
  return (
    typeof document !== 'undefined' &&
    document.fullscreenEnabled !== false &&
    typeof document.documentElement.requestFullscreen === 'function'
  );
}

// Asked for in every picture, so the answers are kept. The query stays up to date by itself.
let address: { search: string; touch: string | null } | undefined;
let coarsePointer: MediaQueryList | undefined;

/** `?touch=1` forces the touch controls on a desktop, `?touch=qa` also shows zones, pointers and values. */
export function touchParam(): string | null {
  const { search } = window.location;
  if (address?.search !== search) address = { search, touch: new URLSearchParams(search).get('touch') };
  return address!.touch;
}

export function isTouchGameplayEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const forced = touchParam();
  if (forced === '1' || forced === 'qa') return true;
  coarsePointer ??= window.matchMedia?.('(pointer: coarse)');
  return Boolean(coarsePointer?.matches) || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
}

/** Free space above and between the thumbs. The moving stick must never move a speech bubble. */
export function thumbSpace() {
  const layer = document.querySelector('.igel-touch-layer.is-active');
  const actions = layer?.querySelector('.igel-action-cluster')?.getBoundingClientRect();
  const stick = layer?.querySelector('.igel-joy-rest')?.getBoundingClientRect();
  if (!actions || !stick) return;
  return {
    top: Math.min(actions.top, stick.top) - 10,
    left: Math.min(actions.right, stick.right) + 10,
    right: Math.max(actions.left, stick.left) - 10
  };
}

/**
 * In landscape the bars of the browser take a quarter of a phone's height. A browser gives them up only during a tap,
 * iPhones not at all. The pause menu has a button to get them back.
 */
export function fillPhoneScreen(): void {
  const phone = window.matchMedia?.('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  if (!phone || !canRequestFullscreen() || document.fullscreenElement) return;
  if (window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) return;
  void requestGameFullscreen();
}
