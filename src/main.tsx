import '@fontsource/mitr/thai-400.css';
import '@fontsource/mitr/latin-400.css';
import '@fontsource/mitr/thai-500.css';
import '@fontsource/mitr/latin-500.css';
import '@fontsource/mitr/thai-600.css';
import '@fontsource/mitr/latin-600.css';
import '@fontsource/ibm-plex-sans-thai-looped/thai-400.css';
import '@fontsource/ibm-plex-sans-thai-looped/latin-400.css';
import '@fontsource/ibm-plex-sans-thai-looped/thai-600.css';
import '@fontsource/ibm-plex-sans-thai-looped/latin-600.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { StoreProvider } from './data/store';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </React.StrictMode>,
);
