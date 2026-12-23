import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { THEME_CSS } from '../shared/theme';
import { SavedApp } from './SavedApp';
import './saved.css';

const tokens = document.createElement('style');
tokens.textContent = THEME_CSS;
document.head.append(tokens);
document.documentElement.dataset.theme = 'system';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SavedApp />
  </StrictMode>,
);
