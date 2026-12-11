import { NavLink, Navigate, Route, Routes } from 'react-router';
import * as api from './api/rutamaya.js';
import { IconoAutobus, IconoBoleto, IconoMaleta } from './components/Iconos.jsx';
import { useCarga } from './hooks/useCarga.js';
import Corridas from './pages/Corridas.jsx';
import DetalleCorrida from './pages/DetalleCorrida.jsx';
import Equipaje from './pages/Equipaje.jsx';
import Venta from './pages/Venta.jsx';

export default function App() {
  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <img src="/favicon.svg" alt="" width="34" height="34" />
          <div>
            <strong>RutaMaya</strong>
            <small>Terminal de Autobuses</small>
          </div>
        </div>

        <nav className="menu">
          <span className="menu-titulo">Operación</span>
          <NavLink to="/corridas"><IconoAutobus /> Corridas</NavLink>
          <NavLink to="/venta"><IconoBoleto /> Venta de boletos</NavLink>
          <NavLink to="/equipaje"><IconoMaleta /> Equipaje</NavLink>
        </nav>

        <EstadoApi />
      </aside>

      <main className="contenido">
        <Routes>
          <Route path="/" element={<Navigate to="/corridas" replace />} />
          <Route path="/corridas" element={<Corridas />} />
          <Route path="/corridas/:id" element={<DetalleCorrida />} />
          <Route path="/venta" element={<Venta />} />
          <Route path="/equipaje" element={<Equipaje />} />
          <Route path="*" element={<p>Página no encontrada.</p>} />
        </Routes>
      </main>
    </div>
  );
}

/** Indicador de conexión con la API y la BD (GET /api/health) */
function EstadoApi() {
  const { datos, error } = useCarga(api.salud);
  const conectado = datos?.db === 'ok' && !error;
  return (
    <div className={`estado-api ${conectado ? 'ok' : 'falla'}`} title={error?.message ?? datos?.hora_bd}>
      <span className="punto" />
      <div>
        <strong>{conectado ? 'Sistema en línea' : error ? 'Sin conexión' : 'Conectando…'}</strong>
        <small>{conectado ? 'API y base de datos' : error ? 'Revisa que la API esté levantada' : 'GET /api/health'}</small>
      </div>
    </div>
  );
}
