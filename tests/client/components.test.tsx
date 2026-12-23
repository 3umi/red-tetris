// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { App } from '../../src/client/App';
import { createStore, type RootState } from '../../src/client/store';
import { initialRoom } from '../../src/client/store/roomSlice';
import { initialGame, FALL_INTERVAL_MS, startGame } from '../../src/client/game/engine';
import { COUNTDOWN_STEP_MS, CountdownStep } from '../../src/client/hooks/useCountdown';
import { LOCK_EFFECT_MS, PENALTY_EFFECT_MS, STAMP_MS } from '../../src/client/hooks/useLockEffects';
import { GameOver } from '../../src/client/pages/GameOver';
import { Game } from '../../src/client/pages/Game';
import { PixelArt } from '../../src/client/components/PixelArt';
import { Spectrum } from '../../src/client/components/Spectrum';
import { Board } from '../../src/client/components/Board';
import { ClearStamp } from '../../src/client/components/ClearStamp';
import { NextPiece } from '../../src/client/components/NextPiece';
import { CONFETTI_COUNT } from '../../src/client/components/Confetti';
import { useGravity } from '../../src/client/hooks/hooks';
import { penaltyReceived, started } from '../../src/client/store/gameSlice';
import { createBoard } from '../../src/shared/board';
import { fakeConnections } from './fakeSocket';
import { createScoreBook, type ScoreBook } from '../../src/client/scores/scoreBook';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const Location = () => <div data-testid="location">{useLocation().pathname}</div>;

const renderApp = (path: string, options: { preloadedState?: Partial<RootState>; scoreBook?: ScoreBook } = {}) => {
    const connections = fakeConnections();
    // A fresh in-memory score book, so saved scores never leak between tests.
    const store = createStore({ connect: connections.connect, scoreBook: createScoreBook(null), ...options });
    render(
        <Provider store={store}>
            <MemoryRouter initialEntries={[path]}>
                <App />
                <Location />
            </MemoryRouter>
        </Provider>,
    );
    return { store, connections };
};

const key = (name: string) => act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: name }));
});

describe('home', () => {
    it('enables Join room once both fields are filled, and opens the room URL', () => {
        renderApp('/');
        const join = screen.getByRole('button', { name: 'Join room' });
        expect(join).toHaveProperty('disabled', true);
        fireEvent.change(screen.getByLabelText('Room'), { target: { value: 'pelicans' } });
        fireEvent.change(screen.getByLabelText('Your name'), { target: { value: ' oumaima ' } });
        expect(join).toHaveProperty('disabled', false);
        fireEvent.click(join);
        expect(screen.getByTestId('location').textContent).toBe('/pelicans/oumaima');
    });
    it('does nothing when submitted empty', () => {
        renderApp('/');
        fireEvent.submit(screen.getByRole('button', { name: 'Join room' }));
        expect(screen.getByTestId('location').textContent).toBe('/');
    });
    it('shows the home page for unknown URLs', () => {
        renderApp('/a/b/c');
        expect(screen.getByRole('button', { name: 'Join room' })).toBeTruthy();
    });
});

describe('room', () => {
    const joinAsHost = (options = {}) => {
        const app = renderApp('/pelicans/oumaima', options);
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara'] }));
        return { ...app, server };
    };

    it('joins the room from the URL and shows the lobby', () => {
        const { server } = joinAsHost();
        expect(server.sent('joinRoom')).toEqual([{ room: 'pelicans', player: 'oumaima' }]);
        expect(screen.getByRole('heading', { name: 'pelicans' })).toBeTruthy();
        const players = within(screen.getByRole('list', { name: 'Players' }));
        expect(players.getByText('Host, you')).toBeTruthy();
        expect(players.getByText('sara')).toBeTruthy();
        expect(screen.getByText('Waiting for oumaima to start')).toBeTruthy();
    });
    it('only lets the host start', () => {
        const app = renderApp('/pelicans/sara');
        act(() => app.connections.last().serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara'] }));
        expect(screen.getByRole('button', { name: 'Start game' })).toHaveProperty('disabled', true);
        expect(screen.getByText('You')).toBeTruthy();
    });
    it('lets the host pick a mode, and starts the round with it', () => {
        const { server } = joinAsHost();
        expect(screen.getByRole('button', { name: 'classic' }).className).toContain('mode-selected');
        fireEvent.click(screen.getByRole('button', { name: 'gravity' }));
        expect(screen.getByRole('button', { name: 'gravity' }).className).toContain('mode-selected');
        expect(screen.getByRole('button', { name: 'classic' }).className).not.toContain('mode-selected');
        fireEvent.click(screen.getByRole('button', { name: 'Start game' }));
        expect(server.sent('startGame')).toEqual([{ mode: 'gravity' }]);
        act(() => server.serverSends('gameStarted', { pieces: ['T', 'O'], mode: 'gravity' }));
        expect(screen.getByLabelText('Mode').textContent).toBe('gravity');
        expect(screen.getByLabelText('Speed').textContent).toBe('1');
    });
    it('hides landed pieces in invisible mode, but not the falling one or red lines', () => {
        const { store, server } = joinAsHost();
        act(() => server.serverSends('gameStarted', { pieces: ['O', 'T', 'I'], mode: 'invisible' }));
        expect(screen.queryByLabelText('Speed')).toBe(null);
        const drawn = () => screen.getByRole('grid', { name: 'Your board' })
            .querySelectorAll('[data-cell]:not([data-cell="0"])').length;
        expect(drawn()).toBe(4);
        // A ghost would rest on the hidden stack and give it away.
        expect(document.querySelectorAll('.cell-ghost')).toHaveLength(0);
        expect(screen.getByLabelText('Next piece T')).toBeTruthy();
        key(' ');
        expect(store.getState().game.locks).toBe(1);
        expect(screen.getByLabelText('Next piece I')).toBeTruthy();
        // No streak and no flash: both would show where it locked.
        expect(document.querySelectorAll('.drop-trail')).toHaveLength(0);
        expect(document.querySelectorAll('.lock-flash')).toHaveLength(0);
        expect(drawn()).toBe(4);
        act(() => server.serverSends('penalty', { lines: 1, from: 'sara' }));
        expect(drawn()).toBe(4 + 10);
    });
    it('does not let other players pick the mode', () => {
        const app = renderApp('/pelicans/sara');
        act(() => app.connections.last().serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara'] }));
        ['classic', 'gravity', 'invisible'].forEach((mode) =>
            expect(screen.getByRole('button', { name: mode })).toHaveProperty('disabled', true));
    });
    it('shows the home page with the error when joining fails', () => {
        const app = renderApp('/pelicans/oumaima');
        act(() => app.connections.last().serverSends('joinError', 'Error: oumaima name already exists in pelicans'));
        expect(screen.getByRole('alert').textContent).toContain('already exists');
    });
    it('plays a round: start, move with the keyboard, fall, and see opponents', () => {
        vi.useFakeTimers();
        const { store, server } = joinAsHost();
        fireEvent.click(screen.getByRole('button', { name: 'Start game' }));
        expect(server.sent('startGame')).toHaveLength(1);

        act(() => server.serverSends('gameStarted', { pieces: ['T', 'O', 'I', 'S', 'Z', 'J', 'L', 'T'] }));
        expect(screen.getByText('2 of 2 still playing')).toBeTruthy();
        expect(screen.getByText('sara')).toBeTruthy();
        expect(store.getState().game.piece).toMatchObject({ type: 'T', x: 3, y: 0 });

        key('ArrowLeft');
        key('ArrowRight');
        key('ArrowRight');
        key('ArrowUp');
        key('ArrowDown');
        key('Enter');
        expect(store.getState().game.piece).toMatchObject({ x: 4, y: 1 });

        act(() => {
            vi.advanceTimersByTime(FALL_INTERVAL_MS * 2);
        });
        expect(store.getState().game.piece?.y).toBe(3);

        key(' ');
        expect(store.getState().game.locks).toBe(1);
        // The turned T is 2 columns wide.
        expect(document.querySelectorAll('.drop-trail')).toHaveLength(2);
        expect(document.querySelectorAll('.lock-flash')).toHaveLength(4);
        // It fell from row 3 to the floor: a heavy drop.
        expect(document.querySelector('.board-shake-heavy')).not.toBe(null);
        act(() => {
            vi.advanceTimersByTime(LOCK_EFFECT_MS);
        });
        expect(document.querySelector('.drop-trail, .lock-flash, .board-shake')).toBe(null);
        expect(server.sent('boardChanged')).toHaveLength(1);

        act(() => server.serverSends('penalty', { lines: 2, from: 'sara' }));
        expect(screen.getByLabelText('Red lines under you').textContent).toBe('2');
        expect(screen.getByText('Last sent by sara')).toBeTruthy();

        act(() => server.serverSends('spectrum', { name: 'sara', spectrum: [20, 0, 0, 0, 0, 0, 0, 0, 0, 0] }));
        expect(screen.getByLabelText('Column heights 20 0 0 0 0 0 0 0 0 0')).toBeTruthy();
    });
    it('shows "You win" to the winner, and the host restarts with startGame', () => {
        const { server } = joinAsHost();
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        act(() => server.serverSends('playerOut', { name: 'sara' }));
        act(() => server.serverSends('gameOver', { winner: 'oumaima', lost: ['sara'] }));
        expect(screen.getByRole('heading', { name: 'You win' })).toBeTruthy();
        expect(screen.getByText('You finished 1st of 2')).toBeTruthy();
        expect(screen.getByText('2nd')).toBeTruthy();
        expect(screen.getByText('YOU WIN')).toBeTruthy();
        expect(screen.getByText('1st of 2 · 0 points')).toBeTruthy();
        expect(document.querySelectorAll('.confetti-piece')).toHaveLength(CONFETTI_COUNT);
        expect(document.querySelector('.board-drained')).toBe(null);
        fireEvent.click(screen.getByRole('button', { name: 'Restart game' }));
        expect(server.sent('startGame')).toEqual([{ mode: 'classic' }]);
        act(() => server.serverSends('gameStarted', { pieces: ['O'] }));
        expect(screen.getByText('2 of 2 still playing')).toBeTruthy();
    });
    it('keeps places right when someone joins after the round', () => {
        const { server } = joinAsHost();
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        act(() => server.serverSends('gameOver', { winner: 'sara', lost: ['oumaima'] }));
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara', 'yasmine'] }));
        expect(screen.getByText('You finished 2nd of 2')).toBeTruthy();
        expect(screen.getByText('Joined')).toBeTruthy();
        expect(screen.queryByText('YOU WIN')).toBe(null);
        expect(document.querySelector('.confetti')).toBe(null);
        expect(document.querySelector('.board-drained')).toBeTruthy();
    });
    it('keeps the still-playing count right when a player who lost leaves', () => {
        const app = renderApp('/pelicans/oumaima');
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara', 'adam'] }));
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        act(() => server.serverSends('playerOut', { name: 'adam' }));
        expect(screen.getByText('2 of 3 still playing')).toBeTruthy();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara'] }));
        expect(screen.getByText('2 of 2 still playing')).toBeTruthy();
    });
    it('hides the red lines counter in a solo round', () => {
        const app = renderApp('/pelicans/oumaima');
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima'] }));
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        expect(screen.getByText('1 of 1 still playing')).toBeTruthy();
        expect(screen.queryByLabelText('Red lines under you')).toBe(null);
        expect(screen.queryByText('Red lines under you')).toBe(null);
    });
    it('keeps the red lines counter when an opponent leaves mid-round', () => {
        const { server } = joinAsHost();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara', 'adam'] }));
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        act(() => server.serverSends('penalty', { lines: 1, from: 'adam' }));
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima'] }));
        expect(screen.getByLabelText('Red lines under you').textContent).toBe('1');
    });
    it('shows the win when the only opponent disconnects mid-round', () => {
        const { server } = joinAsHost();
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima'] }));
        act(() => server.serverSends('gameOver', { winner: 'oumaima', lost: [] }));
        expect(screen.getByRole('heading', { name: 'You win' })).toBeTruthy();
        expect(screen.getByText('You finished 1st of 2')).toBeTruthy();
        expect(screen.getByText('Left')).toBeTruthy();
    });
    it('still lists a player who lost and then left on the game-over screen', () => {
        const app = renderApp('/pelicans/oumaima');
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara', 'adam'] }));
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        act(() => server.serverSends('playerOut', { name: 'adam' }));
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara'] }));
        act(() => server.serverSends('gameOver', { winner: 'sara', lost: ['adam', 'oumaima'] }));
        expect(screen.getByText('You finished 2nd of 3')).toBeTruthy();
        expect(screen.getByText('3rd')).toBeTruthy();
    });
    it('leaves the room and goes home', () => {
        const { server } = joinAsHost();
        act(() => server.serverSends('gameStarted', { pieces: ['T'] }));
        fireEvent.click(screen.getByRole('button', { name: 'Leave game' }));
        expect(screen.getByTestId('location').textContent).toBe('/');
        expect(server.state.connected).toBe(false);
    });
    it('plays a solo round to the end', () => {
        const app = renderApp('/solo/me');
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'me', players: ['me'] }));
        fireEvent.click(screen.getByRole('button', { name: 'Start game' }));
        act(() => server.serverSends('gameStarted', { pieces: ['T', 'O', 'I', 'S', 'Z', 'J', 'L', 'T'] }));
        expect(screen.getByText('1 of 1 still playing')).toBeTruthy();
        key(' ');
        act(() => server.serverSends('gameOver', { winner: null, lost: ['me'] }));
        expect(screen.getByRole('heading', { name: 'Game over' })).toBeTruthy();
        expect(screen.getByText('You placed 1 piece')).toBeTruthy();
    });
});

describe('game over', () => {
    const over = (me: string, winner: string | null) => {
        const store = createStore({
            scoreBook: createScoreBook(null),
            preloadedState: {
                room: {
                    ...initialRoom, room: 'pelicans', me, host: 'oumaima', phase: 'over', winner,
                    players: ['oumaima', 'sara', 'adam'], outOrder: ['adam', 'oumaima'],
                    opponents: {
                        sara: { name: 'sara', status: 'winner', spectrum: Array(10).fill(1) },
                        adam: { name: 'adam', status: 'out', spectrum: Array(10).fill(9) },
                    },
                },
                game: { ...initialGame, status: 'lost' },
            },
        });
        render(<Provider store={store}><MemoryRouter><Routes><Route path="*" element={<GameOver />} /></Routes></MemoryRouter></Provider>);
    };
    it('names the winner and my place', () => {
        over('oumaima', 'sara');
        expect(screen.getByRole('heading', { name: 'sara wins' })).toBeTruthy();
        expect(screen.getByText('You finished 2nd of 3')).toBeTruthy();
        expect(screen.getByText('Winner')).toBeTruthy();
        expect(screen.getByText('3rd')).toBeTruthy();
    });
    it('says when nobody won', () => {
        over('oumaima', null);
        expect(screen.getByRole('heading', { name: 'No winner' })).toBeTruthy();
    });
    it('only lets the host restart', () => {
        over('adam', 'sara');
        expect(screen.getByRole('button', { name: 'Restart game' })).toHaveProperty('disabled', true);
    });
});

describe('scores', () => {
    const playedBefore = () => {
        const book = createScoreBook(null);
        book.record('oumaima', { mode: 'classic', score: 1200, won: true });
        book.record('oumaima', { mode: 'gravity', score: 300, won: false });
        book.record('sara', { mode: 'invisible', score: 4800, won: false });
        return book;
    };
    const PIECES = ['T', 'O', 'I', 'S', 'Z', 'J', 'L', 'T'];

    it('lists the best scores on this device on the home page, across modes, with each mode', () => {
        renderApp('/', { scoreBook: playedBefore() });
        const list = within(screen.getByRole('list', { name: 'Best scores' }));
        expect(list.getAllByRole('listitem').map((item) => item.textContent))
            .toEqual(['saraInvisible4,800', 'oumaimaClassic1,200', 'oumaimaGravity300']);
    });
    it('shows no list before anyone has scored', () => {
        renderApp('/');
        expect(screen.queryByRole('list', { name: 'Best scores' })).toBe(null);
    });
    it('shows my bests per mode in the lobby, my score while playing, and my best at the end', () => {
        const app = renderApp('/pelicans/oumaima', { scoreBook: playedBefore() });
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima', 'sara'] }));
        expect(screen.getByText('Classic 1,200 · Gravity 300 · Invisible –')).toBeTruthy();
        expect(screen.getByText('2 rounds · 1 win')).toBeTruthy();

        act(() => server.serverSends('gameStarted', { pieces: PIECES, mode: 'classic' }));
        expect(screen.getByLabelText('Score').textContent).toBe('0');
        expect(screen.getByText('Your best 1,200')).toBeTruthy();
        key(' ');
        const score = app.store.getState().game.score;
        expect(screen.getByLabelText('Score').textContent).toBe(String(score));
        expect(screen.getByLabelText('Lines').textContent).toBe('0');

        act(() => server.serverSends('gameOver', { winner: 'sara', lost: ['oumaima'] }));
        expect(screen.getByText(`Score ${score}`)).toBeTruthy();
        expect(screen.queryByText('New best')).toBe(null);
        expect(screen.getByText('Best 1,200')).toBeTruthy();
    });
    it('compares a round only with bests of its own mode', () => {
        const app = renderApp('/pelicans/oumaima', { scoreBook: playedBefore() });
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'oumaima', players: ['oumaima'] }));
        act(() => server.serverSends('gameStarted', { pieces: PIECES, mode: 'invisible' }));
        expect(screen.queryByText(/Your best/)).toBe(null);
        key(' ');
        act(() => server.serverSends('gameOver', { winner: null, lost: ['oumaima'] }));
        expect(screen.getByText('New best')).toBeTruthy();
    });
    it('marks a new best on the game-over screen', () => {
        const app = renderApp('/solo/newcomer');
        const server = app.connections.last();
        act(() => server.serverSends('roomUpdate', { host: 'newcomer', players: ['newcomer'] }));
        act(() => server.serverSends('gameStarted', { pieces: PIECES, mode: 'classic' }));
        key(' ');
        act(() => server.serverSends('gameOver', { winner: null, lost: ['newcomer'] }));
        expect(screen.getByText('New best')).toBeTruthy();
    });
});

describe('drawing', () => {
    it('draws one square per pixel, coloured from the palette', () => {
        const { container } = render(<PixelArt art={{ palette: ['#ff0000'], rows: ['a.', '.a'] }} cell={2} />);
        const squares = container.querySelectorAll('.pixel-art span');
        expect(squares).toHaveLength(4);
        expect((squares[0] as HTMLElement).style.background).toBe('rgb(255, 0, 0)');
        expect((squares[1] as HTMLElement).style.background).toBe('');
    });
    it('draws spectrum bars as a share of the board height', () => {
        const { container } = render(<Spectrum heights={[10, 20, 0]} />);
        const bars = [...container.querySelectorAll('.spectrum span')].map((bar) => (bar as HTMLElement).style.height);
        expect(bars).toEqual(['50%', '100%', '0%']);
    });
    it('clears a double off the screen in time, while its stamp stays a bit longer', () => {
        vi.useFakeTimers();
        const board = createBoard();
        board[18] = [1, 1, 1, 1, 0, 0, 1, 1, 1, 1];
        board[19] = [1, 1, 1, 1, 0, 0, 1, 1, 1, 1];
        board[17][0] = 3;
        const store = createStore({
            connect: fakeConnections().connect,
            scoreBook: createScoreBook(null),
            preloadedState: {
                game: { ...startGame(['O', 'T']), board },
                room: { ...initialRoom, room: 'pelicans', me: 'oumaima', players: ['oumaima'], roster: ['oumaima'], phase: 'playing' },
            },
        });
        render(<Provider store={store}><Game onLeave={() => {}} /></Provider>);
        key(' ');
        expect(document.querySelectorAll('.clear-flash')).toHaveLength(2);
        expect(document.querySelectorAll('.cell-fall')).toHaveLength(1);
        expect(screen.getByRole('status').textContent).toBe('DOUBLE+300');
        act(() => {
            vi.advanceTimersByTime(LOCK_EFFECT_MS);
        });
        expect(document.querySelector('.clear-flash, .cell-fall')).toBe(null);
        expect(screen.getByRole('status')).toBeTruthy();
        act(() => {
            vi.advanceTimersByTime(STAMP_MS - LOCK_EFFECT_MS);
        });
        expect(screen.queryByRole('status')).toBe(null);
    });
    it('counts down 3, 2, 1 before the first piece moves', () => {
        vi.useFakeTimers();
        const store = createStore({
            connect: fakeConnections().connect,
            scoreBook: createScoreBook(null),
            preloadedState: {
                game: startGame(['O', 'T']),
                room: { ...initialRoom, room: 'pelicans', me: 'oumaima', players: ['oumaima'], roster: ['oumaima'], phase: 'playing' },
            },
        });
        render(
            <Provider store={store}>
                <CountdownStep.Provider value={COUNTDOWN_STEP_MS}>
                    <Game onLeave={() => {}} />
                </CountdownStep.Provider>
            </Provider>,
        );
        const step = () => screen.queryByRole('status')?.textContent ?? null;
        expect(step()).toBe('3');
        // fireEvent returns false when the default action, scrolling here, was prevented.
        expect(fireEvent.keyDown(window, { key: ' ' })).toBe(false);
        expect(store.getState().game.locks).toBe(0);
        expect(document.querySelectorAll('.board .cell-2')).toHaveLength(0);
        const next = () => act(() => {
            vi.advanceTimersByTime(COUNTDOWN_STEP_MS);
        });
        next();
        expect(step()).toBe('2');
        next();
        expect(step()).toBe('1');
        next();
        expect(step()).toBe('GO');
        key(' ');
        expect(store.getState().game.locks).toBe(1);
        next();
        expect(screen.queryByText('GO')).toBe(null);
    });
    it('flashes the board, raises the stack and bumps the counter when red lines come in', () => {
        vi.useFakeTimers();
        const store = createStore({
            connect: fakeConnections().connect,
            scoreBook: createScoreBook(null),
            preloadedState: {
                game: startGame(['O', 'T']),
                room: { ...initialRoom, room: 'pelicans', me: 'oumaima', players: ['oumaima', 'adam'], roster: ['oumaima', 'adam'], phase: 'playing',
                    opponents: { adam: { name: 'adam', status: 'playing', spectrum: Array(10).fill(0) } } },
            },
        });
        render(<Provider store={store}><Game onLeave={() => {}} /></Provider>);
        act(() => {
            store.dispatch(penaltyReceived({ lines: 2, from: 'adam' }));
        });
        expect(document.querySelector('.penalty-flash')).toBeTruthy();
        expect((document.querySelector('.board-rise') as HTMLElement).style.getPropertyValue('--rise')).toBe('2');
        expect(screen.getByLabelText('Red lines under you').className).toContain('penalty-bump');
        expect(document.querySelector('.opponent-hit')?.textContent).toContain('adam');
        act(() => {
            vi.advanceTimersByTime(PENALTY_EFFECT_MS);
        });
        expect(document.querySelector('.penalty-flash, .board-rise, .penalty-bump, .opponent-hit')).toBe(null);
    });
    it('drops locked cells after a clear, but not the new piece', () => {
        const board = createBoard();
        board[19][0] = 3;
        board[19][1] = 3;
        const falls = Array(20).fill(0);
        falls[19] = 2;
        const piece = { type: 'O' as const, shape: [[1, 1], [1, 1]], rotation: 0 as const, x: 4, y: 18 };
        const { container } = render(<Board board={board} piece={piece} falls={falls} />);
        const falling = container.querySelectorAll('.cell-fall');
        expect(falling).toHaveLength(2);
        expect((falling[0] as HTMLElement).style.getPropertyValue('--fall')).toBe('2');
    });
    it('shows where the piece will land, but only on empty cells', () => {
        const board = createBoard();
        board[19][4] = 3;
        const piece = { type: 'O' as const, shape: [[1, 1], [1, 1]], rotation: 0 as const, x: 4, y: 0 };
        const ghost = { ...piece, y: 17 };
        const { container } = render(<Board board={board} piece={piece} ghost={ghost} />);
        const shadows = [...container.querySelectorAll('.cell-ghost')] as HTMLElement[];
        expect(shadows).toHaveLength(4);
        expect(shadows.every((cell) => cell.dataset.cell === '0' && cell.classList.contains('ghost-2'))).toBe(true);
    });
    it('previews the next piece without its empty rows', () => {
        const { container } = render(<NextPiece type="T" />);
        expect(container.querySelectorAll('span')).toHaveLength(6);
        expect(container.querySelectorAll('.cell-3')).toHaveLength(4);
    });
    it('drains the stack row by row from its top when out', () => {
        const board = createBoard();
        board[17][0] = 3;
        board[19][5] = 8;
        const { container } = render(<Board board={board} drained />);
        const cells = [...container.querySelectorAll('.board > .cell')] as HTMLElement[];
        expect(container.querySelector('.board-drained')).toBeTruthy();
        expect(cells[17 * 10].style.getPropertyValue('--drain')).toBe('0');
        expect(cells[19 * 10 + 5].style.getPropertyValue('--drain')).toBe('2');
        expect(cells[0].style.getPropertyValue('--drain')).toBe('');
    });
    it('stamps the word and the points for a multi-line clear', () => {
        render(<ClearStamp lines={4} />);
        expect(screen.getByRole('status').textContent).toBe('TETRIS!+800');
    });
    it('draws the falling piece over the board without tables', () => {
        const { container } = render(<Board board={createBoard()} piece={{ type: 'O', shape: [[1, 1], [1, 1]], rotation: 0, x: 0, y: 0 }} />);
        expect(container.querySelectorAll('.cell')).toHaveLength(200);
        expect(container.querySelectorAll('.cell-2')).toHaveLength(4);
        expect(container.querySelector('table')).toBe(null);
    });
});

describe('useGravity', () => {
    const Gravity = ({ delay }: { delay: number }) => {
        useGravity(true, delay);
        return null;
    };

    it('restarts its timer when the delay changes', () => {
        vi.useFakeTimers();
        const store = createStore({ connect: fakeConnections().connect, scoreBook: createScoreBook(null) });
        store.dispatch(started({ pieces: ['T', 'O'], mode: 'gravity' }));
        const y = () => store.getState().game.piece?.y;
        const view = render(<Provider store={store}><Gravity delay={700} /></Provider>);

        act(() => {
            vi.advanceTimersByTime(700);
        });
        expect(y()).toBe(1);

        view.rerender(<Provider store={store}><Gravity delay={300} /></Provider>);
        act(() => {
            vi.advanceTimersByTime(299);
        });
        expect(y()).toBe(1);
        act(() => {
            vi.advanceTimersByTime(1);
        });
        expect(y()).toBe(2);
    });
});
