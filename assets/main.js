// Carga los datos del repositorio y arranca el tablero.
(async function () {
  const leer = async (f) => {
    const r = await fetch('data/' + f, { cache: 'no-store' });
    if (!r.ok) throw new Error('No se pudo leer data/' + f);
    return r.json();
  };
  try {
    const [ventas, pagos, fuentes, grou, trm, config] = await Promise.all(
      ['ventas.json', 'pagos.json', 'fuentes.json', 'grou.json', 'trm.json', 'config.json'].map(leer));
    const proyecto = (location.hash || '').slice(1);
    dash._start(
      { ventas, pagos, fuentes, grou, trm, inversiones: config.inversiones || [] },
      {
        trm: Number(config.trm) || 3495.77,
        desde: '0000-01-01',
        hasta: config.hasta || '2026-11-30',
        proyecto: ['oct', 'mx', 'bf', 'latam', 'vsl'].includes(proyecto) ? proyecto : 'total',
        estado: 'Incluida',
      });
  } catch (e) {
    dash._fail('No se pudieron cargar los datos. Abre el tablero desde un servidor web (ver README).');
    console.error(e);
  }
})();
