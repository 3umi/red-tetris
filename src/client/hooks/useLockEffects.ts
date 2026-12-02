import { useEffect, useRef, useState } from 'react';
import { dropEffect, type DropEffect } from '../game/effects';
import type { GameState } from '../game/engine';

// How long a lock's marks stay on the board, and a multi-line clear's stamp over it.
export const LOCK_EFFECT_MS = 460;
export const STAMP_MS = 1100;

export type ShownDrop = DropEffect & { id: number };
export type ShownStamp = { id: number; lines: number };

// Clears a shown effect after `ms`.
const useFading = <T,>(ms: number): [T | null, (value: T) => void] => {
    const [shown, setShown] = useState<T | null>(null);
    useEffect(() => {
        if (shown === null) {
            return undefined;
        }
        const id = setTimeout(() => setShown(null), ms);
        return () => clearTimeout(id);
    }, [shown, ms]);
    return [shown, setShown];
};

// Watches for a piece locking and returns, for a short moment, where it fell and what it
// cleared. It compares the piece just before the lock with where it landed, so the game
// logic stays untouched.
export const useLockEffects = (game: GameState): { drop: ShownDrop | null; stamp: ShownStamp | null } => {
    const before = useRef({ board: game.board, piece: game.piece, locks: game.locks });
    const [drop, showDrop] = useFading<ShownDrop>(LOCK_EFFECT_MS);
    const [stamp, showStamp] = useFading<ShownStamp>(STAMP_MS);

    useEffect(() => {
        const previous = before.current;
        before.current = { board: game.board, piece: game.piece, locks: game.locks };
        if (game.locks !== previous.locks + 1 || !previous.piece) {
            return;
        }
        const effect = dropEffect(previous.board, previous.piece);
        showDrop({ ...effect, id: game.locks });
        if (effect.cleared.length >= 2) {
            showStamp({ id: game.locks, lines: effect.cleared.length });
        }
    }, [game.board, game.piece, game.locks, showDrop, showStamp]);

    return { drop, stamp };
};
