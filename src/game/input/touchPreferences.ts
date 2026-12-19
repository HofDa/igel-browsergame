/** Stored separately from the journey so a new game keeps the player's grip. */
export interface TouchPreferences {
  stickSide: 'left' | 'right';
  stickMode: 'floating' | 'fixed';
  large: boolean;
  vibration: boolean;
}

const key = 'igel.touch';

export function readTouchPreferences(): TouchPreferences {
  let stored: Partial<TouchPreferences> | null = null;
  try {
    stored = JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch { /* Storage may be disabled or contain an old setting. */ }
  return {
    stickSide: stored?.stickSide === 'right' ? 'right' : 'left',
    stickMode: stored?.stickMode === 'fixed' ? 'fixed' : 'floating',
    large: stored?.large === true,
    vibration: stored?.vibration === true
  };
}

export function saveTouchPreferences(value: TouchPreferences): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* The settings still work for this session. */ }
}
