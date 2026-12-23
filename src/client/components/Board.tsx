import type { CSSProperties, ReactNode } from 'react';
import { EMPTY, type Board as BoardData } from '../../shared/board';
import { CELL, type Piece } from '../../shared/pieces';

type Props = {
    board: BoardData;
    piece?: Piece | null;
    // For each row, how many rows it just fell after a line clear, to animate the fall.
    falls?: number[];
    // How many red lines just pushed everything up, to animate the rise.
    rise?: number;
    // Where the falling piece would land, drawn faintly on the empty cells under it.
    ghost?: Piece | null;
    children?: ReactNode;
};

// Draws the falling piece on top of the locked cells.
const withPiece = (board: BoardData, piece: Piece | null | undefined): BoardData =>
    piece
        ? board.map((row, y) => row.map((cell, x) => {
            const shapeRow = piece.shape[y - piece.y];
            return shapeRow && shapeRow[x - piece.x] ? CELL[piece.type] : cell;
        }))
        : board;

const covers = (piece: Piece | null | undefined, x: number, y: number): boolean =>
    !!piece && !!piece.shape[y - piece.y]?.[x - piece.x];

const cellClass = (cell: number, ghost: number | null, fall: number): string =>
    ['cell', `cell-${cell}`, ghost !== null && `cell-ghost ghost-${ghost}`, fall > 0 && 'cell-fall'].filter(Boolean).join(' ');

export const Board = ({ board, piece, falls, rise = 0, ghost, children }: Props) => (
    <div
        className={rise > 0 ? 'board board-rise' : 'board'}
        role="grid"
        aria-label="Your board"
        style={rise > 0 ? { '--rise': rise } as CSSProperties : undefined}
    >
        {withPiece(board, piece).flatMap((row, y) => row.map((cell, x) => {
            // Only locked cells fall, never the new piece.
            const fall = board[y][x] !== EMPTY ? falls?.[y] ?? 0 : 0;
            const shadow = ghost && cell === EMPTY && covers(ghost, x, y) ? CELL[ghost.type] : null;
            return (
                <div
                    key={`${x}-${y}`}
                    className={cellClass(cell, shadow, fall)}
                    data-cell={cell}
                    style={fall > 0 ? { '--fall': fall } as CSSProperties : undefined}
                />
            );
        }))}
        {children}
    </div>
);
