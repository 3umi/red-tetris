// Players' results, kept per name and per game mode. For now they live in the browser's
// localStorage, so they stay on this device. The rest of the client only sees the ScoreBook
// type, so a server-backed leaderboard can replace this file later without other changes.
import { GAME_MODES, type GameMode } from '../../shared/modes';

export type ModeRecord = {
    best: number;
    rounds: number;
    wins: number;
};

export type PlayerRecord = {
    name: string;
    // Only the modes this player has played.
    modes: Partial<Record<GameMode, ModeRecord>>;
};

export type RoundResult = { mode: GameMode; score: number; won: boolean };

// One line of the home page's list: a player's best in one mode.
export type TopScore = { name: string; mode: GameMode; best: number };

export type ScoreBook = {
    get: (name: string) => PlayerRecord | null;
    // Adds one round's result and returns the updated record.
    record: (name: string, result: RoundResult) => PlayerRecord;
    // The highest bests across all players and modes, highest first.
    top: (count: number) => TopScore[];
};

// The part of the Web Storage API this needs, so tests can pass a plain object.
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const STORAGE_KEY = 'red-tetris:scores';

const isCount = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0;

const isModeRecord = (value: unknown): value is ModeRecord => {
    const record = value as ModeRecord;
    return typeof record === 'object' && record !== null && [record.best, record.rounds, record.wins].every(isCount);
};

// A saved record in today's format, or in the first one (one best for every mode, saved
// before game modes existed), which counts as classic. Anything else is dropped.
const readRecord = (name: string, value: unknown): PlayerRecord | null => {
    const saved = value as { name?: unknown; modes?: unknown };
    if (typeof saved !== 'object' || saved === null || saved.name !== name) {
        return null;
    }
    if (isModeRecord(saved) && saved.modes === undefined) {
        const { best, rounds, wins } = saved;
        return { name, modes: { classic: { best, rounds, wins } } };
    }
    if (typeof saved.modes !== 'object' || saved.modes === null) {
        return null;
    }
    const modes = saved.modes as Record<string, unknown>;
    return {
        name,
        modes: Object.fromEntries(GAME_MODES
            .filter((mode) => isModeRecord(modes[mode]))
            .map((mode) => [mode, modes[mode]])),
    };
};

export const createScoreBook = (storage: KeyValueStorage | null): ScoreBook => {
    // What was read or written last, used when storage is missing or failing (private
    // windows, blocked site data), so scores still last for this visit.
    const memory: Record<string, PlayerRecord> = {};

    const read = (): Record<string, PlayerRecord> => {
        try {
            const parsed: unknown = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null');
            if (typeof parsed !== 'object' || parsed === null) {
                return { ...memory };
            }
            return Object.fromEntries(Object.entries(parsed)
                .map(([name, value]) => [name, readRecord(name, value)] as const)
                .filter((entry): entry is [string, PlayerRecord] => entry[1] !== null));
        } catch {
            return { ...memory };
        }
    };

    const write = (records: Record<string, PlayerRecord>) => {
        Object.assign(memory, records);
        try {
            storage?.setItem(STORAGE_KEY, JSON.stringify(records));
        } catch {
            // Storage is full or blocked: memory still has it for this visit.
        }
    };

    return {
        get: (name) => read()[name] ?? null,
        record: (name, { mode, score, won }) => {
            const records = read();
            const player = records[name] ?? { name, modes: {} };
            const before = player.modes[mode] ?? { best: 0, rounds: 0, wins: 0 };
            const after = {
                name,
                modes: {
                    ...player.modes,
                    [mode]: {
                        best: Math.max(before.best, score),
                        rounds: before.rounds + 1,
                        wins: before.wins + (won ? 1 : 0),
                    },
                },
            };
            write({ ...records, [name]: after });
            return after;
        },
        top: (count) => Object.values(read())
            .flatMap(({ name, modes }) => GAME_MODES
                .filter((mode) => (modes[mode]?.best ?? 0) > 0)
                .map((mode) => ({ name, mode, best: modes[mode]!.best })))
            .sort((a, b) => b.best - a.best || a.name.localeCompare(b.name)
                || GAME_MODES.indexOf(a.mode) - GAME_MODES.indexOf(b.mode))
            .slice(0, count),
    };
};

// The browser's localStorage, or null where it can't be reached.
export const browserStorage = (): KeyValueStorage | null => {
    try {
        return typeof window === 'undefined' ? null : window.localStorage;
    } catch {
        return null;
    }
};
