import { consulta, http } from './cliente.js';

// Una función por endpoint de la API. Los comentarios E1–E8 son los del PDF.

// ---- Salud y catálogos ----
export const salud = () => http.get('/health');
export const terminales = () => http.get('/terminales');
export const rutas = () => http.get('/rutas');
export const ruta = (id) => http.get(`/rutas/${id}`);
export const tiposServicio = () => http.get('/tipos-servicio');
export const distribuciones = () => http.get('/distribuciones');
export const descuentos = () => http.get('/descuentos');
export const conductores = () => http.get('/conductores');
export const autobuses = () => http.get('/autobuses');
export const andenes = (idTerminal) => http.get(`/andenes${consulta({ id_terminal: idTerminal })}`);
export const pasajeros = () => http.get('/pasajeros');

// ---- Corridas ----
export const listarCorridas = (filtros) => http.get(`/corridas${consulta(filtros)}`);
export const corrida = (id) => http.get(`/corridas/${id}`);
export const asientos = (id, origen, destino) => http.get(`/corridas/${id}/asientos${consulta({ origen, destino })}`);
export const crearCorrida = (datos) => http.post('/corridas', datos);                                   // E1
export const cancelarCorrida = (id) => http.patch(`/corridas/${id}/cancelar`);                          // E2
export const asignarUnidad = (id, datos) => http.post(`/corridas/${id}/asignar-unidad`, datos);
export const asignarConductor = (id, datos) => http.post(`/corridas/${id}/asignar-conductor`, datos);   // E3
export const asignarAnden = (id, datos) => http.post(`/corridas/${id}/asignar-anden`, datos);           // E4

// ---- Boletos ----
export const cotizar = (parametros) => http.get(`/boletos/cotizacion${consulta(parametros)}`);
export const buscarBoletos = (filtros) => http.get(`/boletos${consulta(filtros)}`);
export const boleto = (id) => http.get(`/boletos/${id}`);
export const historialBoleto = (id) => http.get(`/boletos/${id}/historial`);
export const venderBoleto = (datos) => http.post('/boletos', datos);                                    // E5
export const cambiarAsiento = (id, datos) => http.patch(`/boletos/${id}/cambiar-asiento`, datos);       // E6

// ---- Equipaje ----
export const buscarEquipaje = (filtros) => http.get(`/equipaje${consulta(filtros)}`);
export const equipaje = (id) => http.get(`/equipaje/${id}`);
export const historialEquipaje = (id) => http.get(`/equipaje/${id}/historial`);
export const documentarEquipaje = (idBoleto, datos) => http.post(`/boletos/${idBoleto}/equipaje`, datos); // E7
export const cambiarEstadoEquipaje = (id, datos) => http.patch(`/equipaje/${id}/estado`, datos);         // E8
