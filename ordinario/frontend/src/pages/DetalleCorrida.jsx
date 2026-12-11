import { useState } from 'react';
import { Link, useParams } from 'react-router';
import * as api from '../api/rutamaya.js';
import { ResumenCascada } from '../components/ResumenCascada.jsx';
import { Campo, Carga, Estado, Seccion, Vacio } from '../components/ui.jsx';
import { useAccion } from '../hooks/useAccion.js';
import { useCarga } from '../hooks/useCarga.js';
import { dinero, fechaHora, hora, nombreEscala } from '../utils/formato.js';

// Pantalla 2 · Detalle de corrida: itinerario y asignación de unidad, conductores (E3) y andenes (E4)

export default function DetalleCorrida() {
  const id = Number(useParams().id);
  const { datos: corrida, cargando, error, recargar } = useCarga(() => api.corrida(id), [id]);
  const { datos: cat } = useCarga(async () => {
    const [autobuses, conductores, andenes] = await Promise.all([api.autobuses(), api.conductores(), api.andenes()]);
    return { autobuses, conductores, andenes };
  });
  const [cascada, setCascada] = useState(null);
  const { ejecutar } = useAccion();

  const cancelar = async () => {
    if (!window.confirm(`¿Cancelar la corrida ${id}? Se cancelarán sus boletos y se liberarán sus recursos.`)) return;
    const resultado = await ejecutar(() => api.cancelarCorrida(id), `Corrida ${id} cancelada`);
    if (resultado) {
      setCascada(resultado);
      recargar();
    }
  };

  return (
    <Carga cargando={cargando && !corrida} error={error}>
      {corrida && (
        <>
          <div className="titulo-pagina">
            <div>
              <Link to="/corridas" className="tenue">← Corridas</Link>
              <h1>Corrida {corrida.id_corrida} · {corrida.ruta} <Estado valor={corrida.estado} /></h1>
              <p className="tenue">
                {corrida.nombre_ruta} · {corrida.tipo_servicio.replace('_', ' ')} · {corrida.distribucion} ·
                sale {fechaHora(corrida.fecha_hora_salida_prog)} · llega {fechaHora(corrida.fecha_hora_llegada_prog)}
              </p>
            </div>
            <div className="acciones">
              <Link className="boton secundario" to={`/venta?corrida=${id}`}>Vender boletos</Link>
              <button className="boton peligro" onClick={cancelar}>Cancelar corrida (E2)</button>
            </div>
          </div>

          {cascada && <ResumenCascada resultado={cascada} onCerrar={() => setCascada(null)} />}

          <div className="rejilla">
            <Itinerario escalas={corrida.escalas} />
            <Unidad corrida={corrida} autobuses={cat?.autobuses} alCambiar={recargar} />
            <Conductores corrida={corrida} conductores={cat?.conductores} alCambiar={recargar} />
            <Andenes corrida={corrida} andenes={cat?.andenes} alCambiar={recargar} />
          </div>

          <Boletos corrida={corrida} />
        </>
      )}
    </Carga>
  );
}

function Itinerario({ escalas }) {
  return (
    <Seccion titulo="Itinerario">
      <table className="tabla compacta">
        <thead><tr><th>#</th><th>Terminal</th><th>Llega</th><th>Sale</th></tr></thead>
        <tbody>
          {escalas.map((e) => (
            <tr key={e.orden}>
              <td>{e.orden}</td>
              <td><strong>{e.clave_terminal}</strong> <span className="tenue">{e.terminal.replace('Terminal de Autobuses ', '')}</span></td>
              <td>{hora(e.llegada_prog)}</td>
              <td>{hora(e.salida_prog)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Seccion>
  );
}

/** Asignar o reemplazar autobús (T7) */
function Unidad({ corrida, autobuses, alCambiar }) {
  const { ejecutar, enCurso } = useAccion();
  const activa = corrida.unidades.find((u) => u.estado_asignacion === 'ASIGNADA');
  const [form, setForm] = useState({ id_autobus: '', motivo: '' });
  const compatibles = autobuses?.filter((a) => a.id_distribucion === corrida.id_distribucion) ?? [];

  const enviar = async (e) => {
    e.preventDefault();
    const ok = await ejecutar(() => api.asignarUnidad(corrida.id_corrida, {
      id_autobus: Number(form.id_autobus),
      motivo: form.motivo || null,
      reemplazar: Boolean(activa),
    }), (r) => `Autobús ${r.num_economico} asignado${r.reemplazo_de ? ` en lugar del ${r.reemplazo_de}` : ''}`);
    if (ok) {
      setForm({ id_autobus: '', motivo: '' });
      alCambiar();
    }
  };

  return (
    <Seccion titulo="Autobús">
      {corrida.unidades.length === 0 ? <Vacio>Sin autobús asignado.</Vacio> : (
        <ul className="lista">
          {corrida.unidades.map((u) => (
            <li key={u.id_asignacion_unidad}>
              <strong>{u.num_economico}</strong> <span className="tenue">{u.placas} · licencia {u.licencia_requerida}</span>
              <Estado valor={u.estado_asignacion} />
              {u.motivo && <span className="tenue"> · {u.motivo}</span>}
            </li>
          ))}
        </ul>
      )}
      <form className="formulario" onSubmit={enviar}>
        <Campo etiqueta={activa ? 'Reemplazar por' : 'Asignar autobús'} ayuda={`Autobuses con distribución ${corrida.distribucion}`}>
          <select required value={form.id_autobus} onChange={(e) => setForm({ ...form, id_autobus: e.target.value })}>
            <option value="">Elegir…</option>
            {compatibles.map((a) => (
              <option key={a.id_autobus} value={a.id_autobus}>
                {a.num_economico} · {a.marca} {a.modelo} · licencia {a.licencia_requerida} · {a.estado_mantenimiento.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </Campo>
        {activa && (
          <Campo etiqueta="Motivo del reemplazo">
            <input value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} placeholder="Falla mecánica" />
          </Campo>
        )}
        <button className="boton" disabled={enCurso}>{activa ? 'Reemplazar autobús' : 'Asignar autobús'}</button>
      </form>
    </Seccion>
  );
}

/** E3 · Asignar conductor (T3) */
function Conductores({ corrida, conductores, alCambiar }) {
  const { ejecutar, enCurso } = useAccion();
  const [form, setForm] = useState({ id_conductor: '', rol: 'TITULAR' });

  const enviar = async (e) => {
    e.preventDefault();
    const ok = await ejecutar(() => api.asignarConductor(corrida.id_corrida, {
      id_conductor: Number(form.id_conductor),
      rol: form.rol,
    }), (r) => `${r.conductor} asignado como ${r.rol.toLowerCase()}`);
    if (ok) {
      setForm({ id_conductor: '', rol: 'TITULAR' });
      alCambiar();
    }
  };

  return (
    <Seccion titulo="Conductores (E3)">
      {corrida.conductores.length === 0 ? <Vacio>Sin conductores asignados.</Vacio> : (
        <ul className="lista">
          {corrida.conductores.map((c) => (
            <li key={c.id_asignacion_conductor}>
              <strong>{c.conductor}</strong> <span className="tenue">{c.rol.toLowerCase()} · licencia {c.tipo_licencia}</span>
              <Estado valor={c.estado_asignacion} />
            </li>
          ))}
        </ul>
      )}
      <form className="formulario" onSubmit={enviar}>
        <Campo etiqueta="Conductor">
          <select required value={form.id_conductor} onChange={(e) => setForm({ ...form, id_conductor: e.target.value })}>
            <option value="">Elegir…</option>
            {conductores?.map((c) => (
              <option key={c.id_conductor} value={c.id_conductor}>
                {c.nombre} {c.apellidos} · {c.tipo_licencia} · vence {c.fecha_vencimiento_licencia}
                {!c.licencia_vigente ? ' (VENCIDA)' : ''}{!c.activo ? ' (BAJA)' : ''}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Rol">
          <select value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value })}>
            <option>TITULAR</option>
            <option>RELEVO</option>
          </select>
        </Campo>
        <button className="boton" disabled={enCurso}>Asignar conductor</button>
      </form>
    </Seccion>
  );
}

/** E4 · Asignar andén a una escala (T4) */
function Andenes({ corrida, andenes, alCambiar }) {
  const { ejecutar, enCurso } = useAccion();
  const [form, setForm] = useState({ orden_escala: '1', tipo_movimiento: 'SALIDA', id_anden: '', minutos: 20 });
  const escala = corrida.escalas.find((e) => e.orden === Number(form.orden_escala));

  // Primero los andenes de la terminal de la escala; los demás también se listan para poder ver el rechazo de T4
  const porTerminal = Object.groupBy?.(andenes ?? [], (a) => a.clave_terminal) ?? {};
  const terminales = Object.keys(porTerminal).sort((a, b) =>
    (b === escala?.clave_terminal) - (a === escala?.clave_terminal));

  const enviar = async (e) => {
    e.preventDefault();
    const ok = await ejecutar(() => api.asignarAnden(corrida.id_corrida, {
      orden_escala: Number(form.orden_escala),
      id_anden: Number(form.id_anden),
      tipo_movimiento: form.tipo_movimiento,
      minutos: Number(form.minutos),
    }), (r) => `Andén ${r.anden} asignado de ${hora(r.hora_inicio_prog)} a ${hora(r.hora_fin_prog)}`);
    if (ok) {
      setForm((f) => ({ ...f, id_anden: '' }));
      alCambiar();
    }
  };

  return (
    <Seccion titulo="Andenes (E4)">
      {corrida.andenes.length === 0 ? <Vacio>Sin andenes asignados.</Vacio> : (
        <ul className="lista">
          {corrida.andenes.map((a) => (
            <li key={a.id_asignacion_anden}>
              <strong>{a.anden}</strong> <span className="tenue">{a.tipo_movimiento.toLowerCase()} · {hora(a.hora_inicio_prog)}–{hora(a.hora_fin_prog)}</span>
              <Estado valor={a.estado_ocupacion} />
            </li>
          ))}
        </ul>
      )}
      <form className="formulario" onSubmit={enviar}>
        <div className="dos-columnas">
          <Campo etiqueta="Escala">
            <select value={form.orden_escala} onChange={(e) => setForm({ ...form, orden_escala: e.target.value, id_anden: '' })}>
              {corrida.escalas.map((e) => <option key={e.orden} value={e.orden}>{nombreEscala(corrida.escalas, e.orden)}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Movimiento">
            <select value={form.tipo_movimiento} onChange={(e) => setForm({ ...form, tipo_movimiento: e.target.value })}>
              <option>SALIDA</option>
              <option>LLEGADA</option>
            </select>
          </Campo>
        </div>
        <Campo etiqueta="Andén" ayuda="Tipo de operación y cupo simultáneo">
          <select required value={form.id_anden} onChange={(e) => setForm({ ...form, id_anden: e.target.value })}>
            <option value="">Elegir…</option>
            {terminales.map((t) => (
              <optgroup key={t} label={t === escala?.clave_terminal ? `${t} (terminal de la escala)` : t}>
                {porTerminal[t].map((a) => (
                  <option key={a.id_anden} value={a.id_anden}>{t}-{a.numero} · {a.tipo_operacion} · cupo {a.cupo_maximo}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Minutos de ocupación">
          <input type="number" min="5" max="120" value={form.minutos} onChange={(e) => setForm({ ...form, minutos: e.target.value })} />
        </Campo>
        <button className="boton" disabled={enCurso}>Asignar andén</button>
      </form>
    </Seccion>
  );
}

function Boletos({ corrida }) {
  return (
    <Seccion titulo={`Boletos (${corrida.boletos.length})`}>
      {corrida.boletos.length === 0 ? <Vacio>Sin boletos vendidos.</Vacio> : (
        <div className="tabla-contenedor">
          <table className="tabla compacta">
            <thead><tr><th>Folio</th><th>Asiento</th><th>Tramo</th><th>Pasajero</th><th>Descuento</th><th>Total</th><th>Equipaje</th><th>Estado</th></tr></thead>
            <tbody>
              {corrida.boletos.map((b) => (
                <tr key={b.id_boleto} className={b.estado === 'CANCELADO' ? 'fila-apagada' : ''}>
                  <td><code>{b.folio}</code></td>
                  <td>{b.asiento}</td>
                  <td>{nombreEscala(corrida.escalas, b.orden_escala_origen)} → {nombreEscala(corrida.escalas, b.orden_escala_destino)}</td>
                  <td>{b.pasajero}</td>
                  <td>{b.descuento}</td>
                  <td>{dinero(b.total)}</td>
                  <td>{b.piezas_equipaje || '—'}</td>
                  <td><Estado valor={b.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Seccion>
  );
}
