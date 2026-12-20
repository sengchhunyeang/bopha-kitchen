import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AdminPanel } from './components/AdminPanel.tsx';
import { loadSiteData } from './data/siteData.ts';
import { setNoIndexMeta } from './utils/seo.ts';
import './index.css';

const isAdmin = window.location.pathname.replace(/\/+$/, '') === '/admin';

if (isAdmin) {
  setNoIndexMeta();
}

loadSiteData().finally(() => {
  createRoot(document.getElementById('root')!).render(isAdmin ? <AdminPanel /> : <App />);
});
