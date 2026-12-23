import { createContext, useContext, useEffect, useState } from 'react';

// How long each of 3, 2, 1 and GO stays up. main.tsx turns the countdown on for the real
// game; it is off by default so tests can play straight away, unless they test it.
export const COUNTDOWN_STEP_MS = 600;
export const CountdownStep = createContext(0);

// 3, 2 and 1, then 0 for GO, then null once it is gone. Only the client waits: the
// round starts as before, gravity and the keys just hold off until GO, the same for
// every player.
export const useCountdown = (fresh: boolean): number | null => {
    const stepMs = useContext(CountdownStep);
    const [step, setStep] = useState<number | null>(fresh && stepMs > 0 ? 3 : null);

    useEffect(() => {
        if (step === null) {
            return undefined;
        }
        const id = setTimeout(() => setStep(step > 0 ? step - 1 : null), stepMs);
        return () => clearTimeout(id);
    }, [step, stepMs]);

    // The controls are off until GO, so keep their keys from scrolling the page meanwhile.
    const counting = step !== null && step > 0;
    useEffect(() => {
        if (!counting) {
            return undefined;
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === ' ' || event.key.startsWith('Arrow')) {
                event.preventDefault();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [counting]);

    return step;
};
