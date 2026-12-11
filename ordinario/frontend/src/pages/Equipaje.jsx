import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import * as api from '../api/rutamaya.js';
import { ApiError } from '../api/cliente.js';
import { HistorialEquipaje } from '../components/Historiales.jsx';
import { Campo, Carga, Estado, Seccion, Vacio } from '../components/ui.jsx';
import { useAccion } from '../hooks/useAccion.js';
import { useCarga } from '../hooks/useCarga.js';
import { fechaHora, peso } from '../utils/formato.js';

// Pantalla 4 · Equipaje: documentar (E7), cambiar estado y validar talón para entregar (E8), historial

const noEncontrado = (mensaje) => new ApiError({ status: 404, code: 'NO_ENCONTRADO', message: mensaje });

export default function Equipaje() {
  const [params, setParams] = useSearchParams();
  const folio = params.get('folio') ?? '';
  const talon = params.get('talon') ?? '';
  const [busqueda, setBusqueda] = useState({ folio, talon });
  const [idPieza, setIdPieza] = useState(null);

  // Boleto buscado por folio, o el boleto de la pieza buscada por talón
  const { datos: boleto, cargando, error, recargar } = useCarga(async () => {
    if (folio) {
      const [encontrado] = await api.buscarBoletos({ folio });
      if (!encontrado) throw noEncontrado(`No existe el boleto ${folio}.`);
      return api.boleto(encontrado.id_boleto);
    }
    if (talon) {
      const [pieza] = await api.buscarEquipaje({ codigo_talon: talon });
      if (!pieza) throw noEncontrado(`No existe el talón ${talon}.`);
      return { ...(await api.boleto(pieza.id_boleto)), piezaBuscada: pieza.id_equipaje };
    }
    return null;
  }, [folio, talon]);

  // Al buscar por talón se abre esa pieza (solo cuando cambia la búsqueda, no al recargar)
  const piezaBuscada = boleto?.piezaBuscada;
  useEffect(() => {
    if (piezaBuscada) setIdPieza(piezaBuscada);
  }, [piezaBuscada]);

  const buscar = (campo) => (e) => {
    e.preventDefault();
    const valor = busqueda[campo].trim().toUpperCase();
    setIdPieza(null);
    setParams(valor ? { [campo]: valor } : {});
  };

  return (
    <>
      <h1>Equipaje</h1>
      <p className="subtitulo">Documenta piezas en bodega, sigue su recorrido y entrégalas validando el talón.</p>

      <Seccion titulo="Buscar">
        <div className="busquedas">
          <form className="formulario en-linea" onSubmit={buscar('folio')}>
            <Campo etiqueta="Folio del boleto">
              <input value={busqueda.folio} onChange={(e) => setBusqueda({ ...busqueda, folio: e.target.value })} placeholder="RM-DEMO-0003" />
            </Campo>
            <button className="boton secundario">Buscar boleto</button>
          </form>
          <form className="formulario en-linea" onSubmit={buscar('talon')}>
            <Campo etiqueta="Código de talón">
              <input value={busqueda.talon} onChange={(e) => setBusqueda({ ...busqueda, talon: e.target.value })} placeholder="TL-DEMO-0001" />
            </Campo>
            <button className="boton secundario">Buscar pieza</button>
          </form>
        </div>
      </Seccion>

      {!folio && !talon && <Vacio>Busca un boleto por folio o una pieza por su talón.</Vacio>}

      {(folio || talon) && (
        <Carga cargando={cargando && !boleto} error={error}>
          {boleto && (
            <div className="rejilla">
              <Seccion titulo={`Boleto ${boleto.folio}`}>
                <p>
                  <strong>{boleto.pasajero}</strong> · {boleto.ruta} {boleto.origen} → {boleto.destino}<br />
                  Sale {fechaHora(boleto.fecha_hora_salida_prog)} · asiento {boleto.asiento} · <Estado valor={boleto.estado} />
                </p>
                <Piezas piezas={boleto.equipaje} seleccionada={idPieza} onSeleccionar={setIdPieza} />
                <Documentar boleto={boleto} onDocumentada={(p) => { setIdPieza(p.id_equipaje); recargar(); }} />
              </Seccion>

              {idPieza ? <Pieza key={idPieza} id={idPieza} onCambio={recargar} /> : (
                <Seccion titulo="Pieza"><Vacio>Selecciona una pieza para cambiar su estado.</Vacio></Seccion>
              )}
            </div>
          )}
        </Carga>
      )}
    </>
  );
}

function Piezas({ piezas, seleccionada, onSeleccionar }) {
  if (!piezas.length) return <Vacio>Este boleto no tiene equipaje documentado.</Vacio>;
  return (
    <table className="tabla compacta">
      <thead><tr><th>Talón</th><th>Descripción</th><th>Peso</th><th>Estado</th><th /></tr></thead>
      <tbody>
        {piezas.map((p) => (
          <tr key={p.id_equipaje} className={p.id_equipaje === seleccionada ? 'fila-activa' : ''}>
            <td><code>{p.codigo_talon}</code></td>
            <td>{p.descripcion}</td>
            <td className="nowrap">{peso(p.peso_kg)}</td>
            <td><Estado valor={p.estado} /></td>
            <td><button className="boton chico secundario" onClick={() => onSeleccionar(p.id_equipaje)}>Ver</button></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** E7 · Documentar equipaje */
function Documentar({ boleto, onDocumentada }) {
  const { ejecutar, enCurso } = useAccion();
  const [form, setForm] = useState({ descripcion: '', peso_kg: '' });

  const enviar = async (e) => {
    e.preventDefault();
    const pieza = await ejecutar(() => api.documentarEquipaje(boleto.id_boleto, {
      descripcion: form.descripcion,
      peso_kg: Number(form.peso_kg),
    }), (p) => `Pieza documentada con talón ${p.codigo_talon}`);
    if (pieza) {
      setForm({ descripcion: '', peso_kg: '' });
      onDocumentada(pieza);
    }
  };

  return (
    <form className="formulario" onSubmit={enviar}>
      <h3>Documentar pieza (E7)</h3>
      <div className="dos-columnas">
        <Campo etiqueta="Descripción">
          <input required minLength={3} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} placeholder="Maleta negra" />
        </Campo>
        <Campo etiqueta="Peso (kg)" ayuda="Máximo 50 kg">
          <input type="number" step="0.1" min="0.1" required value={form.peso_kg} onChange={(e) => setForm({ ...form, peso_kg: e.target.value })} />
        </Campo>
      </div>
      <button className="boton" disabled={enCurso}>Documentar</button>
    </form>
  );
}

/** E8 · Cambiar estado de una pieza; para ENTREGADO se presenta el talón */
function Pieza({ id, onCambio }) {
  const { datos: pieza, cargando, error, recargar } = useCarga(async () => {
    const [detalle, historial] = await Promise.all([api.equipaje(id), api.historialEquipaje(id)]);
    return { ...detalle, historial };
  }, [id]);
  const { ejecutar, enCurso } = useAccion();
  const [form, setForm] = useState({ estado: '', codigo_talon: '', observacion_estado: '' });

  const enviar = async (e) => {
    e.preventDefault();
    const datos = { estado: form.estado, observacion_estado: form.observacion_estado || null };
    if (form.codigo_talon.trim()) datos.codigo_talon = form.codigo_talon.trim().toUpperCase();
    const r = await ejecutar(() => api.cambiarEstadoEquipaje(id, datos), (p) => `Pieza ${p.codigo_talon}: ${p.estado.replaceAll('_', ' ')}`);
    if (r) {
      setForm({ estado: '', codigo_talon: '', observacion_estado: '' });
      recargar();
      onCambio();
    }
  };

  return (
    <Seccion titulo="Pieza">
      <Carga cargando={cargando && !pieza} error={error}>
        {pieza && (
          <>
            <p>
              <code>{pieza.codigo_talon}</code> · {pieza.descripcion} · {peso(pieza.peso_kg)} · <Estado valor={pieza.estado} /><br />
              <span className="tenue">
                Talón {pieza.validado_por_talon ? 'validado' : 'sin validar'}
                {pieza.fecha_entrega && ` · entregada ${fechaHora(pieza.fecha_entrega)}`}
              </span>
            </p>

            {pieza.estados_siguientes.length === 0 ? <Vacio>{pieza.estado.replaceAll('_', ' ')} es un estado final.</Vacio> : (
              <form className="formulario" onSubmit={enviar}>
                <h3>Cambiar estado (E8)</h3>
                <Campo etiqueta="Nuevo estado">
                  <select required value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })}>
                    <option value="">Elegir…</option>
                    {pieza.estados_siguientes.map((s) => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}
                  </select>
                </Campo>
                {form.estado === 'ENTREGADO' && (
                  <Campo etiqueta="Talón presentado por el pasajero" ayuda="Si lo dejas vacío, T5 rechazará la entrega.">
                    <input value={form.codigo_talon} onChange={(e) => setForm({ ...form, codigo_talon: e.target.value })} placeholder={pieza.codigo_talon} />
                  </Campo>
                )}
                <Campo etiqueta="Observación (queda en el historial)">
                  <input value={form.observacion_estado} onChange={(e) => setForm({ ...form, observacion_estado: e.target.value })} />
                </Campo>
                <button className="boton" disabled={enCurso}>Cambiar estado</button>
              </form>
            )}

            <h3>Historial (T5)</h3>
            <HistorialEquipaje registros={pieza.historial} />
          </>
        )}
      </Carga>
    </Seccion>
  );
}
