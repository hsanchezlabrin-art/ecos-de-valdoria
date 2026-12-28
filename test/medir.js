// Mide el tiempo de GPU de la muestra por partes. Uso en la consola: await medir('alta')
window.medir = async (q, n = 12, soloTotal = false) => {
  window.PAUSE = true;
  const gl = SAMPLE.renderer.getContext(), e = gl.getExtension('EXT_disjoint_timer_query_webgl2'), z = (ms) => new Promise((r) => setTimeout(r, ms)), o = {};
  const t = async () => {
    const v = [];
    for (let i = 0; i < 3; i++) SAMPLE.step(0.016);
    for (let i = 0; i < n; i++) {
      const Q = gl.createQuery();
      gl.beginQuery(e.TIME_ELAPSED_EXT, Q);
      SAMPLE.step(0.016);
      gl.endQuery(e.TIME_ELAPSED_EXT);
      gl.flush();
      let k = 0;
      do await z(4); while (!gl.getQueryParameter(Q, gl.QUERY_RESULT_AVAILABLE) && k++ < 40);
      v.push(gl.getQueryParameter(Q, gl.QUERY_RESULT) / 1e6);
    }
    v.sort((a, b) => a - b);
    return +v[0].toFixed(1);
  };
  V.Gfx.setQuality(q);
  await z(50);
  o.todo = await t();
  if (soloTotal) return o.todo;
  const without = async (name, off, on) => { off(); o[`sin ${name}`] = await t(); on(); };
  const N = SAMPLE.natura.root;
  const parts = {};
  for (const c of N.children) (parts[c.name || '?'] = parts[c.name || '?'] || []).push(c);
  for (const [k, l] of Object.entries(parts)) await without(k, () => l.forEach((c) => (c.visible = false)), () => l.forEach((c) => (c.visible = true)));
  await without('pasto', () => (V.Gfx.grass.mesh.visible = false), () => (V.Gfx.grass.mesh.visible = true));
  await without('terreno', () => (V.G.world.terrain.visible = false), () => (V.G.world.terrain.visible = true));
  if (SAMPLE.dense) await without('suelo denso', () => (SAMPLE.dense.visible = false), () => (SAMPLE.dense.visible = true));
  await without('heroe', () => (SAMPLE.hero.root.visible = false), () => (SAMPLE.hero.root.visible = true));
  for (const k in V.Cine.on) await without(k, () => (V.Cine.on[k] = false), () => (V.Cine.on[k] = true));
  o.fin = await t();
  window.PAUSE = false;
  return JSON.stringify(o);
};
