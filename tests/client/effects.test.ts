// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { dangerLevel, dropEffect } from '../../src/client/game/effects';
import { drop, startGame } from '../../src/client/game/engine';
import { LOCK_EFFECT_MS, STAMP_MS, useLockEffects } from '../../src/client/hooks/useLockEffects';
import { createBoard, penaltyRow } from '../../src/shared/board';
import { createPiece } from '../../src/shared/moves';
import { CELL } from '../../src/shared/pieces';

afterEach(() => {
    vi.useRealTimers();
});

// Rows 18 and 19 are full but for columns 4 and 5, where an O from the top fits.
const twoGaps = () => {
    const board = createBoard();
    board[18] = [1, 1, 1, 1, 0, 0, 1, 1, 1, 1];
    board[19] = [1, 1, 1, 1, 0, 0, 1, 1, 1, 1];
    board[17][0] = CELL.T;
    return board;
};

describe('dropEffect', () => {
    it('streaks each column a hard-dropped piece fell through', () => {
        const effect = dropEffect(createBoard(), createPiece('T'));
        expect(effect.colour).toBe(CELL.T);
        expect(effect.rows).toBe(18);
        expect(effect.cells).toEqual([{ x: 4, y: 18 }, { x: 3, y: 19 }, { x: 4, y: 19 }, { x: 5, y: 19 }]);
        expect(effect.trails).toEqual([{ x: 4, from: 0, to: 17 }, { x: 3, from: 1, to: 18 }, { x: 5, from: 1, to: 18 }]);
        expect(effect.cleared).toEqual([]);
    });
    it('only flashes the cells when the piece was already resting', () => {
        const resting = { ...createPiece('O'), y: 18 };
        const effect = dropEffect(createBoard(), resting);
        expect(effect.cells).toEqual([{ x: 4, y: 18 }, { x: 5, y: 18 }, { x: 4, y: 19 }, { x: 5, y: 19 }]);
        expect(effect.trails).toEqual([]);
        expect(effect.rows).toBe(0);
    });
    it('finds the cleared rows and how far each row above falls', () => {
        const effect = dropEffect(twoGaps(), createPiece('O'));
        expect(effect.cleared).toEqual([18, 19]);
        // Row 17 lands on row 19, and so on up; the 2 new rows at the top did not fall.
        expect(effect.falls).toEqual([0, 0, ...Array(18).fill(2)]);
    });
    it('never clears red lines, and rows below a cleared one stay put', () => {
        const board = twoGaps();
        board[19] = penaltyRow();
        const effect = dropEffect(board, createPiece('O'));
        expect(effect.cleared).toEqual([18]);
        expect(effect.falls[19]).toBe(0);
        expect(effect.falls[18]).toBe(1);
        expect(effect.falls[0]).toBe(0);
    });
});

describe('useLockEffects', () => {
    it('shows a lock briefly, and stamps clears of 2 lines or more a bit longer', () => {
        vi.useFakeTimers();
        const before = { ...startGame(['O', 'T']), board: twoGaps() };
        const { result, rerender } = renderHook(({ game }) => useLockEffects(game), { initialProps: { game: before } });
        expect(result.current).toEqual({ drop: null, stamp: null });

        rerender({ game: drop(before) });
        expect(result.current.drop).toMatchObject({ id: 1, cleared: [18, 19] });
        expect(result.current.stamp).toEqual({ id: 1, lines: 2 });

        act(() => {
            vi.advanceTimersByTime(LOCK_EFFECT_MS);
        });
        expect(result.current.drop).toBe(null);
        expect(result.current.stamp).not.toBe(null);
        act(() => {
            vi.advanceTimersByTime(STAMP_MS - LOCK_EFFECT_MS);
        });
        expect(result.current.stamp).toBe(null);
    });
    it('does not stamp a single line', () => {
        const board = twoGaps();
        board[18] = [1, 1, 1, 1, 0, 0, 0, 1, 1, 1];
        const before = { ...startGame(['O', 'T']), board };
        const { result, rerender } = renderHook(({ game }) => useLockEffects(game), { initialProps: { game: before } });
        rerender({ game: drop(before) });
        expect(result.current.drop?.cleared).toEqual([19]);
        expect(result.current.stamp).toBe(null);
    });
});

describe('dangerLevel', () => {
    it('warns from 6 rows left and more loudly from 3', () => {
        const board = createBoard();
        expect(dangerLevel(board)).toBe(0);
        board[7][4] = 3;
        expect(dangerLevel(board)).toBe(0);
        board[6][4] = 3;
        expect(dangerLevel(board)).toBe(1);
        board[3][9] = 8;
        expect(dangerLevel(board)).toBe(2);
    });
});
