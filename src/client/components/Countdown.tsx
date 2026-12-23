// The big 3, 2, 1, GO over the board. A new key per step restarts its animation.
export const Countdown = ({ step }: { step: number }) => (
    <div key={step} className={step === 0 ? 'countdown countdown-go display' : 'countdown display'} role="status">
        {step === 0 ? 'GO' : step}
    </div>
);
