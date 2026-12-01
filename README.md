# Tablero Gerencial CDI

Tablero de resultados comerciales y financieros de Círculo de Importadores: ventas, ingresos cobrados, inversión en pauta y ROAS por proyecto.

**Proyectos**

| Botón | Qué incluye |
|---|---|
| Consolidado | Todos los proyectos juntos |
| Lanzamiento Octubre | Closer *Lanzamientos* del 29-oct al 25-nov |
| Lanzamiento México | Closer *Lanzamientos México* |
| Black Friday | Closer *Black Friday* |
| Lanzamiento Latam | Closer *Lanzamientos* desde el 26-nov |
| VSL High Ticket | Pagos de Karen Quintero, Wendy Ortiz, Yeisson Vélez y Lewin Palacios desde el 1-nov |

**Indicadores**

- **Ventas brutas:** valor total pactado de cada venta incluida.
- **Ingresos cobrados:** pagos registrados en Sales, sin duplicados, devoluciones ni registros sin soporte.
- **ROAS:** ingresos cobrados ÷ inversión en pauta.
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
| `data/config.json` | **TRM usada, inversión de cada proyecto y fecha de corte (`hasta`): edítalo aquí** |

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

Periodo: 29-oct al 30-nov-2026 (datos de Sales al 1-dic-2026).
