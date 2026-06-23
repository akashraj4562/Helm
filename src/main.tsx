import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './index.css';
import App from './App';
import { generateWorld } from './seed/generate';
import { validateSeedConsistency } from './seed/validate';
import { validateBrandWorld } from './lib/brandSeed';

// Fail loud if the seeded world ever breaks a cross-link (BUILD-PLAN S6).
validateSeedConsistency(generateWorld());
validateBrandWorld();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
