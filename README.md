# Tablero Gerencial CDI

Tablero de resultados comerciales y financieros de Círculo de Importadores: vendido, recaudado, pendiente, inversión en pauta y ROAS por lanzamiento, con el recaudo separado por el mes real de cada pago.

**Proyectos**

| Botón | Qué incluye |
|---|---|
| Consolidado | Todos los proyectos juntos |
| Lanzamiento Octubre | Closer *Lanzamientos* del 29-oct al 25-nov |
| Lanzamiento México | Closer *Lanzamientos México* |
| Black Friday | Closer *Black Friday* |
| Lanzamiento Latam | Closer *Lanzamientos* desde el 26-nov |
| VSL High Ticket | Pagos de Karen Quintero, Wendy Ortiz, Yeisson Vélez y Lewin Palacios desde el 1-nov |

**Periodo**

| Botón | Qué suma |
|---|---|
| Todo el histórico | Todo lo vendido y recaudado desde el inicio (vistas generales) |
| Recaudo octubre / noviembre / diciembre… | Solo el dinero que entró en ese mes. Aparece un botón por cada mes con pagos |

Una venta de octubre pagada en noviembre sigue siendo del Lanzamiento Octubre, pero su pago cuenta en noviembre. Cada cuota cuenta en el mes en que se recibió. Enlaces directos: `#oct-2026-11`, `#latam-2026-12`, `#total-2026-11`.

**Indicadores**

- **Total vendido:** valor total pactado de cada venta incluida.
- **Recaudado (en caja):** pagos registrados en Sales Records con su fecha real de pago, sin duplicados, devoluciones ni registros sin soporte.
- **Pendiente:** saldo de cuotas que muestra High Ventas. **% recaudo:** recaudado de esas ventas ÷ total vendido.
- **ROAS:** recaudado ÷ inversión en pauta.
- Todo se convierte a COP y USD con la TRM de `data/config.json`.

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | La página |
| `assets/app.js` | Cálculos, gráficos y tablas |
| `assets/dash-shim.js` | Motor que conecta datos, cálculos y dibujos |
| `assets/main.js` | Carga los archivos de `data/` |
| `data/ventas.json` | Cada venta de High Ventas con su estado (incluida, duplicada, devolución, sin soporte, pendiente) |
| `data/pagos.json` | Cada pago de Sales Records |
| `data/fuentes.json` | Informe VSL por fuente (workshops, webinar, diagnóstico, orgánico) |
| `data/grou.json` | Resumen del export de Grou por proyecto (28-oct al 30-nov) |
| `data/trm.json` | TRM oficial de la Superfinanciera (datos.gov.co) |
| `data/config.json` | **TRM usada e inversión de cada lanzamiento: edítalo aquí** |

## Cambiar la inversión o la TRM

Edita `data/config.json`. Cada inversión lleva `proyecto` (`oct`, `mx`, `bf`, `latam`, `vsl`), `monto`, `moneda` (`COP` o `USD`), `fecha` y `nota`. Los indicadores se recalculan al recargar la página.

## Verlo en tu computador

La página lee los datos con `fetch`, así que necesita un servidor web (abrir el archivo directo no funciona):

```bash
cd tablero-gerencial-cdi
python3 -m http.server 8000
```

Luego abre http://localhost:8000. Para ir directo a un proyecto: `http://localhost:8000/#vsl` (también `#oct`, `#mx`, `#bf`, `#latam`).

## Publicación

El tablero está publicado en GitHub Pages: https://mejiacarlosenrique.github.io/tablero-gerencial-cdi/

El repositorio y la página son **públicos** e incluyen nombres de clientes y montos: cualquiera con el enlace puede verlos.

Periodo: desde el 29-oct-2026, todo el histórico (datos de Sales al 3-dic-2026, último pago registrado el 2-dic).
