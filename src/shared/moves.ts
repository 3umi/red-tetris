import { Piece, PieceType, SHAPES, Rotation, rotate} from './pieces'
import { Board, isValid, BOARD_WIDTH } from './board'

type Kick = [dx: number, dy: number];
type KickTable = [Kick[], Kick[], Kick[], Kick[]];

const JLSTZ_KICKS: KickTable = [
    [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
];

const I_KICKS: KickTable = [
    [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
];

export const move = (board: Board, piece: Piece, dx: number, dy: number): Piece => {
    const newPiece = {...piece, x: piece.x + dx, y: piece.y + dy};
    return isValid(board, newPiece) ? newPiece : piece;
}

export const rotatePiece = (board: Board, piece: Piece): Piece => {
    if (piece.type === 'O') {
        return piece;
    }
    const row: Kick[] = piece.type === 'I' ? I_KICKS[piece.rotation] : JLSTZ_KICKS[piece.rotation];
    const newShape = rotate(piece.shape);
    const newRotation = ((piece.rotation + 1) % 4) as Rotation;

    for (const [dx, dy] of row) {
        const candidate: Piece = {...piece, shape: newShape, rotation: newRotation, x: piece.x + dx, y: piece.y + dy};
        if (isValid(board, candidate)) {
            return candidate;
        }
    }
    return piece;
}

export const createPiece = (type: PieceType): Piece => {
    const size = SHAPES[type].length;
    return {type, shape: SHAPES[type].map((row) => [...row]), rotation: 0, x: Math.floor((BOARD_WIDTH - size) / 2), y: 0};
};

export const canSpawn = (board: Board, piece: Piece): boolean => {
    return isValid(board, piece);
};

export const hardDrop = (board: Board, piece: Piece): Piece => {
    const next = move(board, piece, 0, 1);
    return next === piece ? piece : hardDrop(board, next);
};
