import { DetalleError } from './Notificaciones.jsx';

// Piezas de interfaz reutilizables

export function Seccion({ titulo, acciones, children, className = '' }) {
  return (
    <section className={`seccion ${className}`}>
      {(titulo || acciones) && (
        <header className="seccion-encabezado">
          {titulo && <h2>{titulo}</h2>}
          {acciones && <div className="seccion-acciones">{acciones}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Campo({ etiqueta, ayuda, children }) {
  return (
    <label className="campo">
      <span className="campo-etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span className="campo-ayuda">{ayuda}</span>}
    </label>
  );
}

const COLOR_ESTADO = {
  PROGRAMADA: 'azul', EN_RUTA: 'morado', FINALIZADA: 'gris', CANCELADA: 'rojo',
  EMITIDO: 'azul', CONFIRMADO: 'verde', USADO: 'gris', CANCELADO: 'rojo',
  ASIGNADA: 'verde', LIBERADO: 'gris', REEMPLAZADA: 'ambar',
  OCUPADA: 'morado', LIBERADA: 'gris',
  DOCUMENTADO: 'azul', EN_TRANSITO: 'morado', DESCARGADO: 'ambar', ENTREGADO: 'verde',
  DEVOLUCION_PENDIENTE: 'rojo', DEVUELTO: 'gris',
  OPERATIVO: 'verde', EN_MANTENIMIENTO: 'ambar', FUERA_DE_SERVICIO: 'rojo',
};

export function Estado({ valor }) {
  if (!valor) return null;
  return <span className={`etiqueta etiqueta-${COLOR_ESTADO[valor] ?? 'gris'}`}>{valor.replaceAll('_', ' ')}</span>;
}

/** Error de carga, "Cargando…" o el contenido. Pasa cargando={cargando && !datos} para no parpadear al recargar. */
export function Carga({ cargando, error, children }) {
  if (error) {
    return <div className="error-carga"><DetalleError error={error} /></div>;
  }
  if (cargando) return <p className="tenue">Cargando…</p>;
  return children;
}

export function Vacio({ children }) {
  return <p className="vacio">{children}</p>;
}
