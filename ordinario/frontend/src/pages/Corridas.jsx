import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import * as api from '../api/rutamaya.js';
import { IconoAlerta, IconoAutobus, IconoBoleto, IconoCalendario } from '../components/Iconos.jsx';
import { ResumenCascada } from '../components/ResumenCascada.jsx';
import { Campo, Carga, Estado, Seccion, Vacio } from '../components/ui.jsx';
import { useAccion } from '../hooks/useAccion.js';
import { useCarga } from '../hooks/useCarga.js';
import { fechaHora, hoy } from '../utils/formato.js';

// Pantalla 1 · Corridas: listado, crear (E1) y cancelar (E2) con el resumen de la cascada

export default function Corridas() {
  const [filtros, setFiltros] = useState({ estado: '', desde: hoy(), hasta: '' });
  const [cascada, setCascada] = useState(null);
  const { datos: corridas, cargando, error, recargar } = useCarga(
    () => api.listarCorridas(filtros), [filtros.estado, filtros.desde, filtros.hasta]);
  const { ejecutar } = useAccion();

  const cancelar = async (c) => {
    if (!window.confirm(`¿Cancelar la corrida ${c.id_corrida} (${c.ruta}, ${fechaHora(c.fecha_hora_salida_prog)})?\n\nSe cancelarán sus boletos y se liberarán autobús, conductores y andenes.`)) return;
    const resultado = await ejecutar(() => api.cancelarCorrida(c.id_corrida), `Corrida ${c.id_corrida} cancelada`);
    if (resultado) {
      setCascada(resultado);
      recargar();
    }
  };

  const filtro = (campo) => (e) => setFiltros((f) => ({ ...f, [campo]: e.target.value }));

  return (
    <>
      <h1>Corridas</h1>
      <p className="subtitulo">Programa viajes, revisa su ocupación y cancela corridas con todos sus recursos.</p>

      {corridas && <Resumen corridas={corridas} />}

      {cascada && <ResumenCascada resultado={cascada} onCerrar={() => setCascada(null)} />}

      <NuevaCorrida />

      <Seccion
        titulo="Programación"
        acciones={
          <div className="filtros">
            <Campo etiqueta="Estado">
              <select value={filtros.estado} onChange={filtro('estado')}>
                <option value="">Todos</option>
                {['PROGRAMADA', 'EN_RUTA', 'FINALIZADA', 'CANCELADA'].map((e) => <option key={e}>{e}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Desde"><input type="date" value={filtros.desde} onChange={filtro('desde')} /></Campo>
            <Campo etiqueta="Hasta"><input type="date" value={filtros.hasta} onChange={filtro('hasta')} /></Campo>
          </div>
        }
      >
        <Carga cargando={cargando && !corridas} error={error}>
          {corridas?.length === 0 ? <Vacio>No hay corridas con esos filtros.</Vacio> : (
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>#</th><th>Ruta</th><th>Servicio</th><th>Salida</th><th>Llegada</th>
                    <th>Autobús</th><th>Conductores</th><th>Boletos</th><th>Estado</th><th />
                  </tr>
                </thead>
                <tbody>
                  {corridas?.map((c) => (
                    <tr key={c.id_corrida} className={c.estado === 'CANCELADA' ? 'fila-apagada' : ''}>
                      <td>{c.id_corrida}</td>
                      <td className="nowrap"><strong>{c.ruta}</strong></td>
                      <td>{c.tipo_servicio.replace('_', ' ')}</td>
                      <td className="nowrap">{fechaHora(c.fecha_hora_salida_prog)}</td>
                      <td className="nowrap">{fechaHora(c.fecha_hora_llegada_prog)}</td>
                      <td>{c.autobus ?? <span className="tenue">—</span>}</td>
                      <td>{c.conductores.length ? c.conductores.map((x) => x.conductor.split(' ')[0]).join(', ') : <span className="tenue">—</span>}</td>
                      <td>{c.boletos_vendidos}/{c.total_asientos}</td>
                      <td><Estado valor={c.estado} /></td>
                      <td className="acciones">
                        <Link className="boton chico secundario" to={`/corridas/${c.id_corrida}`}>Detalle</Link>
                        <Link className="boton chico secundario" to={`/venta?corrida=${c.id_corrida}`}>Vender</Link>
                        <button className="boton chico peligro" onClick={() => cancelar(c)}>Cancelar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Carga>
      </Seccion>
    </>
  );
}

/** Tarjetas con los totales de las corridas filtradas */
function Resumen({ corridas }) {
  const programadas = corridas.filter((c) => c.estado === 'PROGRAMADA');
  const canceladas = corridas.filter((c) => c.estado === 'CANCELADA').length;
  const vendidos = corridas.reduce((s, c) => s + (c.estado === 'CANCELADA' ? 0 : c.boletos_vendidos), 0);
  const asientos = programadas.reduce((s, c) => s + c.total_asientos, 0);
  const ocupacion = asientos ? Math.round((programadas.reduce((s, c) => s + c.boletos_vendidos, 0) / asientos) * 100) : 0;

  const tarjetas = [
    ['indigo', <IconoCalendario />, corridas.length, 'Corridas en el periodo'],
    ['verde', <IconoAutobus />, programadas.length, 'Programadas'],
    ['coral', <IconoBoleto />, vendidos, `Boletos vendidos · ${ocupacion}% de ocupación`],
    ['rojo', <IconoAlerta />, canceladas, 'Canceladas'],
  ];
  return (
    <div className="resumen">
      {tarjetas.map(([color, icono, valor, etiqueta]) => (
        <div className="kpi" key={etiqueta}>
          <div className={`kpi-icono ${color}`}>{icono}</div>
          <div>
            <div className="kpi-valor">{valor}</div>
            <div className="kpi-etiqueta">{etiqueta}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** E1 · Crear corrida */
function NuevaCorrida() {
  const navigate = useNavigate();
  const { ejecutar, enCurso } = useAccion();
  const { datos: cat } = useCarga(async () => {
    const [rutas, servicios, distribuciones] = await Promise.all([api.rutas(), api.tiposServicio(), api.distribuciones()]);
    return { rutas, servicios, distribuciones };
  });
  const [form, setForm] = useState({ id_ruta: '', id_tipo_servicio: '', id_distribucion: '', fecha_hora_salida: '' });
  const campo = (nombre) => (e) => setForm((f) => ({ ...f, [nombre]: e.target.value }));

  const enviar = async (e) => {
    e.preventDefault();
    const corrida = await ejecutar(() => api.crearCorrida({
      id_ruta: Number(form.id_ruta),
      id_tipo_servicio: Number(form.id_tipo_servicio),
      id_distribucion: Number(form.id_distribucion),
      fecha_hora_salida: form.fecha_hora_salida,
    }), (c) => `Corrida ${c.id_corrida} creada con ${c.escalas.length} escalas`);
    if (corrida) navigate(`/corridas/${corrida.id_corrida}`);
  };

  return (
    <Seccion titulo="Nueva corrida (E1)">
      <form className="formulario en-linea" onSubmit={enviar}>
        <Campo etiqueta="Ruta">
          <select required value={form.id_ruta} onChange={campo('id_ruta')}>
            <option value="">Elegir…</option>
            {cat?.rutas.map((r) => <option key={r.id_ruta} value={r.id_ruta}>{r.clave} · {r.escalas.map((e) => e.clave_terminal).join(' → ')}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Servicio">
          <select required value={form.id_tipo_servicio} onChange={campo('id_tipo_servicio')}>
            <option value="">Elegir…</option>
            {cat?.servicios.map((s) => <option key={s.id_tipo_servicio} value={s.id_tipo_servicio}>{s.nombre.replace('_', ' ')}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Distribución">
          <select required value={form.id_distribucion} onChange={campo('id_distribucion')}>
            <option value="">Elegir…</option>
            {cat?.distribuciones.map((d) => <option key={d.id_distribucion} value={d.id_distribucion}>{d.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Salida programada">
          <input type="datetime-local" required value={form.fecha_hora_salida} onChange={campo('fecha_hora_salida')} />
        </Campo>
        <button className="boton" disabled={enCurso}>Crear corrida</button>
      </form>
    </Seccion>
  );
}
