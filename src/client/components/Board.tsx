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
    // The player is out: the stack drains to grey, row by row from its top.
    drained?: boolean;
    // The stack had already drained before this board was drawn: show it grey at once.
    settled?: boolean;
    // Gravity mode: the falling piece is heavy, falling at the floor speed.
    heavy?: boolean;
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

const cellClass = (cell: number, ghost: number | null, fall: number, heavy: boolean): string =>
    ['cell', `cell-${cell}`, ghost !== null && `cell-ghost ghost-${ghost}`, fall > 0 && 'cell-fall', heavy && 'cell-heavy'].filter(Boolean).join(' ');

const cellStyle = (fall: number, drain: number | null): CSSProperties | undefined => {
    if (fall > 0) {
        return { '--fall': fall } as CSSProperties;
    }
    return drain !== null ? { '--drain': drain } as CSSProperties : undefined;
};

export const Board = ({ board, piece, falls, rise = 0, ghost, drained = false, settled = false, heavy = false, children }: Props) => {
    const top = board.findIndex((row) => row.some((cell) => cell !== EMPTY));
    const classes = ['board', rise > 0 && 'board-rise', drained && 'board-drained', settled && 'board-settled'].filter(Boolean).join(' ');
    return (
        <div
            className={classes}
            role="grid"
            aria-label="Your board"
            style={rise > 0 ? { '--rise': rise } as CSSProperties : undefined}
        >
            {withPiece(board, piece).flatMap((row, y) => row.map((cell, x) => {
                // Only locked cells fall, never the new piece.
                const fall = board[y][x] !== EMPTY ? falls?.[y] ?? 0 : 0;
                const shadow = ghost && cell === EMPTY && covers(ghost, x, y) ? CELL[ghost.type] : null;
                const drain = drained && cell !== EMPTY ? y - top : null;
                const heavyCell = heavy && covers(piece, x, y);
                return (
                    <div
                        key={`${x}-${y}`}
                        className={cellClass(cell, shadow, fall, heavyCell)}
                        data-cell={cell}
                        style={cellStyle(fall, drain)}
                    />
                );
            }))}
            {children}
        </div>
    );
};
