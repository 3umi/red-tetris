import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { type GameMode } from '../../shared/modes';

export type Phase = 'joining' | 'lobby' | 'playing' | 'over';
export type OpponentStatus = 'playing' | 'out' | 'winner';

export type Opponent = {
    name: string;
    status: OpponentStatus;
    spectrum: number[];
};

export type RoomState = {
    room: string | null;
    me: string | null;
    host: string | null;
    players: string[];
    phase: Phase;
    error: string | null;
    opponents: Record<string, Opponent>;
    // Everyone in the current or last round, including players who have since left.
    roster: string[];
    // Names in the order they were knocked out, first out first.
    outOrder: string[];
    winner: string | null;
};

export const initialRoom: RoomState = {
    room: null,
    me: null,
    host: null,
    players: [],
    phase: 'joining',
    error: null,
    opponents: {},
    roster: [],
    outOrder: [],
    winner: null,
};

const emptySpectrum = (): number[] => Array(10).fill(0);

// Shown on the home page while socket.io tries to reconnect.
export const CONNECTION_LOST = 'Connection lost. Trying to reconnect...';

const roomSlice = createSlice({
    name: 'room',
    initialState: initialRoom,
    reducers: {
        joinRequested: (_state, action: PayloadAction<{ room: string; player: string }>) => ({
            ...initialRoom,
            room: action.payload.room,
            me: action.payload.player,
        }),
        joinFailed: (state, action: PayloadAction<string>) => ({ ...state, error: action.payload }),
        roomUpdated: (state, action: PayloadAction<{ host: string; players: string[] }>) => {
            const { host, players } = action.payload;
            // The round's players stay listed until the next round starts, so the results
            // still show someone who left. Leaving mid-round puts them out.
            const leftRound = (name: string) => !players.includes(name);
            const names = [...new Set([...players, ...state.roster])].filter((name) => name !== state.me);
            const opponent = (name: string): Opponent => {
                const known = state.opponents[name] ?? { name, status: 'playing', spectrum: emptySpectrum() };
                return leftRound(name) && known.status === 'playing' ? { ...known, status: 'out' } : known;
            };
            return {
                ...state,
                host,
                players,
                phase: state.phase === 'joining' ? 'lobby' : state.phase,
                opponents: Object.fromEntries(names.map((name) => [name, opponent(name)])),
            };
        },
        startRequested: (state, _action: PayloadAction<GameMode | undefined>) => state,
        roundStarted: (state) => ({
            ...state,
            phase: 'playing',
            roster: state.players,
            outOrder: [],
            winner: null,
            opponents: Object.fromEntries(Object.values(state.opponents)
                .filter((opponent) => state.players.includes(opponent.name))
                .map((opponent) => [opponent.name, { ...opponent, status: 'playing', spectrum: emptySpectrum() }])),
        }),
        spectrumUpdated: (state, action: PayloadAction<{ name: string; spectrum: number[] }>) => {
            const opponent = state.opponents[action.payload.name];
            return opponent
                ? { ...state, opponents: { ...state.opponents, [opponent.name]: { ...opponent, spectrum: action.payload.spectrum } } }
                : state;
        },
        playerOut: (state, action: PayloadAction<string>) => {
            const opponent = state.opponents[action.payload];
            const outOrder = state.outOrder.includes(action.payload) ? state.outOrder : [...state.outOrder, action.payload];
            return {
                ...state,
                outOrder,
                opponents: opponent ? { ...state.opponents, [opponent.name]: { ...opponent, status: 'out' } } : state.opponents,
            };
        },
        roundOver: (state, action: PayloadAction<{ winner: string | null; lost: string[] }>) => {
            const { winner, lost } = action.payload;
            const opponent = winner ? state.opponents[winner] : undefined;
            return {
                ...state,
                phase: 'over',
                winner,
                // The server's list is complete, even for a client that missed a playerOut.
                outOrder: lost,
                opponents: opponent ? { ...state.opponents, [opponent.name]: { ...opponent, status: 'winner' } } : state.opponents,
            };
        },
        left: () => initialRoom,
        // The connection dropped: the server has already removed this player from the room.
        connectionLost: (state) => ({ ...state, error: CONNECTION_LOST }),
        // Back online: start over in the same room, as if the page had just opened.
        reconnected: (state) => ({ ...initialRoom, room: state.room, me: state.me }),
    },
});

export const {
    joinRequested, joinFailed, roomUpdated, startRequested, roundStarted, spectrumUpdated,
    playerOut, roundOver, left, connectionLost, reconnected,
} = roomSlice.actions;
export default roomSlice.reducer;
