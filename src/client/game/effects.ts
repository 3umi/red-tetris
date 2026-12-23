import { BOARD_HEIGHT, EMPTY, PENALTY, getSpectrum, lockPiece, type Board } from '../../shared/board';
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
    // The rows the lock cleared, numbered as they were before clearing.
    cleared: number[];
    // For each row of the board after clearing, how many rows it fell to get there.
    falls: number[];
};

// A hard drop is worth showing from 2 rows up, and shakes the board harder from 10.
export const MIN_TRAIL_ROWS = 2;
export const HEAVY_DROP_ROWS = 10;

// The words stamped over the board for clearing 2, 3 or 4 lines with one piece.
export const CLEAR_WORDS: Record<number, string> = { 2: 'DOUBLE', 3: 'TRIPLE', 4: 'TETRIS!' };

const filledCells = (piece: Piece): Cell[] =>
    piece.shape.flatMap((row, dy) => row.flatMap((filled, dx) => (filled ? [{ x: piece.x + dx, y: piece.y + dy }] : [])));

// The same rule as clearLines in shared/board: red lines never clear.
const isFull = (row: number[]) => row.every((cell) => cell !== EMPTY && cell !== PENALTY);

const clearedRows = (board: Board): { cleared: number[]; falls: number[] } => {
    const cleared = board.flatMap((row, y) => (isFull(row) ? [y] : []));
    const falls: number[] = Array(board.length).fill(0);
    board.forEach((row, y) => {
        if (!isFull(row)) {
            const fall = cleared.filter((c) => c > y).length;
            falls[y + fall] = fall;
        }
    });
    return { cleared, falls };
};

// Where `piece` lands from where it was, the path its top cells took to get there, and
// the lines it clears.
export const dropEffect = (board: Board, piece: Piece): DropEffect => {
    const landed = hardDrop(board, piece);
    const rows = landed.y - piece.y;
    const base = { cells: filledCells(landed), colour: CELL[piece.type], rows, ...clearedRows(lockPiece(board, landed)) };
    if (rows < MIN_TRAIL_ROWS) {
        return { ...base, trails: [] };
    }
    const tops = new Map<number, number>();
    filledCells(piece).forEach(({ x, y }) => tops.set(x, Math.min(y, tops.get(x) ?? y)));
    const trails = [...tops].map(([x, top]) => ({ x, from: Math.max(0, top), to: top + rows - 1 }));
    return { ...base, trails };
};

// How close the stack is to the top: 0 is safe, 1 is danger, 2 is about to top out.
export type DangerLevel = 0 | 1 | 2;
export const DANGER_ROWS_LEFT = 6;
export const CRITICAL_ROWS_LEFT = 3;

export const dangerLevel = (board: Board): DangerLevel => {
    const left = BOARD_HEIGHT - Math.max(...getSpectrum(board));
    return left <= CRITICAL_ROWS_LEFT ? 2 : left <= DANGER_ROWS_LEFT ? 1 : 0;
};
