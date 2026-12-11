export type ContextAction = 'food' | 'barrier';

/** A running search and exposed food outrank an edge. An edge outranks a new search. */
export function selectContextInteraction(
  locked: boolean,
  food: 'inspect' | 'collect' | null,
  barrier: boolean,
  investigating: boolean
): ContextAction | null {
  if (locked) return null;
  if (investigating || food === 'collect') return 'food';
  if (barrier) return 'barrier';
  return food === 'inspect' ? 'food' : null;
}
