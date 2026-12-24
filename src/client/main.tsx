import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { createStore } from './store';
import { COUNTDOWN_STEP_MS, CountdownStep } from './hooks/useCountdown';
import './styles.css';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Provider store={createStore()}>
            <BrowserRouter>
                <CountdownStep.Provider value={COUNTDOWN_STEP_MS}>
                    <App />
                </CountdownStep.Provider>
            </BrowserRouter>
        </Provider>
    </StrictMode>,
);
