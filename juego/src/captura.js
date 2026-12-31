// Movimientos capturados a personas reales (captura_datos.js), llevados a cualquier esqueleto del juego:
// el de 24 huesos de los héroes y el de las figuras esculpidas de pie. Cada hueso copia el giro del
// hueso humano equivalente; si en reposo apuntan a lugares distintos, se corrige la diferencia.
(function () {
  const THREE = window.THREE;
  const D = V.CapturaDatos;
  if (!D) return;
  const N = D.huesos.length;
  const IX = Object.fromEntries(D.huesos.map((n, i) => [n, i]));
  const REST = Object.fromEntries(Object.entries(D.reposo).map(([k, v]) => [k, new THREE.Vector3(...v)]));
  const nums = (s, k) => {
    const b = atob(s), u = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return Float32Array.from(new Int16Array(u.buffer), (v) => v / k);
  };
  const C = {};
  const clip = (n) => C[n] || (C[n] = { ...D.clips[n], q: nums(D.clips[n].q, 32767), h: nums(D.clips[n].h, 8192) });
  const at = (c, f, name, q) => q.fromArray(c.q, (f * N + IX[name]) * 4).normalize();

  // ---------- Héroes (glTF) ----------
  const HERO = {
    Hips: 'hips', Spine02: 'sp0', Spine01: 'sp1', Spine: 'sp2', neck: 'neck', Head: 'head',
    LeftShoulder: 'lSho', LeftArm: 'lArm', LeftForeArm: 'lFore', LeftHand: 'lHand', RightShoulder: 'rSho', RightArm: 'rArm', RightForeArm: 'rFore', RightHand: 'rHand',
    LeftUpLeg: 'lUp', LeftLeg: 'lLeg', LeftFoot: 'lFoot', LeftToeBase: 'lToe', RightUpLeg: 'rUp', RightLeg: 'rLeg', RightFoot: 'rFoot', RightToeBase: 'rToe',
  };
  const NEXT = { LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase' };

  // abre: cuánto se separan los brazos del cuerpo (radianes), para razas anchas
  function heroClips(scene, names, abre = 0) {
    let mesh = null;
    scene.traverse((o) => { if (o.isSkinnedMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
    if (!mesh) return {};
    scene.updateMatrixWorld(true);
    const R = {}, p = new THREE.Vector3(), s = new THREE.Vector3(), m4 = new THREE.Matrix4();
    mesh.skeleton.bones.forEach((b, i) => {
      const q = new THREE.Quaternion();
      m4.copy(mesh.skeleton.boneInverses[i]).invert().decompose(p, q, s);
      R[b.name] = { b, q, p: p.clone() };
    });
    if (!R.Hips) return {};
    const order = [];
    R.Hips.b.traverse((o) => { if (R[o.name] && HERO[o.name]) order.push(o.name); });
    const fix = {};
    for (const n of order) {
      const c = NEXT[n], j = HERO[n];
      fix[n] = new THREE.Quaternion();
      if (c && R[c] && REST[j]) fix[n].setFromUnitVectors(R[c].p.clone().sub(R[n].p).normalize(), REST[j]);
      fix[n].multiply(R[n].q);
    }
    const root = R.Hips.b.parent.getWorldQuaternion(new THREE.Quaternion());
    const rest = R.Hips.b.position, out = {}, q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), ax = new THREE.Vector3(1, 0, 0), open = new THREE.Quaternion();
    for (const name of names) {
      const c = clip(name), back = c.tipo === 'ida', n = back ? c.n * 2 - 1 : c.tipo === 'ciclo' ? c.n + 1 : c.n;
      const T = Float32Array.from({ length: n }, (_, i) => i / c.fps), val = Object.fromEntries(order.map((k) => [k, new Float32Array(n * 4)])), hp = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const f = back ? (i < c.n ? i : 2 * c.n - 2 - i) : i % c.n, W = {};
        for (const k of order) {
          at(c, f, HERO[k], q);
          if (abre && /Arm$/.test(k)) q.premultiply(open.setFromAxisAngle(z, k.startsWith('L') ? abre : -abre));
          if (name === 'tajo' && /[tf]Arm$/.test(k)) q.premultiply(open.setFromAxisAngle(ax, -0.32)); // cabezas grandes: las manos pasan por encima
          W[k] = q.clone().multiply(fix[k]);
          const up = R[k].b.parent;
          const inv = (W[up.name] || (R[up.name] ? R[up.name].q : root)).clone().invert();
          const l = inv.multiply(W[k]), a = val[k];
          if (i && a[i * 4 - 4] * l.x + a[i * 4 - 3] * l.y + a[i * 4 - 2] * l.z + a[i * 4 - 1] * l.w < 0) l.set(-l.x, -l.y, -l.z, -l.w);
          l.toArray(a, i * 4);
        }
        const go = c.tipo === 'uno' ? 0.45 * rest.y : 0;
        hp[i * 3] = rest.x + c.h[f * 3] * go;
        hp[i * 3 + 1] = rest.y * c.h[f * 3 + 1];
        hp[i * 3 + 2] = rest.z + c.h[f * 3 + 2] * go;
      }
      const tr = order.map((k) => new THREE.QuaternionKeyframeTrack(`${k}.quaternion`, T, val[k]));
      tr.push(new THREE.VectorKeyframeTrack('Hips.position', T, hp));
      out[name] = new THREE.AnimationClip(name, T[n - 1], tr);
    }
    return out;
  }

  // ---------- Figuras esculpidas de pie ----------
  // Sus brazos cuelgan en reposo y llevan el arma en la mano de +x: se usa la captura en espejo
  const FIG = [
    ['pecho', 'sp2', null], ['head', 'head', 'pecho'],
    ['lArm', 'lArm', 'pecho', 1], ['lAnte', 'lFore', 'lArm', 1], ['lMano', 'lHand', 'lAnte', 1], ['rArm', 'rArm', 'pecho', 1], ['rAnte', 'rFore', 'rArm', 1], ['rMano', 'rHand', 'rAnte', 1],
    ['lLeg', 'lUp', null, 1], ['lPie', 'lLeg', 'lLeg', 1], ['lTob', 'lFoot', 'lPie'], ['rLeg', 'rUp', null, 1], ['rPie', 'rLeg', 'rLeg', 1], ['rTob', 'rFoot', 'rPie'],
  ];
  const DOWN = new THREE.Vector3(0, -1, 0), RAISE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.55), figs = {};
  function figClip(name) {
    if (figs[name]) return figs[name];
    const c = clip(name), out = { n: c.n, fps: c.fps, tipo: c.tipo, vel: c.vel, dur: c.n / c.fps, h: c.h, B: {} };
    const fix = {};
    for (const [b, j, , down] of FIG) {
      fix[b] = new THREE.Quaternion();
      if (down) { const r = REST[j].clone(); r.x *= -1; fix[b].setFromUnitVectors(DOWN, r); }
      out.B[b] = [];
    }
    for (let f = 0; f < c.n; f++) {
      const W = {};
      for (const [b, j, up] of FIG) {
        const q = at(c, f, j, new THREE.Quaternion());
        q.set(q.x, -q.y, -q.z, q.w);
        if (name === 'tajo' && /A(rm|nte)$/.test(b)) q.premultiply(RAISE); // el arma pasa por encima de la cabeza
        q.multiply(fix[b]);
        W[b] = q;
        const l = up ? W[up].clone().invert().multiply(q) : q.clone(), prev = out.B[b][f - 1];
        if (prev && prev.dot(l) < 0) l.set(-l.x, -l.y, -l.z, -l.w);
        out.B[b].push(l);
      }
    }
    return (figs[name] = out);
  }
  const _q = new THREE.Quaternion();
  // Lleva los huesos B hacia el movimiento en el segundo t, con peso w. Devuelve la altura de la
  // cadera en ese instante (1 = de pie)
  function pose(B, name, t, w, only) {
    const c = figClip(name);
    let x = t * c.fps, a, b;
    if (c.tipo === 'ciclo') { x = ((x % c.n) + c.n) % c.n; a = Math.floor(x) % c.n; b = (a + 1) % c.n; }
    else {
      if (c.tipo === 'ida') { const L = c.n - 1; x = ((x % (2 * L)) + 2 * L) % (2 * L); if (x > L) x = 2 * L - x; }
      x = Math.min(c.n - 1, Math.max(0, x)); a = Math.floor(x); b = Math.min(c.n - 1, a + 1);
    }
    const k = x - Math.floor(x);
    for (const [n] of FIG) if (B[n] && (!only || only.test(n))) B[n].quaternion.slerp(_q.copy(c.B[n][a]).slerp(c.B[n][b], k), w);
    return c.h[a * 3 + 1] * (1 - k) + c.h[b * 3 + 1] * k;
  }

  // Metros por segundo a los que avanza un modelo, medidos de su propia posición
  function speed(m, dt) {
    const p = m.root.position, l = m.lastPos || (m.lastPos = p.clone());
    if (dt > 0) {
      const v = Math.hypot(p.x - l.x, p.z - l.z) / dt;
      m.vel = (m.vel || 0) + ((v > 40 ? 0 : v) - (m.vel || 0)) * Math.min(1, dt * 8);
      l.copy(p);
    }
    return m.vel || 0;
  }

  V.Captura = { heroClips, pose, speed, info: (n) => D.clips[n] };
})();
