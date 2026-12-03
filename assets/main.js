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
    // Enlaces tipo #oct, #oct-2026-11 o #total-2026-12
    const [proyecto, ...resto] = (location.hash || '').slice(1).split('-');
    const mes = resto.join('-');
    dash._start(
      { ventas, pagos, fuentes, grou, trm, inversiones: config.inversiones || [] },
      {
        trm: Number(config.trm) || 3468.37,
        proyecto: ['oct', 'mx', 'bf', 'latam', 'vsl'].includes(proyecto) ? proyecto : 'total',
        mes: /^\d{4}-\d{2}$/.test(mes) ? mes : 'todo',
        estado: 'Incluida',
      });
  } catch (e) {
    dash._fail('No se pudieron cargar los datos. Abre el tablero desde un servidor web (ver README).');
    console.error(e);
  }
})();
