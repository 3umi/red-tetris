import { useEffect, useRef, useState } from 'react';
import { dropEffect, type DropEffect } from '../game/effects';
import type { GameState } from '../game/engine';

// How long a drop's marks stay on the board.
export const DROP_EFFECT_MS = 460;

export type ShownDrop = DropEffect & { id: number };

// Watches for a piece locking and returns where it fell, for a short moment. It compares
// the piece just before the lock with where it landed, so the game logic stays untouched.
export const useDropEffect = (game: GameState): ShownDrop | null => {
    const before = useRef({ board: game.board, piece: game.piece, locks: game.locks });
    const [shown, setShown] = useState<ShownDrop | null>(null);

    useEffect(() => {
        const previous = before.current;
        before.current = { board: game.board, piece: game.piece, locks: game.locks };
        if (game.locks === previous.locks + 1 && previous.piece) {
            setShown({ ...dropEffect(previous.board, previous.piece), id: game.locks });
        }
    }, [game.board, game.piece, game.locks]);

    useEffect(() => {
        if (!shown) {
            return undefined;
        }
        const id = setTimeout(() => setShown(null), DROP_EFFECT_MS);
        return () => clearTimeout(id);
    }, [shown]);

    return shown;
};
