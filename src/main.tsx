import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerTallySW } from './utils/registerSW';

createRoot(document.getElementById('root')!).render(<App />);

// Register PWA service worker safely after initial mount
window.addEventListener('load', () => {
  void registerTallySW();
});
