import { CELL, SHAPES, type PieceType } from '../../shared/pieces';

// The shape without its empty rows and columns, so it sits centred in the box.
export const trim = (shape: number[][]): number[][] => {
    const rows = shape.filter((row) => row.some(Boolean));
    const used = rows[0].map((_, x) => rows.some((row) => row[x]));
    return rows.map((row) => row.filter((_, x) => used[x]));
};

export const NextPiece = ({ type }: { type: PieceType }) => {
    const shape = trim(SHAPES[type]);
    return (
        <div
            className="next-piece"
            aria-label={`Next piece ${type}`}
            style={{ gridTemplateColumns: `repeat(${shape[0].length}, var(--next-cell))` }}
        >
            {shape.flatMap((row, y) => row.map((filled, x) => (
                <span key={`${x}-${y}`} className={filled ? `cell cell-${CELL[type]}` : undefined} />
            )))}
        </div>
    );
};
