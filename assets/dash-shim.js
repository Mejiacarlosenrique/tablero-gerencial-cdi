// Mini motor del tablero: cálculos, dibujos y filtros en el navegador, sin dependencias externas.
(function () {
  const calcs = {}, draws = {}, onDatas = [], data = {};
  let params = {}, defaults = {}, cache = {}, frame = 0, ready = false;

  function render() {
    if (!ready) return;
    cache = {};
    onDatas.forEach((fn) => { try { fn(); } catch (e) { console.error('onData', e); } });
    Object.entries(draws).forEach(([name, fn]) => {
      document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
        if (el.closest('[hidden]')) return;
        try { fn(el); } catch (e) { console.error('dibujo ' + name, e); }
      });
    });
  }
  function schedule() { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); }

  window.dash = {
    colors: ['#FA5900', '#EFBC2A', '#2fe08a', '#9B8CFF', '#F8F5F2'],
    calc(id, def) { calcs[id] = def; },
    loader() {},
    draw(name, fn) { draws[name] = typeof fn === 'function' ? fn : (el) => (fn.update || fn.mount)(el); },
    onData(fn) { onDatas.push(fn); },
    params() { return params; },
    setParams(p) {
      params = Object.assign({}, params, p);
      Object.keys(p).forEach((k) => { if (p[k] === null) delete params[k]; });
      schedule();
    },
    resetParams() { params = Object.assign({}, defaults); schedule(); },
    setLink(name) { try { history.replaceState(null, '', '#' + name); } catch (e) { /* sin enlace */ } },
    data(id) {
      if (Object.prototype.hasOwnProperty.call(data, id)) return { status: 'ok', data: data[id] };
      const c = calcs[id];
      if (c) {
        if (!(id in cache)) cache[id] = c.fn(...(c.inputs || []).map((i) => window.dash.data(i).data));
        return { status: 'ok', data: cache[id] };
      }
      return { status: ready ? 'missing' : 'loading', data: [] };
    },
    refresh() {},
    _start(datasets, defaultParams) {
      Object.assign(data, datasets);
      defaults = Object.assign({}, defaultParams);
      params = Object.assign({}, defaultParams, params);
      ready = true;
      render();
    },
    _fail(msg) {
      document.querySelectorAll('[data-draw]').forEach((el) => { el.classList.remove('dash-skeleton'); });
      const p = document.getElementById('error-carga');
      if (p) { p.hidden = false; p.textContent = msg; }
    },
  };
  // En el celular el alto cambia al hacer scroll (barra del navegador): solo redibuja si cambia el ancho.
  let anchoPrevio = window.innerWidth, esperaResize = 0;
  window.addEventListener('resize', () => {
    clearTimeout(esperaResize);
    esperaResize = setTimeout(() => {
      if (Math.abs(window.innerWidth - anchoPrevio) < 2) return;
      anchoPrevio = window.innerWidth;
      schedule();
    }, 200);
  }, { passive: true });
})();
