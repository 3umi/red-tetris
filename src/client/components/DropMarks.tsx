import type { ShownDrop } from '../hooks/useDropEffect';

// Drawn inside the board's grid: a streak down each column the piece fell through, and a
// flash on the cells where it locked. They are absolutely positioned, where a lone start
// line would stretch to the board's edge, so each gives its end line too.
export const DropMarks = ({ drop, flash }: { drop: ShownDrop; flash: boolean }) => (
    <>
        {drop.trails.map(({ x, from, to }) => (
            <div
                key={`trail-${x}`}
                className={`drop-trail trail-${drop.colour}`}
                style={{ gridColumn: `${x + 1} / ${x + 2}`, gridRow: `${from + 1} / ${to + 2}` }}
            />
        ))}
        {flash && drop.cells.map(({ x, y }) => (
            <div key={`flash-${x}-${y}`} className="lock-flash" style={{ gridColumn: `${x + 1} / ${x + 2}`, gridRow: `${y + 1} / ${y + 2}` }} />
        ))}
    </>
);
