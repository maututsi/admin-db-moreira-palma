import { Estado, Seccion } from './ui.jsx';

/** Lo que trg_after_cancelar_corrida cambió al cancelar (respuesta de E2) */
export function ResumenCascada({ resultado, onCerrar }) {
  const { corrida, cascada } = resultado;
  const grupos = [
    ['Boletos cancelados', cascada.boletos_cancelados, (b) => b.folio, (b) => b.estado],
    ['Conductores liberados', cascada.conductores_liberados, (c) => `${c.conductor} (${c.rol})`, (c) => c.estado_asignacion],
    ['Autobús liberado', cascada.unidades_liberadas, (u) => `Autobús ${u.num_economico}`, (u) => u.estado_asignacion],
    ['Andenes cancelados', cascada.andenes_cancelados, (a) => `${a.anden} · ${a.tipo_movimiento}`, (a) => a.estado_ocupacion],
    ['Equipaje por devolver', cascada.equipaje_pendiente_devolucion, (e) => e.codigo_talon, (e) => e.estado],
  ];

  return (
    <Seccion
      className="cascada"
      titulo={`Corrida ${corrida.id_corrida} cancelada · efecto de T1 (trg_after_cancelar_corrida)`}
      acciones={onCerrar && <button className="boton secundario" onClick={onCerrar}>Cerrar</button>}
    >
      <div className="cascada-grupos">
        {grupos.map(([titulo, filas, texto, estado]) => (
          <div key={titulo} className="cascada-grupo">
            <h3>{titulo} <span className="contador">{filas.length}</span></h3>
            {filas.length === 0 ? (
              <p className="tenue">Ninguno</p>
            ) : (
              <ul>
                {filas.map((f, i) => (
                  <li key={i}><span>{texto(f)}</span> <Estado valor={estado(f)} /></li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </Seccion>
  );
}
