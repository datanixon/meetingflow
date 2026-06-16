import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/index.css';
import App from './App';
import { applyTheme, useThemeStore } from '../store/themeStore';

// Reflect the persisted theme onto <html> before first paint.
const { brand, mode } = useThemeStore.getState();
applyTheme(brand, mode);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
