import { describe, expect, it } from 'vitest';
import { dropEffect } from '../../src/client/game/effects';
import { createBoard } from '../../src/shared/board';
import { createPiece } from '../../src/shared/moves';
import { CELL } from '../../src/shared/pieces';

describe('dropEffect', () => {
    it('streaks each column a hard-dropped piece fell through', () => {
        const effect = dropEffect(createBoard(), createPiece('T'));
        expect(effect.colour).toBe(CELL.T);
        expect(effect.rows).toBe(18);
        expect(effect.cells).toEqual([{ x: 4, y: 18 }, { x: 3, y: 19 }, { x: 4, y: 19 }, { x: 5, y: 19 }]);
        expect(effect.trails).toEqual([{ x: 4, from: 0, to: 17 }, { x: 3, from: 1, to: 18 }, { x: 5, from: 1, to: 18 }]);
    });
    it('only flashes the cells when the piece was already resting', () => {
        const resting = { ...createPiece('O'), y: 18 };
        expect(dropEffect(createBoard(), resting)).toEqual({
            cells: [{ x: 4, y: 18 }, { x: 5, y: 18 }, { x: 4, y: 19 }, { x: 5, y: 19 }], trails: [], colour: CELL.O, rows: 0,
        });
    });
});
