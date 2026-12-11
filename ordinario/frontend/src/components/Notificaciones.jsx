import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { TRIGGERS } from '../utils/formato.js';

// Avisos flotantes. Los de éxito desaparecen solos; los de error se quedan hasta
// cerrarlos, para poder leer (y capturar) qué trigger bloqueó la operación.

const Contexto = createContext(null);

export function ProveedorNotificaciones({ children }) {
  const [avisos, setAvisos] = useState([]);
  const siguienteId = useRef(1);

  const cerrar = useCallback((id) => setAvisos((lista) => lista.filter((a) => a.id !== id)), []);

  const agregar = useCallback((aviso) => {
    const id = siguienteId.current++;
    setAvisos((lista) => [{ id, ...aviso }, ...lista].slice(0, 5));
    if (aviso.tipo === 'exito') setTimeout(() => cerrar(id), 5000);
  }, [cerrar]);

  const notificar = useMemo(() => ({
    exito: (mensaje) => agregar({ tipo: 'exito', mensaje }),
    error: (error) => agregar({ tipo: 'error', error }),
  }), [agregar]);

  return (
    <Contexto.Provider value={notificar}>
      {children}
      <div className="avisos" aria-live="polite">
        {avisos.map((a) => (
          <Aviso key={a.id} aviso={a} onCerrar={() => cerrar(a.id)} />
        ))}
      </div>
    </Contexto.Provider>
  );
}

export const useNotificar = () => useContext(Contexto);

function Aviso({ aviso, onCerrar }) {
  if (aviso.tipo === 'exito') {
    return (
      <div className="aviso aviso-exito" role="status">
        <span>✓ {aviso.mensaje}</span>
        <button className="aviso-cerrar" onClick={onCerrar} aria-label="Cerrar">×</button>
      </div>
    );
  }
  return (
    <div className={`aviso ${aviso.error.trigger ? 'aviso-trigger' : 'aviso-error'}`} role="alert">
      <div className="aviso-cuerpo">
        <DetalleError error={aviso.error} />
      </div>
      <button className="aviso-cerrar" onClick={onCerrar} aria-label="Cerrar">×</button>
    </div>
  );
}

/** Contenido de un error de la API; también se usa dentro de las páginas */
export function DetalleError({ error }) {
  return (
    <>
      {error.trigger ? (
        <div className="aviso-titulo">
          ⛔ Bloqueado por <strong>{TRIGGERS[error.trigger] ?? error.trigger}</strong>
          <code>{error.trigger}</code>
        </div>
      ) : (
        <div className="aviso-titulo">
          ⚠ {error.status ? `${error.status} · ` : ''}{error.code ?? 'ERROR'}
        </div>
      )}
      <div>{error.message}</div>
      {error.detalles?.length > 0 && (
        <ul className="aviso-detalles">
          {error.detalles.map((d) => (
            <li key={d.campo}><code>{d.campo}</code> {d.mensaje}</li>
          ))}
        </ul>
      )}
      {error.restriccion && <div className="tenue">Restricción: <code>{error.restriccion}</code></div>}
    </>
  );
}
