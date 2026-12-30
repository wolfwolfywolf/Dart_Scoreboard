import { useEffect, useRef } from 'react';

/**
 * How long after a turn ends an *empty* end-turn tap (✓, the next player's
 * side, or Enter with nothing typed) is ignored. People used to tapping ✓
 * after every turn would otherwise skip the next player, who can't have
 * thrown three darts in this time. A real "all three missed" ✓ comes later.
 */
export const EMPTY_END_TURN_GUARD_MS = 2500;

/** Returns a check that is true while a turn ended (by itself or by ✓) less than the guard time ago. */
export function useTurnJustEnded(turnCount: number): () => boolean {
  const prev = useRef(turnCount);
  const endedAt = useRef(0);
  useEffect(() => {
    if (turnCount > prev.current) endedAt.current = Date.now();
    prev.current = turnCount;
  }, [turnCount]);
  return () => Date.now() - endedAt.current < EMPTY_END_TURN_GUARD_MS;
}
