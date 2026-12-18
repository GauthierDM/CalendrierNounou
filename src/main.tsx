import '@fontsource-variable/inter';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';
import { captureInstallPrompt } from './ui/install/installPrompt';
import { createUseCases } from './ui/composition';
import { UseCasesProvider } from './ui/UseCasesContext';
import './ui/styles.css';

registerSW({ immediate: true });
captureInstallPrompt();

const root = document.getElementById('root');
if (root === null) throw new Error('#root introuvable');

createRoot(root).render(
  <StrictMode>
    <UseCasesProvider value={createUseCases()}>
      <App />
    </UseCasesProvider>
  </StrictMode>,
);
