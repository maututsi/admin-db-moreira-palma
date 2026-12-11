# Plan de implementación — Terminal RutaMaya (Proyecto Ordinario)

**Stack:** PostgreSQL 16 · Node + Express + `pg` (sin ORM, capas Controller → Service → Repository) · React + Vite · Docker Compose (+ pgAdmin)

**Referencias de requisitos:** P1–P5 (problemática), T1–T5 (triggers del PDF) + T6 (`trg_after_auditar_boleto`, adicional), E1–E8 (endpoints).

---

## Estructura objetivo

```
ordinario/
├── docker-compose.yml           # db · api · web · pgadmin
├── .env.example
├── README.md
├── PLAN.md
├── docs/
│   ├── rutamaya.dbml            # diagrama (dbdiagram.io)
│   └── GUION_DEMO.md
├── pgadmin/servers.json
├── api/                         # submódulo → github.com/maututsi/rutamaya-api
│   ├── docker-compose.yml       # db + api, para levantar la API sola
│   ├── db/
│   │   ├── Dockerfile           # FROM postgres:16 + COPY init/ → /docker-entrypoint-initdb.d/
│   │   ├── init/                # 01_schema.sql · 02_triggers.sql · 03_seed.sql
│   │   └── tests/               # _helpers.sql · 01_t1 … 07_t7 · run_all.sh, run_all.ps1
│   └── backend/
│       ├── Dockerfile, .env.example, package.json
│       ├── src/                 # app.js, server.js, routes.js, config.js, db/, middlewares/, utils/, modules/
│       └── tests/api.test.js, requests.http
└── frontend/                    # submódulo → github.com/maututsi/rutamaya-frontend
    ├── Dockerfile, nginx.conf
    └── src/ (api/, components/, hooks/, pages/, utils/)
```

> La entrega pide repositorios separados de API y frontend: `api/` (backend + db) y `frontend/` son submódulos de git con el historial de sus etapas. Clonar con `git clone --recurse-submodules`.

---

## Etapa 0 — Andamiaje del repo y Docker base

- Crear la estructura de carpetas de arriba.
- `db/Dockerfile` (postgres:16) que copia `db/init/*.sql` a `/docker-entrypoint-initdb.d/`.
- `docker-compose.yml` con `db` (construido desde `db/Dockerfile`) y `pgadmin`; volumen nombrado para los datos.
- `.env.example` con usuario, contraseña, BD y puertos (el `.env` real no se versiona).
- `.gitignore` (node_modules, .env, dist).

**Listo cuando:** `docker compose up db pgadmin` levanta Postgres vacío y pgAdmin se conecta.

> Nota: los scripts de `initdb` solo se ejecutan con el volumen vacío y van dentro de la imagen. Al cambiar un `.sql`: `docker compose down -v && docker compose up --build`.

---

## Etapa 1 — Modelo de datos (diagrama + `01_schema.sql`)

- `docs/rutamaya.dbml` con las 4 áreas: catálogos, operación, venta y equipaje.
- `01_schema.sql`:
  - Tablas con PK, FK, `NOT NULL`, `UNIQUE` y `CHECK` (estados como `VARCHAR` + `CHECK`).
  - `ruta_escala` con PK `(id_ruta, orden)`; `corrida_escala` con PK `(id_corrida, orden)`.
  - Asientos por `distribucion_asientos` (no por autobús).
  - `boleto`: `CHECK (orden_escala_destino > orden_escala_origen)`, `observacion_cambio`.
  - `equipaje`: FK compuesta `(id_boleto, id_corrida)` → `boleto`; `codigo_talon UNIQUE`.
  - `anden.cupo_maximo NOT NULL CHECK (> 0)`.
  - Índices para los triggers: `boleto(id_corrida, id_asiento)`, `asignacion_conductor(id_conductor)`, `asignacion_anden(id_anden)`, `equipaje(id_corrida)`.

**Listo cuando:** el schema corre limpio en el contenedor y el diagrama coincide con las tablas.

---

## Etapa 2 — Triggers (`02_triggers.sql`)

| # | Trigger | Ajustes sobre el PDF |
|---|---|---|
| T1 | `trg_after_cancelar_corrida` | También registra `fecha_liberacion` de la unidad y deja observación en boletos y equipaje |
| T2 | `trg_before_boleto_traslape` | Bloquea la corrida (`FOR UPDATE`) y no admite boletos activos en corridas CANCELADA/FINALIZADA. Que origen/destino existan lo garantiza la FK a `corrida_escala` |
| T3 | `trg_before_asignar_conductor` | Conductor activo, corrida vigente, exige autobús asignado, licencia ↔ autobús, descanso de 8 h en ambos sentidos |
| T4 | `trg_before_asignar_anden` | Andén de la terminal de la escala y tipo acorde al movimiento (`cupo_maximo` ya es `NOT NULL`) |
| T5 | `trg_after_update_equipaje` | También en INSERT, para registrar el `DOCUMENTADO` inicial |
| T6 | `trg_after_auditar_boleto` | Nuevo: historial de boletos (P2) |
| T7 | `trg_before_asignar_unidad` | Nuevo: autobús OPERATIVO, sin traslape y compatible con la licencia de los conductores asignados (P3) |

- Todos los `RAISE EXCEPTION` con `USING HINT = '<nombre_trigger>'` para que el backend identifique qué trigger bloqueó.
- T2, T3, T4 y T7 bloquean la fila padre con `SELECT ... FOR UPDATE` para que dos transacciones simultáneas no pasen la validación a la vez.
- Nota para la etapa 6: `observacion_cambio` y `observacion_estado` persisten en la fila; el service debe mandarlas en cada UPDATE (aunque sea `NULL`) para no repetir la nota anterior en el historial.

**Listo cuando:** los triggers se crean sin error después del schema.

---

## Etapa 3 — Seed (`03_seed.sql`)

- Catálogos que pide el PDF: terminales, rutas con escalas, andenes, autobuses y conductores.
- Catálogos de soporte: tipos de servicio, tarifas por tramo, tipos de descuento, tipos de licencia, distribuciones y asientos.
- Datos pensados para la demo:
  - Ruta Mérida → Valladolid → Cancún → Playa del Carmen (y 1–2 rutas más).
  - Un conductor con licencia **vencida**, uno con licencia de tipo **incompatible** y varios válidos.
  - Un andén con `cupo_maximo = 1` para provocar el bloqueo de T4.
  - Autobuses de distintas distribuciones y uno en mantenimiento.
- Algunos pasajeros de prueba (no hay endpoint para crearlos).
- Operación de demostración con fechas relativas a `CURRENT_DATE`: 6 corridas (C1–C6) con unidades, conductores, andenes, boletos, pagos y equipaje, pensadas para provocar cada trigger. El catálogo de escenarios está al final de `03_seed.sql`.

**Listo cuando:** `docker compose down -v && docker compose up --build db` deja la BD poblada y lista.

---

## Etapa 4 — Pruebas SQL de triggers (`db/tests/`)

Un script por trigger con casos **exitosos**, **bloqueados** y **verificaciones** del estado, dentro de `BEGIN … ROLLBACK` para no ensuciar la BD. Cada script crea sus propias corridas 30 días adelante usando los catálogos del seed, así que no depende de la operación de demo.

- `_helpers.sql`: funciones en `pg_temp` (`debe_pasar`, `debe_bloquear` que compara el `HINT`, `verificar`, `resumen`) y atajos de dominio (`crear_corrida`, `asignar_*`, `vender`, `documentar`).
- T1: cancelar corrida → boletos, conductores, unidad, andenes, equipaje e historiales; reutilizar los recursos liberados.
- T2: 1→2 y 2→4 en el mismo asiento (OK); 1→3, 3→4, 1→4, cambio a asiento ocupado, reactivación y corrida cancelada (rechazos).
- T3: licencia vencida o por vencer, baja, licencia incompatible, corrida sin bus o cancelada, traslape y descanso < 8 h en ambos sentidos.
- T4: cupo 1 y cupo 2, liberación y reactivación, tipo de andén y terminal.
- T5: ENTREGADO sin talón o sin fecha (rechazo), cadena completa e `historial_equipaje`.
- T6: cada tipo de cambio en `historial_boleto`; lo rechazado o no auditado no se registra.
- T7: bus en mantenimiento o fuera de servicio, traslape, reasignación por falla con licencia incompatible, corrida cancelada o inexistente.
- `run_all.sh` (bash) y `run_all.ps1` (PowerShell) envían cada script a `psql` dentro del contenedor y fallan si algún caso falla.
- `.gitattributes` fuerza LF en los `.sh`.

**Listo cuando:** todos los escenarios dan el resultado esperado. Sirve también como evidencia para el reporte.

---

## Etapa 5 — Backend base

- `package.json` con Express 5, pg, zod 4 y cors. Sin `dotenv` ni `nodemon`: Node 24 trae `--env-file-if-exists` y `--watch`.
- `db/pool.js` (NUMERIC → número; TIMESTAMP y DATE como texto para no alterar la hora) y `db/transaction.js` (`withTransaction`).
- `middlewares/errorHandler.js`: `P0001` → 409 `REGLA_NEGOCIO` (con `trigger` tomado del HINT), `23505` → 409, `23503` → 422, `23514`/`23502`/`22P02` → 400, JSON mal formado → 400, `AppError` con su estado, lo demás → 500.
- `middlewares/validate.js`: `validar({ params, query, body })` con zod en español; deja los datos en `req.validado`.
- Forma de respuesta única: `{ ok, data }` / `{ ok: false, error: { code, message, trigger } }`.
- `GET /api/health` y módulo `catalogos`: terminales, rutas, rutas/:id (con escalas y tarifas), tipos-servicio, descuentos, conductores, autobuses, andenes (`?id_terminal=`), pasajeros.
- `Dockerfile` del backend (node:24-alpine, healthcheck) + servicio `api` en el compose, publicado en `API_PORT` (4000 por defecto).
- Healthcheck de `db` por TCP para que la API no arranque mientras corre el seed.

**Listo cuando:** `GET /api/health` y los GET de catálogos responden desde Docker.

---

## Etapa 6 — Endpoints transaccionales (E1–E8) + consultas

| # | Endpoint | Módulo | Notas |
|---|---|---|---|
| E1 | `POST /api/corridas` | corridas | Valida ruta activa, tarifa del servicio y fecha futura; crea la corrida y su `corrida_escala` en una transacción |
| E2 | `PATCH /api/corridas/:id/cancelar` | corridas | Devuelve la cascada de T1 (boletos, conductores, unidad, andenes, equipaje); 409 si ya está cancelada o finalizada |
| E3 | `POST /api/corridas/:id/asignar-conductor` | corridas | Rol TITULAR/RELEVO; los índices únicos responden con mensaje claro |
| E4 | `POST /api/corridas/:id/asignar-anden` | corridas | Ventana calculada con el itinerario (SALIDA: `minutos` previos; LLEGADA: `minutos` posteriores; 20 por defecto) |
| E5 | `POST /api/boletos` | boletos | Precio = suma de tramos − descuento (MENOR < 12, INAPAM ≥ 60, REDONDO con regreso); registra el pago; `regreso` vende ida y vuelta vinculadas, todo o nada |
| E6 | `PATCH /api/boletos/:id/cambiar-asiento` | boletos | Solo boletos activos; siempre envía `observacion_cambio` |
| E7 | `POST /api/boletos/:id/equipaje` | equipaje | Genera el `codigo_talon`; solo boletos activos |
| E8 | `PATCH /api/equipaje/:id/estado` | equipaje | Valida la transición; `codigo_talon` marca `validado_por_talon`; ENTREGADO sin talón lo bloquea T5 |

`POST /api/corridas/:id/asignar-unidad` (T7): exige la misma distribución que la corrida; con `"reemplazar": true` marca la unidad anterior como REEMPLAZADA en la misma transacción.

Consultas de apoyo para el frontend:
- `GET /api/corridas?estado=&desde=&hasta=&id_ruta=` y `GET /api/corridas/:id` (escalas, unidades, conductores, andenes y boletos).
- `GET /api/corridas/:id/asientos?origen=&destino=` (disponibilidad por tramo y tramos ocupados de cada asiento).
- `GET /api/boletos/cotizacion`, `GET /api/boletos?folio=`, `GET /api/boletos/:id` (pagos y equipaje), `GET /api/boletos/:id/historial`.
- `GET /api/equipaje?codigo_talon=`, `GET /api/equipaje/:id` (con `estados_siguientes`), `GET /api/equipaje/:id/historial`.
- `GET /api/distribuciones` (catálogo para E1).

Pruebas:
- `backend/tests/api.test.js` (`npm test`): 37 casos; cada endpoint con su caso válido y el 409 con el nombre del trigger, más los rollbacks de reemplazo de unidad y viaje redondo. Crea sus corridas 45 días adelante y las cancela al terminar.
- `backend/requests.http`: guion de demo con los datos del seed (REST Client de VS Code).

**Listo cuando:** cada endpoint responde bien en su caso válido y devuelve el 409 con el nombre del trigger en su caso bloqueado.

---

## Etapa 7 — Frontend (React + Vite)

- React 19 + Vite 8 + React Router; CSS propio (paleta azul noche · índigo · coral), sin librerías de interfaz.
- `api/cliente.js` normaliza `{ ok, data | error }` y lanza `ApiError` con `code`, `trigger`, `detalles` y `restriccion`; `api/rutamaya.js` tiene una función por endpoint.
- `Notificaciones`: avisos flotantes; los bloqueos muestran **el nombre del trigger** (p. ej. "T7 · Asignación de unidad") y se quedan hasta cerrarlos.
- Hooks `useCarga` (lecturas) y `useAccion` (operaciones con aviso de éxito o error).
- Pantallas:
  1. **Corridas:** tarjetas de resumen, listado con filtros, crear (E1) y cancelar (E2) con el resumen de la cascada de T1.
  2. **Detalle de corrida:** itinerario; asignar o reemplazar autobús (T7), conductor (E3) y andén (E4); boletos de la corrida.
  3. **Venta de boletos:** corrida y tramo, mapa de asientos por tramo (los ocupados también se pueden intentar para ver T2), cotización, vender con regreso opcional (E5), cambiar asiento (E6) e historial (T6).
  4. **Equipaje:** buscar por folio o talón, documentar (E7), cambiar estado y presentar el talón para entregar (E8), historial (T5).
- `Dockerfile` en dos etapas (build con Node + nginx) y servicio `web` en el compose (`WEB_PORT`, 8080 por defecto). nginx reenvía `/api` a la API, así que no hace falta CORS; en desarrollo lo hace el proxy de Vite.

**Listo cuando:** se puede ejecutar los 8 flujos desde la interfaz y se ve cada bloqueo de los triggers.

---

## Etapa 8 — Integración y guion de demo

- `docker compose up --build` levanta db, api, web y pgadmin desde cero (≈ 2–3 min la primera vez).
- `pgadmin/servers.json` montado en el contenedor: pgAdmin arranca con el servidor RutaMaya registrado (solo pide la contraseña).
- `docs/GUION_DEMO.md`: recorrido de ~15 min por la interfaz con los datos del seed que muestra E1–E8 y T1–T7 (caso bloqueado → caso válido), en el orden: crear corrida → asignar autobús, conductor y andén → vender por tramo → cambiar asiento → documentar y entregar equipaje → cancelar corrida. Cierra con la evidencia sin interfaz (pruebas SQL, pruebas de la API y `requests.http`).
- Verificado con la BD recién creada (`down -v`): los 31 pasos del guion dan el resultado esperado.

---

## Etapa 9 — Documentación y entrega

- ✅ `README.md`: stack, cómo levantar (servicios, puertos y credenciales), estructura, modelo de datos y triggers, API y códigos de error, interfaz, pruebas y desarrollo sin Docker.
- ✅ `docs/rutamaya.dbml` validado con `@dbml/core` contra la BD real (23 tablas, 159 columnas, 31 relaciones).
- ⬜ Diagrama exportado (PNG/PDF) desde dbdiagram.io (lo exporta el autor).
- ⬜ Reporte con evidencias: capturas de las pruebas SQL y de la interfaz mostrando cada trigger.

---

## Dependencias entre etapas

```
0 → 1 → 2 → 3 → 4
        1 → 5 ─┐
     2, 3 ─────┴→ 6 → 7 → 8 → 9
```

La etapa 5 puede empezar en cuanto exista el schema (1). El frontend (7) puede empezar con datos simulados una vez acordada la forma de las respuestas en la etapa 5.
