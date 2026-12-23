import type { ShownDrop } from '../hooks/useLockEffects';

// Drawn inside the board's grid: a streak down each column the piece fell through, a flash
// on the cells where it locked, and a white bar over each cleared row. They are absolutely
// positioned, where a lone start line would stretch to the board's edge, so each gives its
// end line too.
export const DropMarks = ({ drop, trail, flash }: { drop: ShownDrop; trail: boolean; flash: boolean }) => (
    <>
        {trail && drop.trails.map(({ x, from, to }) => (
            <div
                key={`trail-${x}`}
                className={`drop-trail trail-${drop.colour}`}
                style={{ gridColumn: `${x + 1} / ${x + 2}`, gridRow: `${from + 1} / ${to + 2}` }}
            />
        ))}
        {flash && drop.cells.map(({ x, y }) => (
            <div key={`flash-${x}-${y}`} className="lock-flash" style={{ gridColumn: `${x + 1} / ${x + 2}`, gridRow: `${y + 1} / ${y + 2}` }} />
        ))}
        {drop.cleared.map((y) => (
            <div key={`clear-${y}`} className="clear-flash" style={{ gridColumn: '1 / -1', gridRow: `${y + 1} / ${y + 2}` }} />
        ))}
    </>
);
