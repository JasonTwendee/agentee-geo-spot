import { createRoot } from 'react-dom/client';
import LandingPage from './LandingPage';
import '../index.css';
import './landing.css';

createRoot(document.getElementById('landing-root')!).render(<LandingPage />);
