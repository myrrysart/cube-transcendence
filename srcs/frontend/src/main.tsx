import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { LegalPage } from './LegalPage';
import { ThemeProvider } from './theme/ThemeContext';

const path = window.location.pathname;
const page = path === '/privacy' ? 'privacy' : path === '/terms' ? 'terms' : undefined;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      {page ? <LegalPage page={page} /> : <App />}
    </ThemeProvider>
  </StrictMode>,
);
