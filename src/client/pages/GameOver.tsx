import { useState } from 'react';
import { Board } from '../components/Board';
import { Confetti } from '../components/Confetti';
import { WinStamp } from '../components/WinStamp';
import { PixelArt } from '../components/PixelArt';
import { ModePicker } from '../components/ModePicker';
import { redForestLeft, redForestRight } from '../art/forest';
import { useAppDispatch, useAppSelector } from '../hooks/hooks';
import { startRequested } from '../store/roomSlice';
import { bestIn, formatScore } from '../scores/format';
import { placeOf, ordinal, roundSize } from '../game/placing';
import { OpponentList } from './Game';
import type { GameMode } from '../../shared/modes';

export const GameOver = () => {
    const dispatch = useAppDispatch();
    const room = useAppSelector((state) => state.room);
    const game = useAppSelector((state) => state.game);
    const { mine, newBest } = useAppSelector((state) => state.scores);
    const best = bestIn(mine, game.mode);
    const { me, host, winner } = room;
    const isHost = me === host;
    // Count the round's players, not the room's: someone may have joined since it ended.
    const total = roundSize(room);
    const solo = total <= 1;
    const myPlace = me ? placeOf(me, room) : null;
    const [mode, setMode] = useState<GameMode>(game.mode);
    const won = !solo && winner === me;
    // Someone went out after us, so our stack already drained on the game screen.
    const alreadyOut = me !== null && room.outOrder.includes(me) && room.outOrder[room.outOrder.length - 1] !== me;

    const title = solo ? 'Game over' : winner === me ? 'You win' : winner ? `${winner} wins` : 'No winner';
    const label = (name: string) => {
        if (name === winner) {
            return 'Winner';
        }
        const place = placeOf(name, room);
        if (place) {
            return ordinal(place);
        }
        return room.roster.includes(name) ? 'Left' : 'Joined';
    };

    return (
        <div className="room room-over">
            <section className="side">
                <div className="logo">Red Tetris</div>
                <h1 className="display winner-title">{title}</h1>
                <p className="finish">
                    {solo ? `You placed ${game.locks} ${game.locks === 1 ? 'piece' : 'pieces'}` : myPlace && `You finished ${ordinal(myPlace)} of ${total}`}
                </p>
                <p className="final-score">
                    {`Score ${formatScore(game.score)}`}
                    {newBest
                        ? <span className="new-best">New best</span>
                        : best !== null && <span className="muted">{`Best ${formatScore(best)}`}</span>}
                </p>
                <ModePicker mode={mode} onChange={setMode} disabled={!isHost} />
                <button className="button button-wide" disabled={!isHost} onClick={() => dispatch(startRequested(mode))}>
                    Restart game
                </button>
                {!isHost && <p className="muted start-note">Only the host can restart</p>}
                <PixelArt art={redForestLeft} cell={16} className="side-forest side-forest-left" />
            </section>
            <section className="centre">
                <div className="centre-status" />
                <div className="board-stage">
                    <Board board={game.board} drained={!won} settled={alreadyOut} />
                    {won && <WinStamp players={total} score={game.score} />}
                </div>
            </section>
            <section className="side side-right">
                <OpponentList opponents={Object.values(room.opponents)} label={(opponent) => label(opponent.name)} />
                <PixelArt art={redForestRight} cell={16} className="side-forest side-forest-right" />
            </section>
            {won && <Confetti />}
        </div>
    );
};
