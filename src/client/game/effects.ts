import type { Board } from '../../shared/board';
import { hardDrop } from '../../shared/moves';
import { CELL, type Piece } from '../../shared/pieces';

// Visual effects worked out from the game state. Nothing here changes the game: the
// game screen only draws these on top of the board for a moment.

export type Cell = { x: number; y: number };

// A column the piece fell through: rows `from` to `to`, both included.
export type Trail = { x: number; from: number; to: number };

export type DropEffect = {
    // The cells where the piece locked.
    cells: Cell[];
    // Empty when the piece only fell a row or less, which is not worth a streak.
    trails: Trail[];
    // The piece's cell value, for its colour.
    colour: number;
    // How many rows the piece fell.
    rows: number;
};

// A hard drop is worth showing from 2 rows up, and shakes the board harder from 10.
export const MIN_TRAIL_ROWS = 2;
export const HEAVY_DROP_ROWS = 10;

const filledCells = (piece: Piece): Cell[] =>
    piece.shape.flatMap((row, dy) => row.flatMap((filled, dx) => (filled ? [{ x: piece.x + dx, y: piece.y + dy }] : [])));

// Where `piece` lands from where it was, and the path its top cells took to get there.
export const dropEffect = (board: Board, piece: Piece): DropEffect => {
    const landed = hardDrop(board, piece);
    const rows = landed.y - piece.y;
    const cells = filledCells(landed);
    if (rows < MIN_TRAIL_ROWS) {
        return { cells, trails: [], colour: CELL[piece.type], rows };
    }
    const tops = new Map<number, number>();
    filledCells(piece).forEach(({ x, y }) => tops.set(x, Math.min(y, tops.get(x) ?? y)));
    const trails = [...tops].map(([x, top]) => ({ x, from: Math.max(0, top), to: top + rows - 1 }));
    return { cells, trails, colour: CELL[piece.type], rows };
};
