import { CLEAR_WORDS } from '../game/effects';
import { LINE_POINTS } from '../game/engine';

// Stamped over the board when one piece clears 2 to 4 lines.
export const ClearStamp = ({ lines }: { lines: number }) => (
    <div className="clear-stamp" role="status">
        <div className="display clear-stamp-word">{CLEAR_WORDS[lines]}</div>
        <div className="clear-stamp-points">{`+${LINE_POINTS[lines]}`}</div>
    </div>
);
