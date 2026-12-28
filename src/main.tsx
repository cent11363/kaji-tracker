import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DemoStore } from './demoStore';
import { firebaseConfig } from './firebaseConfig';
import './styles.css';

const store = firebaseConfig
  ? new (await import('./cloudStore')).CloudStore(firebaseConfig)
  : new DemoStore();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App store={store} />
  </StrictMode>,
);
