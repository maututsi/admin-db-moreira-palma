import { fechaHora } from '../utils/formato.js';
import { Estado, Vacio } from './ui.jsx';

/** Historial de un boleto (lo llena trg_after_auditar_boleto) */
export function HistorialBoleto({ registros }) {
  if (!registros?.length) return <Vacio>Sin registros.</Vacio>;

  const cambio = (h) => {
    switch (h.tipo_cambio) {
      case 'EMISION': return `Asiento ${h.asiento_nuevo}, tramo ${h.origen_nuevo}→${h.destino_nuevo}`;
      case 'CAMBIO_ASIENTO': return `Asiento ${h.asiento_ant} → ${h.asiento_nuevo}`;
      case 'CAMBIO_TRAMO': return `Tramo ${h.origen_ant}→${h.destino_ant} → ${h.origen_nuevo}→${h.destino_nuevo}`;
      case 'CAMBIO_HORARIO': return `Corrida ${h.id_corrida_ant} → ${h.id_corrida_nuevo}`;
      default: return `${h.estado_ant ?? '—'} → ${h.estado_nuevo}`;
    }
  };

  return (
    <table className="tabla compacta">
      <thead><tr><th>Fecha</th><th>Tipo</th><th>Cambio</th><th>Observación</th></tr></thead>
      <tbody>
        {registros.map((h) => (
          <tr key={h.id_historial}>
            <td className="nowrap">{fechaHora(h.fecha_cambio)}</td>
            <td><code>{h.tipo_cambio}</code></td>
            <td>{cambio(h)}</td>
            <td className="tenue">{h.observacion}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Historial de una pieza de equipaje (lo llena trg_after_update_equipaje) */
export function HistorialEquipaje({ registros }) {
  if (!registros?.length) return <Vacio>Sin registros.</Vacio>;
  return (
    <table className="tabla compacta">
      <thead><tr><th>Fecha</th><th>De</th><th>A</th><th>Observación</th></tr></thead>
      <tbody>
        {registros.map((h) => (
          <tr key={h.id_historial}>
            <td className="nowrap">{fechaHora(h.fecha_cambio)}</td>
            <td>{h.estado_anterior ? <Estado valor={h.estado_anterior} /> : <span className="tenue">—</span>}</td>
            <td><Estado valor={h.estado_nuevo} /></td>
            <td className="tenue">{h.observacion}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
