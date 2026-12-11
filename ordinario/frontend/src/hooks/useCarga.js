import { useCallback, useEffect, useState } from 'react';

/**
 * Carga datos de la API al montar el componente y cada vez que cambian `deps`.
 * Devuelve { datos, cargando, error, recargar }.
 *
 * @example
 *   const { datos: corrida, recargar } = useCarga(() => api.corrida(id), [id]);
 */
export function useCarga(funcion, deps = []) {
  const [estado, setEstado] = useState({ datos: null, cargando: true, error: null });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cargar = useCallback(funcion, deps);

  const recargar = useCallback(async () => {
    setEstado((e) => ({ ...e, cargando: true }));
    try {
      const datos = await cargar();
      setEstado({ datos, cargando: false, error: null });
    } catch (error) {
      setEstado({ datos: null, cargando: false, error });
    }
  }, [cargar]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { ...estado, recargar };
}
