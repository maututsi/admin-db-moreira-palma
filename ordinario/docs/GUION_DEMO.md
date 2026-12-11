# Guion de demo · RutaMaya

Recorrido por la interfaz que muestra cada endpoint (E1–E8) y cada trigger (T1–T7): primero el caso que el trigger **bloquea** y después el caso **válido**.

- Duración aproximada: 15 minutos.
- Usa los datos de `03_seed.sql`. Corre el guion con la base **recién creada**; si ya hiciste pruebas, reiníciala (paso 0).
- "Mañana" es el día siguiente a la creación de la base: las corridas del seed son relativas a esa fecha.
- Cada bloqueo aparece como un aviso coral en la esquina inferior derecha con el nombre del trigger (por ejemplo **T7 · Asignación de unidad**). Los avisos de error se quedan hasta cerrarlos, para poder capturarlos.

## Corridas del seed

| # | Ruta | Salida | Autobús | Conductores |
|---|---|---|---|---|
| 1 | MID → VLD → CUN → PDC · 1ª clase | mañana 07:00 | 101 | Juan (titular), María (relevo) |
| 2 | MID → VLD → CUN → PDC · ejecutivo | mañana 07:10 | 104 | Carlos |
| 3 | MID → CAM · económico | mañana 14:00 | 102 | Ana |
| 4 | PDC → CUN → VLD → MID · 1ª clase | en 3 días 15:00 | 102 | — |
| 5 | CUN → PDC → TUL → CHE · económico | en 3 días 08:00 | 201 (doble piso) | — |
| 6 | MID → CAM · económico | mañana 10:00 | — | — |

---

## 0. Arranque

Desde `ordinario/`, con los submódulos descargados (`git submodule update --init` si la carpeta `api/` o `frontend/` está vacía):

```powershell
docker compose down -v
docker compose up -d --build
```

| Servicio | Dirección |
|---|---|
| Interfaz | http://localhost:8080 |
| API | http://localhost:4000/api/health |
| pgAdmin | http://localhost:5050 (`admin@example.com` / `admin`; el servidor **RutaMaya** ya aparece registrado, contraseña `rutamaya`) |

En la barra lateral debe verse **Sistema en línea**.

> Si el puerto 5433 está ocupado por otro Postgres, antes de `up` ejecuta `$env:DB_PORT=5434`.

## 1. E1 · Crear corrida

**Corridas → Nueva corrida (E1)**

| Campo | Valor |
|---|---|
| Ruta | MID-CAM |
| Servicio | ECONOMICO |
| Distribución | Convencional 40 |
| Salida programada | mañana 09:00 |

✓ Se crea la **corrida 7** y se abre su detalle con el itinerario: MID sale 09:00, CAM llega 11:30. La API generó `corrida_escala` en la misma transacción.

## 2. Asignar autobús · T7 `trg_before_asignar_unidad`

En el detalle de la corrida 7, sección **Autobús**:

| Autobús | Resultado |
|---|---|
| 103 | ✗ **T7**: está EN_MANTENIMIENTO |
| 101 | ✗ **T7**: ya está en la corrida 1, que traslapa (07:00–13:10) |
| 102 | ✓ Asignado |

## 3. E3 · Asignar conductor · T3 `trg_before_asignar_conductor`

Sección **Conductores (E3)**, rol TITULAR:

| Conductor | Resultado |
|---|---|
| Roberto Chi | ✗ **T3**: licencia vencida |
| Fernando Uc | ✗ **T3**: licencia B, el autobús 102 pide A |
| Jorge Dzib | ✗ **T3**: dado de baja |
| Juan Pérez | ✗ **T3**: traslapa con la corrida 1 |
| Ana Pech | ✗ **T3**: sale en la corrida 3 a las 14:00, solo 2 h 30 min después de que llega esta (descanso en ambos sentidos) |
| Sofía Tun | ✓ Asignada (su licencia vence en 2 días, sigue vigente para mañana) |

## 4. E4 · Asignar andén · T4 `trg_before_asignar_anden`

Sección **Andenes (E4)** de la corrida 7, escala **1 · MID**, movimiento **SALIDA**:

| Andén | Resultado |
|---|---|
| MID-3 (DESCENSO) | ✗ **T4**: un andén de descenso no admite salidas |
| CUN-1 | ✗ **T4**: no pertenece a la terminal de la escala |
| MID-1 (cupo 1) | ✓ Asignado de 08:40 a 09:00 |

Para ver el **cupo**, abre la **corrida 2** (Corridas → Detalle) y asígnale MID-1 en la salida:

- ✗ **T4**: cupo máximo (1) alcanzado. La corrida 1 ya ocupa MID-1 de 06:40 a 07:00 y la 2 lo necesitaría de 06:50 a 07:10.
- ✓ MID-2 (cupo 2) sí se asigna.

## 5. E5 · Vender boleto · T2 `trg_before_boleto_traslape`

**Venta de boletos**, corrida **1**, origen **1 · MID**, destino **3 · CUN**.

El asiento 1 aparece ocupado: pasa el mouse para ver que tiene dos boletos, 1→2 y 2→4 (comparten asiento porque no se traslapan).

1. Asiento **1**, pasajero Ricardo Herrera, descuento NINGUNO → ✗ **T2**: el asiento ya está ocupado en el tramo.
2. Asiento **5**, mismo pasajero → ✓ Venta registrada: folio `RM-…`, total $520.00 (tramos MID→VLD + VLD→CUN en primera clase).

Opcional, viaje redondo: asiento 6, Mateo Novelo (10 años) con descuento MENOR, o activa **Viaje redondo** con la corrida 4 y descuento REDONDO. Si el regreso falla, tampoco se vende la ida.

## 6. E6 · Cambiar asiento · T2 y T6 `trg_after_auditar_boleto`

En **Boletos de la corrida 1**, fila `RM-DEMO-0003` (Valeria, asiento 2) → **Cambiar asiento**. El mapa muestra su tramo (1→4).

1. Elige el asiento **1** → ✗ **T2**: ocupado.
2. Elige el asiento **13**, motivo "El pasajero pidió ventana" → ✓ asiento 2 → 13.
3. **Historial** → T6 registró `EMISION` y `CAMBIO_ASIENTO` con el motivo. El intento rechazado no aparece.

## 7. E7 · Documentar equipaje

Desde la tarjeta del boleto vendido en el paso 5, **Documentar equipaje →** (o **Equipaje** → buscar por folio):

- Descripción "Maleta negra", 15 kg → ✓ se genera el talón `TL-…` y el historial muestra `DOCUMENTADO` (T5 también audita el INSERT).

## 8. E8 · Cambiar estado del equipaje · T5 `trg_after_update_equipaje`

**Equipaje** → buscar por talón **TL-DEMO-0001**:

1. Nuevo estado **EN TRANSITO** ✓, luego **DESCARGADO** ✓.
2. **ENTREGADO** dejando vacío "Talón presentado" → ✗ **T5**: debe validarse el talón.
3. **ENTREGADO** con talón `TL-DEMO-0001` → ✓ entregado; queda la fecha de entrega y el historial completo (4 registros).

> La API no deja saltar estados (por ejemplo DOCUMENTADO → ENTREGADO): responde 422 antes de llegar a la base. Por eso primero se lleva la pieza a DESCARGADO.

## 9. E2 · Cancelar corrida · T1 `trg_after_cancelar_corrida`

**Corridas → Cancelar** en la corrida **1** y confirma. Aparece el recuadro **efecto de T1**:

| Recurso | Cambio |
|---|---|
| Boletos cancelados | 7 (los 6 del seed y el vendido en el paso 5) |
| Conductores liberados | Juan (titular) y María (relevo) |
| Autobús liberado | 101 |
| Andenes cancelados | MID-1 salida y PDC-2 llegada |
| Equipaje por devolver | TL-DEMO-0002, 0003, 0004 y la pieza del paso 7. TL-DEMO-0001 ya estaba entregada y no cambia |

Después de cancelar:

- **Corridas → Vender** en la corrida 1 (ya CANCELADA), cualquier asiento libre → ✗ **T2**: la corrida está CANCELADA y no admite boletos activos.
- Detalle de la **corrida 2** → Juan como RELEVO → ✓ ya está libre aunque la corrida 2 traslapaba con la 1.
- Historial de cualquier boleto de la corrida 1 → T6 registró la `CANCELACION` automática.

## 10. Evidencia sin interfaz

```powershell
.\api\db\tests\run_all.ps1
```
Pruebas SQL de los 7 triggers: 102 casos, cada uno en una transacción con rollback.

```powershell
cd api/backend; npm test
```
Pruebas de la API: 37 casos, cada endpoint con su caso válido y el 409 del trigger.

`api/backend/requests.http` tiene las mismas peticiones del guion para la extensión REST Client de VS Code.
