// Cliente HTTP de la API. Todas las respuestas tienen la forma
//   { ok: true, data }  ó  { ok: false, error: { code, message, trigger, ... } }
// Aquí se normalizan: si ok, se devuelve `data`; si no, se lanza un ApiError.

const BASE = '/api';

export class ApiError extends Error {
  constructor({ status, code, message, trigger = null, detalles = null, restriccion = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.trigger = trigger;          // nombre del trigger que bloqueó la operación (409 REGLA_NEGOCIO)
    this.detalles = detalles;        // campos inválidos (400 VALIDACION)
    this.restriccion = restriccion;  // constraint de Postgres (409/422/400)
  }
}

async function solicitar(metodo, ruta, cuerpo) {
  let respuesta;
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      method: metodo,
      headers: cuerpo ? { 'Content-Type': 'application/json' } : undefined,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ApiError({ status: 0, code: 'SIN_CONEXION', message: 'No se pudo conectar con la API.' });
  }

  let json;
  try {
    json = await respuesta.json();
  } catch {
    throw new ApiError({ status: respuesta.status, code: 'RESPUESTA_INVALIDA', message: `La API respondió ${respuesta.status} sin JSON.` });
  }

  if (!json.ok) throw new ApiError({ status: respuesta.status, ...json.error });
  return json.data;
}

/** Arma "?a=1&b=2" omitiendo valores vacíos */
export const consulta = (parametros = {}) => {
  const limpios = Object.entries(parametros).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return limpios.length ? `?${new URLSearchParams(limpios)}` : '';
};

export const http = {
  get: (ruta) => solicitar('GET', ruta),
  post: (ruta, cuerpo) => solicitar('POST', ruta, cuerpo),
  patch: (ruta, cuerpo) => solicitar('PATCH', ruta, cuerpo ?? {}),
};
