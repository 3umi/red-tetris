import { GAME_MODES, type GameMode } from '../../shared/modes';

export const ModePicker = ({ mode, onChange, disabled }: {
    mode: GameMode;
    onChange: (mode: GameMode) => void;
    disabled: boolean;
}) => (
        <div className="modes">
            {GAME_MODES.map((option) => (
                <button
                    key={option}
                    className={`button mode ${option === mode ? 'mode-selected' : ''}`}
                    disabled={disabled}
                    onClick={() => onChange(option)}
                >
                    {option}
                </button>
            ))}
        </div>
);
