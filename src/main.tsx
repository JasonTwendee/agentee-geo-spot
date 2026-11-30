import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ToastProvider } from './components/Toast.tsx';
import './index.css';

// When the OIDC session expires, send the user back through Keycloak instead
// of leaving the SPA with a wall of 401 errors.
const nativeFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const response = await nativeFetch(input, init);
  if (
    response.status === 401 &&
    !window.location.pathname.startsWith('/auth') &&
    !window.location.pathname.startsWith('/api')
  ) {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    window.location.href = `/auth/login?return_to=${encodeURIComponent(returnTo)}`;
  }
  return response;
};

createRoot(document.getElementById('root')!).render(
  <ToastProvider>
    <App />
  </ToastProvider>
);
