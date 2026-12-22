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

export const Board = ({ board, piece, falls, rise = 0, children }: Props) => (
    <div
        className={rise > 0 ? 'board board-rise' : 'board'}
        role="grid"
        aria-label="Your board"
        style={rise > 0 ? { '--rise': rise } as CSSProperties : undefined}
    >
        {withPiece(board, piece).flatMap((row, y) => row.map((cell, x) => {
            // Only locked cells fall, never the new piece.
            const fall = board[y][x] !== EMPTY ? falls?.[y] ?? 0 : 0;
            return fall > 0
                ? <div key={`${x}-${y}`} className={`cell cell-${cell} cell-fall`} data-cell={cell} style={{ '--fall': fall } as CSSProperties} />
                : <div key={`${x}-${y}`} className={`cell cell-${cell}`} data-cell={cell} />;
        }))}
        {children}
    </div>
);
