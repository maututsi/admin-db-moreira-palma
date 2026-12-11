// Formatos de presentación. La API manda fechas como texto local ("2026-12-12T07:00:00"),
// así que se cortan en lugar de convertirlas a Date (que les aplicaría la zona del navegador).

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-12-12T07:00:00" → "12 dic 2026, 07:00" */
export function fechaHora(texto) {
  if (!texto) return '—';
  const [fecha, hora = ''] = texto.split('T');
  const [a, m, d] = fecha.split('-');
  return `${Number(d)} ${MESES[Number(m) - 1]} ${a}${hora ? `, ${hora.slice(0, 5)}` : ''}`;
}

/** "2026-12-12T07:00:00" → "07:00" */
export const hora = (texto) => (texto ? texto.split('T')[1]?.slice(0, 5) ?? '—' : '—');

export const dinero = (n) =>
  n === null || n === undefined ? '—' : n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });

export const peso = (kg) => `${kg.toLocaleString('es-MX')} kg`;

/** Fecha local de hoy como AAAA-MM-DD, para filtros */
export const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Merida' }).format(new Date());

/** Nombre legible de cada trigger, para mostrar quién bloqueó una operación */
export const TRIGGERS = {
  trg_after_cancelar_corrida: 'T1 · Cancelación en cascada',
  trg_before_boleto_traslape: 'T2 · Asiento por tramo',
  trg_before_asignar_conductor: 'T3 · Asignación de conductor',
  trg_before_asignar_anden: 'T4 · Cupo de andén',
  trg_after_update_equipaje: 'T5 · Entrega de equipaje',
  trg_after_auditar_boleto: 'T6 · Historial de boleto',
  trg_before_asignar_unidad: 'T7 · Asignación de unidad',
};

/** Escala como "2 · VLD" a partir de la lista de escalas de una corrida */
export const nombreEscala = (escalas, orden) => {
  const e = escalas?.find((x) => x.orden === orden);
  return e ? `${orden} · ${e.clave_terminal}` : String(orden);
};
