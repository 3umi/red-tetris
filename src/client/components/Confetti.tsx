import type { CSSProperties } from 'react';
import { CELL, SHAPES, type PieceType } from '../../shared/pieces';
import { trim } from './NextPiece';

const TYPES: PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
export const CONFETTI_COUNT = 28;

// Spread out by fixed steps rather than at random, so every render is the same.
const PIECES = Array.from({ length: CONFETTI_COUNT }, (_, i) => ({
    type: TYPES[i % TYPES.length],
    left: (i * 37) % 96,
    delay: (i * 83) % 900,
    duration: 1700 + ((i * 61) % 900),
    turn: (i % 2 ? -1 : 1) * (180 + ((i * 41) % 360)),
}));

// Tetrominoes falling over the whole screen once, for the winner.
export const Confetti = () => (
    <div className="confetti" aria-hidden="true">
        {PIECES.map(({ type, left, delay, duration, turn }, i) => {
            const shape = trim(SHAPES[type]);
            return (
                <div
                    key={i}
                    className="confetti-piece"
                    style={{
                        left: `${left}%`,
                        gridTemplateColumns: `repeat(${shape[0].length}, 9px)`,
                        animationDelay: `${delay}ms`,
                        animationDuration: `${duration}ms`,
                        '--turn': `${turn}deg`,
                    } as CSSProperties}
                >
                    {shape.flatMap((row, y) => row.map((filled, x) => (
                        <span key={`${x}-${y}`} className={filled ? `cell cell-${CELL[type]}` : undefined} />
                    )))}
                </div>
            );
        })}
    </div>
);
