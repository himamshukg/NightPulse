import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Mandatory Google Maps Case A demo-key quota & auth defense
function emitMapsQuotaAlert(reason: string) {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: reason }));
}

(window as any).gm_authFailure = () => {
  emitMapsQuotaAlert('gm_authFailure');
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  const joined = args.map((a) => (typeof a === 'string' ? a : String(a))).join(' ');
  if (
    joined.includes('OverQuotaMapError') ||
    joined.includes('QuotaExceededError') ||
    joined.includes('ApiProjectMapError')
  ) {
    emitMapsQuotaAlert(joined);
  }
  origConsoleError.apply(console, args);
};

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
