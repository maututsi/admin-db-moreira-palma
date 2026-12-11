import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.jsx';
import { ProveedorNotificaciones } from './components/Notificaciones.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ProveedorNotificaciones>
        <App />
      </ProveedorNotificaciones>
    </BrowserRouter>
  </StrictMode>,
);
