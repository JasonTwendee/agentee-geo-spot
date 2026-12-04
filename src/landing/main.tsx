import { createRoot, hydrateRoot } from 'react-dom/client';
import LandingPage from './LandingPage';
import '../index.css';
import './landing.css';

const container = document.getElementById('landing-root')!;
const app = <LandingPage />;

// Production builds prerender the landing page for crawlers and first paint.
// Development keeps the plain client-rendered root.
if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
