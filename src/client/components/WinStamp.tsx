import { formatScore } from '../scores/format';

// Stamped over the winner's board on the game-over screen.
export const WinStamp = ({ players, score }: { players: number; score: number }) => (
    <div className="win-stamp">
        <div className="display win-stamp-word">YOU WIN</div>
        <div className="win-stamp-detail">{`1st of ${players} · ${formatScore(score)} points`}</div>
    </div>
);
