/**
 * Mapa de asientos de una corrida para un tramo.
 *
 * Los asientos ocupados en el tramo también se pueden seleccionar: así se puede
 * intentar la venta y ver cómo la bloquea trg_before_boleto_traslape.
 *
 * El número de asientos por fila se deduce de la distribución: el primer asiento
 * es ventana, y el siguiente asiento de ventana cierra la fila (2+2 o 2+1).
 */
export function MapaAsientos({ asientos, seleccionado, onSeleccionar, marcados = [] }) {
  if (!asientos?.length) return null;

  const segundaVentana = asientos.findIndex((a, i) => i > 0 && a.ubicacion === 'VENTANA');
  const porFila = segundaVentana > 0 ? segundaVentana + 1 : 4;
  const izquierda = 2;   // 2 asientos antes del pasillo

  const filas = [];
  for (let i = 0; i < asientos.length; i += porFila) filas.push(asientos.slice(i, i + porFila));

  return (
    <div className="mapa">
      <div className="mapa-frente">Frente del autobús</div>
      {filas.map((fila) => (
        <div className="mapa-fila" key={fila[0].numero}>
          {fila.map((a, i) => {
            const clases = [
              'asiento',
              a.disponible ? 'asiento-libre' : 'asiento-ocupado',
              seleccionado === a.numero && 'asiento-seleccionado',
              marcados.includes(a.numero) && 'asiento-marcado',
              i === izquierda && 'asiento-tras-pasillo',
            ].filter(Boolean).join(' ');
            const ocupacion = a.ocupado_en.map((o) => `${o.folio} (${o.origen}→${o.destino})`).join(', ');
            return (
              <button
                key={a.numero}
                type="button"
                className={clases}
                onClick={() => onSeleccionar?.(a.numero)}
                title={`Asiento ${a.numero} · ${a.ubicacion.toLowerCase()}${ocupacion ? ` · ocupado: ${ocupacion}` : ''}`}
              >
                {a.numero}
              </button>
            );
          })}
        </div>
      ))}
      <div className="mapa-leyenda">
        <span><i className="asiento asiento-libre" /> Libre en el tramo</span>
        <span><i className="asiento asiento-ocupado" /> Ocupado en el tramo</span>
        <span><i className="asiento asiento-seleccionado" /> Seleccionado</span>
      </div>
    </div>
  );
}
