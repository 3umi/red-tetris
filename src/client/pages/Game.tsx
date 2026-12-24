import { Board } from '../components/Board';
import { ClearStamp } from '../components/ClearStamp';
import { Countdown } from '../components/Countdown';
import { DropMarks } from '../components/DropMarks';
import { NextPiece } from '../components/NextPiece';
import { Spectrum } from '../components/Spectrum';
import { bestIn, formatScore } from '../scores/format';
import { useAppSelector, useControls, useGravity } from '../hooks/hooks';
import { useCountdown } from '../hooks/useCountdown';
import { useLockEffects, usePenaltyEffect } from '../hooks/useLockEffects';
import { HEAVY_DROP_ROWS, dangerLevel } from '../game/effects';
import { fallInterval, speedLevel, visibleBoard } from '../game/engine';
import { hardDrop as landing } from '../../shared/moves';
import type { Opponent } from '../store/roomSlice';

const STATUS_LABEL = { playing: 'Playing', out: 'Out', winner: 'Winner' } as const;

const opponentClass = (opponent: Opponent, hitBy: string | null) =>
    ['opponent', opponent.status === 'out' && 'opponent-out', opponent.name === hitBy && 'opponent-hit'].filter(Boolean).join(' ');

export const OpponentList = ({ opponents, label = (o) => STATUS_LABEL[o.status], hitBy = null }: {
    opponents: Opponent[];
    label?: (opponent: Opponent) => string;
    // The opponent who just sent us red lines, flashed for a moment.
    hitBy?: string | null;
}) => (
    <div className="opponents">
        {opponents.map((opponent) => (
            <div key={opponent.name} className={opponentClass(opponent, hitBy)}>
                <div className="opponent-head">
                    <span className="display opponent-name">{opponent.name}</span>
                    <span className="opponent-status">{label(opponent)}</span>
                </div>
                <Spectrum heights={opponent.spectrum} />
            </div>
        ))}
    </div>
);

export const Game = ({ onLeave }: { onLeave: () => void }) => {
    const { room, players, roster, outOrder, opponents } = useAppSelector((state) => state.room);
    const game = useAppSelector((state) => state.game);
    const best = useAppSelector((state) => bestIn(state.scores.mine, state.game.mode));
    // A round that has just started counts down before the first piece moves.
    const countdown = useCountdown(game.status === 'playing' && game.locks === 0);
    const counting = countdown !== null && countdown > 0;
    const playing = game.status === 'playing' && !counting;
    useGravity(playing, fallInterval(game));
    useControls(playing);
    const { drop, stamp } = useLockEffects(game);
    const redLines = usePenaltyEffect(game.penalty);
    // Only from what the player can see, so invisible mode gives nothing away.
    const shown = visibleBoard(game);
    const danger = playing ? dangerLevel(shown) : 0;
    // Invisible mode hides the stack, and a ghost resting on it would show it.
    const ghost = game.piece && !counting && game.mode !== 'invisible' ? landing(game.board, game.piece) : null;
    const stage = ['board-stage', danger > 0 && 'board-danger', danger > 1 && 'board-critical'].filter(Boolean).join(' ');
    const hardDrop = drop !== null && drop.trails.length > 0;
    // Every other lock uses the same shake under another name: that restarts it without
    // remounting the board, which would replay the rise and the drain too.
    const shake = ['board-shake', drop !== null && drop.rows >= HEAVY_DROP_ROWS && 'board-shake-heavy', drop !== null && drop.id % 2 === 0 && 'board-shake-again'].filter(Boolean).join(' ');

    // Count from the room's current players: someone who lost and then left is in
    // outOrder but no longer in players.
    const stillPlaying = players.filter((name) => !outOrder.includes(name)).length;
    // Red lines only come from opponents, so a solo round has no counter. Checked against
    // who started the round, so it stays if opponents leave midway.
    const hasOpponents = roster.length > 1;

    return (
        <div className="room room-game">
            <section className="side">
                <div className="logo">Red Tetris</div>
                <h1 className="display room-name-small">{room}</h1>
                <div className="muted">{`${stillPlaying} of ${players.length} still playing`}</div>
                {hasOpponents && (
                    <>
                        <div
                            key={redLines ? `bump-${redLines.id}` : 'still'}
                            className={redLines ? 'display penalty-count penalty-bump' : 'display penalty-count'}
                            aria-label="Red lines under you"
                        >
                            {game.penalty}
                        </div>
                        <div className="penalty-label">Red lines under you</div>
                        {game.lastPenaltyFrom && <div className="muted">{`Last sent by ${game.lastPenaltyFrom}`}</div>}
                    </>
                )}
                <dl className="stats">
                    <div>
                        <dt>Score</dt>
                        <dd className="display" aria-label="Score">{formatScore(game.score)}</dd>
                    </div>
                    <div>
                        <dt>Lines</dt>
                        <dd className="display" aria-label="Lines">{game.lines}</dd>
                    </div>
                    <div>
                        <dt>Mode</dt>
                        <dd className="display stat-mode" aria-label="Mode">{game.mode}</dd>
                    </div>
                    {game.mode === 'gravity' && (
                        <div>
                            <dt>Speed</dt>
                            <dd className="display" aria-label="Speed">{speedLevel(game)}</dd>
                        </div>
                    )}
                    {game.mode === 'gravity' && game.heavy > 0 && (
                        <div className="stat-heavy">
                            <dt>Heavy</dt>
                            <dd className="display" aria-label="Heavy pieces left">{`×${game.heavy}`}</dd>
                        </div>
                    )}
                </dl>
                {best !== null && <div className="muted">{`Your best ${formatScore(best)}`}</div>}
                <div className="spacer" />
                <button className="leave" onClick={onLeave}>Leave game</button>
            </section>
            <section className="centre">
                <div className="centre-status">{game.status === 'lost' ? 'You are out' : ''}</div>
                <div className={stage}>
                    <div className={hardDrop ? shake : undefined}>
                        <Board board={shown} piece={counting ? null : game.piece} heavy={game.heavy > 0} ghost={ghost} drained={game.status === 'lost'} falls={drop?.falls} rise={redLines?.lines}>
                            {/* Invisible mode hides where pieces lock, so no streak or flash there. A
                                cleared line moves the cells, so no flash either. A new key restarts
                                the marks for each lock. */}
                            {drop && <DropMarks key={drop.id} drop={drop} trail={game.mode !== 'invisible'} flash={drop.cleared.length === 0 && game.mode !== 'invisible'} />}
                        </Board>
                    </div>
                    {redLines && <div key={`red-${redLines.id}`} className="penalty-flash" />}
                    {countdown !== null && <Countdown step={countdown} />}
                    {stamp && <ClearStamp key={`stamp-${stamp.id}`} lines={stamp.lines} />}
                </div>
            </section>
            <section className="side side-right">
                {game.status === 'playing' && game.queue.length > 0 && (
                    <div className="next">
                        <div className="next-label">Next</div>
                        {/* A new key pops the preview in for each new piece. */}
                        <NextPiece key={game.locks} type={game.queue[0]} />
                    </div>
                )}
                <OpponentList opponents={Object.values(opponents)} hitBy={redLines ? game.lastPenaltyFrom : null} />
            </section>
        </div>
    );
};
