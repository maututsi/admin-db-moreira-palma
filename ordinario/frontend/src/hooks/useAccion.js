import { useCallback, useState } from 'react';
import { useNotificar } from '../components/Notificaciones.jsx';

/**
 * Ejecuta una operación de la API (POST/PATCH) y avisa el resultado.
 * Devuelve el `data` de la respuesta, o `undefined` si falló (el error ya se mostró).
 *
 * @example
 *   const { ejecutar, enCurso } = useAccion();
 *   const corrida = await ejecutar(() => api.crearCorrida(datos), (c) => `Corrida ${c.id_corrida} creada`);
 */
export function useAccion() {
  const notificar = useNotificar();
  const [enCurso, setEnCurso] = useState(false);

  const ejecutar = useCallback(async (operacion, mensajeExito) => {
    setEnCurso(true);
    try {
      const resultado = await operacion();
      if (mensajeExito) notificar.exito(typeof mensajeExito === 'function' ? mensajeExito(resultado) : mensajeExito);
      return resultado;
    } catch (error) {
      notificar.error(error);
      return undefined;
    } finally {
      setEnCurso(false);
    }
  }, [notificar]);

  return { ejecutar, enCurso };
}
