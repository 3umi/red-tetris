import { describe, it, expect } from 'vitest';
import { createScoreBook, browserStorage, STORAGE_KEY, type KeyValueStorage } from '../../src/client/scores/scoreBook';
import { describeBests, describeTotals, modeLabel } from '../../src/client/scores/format';
import { createStore } from '../../src/client/store';
import { joinRequested } from '../../src/client/store/roomSlice';
import { hardDropped } from '../../src/client/store/gameSlice';
import { fakeConnections } from './fakeSocket';

const memoryStorage = (initial: Record<string, string> = {}): KeyValueStorage & { data: Record<string, string> } => {
    const data = { ...initial };
    return {
        data,
        getItem: (key) => data[key] ?? null,
        setItem: (key, value) => {
            data[key] = value;
        },
    };
};

const failingStorage: KeyValueStorage = {
    getItem: () => {
        throw new Error('blocked');
    },
    setItem: () => {
        throw new Error('blocked');
    },
};

describe('score book', () => {
    it('has no record for a new name', () => {
        expect(createScoreBook(memoryStorage()).get('alice')).toBe(null);
    });
    it('keeps the best score, rounds and wins per name and per mode', () => {
        const book = createScoreBook(memoryStorage());
        book.record('alice', { mode: 'classic', score: 300, won: false });
        book.record('alice', { mode: 'classic', score: 900, won: true });
        book.record('alice', { mode: 'gravity', score: 200, won: true });
        expect(book.record('alice', { mode: 'classic', score: 500, won: true })).toEqual({
            name: 'alice',
            modes: { classic: { best: 900, rounds: 3, wins: 2 }, gravity: { best: 200, rounds: 1, wins: 1 } },
        });
        expect(book.get('bob')).toBe(null);
    });
    it('saves to storage, so a new book on the same storage sees the records', () => {
        const storage = memoryStorage();
        createScoreBook(storage).record('alice', { mode: 'invisible', score: 300, won: false });
        expect(JSON.parse(storage.data[STORAGE_KEY]).alice.modes.invisible.best).toBe(300);
        expect(createScoreBook(storage).get('alice')?.modes.invisible?.best).toBe(300);
    });
    it('lists the top scores across players and modes, highest first, leaving out modes with no points', () => {
        const book = createScoreBook(memoryStorage());
        book.record('alice', { mode: 'classic', score: 300, won: false });
        book.record('alice', { mode: 'gravity', score: 700, won: false });
        book.record('bob', { mode: 'classic', score: 900, won: false });
        book.record('carol', { mode: 'invisible', score: 300, won: false });
        book.record('dan', { mode: 'classic', score: 0, won: false });
        expect(book.top(5).map(({ name, mode }) => `${name} ${mode}`))
            .toEqual(['bob classic', 'alice gravity', 'alice classic', 'carol invisible']);
        expect(book.top(1)).toEqual([{ name: 'bob', mode: 'classic', best: 900 }]);
    });
    it('breaks ties by name, then by mode order', () => {
        const book = createScoreBook(memoryStorage());
        book.record('bob', { mode: 'invisible', score: 100, won: false });
        book.record('bob', { mode: 'classic', score: 100, won: false });
        book.record('alice', { mode: 'gravity', score: 100, won: false });
        expect(book.top(5).map(({ name, mode }) => `${name} ${mode}`))
            .toEqual(['alice gravity', 'bob classic', 'bob invisible']);
    });
    it('reads records saved before game modes existed as classic', () => {
        const storage = memoryStorage({
            [STORAGE_KEY]: JSON.stringify({ alice: { name: 'alice', best: 1200, rounds: 3, wins: 1 } }),
        });
        const book = createScoreBook(storage);
        expect(book.get('alice')).toEqual({ name: 'alice', modes: { classic: { best: 1200, rounds: 3, wins: 1 } } });
        book.record('alice', { mode: 'gravity', score: 400, won: false });
        expect(JSON.parse(storage.data[STORAGE_KEY]).alice).toEqual({
            name: 'alice',
            modes: { classic: { best: 1200, rounds: 3, wins: 1 }, gravity: { best: 400, rounds: 1, wins: 0 } },
        });
    });
    it('ignores broken or tampered data in storage', () => {
        const storage = memoryStorage({
            [STORAGE_KEY]: JSON.stringify({
                alice: { name: 'alice', modes: { classic: { best: 300, rounds: 1, wins: 0 } } },
                bob: { name: 'bob', modes: { classic: { best: -5, rounds: 1, wins: 0 } } },
                carol: { name: 'mallory', modes: { classic: { best: 9999, rounds: 1, wins: 0 } } },
                dan: 'nonsense',
                erin: { name: 'erin', modes: 'nonsense' },
                fay: { name: 'fay', modes: { classic: { best: 200, rounds: 1, wins: 0 }, banana: { best: 9999, rounds: 1, wins: 0 } } },
                gus: { name: 'gus', best: 1.5, rounds: 1, wins: 0 },
            }),
        });
        expect(createScoreBook(storage).top(5).map(({ name, mode }) => `${name} ${mode}`)).toEqual(['alice classic', 'fay classic']);
        expect(createScoreBook(storage).get('fay')?.modes).toEqual({ classic: { best: 200, rounds: 1, wins: 0 } });
        expect(createScoreBook(memoryStorage({ [STORAGE_KEY]: '{not json' })).get('alice')).toBe(null);
        expect(createScoreBook(memoryStorage({ [STORAGE_KEY]: '42' })).get('alice')).toBe(null);
    });
    it('still works for this visit when storage is missing or blocked', () => {
        [null, failingStorage].forEach((storage) => {
            const book = createScoreBook(storage);
            book.record('alice', { mode: 'classic', score: 300, won: false });
            expect(book.get('alice')?.modes.classic?.best).toBe(300);
        });
    });
    it('finds no browser storage outside a browser', () => {
        expect(browserStorage()).toBe(null);
    });
});

describe('formatting', () => {
    const record = { name: 'alice', modes: { classic: { best: 1200, rounds: 2, wins: 1 }, invisible: { best: 80, rounds: 1, wins: 0 } } };
    it('lists the best in every mode, with a dash for modes not played', () => {
        expect(describeBests(record)).toBe('Classic 1,200 · Gravity – · Invisible 80');
    });
    it('adds up rounds and wins over every mode', () => {
        expect(describeTotals(record)).toBe('3 rounds · 1 win');
        expect(describeTotals({ name: 'bob', modes: { gravity: { best: 0, rounds: 1, wins: 2 } } })).toBe('1 round · 2 wins');
    });
    it('names modes with a capital letter', () => {
        expect(modeLabel('gravity')).toBe('Gravity');
    });
});

describe('saving scores', () => {
    const setup = (storage = memoryStorage()) => {
        const connections = fakeConnections();
        const book = createScoreBook(storage);
        const store = createStore({ connect: connections.connect, scoreBook: book });
        store.dispatch(joinRequested({ room: 'pelicans', player: 'alice' }));
        const server = connections.last();
        server.serverSends('roomUpdate', { host: 'alice', players: ['alice', 'bob'] });
        return { store, server, book };
    };
    const PIECES = ['I', 'O', 'T', 'S', 'Z', 'J', 'L', 'I'];

    it('loads the player\'s record when they join', () => {
        const storage = memoryStorage();
        createScoreBook(storage).record('alice', { mode: 'classic', score: 700, won: true });
        const { store } = setup(storage);
        expect(store.getState().scores.mine).toEqual({ name: 'alice', modes: { classic: { best: 700, rounds: 1, wins: 1 } } });
    });
    it('saves the round under its mode when it is over, marks a new best, and updates the top list', () => {
        const { store, server, book } = setup();
        server.serverSends('gameStarted', { pieces: PIECES, mode: 'gravity' });
        store.dispatch(hardDropped());
        const score = store.getState().game.score;
        expect(score).toBeGreaterThan(0);
        server.serverSends('gameOver', { winner: 'alice', lost: ['bob'] });
        expect(book.get('alice')).toEqual({ name: 'alice', modes: { gravity: { best: score, rounds: 1, wins: 1 } } });
        expect(store.getState().scores).toMatchObject({ newBest: true, mine: { modes: { gravity: { best: score } } } });
        expect(store.getState().scores.top).toEqual([{ name: 'alice', mode: 'gravity', best: score }]);

        server.serverSends('gameStarted', { pieces: PIECES, mode: 'gravity' });
        expect(store.getState().scores.newBest).toBe(false);
        server.serverSends('gameOver', { winner: 'bob', lost: ['alice'] });
        expect(store.getState().scores).toMatchObject({ newBest: false, mine: { modes: { gravity: { best: score, rounds: 2, wins: 1 } } } });
    });
    it('marks a new best in a mode even when another mode\'s best is higher', () => {
        const storage = memoryStorage();
        createScoreBook(storage).record('alice', { mode: 'classic', score: 5000, won: true });
        const { store, server } = setup(storage);
        server.serverSends('gameStarted', { pieces: PIECES, mode: 'invisible' });
        store.dispatch(hardDropped());
        server.serverSends('gameOver', { winner: 'alice', lost: ['bob'] });
        expect(store.getState().scores.newBest).toBe(true);
        expect(store.getState().scores.mine?.modes.classic?.best).toBe(5000);
    });
    it('saves nothing for a player who did not play the round', () => {
        const { server, book } = setup();
        server.serverSends('gameOver', { winner: 'bob', lost: [] });
        expect(book.get('alice')).toBe(null);
    });
    it('shows the saved top scores as soon as the app starts', () => {
        const storage = memoryStorage();
        createScoreBook(storage).record('bob', { mode: 'classic', score: 400, won: false });
        const store = createStore({ connect: fakeConnections().connect, scoreBook: createScoreBook(storage) });
        expect(store.getState().scores.top).toEqual([{ name: 'bob', mode: 'classic', best: 400 }]);
    });
});
