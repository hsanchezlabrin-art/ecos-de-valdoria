// Pasa a todos los monstruos, mascotas y aldeanos por cada una de sus conductas, una pelea, la muerte y
// la vuelta a la vida, y avisa de errores o posiciones imposibles. En la muestra: await probarVida()
window.probarVida = async () => {
  const D = V.Data, M = V.Models, G = V.G, T = V.Vida.tablas, R = { sinVida: [], err: {}, mal: [] };
  const ids = [...Object.keys(D.MOBS), ...Object.keys(D.PETS).flatMap((k) => ['pet', 'mount', 'glider'].map((f) => `${k}_${f}`)), ...D.NPCS.filter((d) => !d.prop).map((d) => `npc_${d.id}`)];
  const ms = ids.map((id) => [id, window.crea(id)]);
  for (let i = 0; i < 150 && ms.some(([, m]) => !m.fig || !m.fig.ready); i++) await new Promise((r) => setTimeout(r, 100));
  const malo = (m) => {
    let b = null;
    m.root.traverse((o) => {
      if (!o.isMesh) for (const v of [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()]) if (!Number.isFinite(v)) b = o.name || '?';
    });
    return b;
  };
  for (const [id, m] of ms) {
    if (!m.fig) { R.err[id] = 'sin figura'; continue; }
    if (!m.fig.B.parpL) R.sinVida.push(id);
    const ve = (que) => { const b = malo(m); if (b) R.mal.push(`${id}:${que}:${b}`); };
    const pasa = (n, walk = 0, atk = 0) => { for (let k = 0; k < n; k++) { G.time += 1 / 30; M.animateModel(m, G.time, walk, atk, 0); } };
    try {
      const gente = !!m.fig.B.cejas, F = gente ? V.Oficios : V.Vida;
      G.time += 50;
      const l = gente ? V.Oficios.OFICIO[id.slice(4)]?.hace : m.kind === 'hum' ? T.DE_PIE[id]?.l : m.kind === 'quad' ? (T.COSTUMBRES[id] || T.COSTUMBRES.montura).l : T.BLANDOS[id]?.l;
      if (!l) R.err[id] = 'sin costumbres';
      for (const h of new Set(l || [])) {
        F.fija = h;
        if (m.vida) { m.vida.hace = null; m.vida.prox = 0; }
        pasa(90);
        ve(h);
      }
      F.fija = null;
      if (gente) { m.habla = G.time + 3; pasa(60); ve('habla'); continue; }
      m.alerta = true;
      for (let k = 0, a = 0; k < 120; k++) { if (k % 50 === 20) a = 1; if (k === 60) V.Vida.golpe(m); pasa(1, k > 90 ? 1 : 0, a); a = Math.max(0, a - 0.073); }
      ve('lucha');
      for (let k = 0; k < 70; k++) { G.time += 1 / 30; M.animateDeath(m, Math.min(1, k / 12 + 0.01)); }
      ve('cae');
      M.animateDeath(m, 0);
      m.alerta = false;
      pasa(30);
      ve('revive');
      if (m.dying || Math.abs(m.rig.scale.x / m.scale - 1) > 0.25 || Math.abs(m.rig.rotation.z) > 0.3) R.mal.push(`${id}: no vuelve a su sitio`);
    } catch (e) { R.err[id] = `${e.message} ${(e.stack || '').split('\n')[1]}`; }
  }
  V.Vida.fija = V.Oficios.fija = null;
  return JSON.stringify({ modelos: ms.length, ...R });
};
