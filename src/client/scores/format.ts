import { GAME_MODES, type GameMode } from '../../shared/modes';
import type { PlayerRecord } from './scoreBook';

export const formatScore = (score: number): string => score.toLocaleString('en-US');

// "gravity" -> "Gravity"
export const modeLabel = (mode: GameMode): string => mode[0].toUpperCase() + mode.slice(1);

// The player's best in one mode, or null if they haven't played it.
export const bestIn = (record: PlayerRecord | null, mode: GameMode): number | null =>
    record?.modes[mode]?.best ?? null;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// "Classic 1,200 · Gravity 800 · Invisible –"
export const describeBests = (record: PlayerRecord): string =>
    GAME_MODES.map((mode) => {
        const best = bestIn(record, mode);
        return `${modeLabel(mode)} ${best === null ? '–' : formatScore(best)}`;
    }).join(' · ');

// "3 rounds · 1 win", over every mode
export const describeTotals = (record: PlayerRecord): string => {
    const played = Object.values(record.modes);
    const rounds = played.reduce((sum, mode) => sum + mode.rounds, 0);
    const wins = played.reduce((sum, mode) => sum + mode.wins, 0);
    return [plural(rounds, 'round'), plural(wins, 'win')].join(' · ');
};
