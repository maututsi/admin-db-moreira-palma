import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import * as api from '../api/rutamaya.js';
import { HistorialBoleto } from '../components/Historiales.jsx';
import { MapaAsientos } from '../components/MapaAsientos.jsx';
import { Campo, Carga, Estado, Seccion, Vacio } from '../components/ui.jsx';
import { useAccion } from '../hooks/useAccion.js';
import { useCarga } from '../hooks/useCarga.js';
import { dinero, fechaHora, hoy, nombreEscala } from '../utils/formato.js';

// Pantalla 3 · Venta de boletos: tramo, mapa de asientos, vender (E5), cambiar asiento (E6) e historial

export default function Venta() {
  const [params, setParams] = useSearchParams();
  const idCorrida = Number(params.get('corrida')) || null;

  const { datos: programadas } = useCarga(() => api.listarCorridas({ estado: 'PROGRAMADA', desde: hoy() }));
  const { datos: corrida, recargar: recargarCorrida } = useCarga(
    () => (idCorrida ? api.corrida(idCorrida) : Promise.resolve(null)), [idCorrida]);

  const ultima = corrida?.escalas.at(-1).orden;
  const [tramo, setTramo] = useState({ origen: 1, destino: null });
  const origen = tramo.origen;
  const destino = tramo.destino ?? ultima;

  // Al cambiar de corrida se vuelve al recorrido completo
  useEffect(() => setTramo({ origen: 1, destino: null }), [idCorrida]);

  const tramoValido = corrida && destino > origen;
  const { datos: mapa, recargar: recargarMapa } = useCarga(
    () => (tramoValido ? api.asientos(idCorrida, origen, destino) : Promise.resolve(null)),
    [idCorrida, origen, destino, tramoValido]);

  const [asiento, setAsiento] = useState(null);
  const [cambio, setCambio] = useState(null);        // boleto al que se le cambia el asiento
  const [historial, setHistorial] = useState(null);  // { folio, registros }
  const [vendidos, setVendidos] = useState(null);

  const recargarTodo = () => { recargarCorrida(); recargarMapa(); };

  const elegirCorrida = (id) => {
    setParams(id ? { corrida: id } : {});
    setAsiento(null); setCambio(null); setHistorial(null); setVendidos(null);
  };

  const iniciarCambio = (b) => {
    setCambio(b);
    setAsiento(null);
    setTramo({ origen: b.orden_escala_origen, destino: b.orden_escala_destino });
  };

  const verHistorial = async (b) => {
    setHistorial({ folio: b.folio, registros: await api.historialBoleto(b.id_boleto) });
  };

  return (
    <>
      <h1>Venta de boletos</h1>
      <p className="subtitulo">Elige corrida y tramo, selecciona el asiento en el mapa y registra la venta con su pago.</p>

      <Seccion titulo="Corrida y tramo">
        <div className="formulario en-linea">
          <Campo etiqueta="Corrida">
            <select value={idCorrida ?? ''} onChange={(e) => elegirCorrida(e.target.value)}>
              <option value="">Elegir…</option>
              {programadas?.map((c) => (
                <option key={c.id_corrida} value={c.id_corrida}>
                  #{c.id_corrida} · {c.ruta} · {fechaHora(c.fecha_hora_salida_prog)} · {c.tipo_servicio.replace('_', ' ')}
                </option>
              ))}
              {corrida && !programadas?.some((c) => c.id_corrida === idCorrida) && (
                <option value={idCorrida}>#{idCorrida} · {corrida.ruta} · {corrida.estado}</option>
              )}
            </select>
          </Campo>
          {corrida && (
            <>
              <Campo etiqueta="Origen">
                <select value={origen} onChange={(e) => setTramo({ origen: Number(e.target.value), destino })}>
                  {corrida.escalas.slice(0, -1).map((e) => <option key={e.orden} value={e.orden}>{nombreEscala(corrida.escalas, e.orden)}</option>)}
                </select>
              </Campo>
              <Campo etiqueta="Destino">
                <select value={destino} onChange={(e) => setTramo({ origen, destino: Number(e.target.value) })}>
                  {corrida.escalas.slice(1).map((e) => <option key={e.orden} value={e.orden}>{nombreEscala(corrida.escalas, e.orden)}</option>)}
                </select>
              </Campo>
              <Estado valor={corrida.estado} />
              <Link className="boton chico secundario" to={`/corridas/${idCorrida}`}>Detalle de la corrida</Link>
            </>
          )}
        </div>
        {corrida && !tramoValido && <p className="texto-error">El destino debe ser posterior al origen.</p>}
      </Seccion>

      {!idCorrida && <Vacio>Elige una corrida para ver sus asientos.</Vacio>}

      {corrida && tramoValido && (
        <div className="rejilla venta">
          <Seccion titulo={`Asientos · tramo ${nombreEscala(corrida.escalas, origen)} → ${nombreEscala(corrida.escalas, destino)}`}
            acciones={mapa && <span className="tenue">{mapa.disponibles} de {mapa.total} libres</span>}>
            <Carga cargando={!mapa}>
              <MapaAsientos
                asientos={mapa?.asientos}
                seleccionado={asiento}
                marcados={cambio ? [cambio.asiento] : []}
                onSeleccionar={setAsiento}
              />
            </Carga>
          </Seccion>

          {cambio ? (
            <CambioAsiento
              boleto={cambio}
              nuevoAsiento={asiento}
              onTerminar={(hecho) => { setCambio(null); setAsiento(null); if (hecho) recargarTodo(); }}
            />
          ) : (
            <FormularioVenta
              corrida={corrida} origen={origen} destino={destino} asiento={asiento} programadas={programadas}
              onVendido={(r) => { setVendidos(r); setAsiento(null); recargarTodo(); }}
            />
          )}
        </div>
      )}

      {vendidos && <BoletosVendidos resultado={vendidos} onCerrar={() => setVendidos(null)} />}

      {corrida && (
        <Seccion titulo={`Boletos de la corrida ${corrida.id_corrida}`}>
          {corrida.boletos.length === 0 ? <Vacio>Sin boletos vendidos.</Vacio> : (
            <div className="tabla-contenedor">
              <table className="tabla compacta">
                <thead><tr><th>Folio</th><th>Asiento</th><th>Tramo</th><th>Pasajero</th><th>Total</th><th>Estado</th><th /></tr></thead>
                <tbody>
                  {corrida.boletos.map((b) => (
                    <tr key={b.id_boleto} className={[b.estado === 'CANCELADO' && 'fila-apagada', cambio?.id_boleto === b.id_boleto && 'fila-activa'].filter(Boolean).join(' ')}>
                      <td><code>{b.folio}</code></td>
                      <td>{b.asiento}</td>
                      <td>{nombreEscala(corrida.escalas, b.orden_escala_origen)} → {nombreEscala(corrida.escalas, b.orden_escala_destino)}</td>
                      <td>{b.pasajero}</td>
                      <td>{dinero(b.total)}</td>
                      <td><Estado valor={b.estado} /></td>
                      <td className="acciones">
                        <button className="boton chico secundario" onClick={() => iniciarCambio(b)}>Cambiar asiento</button>
                        <button className="boton chico secundario" onClick={() => verHistorial(b)}>Historial</button>
                        <Link className="boton chico secundario" to={`/equipaje?folio=${b.folio}`}>Equipaje</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Seccion>
      )}

      {historial && (
        <Seccion titulo={`Historial del boleto ${historial.folio} (T6)`}
          acciones={<button className="boton chico secundario" onClick={() => setHistorial(null)}>Cerrar</button>}>
          <HistorialBoleto registros={historial.registros} />
        </Seccion>
      )}
    </>
  );
}

/** E5 · Vender boleto (con regreso opcional) */
function FormularioVenta({ corrida, origen, destino, asiento, programadas, onVendido }) {
  const { ejecutar, enCurso } = useAccion();
  const { datos: cat } = useCarga(async () => {
    const [pasajeros, descuentos] = await Promise.all([api.pasajeros(), api.descuentos()]);
    return { pasajeros, descuentos };
  });
  const [form, setForm] = useState({ id_pasajero: '', id_tipo_descuento: '1', metodo_pago: 'EFECTIVO' });
  const [regreso, setRegreso] = useState({ activo: false, id_corrida: '', numero_asiento: '' });
  const campo = (nombre) => (e) => setForm((f) => ({ ...f, [nombre]: e.target.value }));

  const { datos: cotizacion } = useCarga(
    () => api.cotizar({ id_corrida: corrida.id_corrida, origen, destino, id_tipo_descuento: form.id_tipo_descuento }),
    [corrida.id_corrida, origen, destino, form.id_tipo_descuento]);

  // El regreso usa el recorrido completo de la corrida elegida
  const { datos: corridaRegreso } = useCarga(
    () => (regreso.activo && regreso.id_corrida ? api.corrida(regreso.id_corrida) : Promise.resolve(null)),
    [regreso.activo, regreso.id_corrida]);

  const enviar = async (e) => {
    e.preventDefault();
    const datos = {
      id_corrida: corrida.id_corrida,
      numero_asiento: asiento,
      origen,
      destino,
      id_pasajero: Number(form.id_pasajero),
      id_tipo_descuento: Number(form.id_tipo_descuento),
      metodo_pago: form.metodo_pago,
    };
    if (regreso.activo) {
      datos.regreso = {
        id_corrida: Number(regreso.id_corrida),
        numero_asiento: Number(regreso.numero_asiento),
        origen: 1,
        destino: corridaRegreso?.escalas.at(-1).orden ?? 2,
      };
    }
    const resultado = await ejecutar(() => api.venderBoleto(datos),
      (r) => `${r.boletos.length === 2 ? 'Boletos vendidos' : 'Boleto vendido'}: ${r.boletos.map((b) => b.folio).join(', ')}`);
    if (resultado) onVendido(resultado);
  };

  return (
    <Seccion titulo="Vender (E5)">
      <form className="formulario" onSubmit={enviar}>
        <Campo etiqueta="Asiento" ayuda="Elígelo en el mapa. Un asiento ocupado también se puede intentar: T2 rechazará la venta.">
          <input readOnly required value={asiento ?? ''} placeholder="Sin elegir" />
        </Campo>
        <Campo etiqueta="Pasajero">
          <select required value={form.id_pasajero} onChange={campo('id_pasajero')}>
            <option value="">Elegir…</option>
            {cat?.pasajeros.map((p) => <option key={p.id_pasajero} value={p.id_pasajero}>{p.nombre} {p.apellidos} · {p.edad} años</option>)}
          </select>
        </Campo>
        <div className="dos-columnas">
          <Campo etiqueta="Descuento">
            <select value={form.id_tipo_descuento} onChange={campo('id_tipo_descuento')}>
              {cat?.descuentos.map((d) => <option key={d.id_tipo_descuento} value={d.id_tipo_descuento}>{d.clave} ({d.porcentaje}%)</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Pago">
            <select value={form.metodo_pago} onChange={campo('metodo_pago')}>
              <option>EFECTIVO</option><option>TARJETA</option><option>TRANSFERENCIA</option>
            </select>
          </Campo>
        </div>

        <label className="casilla">
          <input type="checkbox" checked={regreso.activo} onChange={(e) => setRegreso({ ...regreso, activo: e.target.checked })} />
          Viaje redondo (vende el regreso en la misma operación)
        </label>
        {regreso.activo && (
          <div className="dos-columnas">
            <Campo etiqueta="Corrida de regreso">
              <select required value={regreso.id_corrida} onChange={(e) => setRegreso({ ...regreso, id_corrida: e.target.value })}>
                <option value="">Elegir…</option>
                {programadas?.filter((c) => c.id_corrida !== corrida.id_corrida).map((c) => (
                  <option key={c.id_corrida} value={c.id_corrida}>#{c.id_corrida} · {c.ruta} · {fechaHora(c.fecha_hora_salida_prog)}</option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Asiento de regreso">
              <input type="number" min="1" required value={regreso.numero_asiento}
                onChange={(e) => setRegreso({ ...regreso, numero_asiento: e.target.value })} />
            </Campo>
          </div>
        )}

        {cotizacion && (
          <dl className="cotizacion">
            <dt>Precio del tramo</dt><dd>{dinero(cotizacion.precio_base)}</dd>
            <dt>Descuento ({cotizacion.porcentaje_descuento}%)</dt><dd>− {dinero(cotizacion.monto_descuento)}</dd>
            <dt>Total{regreso.activo ? ' de la ida' : ''}</dt><dd><strong>{dinero(cotizacion.total)}</strong></dd>
          </dl>
        )}
        <button className="boton" disabled={enCurso || !asiento}>Vender boleto</button>
      </form>
    </Seccion>
  );
}

/** E6 · Cambiar asiento */
function CambioAsiento({ boleto, nuevoAsiento, onTerminar }) {
  const { ejecutar, enCurso } = useAccion();
  const [observacion, setObservacion] = useState('');

  const enviar = async (e) => {
    e.preventDefault();
    const r = await ejecutar(() => api.cambiarAsiento(boleto.id_boleto, {
      numero_asiento: nuevoAsiento,
      observacion_cambio: observacion || null,
    }), (b) => `Boleto ${b.folio}: asiento ${boleto.asiento} → ${b.asiento}`);
    if (r) onTerminar(true);
  };

  return (
    <Seccion titulo="Cambiar asiento (E6)">
      <form className="formulario" onSubmit={enviar}>
        <p>Boleto <code>{boleto.folio}</code> de {boleto.pasajero}. El mapa muestra su tramo; el asiento actual ({boleto.asiento}) aparece marcado.</p>
        <Campo etiqueta="Nuevo asiento" ayuda="Elígelo en el mapa. Si está ocupado en el tramo, T2 rechazará el cambio.">
          <input readOnly required value={nuevoAsiento ?? ''} placeholder="Sin elegir" />
        </Campo>
        <Campo etiqueta="Motivo (queda en el historial)">
          <input value={observacion} onChange={(e) => setObservacion(e.target.value)} placeholder="El pasajero pidió ventana" />
        </Campo>
        <div className="acciones">
          <button className="boton" disabled={enCurso || !nuevoAsiento}>Cambiar asiento</button>
          <button type="button" className="boton secundario" onClick={() => onTerminar(false)}>Cancelar</button>
        </div>
      </form>
    </Seccion>
  );
}

function BoletosVendidos({ resultado, onCerrar }) {
  return (
    <Seccion titulo="Venta registrada" className="exito"
      acciones={<button className="boton chico secundario" onClick={onCerrar}>Cerrar</button>}>
      <div className="tarjetas">
        {resultado.boletos.map((b) => (
          <div key={b.id_boleto} className="tarjeta-boleto">
            <code>{b.folio}</code>
            <div><strong>{b.ruta}</strong> · {b.origen} → {b.destino}</div>
            <div>{fechaHora(b.fecha_hora_salida_prog)} · asiento {b.asiento}</div>
            <div>{b.pasajero} · {b.descuento}</div>
            <div>{dinero(b.precio_base)} − {dinero(b.monto_descuento)} = <strong>{dinero(b.total)}</strong></div>
            <Link to={`/equipaje?folio=${b.folio}`}>Documentar equipaje →</Link>
          </div>
        ))}
      </div>
      <p>Total pagado: <strong>{dinero(resultado.total_pagado)}</strong></p>
    </Seccion>
  );
}
