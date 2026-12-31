// Oficios de los aldeanos: cada uno trabaja en lo suyo con sus herramientas, hace pausas, y para de
// trabajar cuando te acercas a hablarle. La cara (mirada, párpados, cejas y boca) también se mueve aquí.
(function () {
  const THREE = window.THREE;
  const G = V.G;
  const { sin, cos, abs, max, min, PI, hypot, acos, floor } = Math;
  const { estado, parpadeo, mirar, ojos, foco, brillo } = V.Vida.U;
  const lerp = (a, b, k) => a + (b - a) * k;
  const cl = (x, a = 0, b = 1) => min(b, max(a, x));
  const ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };

  // ---------- Brazos ----------
  const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _i = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), DOWN = new THREE.Vector3(0, -1, 0);
  // Brazo de dos huesos: lleva la mano al punto (x, y, z) del cuerpo, aunque el pecho esté inclinado
  function brazo(B, l, x, y, z, w) {
    if (!(w > 0.001)) return;
    const A = B[l + 'Arm'], F = B[l + 'Ante'], M = B[l + 'Mano'], s = A.position, l1 = -F.position.y, l2 = hypot(M.position.x, M.position.y, M.position.z);
    _i.copy(B.pecho.quaternion).invert();
    _v.set(x, y, z).sub(B.pecho.position).applyQuaternion(_i).sub(s);
    const D = cl(_v.length(), 0.12, (l1 + l2) * 0.998);
    _q.setFromUnitVectors(DOWN, _v.normalize());
    const a = acos(cl((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), b = PI - acos(cl((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1));
    A.quaternion.slerp(_q.multiply(_i.setFromEuler(_e.set(a, 0, 0))), w);
    F.quaternion.slerp(_q.setFromEuler(_e.set(-b, 0, 0)), w);
  }
  // Gira la muñeca para que lo que lleva en la mano apunte hacia (x, y, z) del cuerpo
  function apunta(B, l, x, y, z, w) {
    if (!(w > 0.001)) return;
    _i.copy(B.pecho.quaternion).multiply(B[l + 'Arm'].quaternion).multiply(B[l + 'Ante'].quaternion).invert();
    B[l + 'Mano'].quaternion.slerp(_q.setFromUnitVectors(Z, _v.set(x, y, z).normalize()).premultiply(_i), w);
  }

  // ---------- Tareas ----------
  // f(c, u, w): c es el cuerpo en este cuadro, u los segundos que lleva y w cuánto manda (0–1).
  // c.p inclina el pecho (va antes que los brazos) · c.b lleva una mano a un punto · c.a apunta lo que sostiene
  const TAREA = {
    martilla: { d: 7.4, f(c, u, w) {
      const f = (u / 1.05) % 1, n = floor(u / 1.05), sube = f < 0.52 ? ss(0, 0.52, f) : f < 0.66 ? 1 - ((f - 0.52) / 0.14) ** 2 : 0.10 * sin((PI * (f - 0.66)) / 0.34);
      c.p(0.30 - 0.20 * sube, 0.10 - 0.30 * sube);
      c.b('r', lerp(0.24, 0.48, sube), lerp(1.08, 1.98, sube), lerp(0.34, 0.14, sube));
      c.a('r', lerp(-0.23, 0.05, sube), lerp(-0.18, 0.95, sube), lerp(0.94, -0.30, sube));
      c.b('l', -0.16, 1.00, 0.56);
      c.cara(0.34, 0.05, f > 0.60 && f < 0.78 ? 0.9 : 0.25, -0.6);
      if (f > 0.65 && w > 0.6) c.una(n, () => brillo(c.m, 0.16, 0.90, 0.80, 0.10));
    } },
    seca: { d: 2.7, f(c, u) { c.b('l', 0.10 + sin(u * 3.2) * 0.07, 2.17, 0.36); c.cara(-0.12, 0, 0.8, 0.5); } },
    revisa: { d: 3.2, f(c, u) { c.p(0.26, 0); c.b('l', -0.16, 1.02, 0.54); c.cara(0.30, sin(u * 1.4) * 0.22, 0, 0.7); } },
    muele: { d: 6.5, f(c, u, w) {
      const a = u * 5.2;
      c.p(0.24 + sin(a) * 0.02, sin(a) * 0.05);
      c.b('r', 0.05 + sin(a) * 0.055, 1.12 + 0.015 * sin(a * 2), 0.50 + cos(a) * 0.055); c.a('r', sin(a) * 0.28, 1, -0.10 + cos(a) * 0.28);
      c.b('l', -0.19, 0.98, 0.45);
      c.cara(0.42, 0.03, 0.30, -0.3);
      if (w > 0.6) c.una(floor(u / 1.6), () => brillo(c.m, 0, 0.95, 0.52, 0.03));
    } },
    huele: { d: 3, f(c, u) { const e = sin(PI * cl(u / 3)); c.p(0.42 * e, 0); c.b('l', -0.12, lerp(1.0, 1.48, e), 0.50); c.cara(0.25, 0, 0.9 * e, 0.8 * e); } },
    hierbas: { d: 3.4, f(c, u) { const k = abs(sin(u * 1.85)); c.p(0.28, -0.12); c.b('l', lerp(-0.02, -0.36, k), lerp(1.12, 1.0, k), 0.46); c.cara(0.36, lerp(0, -0.4, k), 0.2, 0); } },
    bendice: { d: 5.5, f(c, u, w) {
      const y = 1.42 + sin(u * 1.6) * 0.07, r = 0.15 + sin(u * 2.4) * 0.03;
      c.p(-0.03, sin(u * 0.8) * 0.10);
      c.b('l', -r, y, 0.50); c.b('r', r, y, 0.50);
      c.cara(0.14, 0, 0.65, 0.5);
      if (w > 0.6) c.una(floor(u / 0.5), () => brillo(c.m, 0, y + 0.06, 0.52, 0.05));
    } },
    reza: { d: 3.6, f(c, u) { c.p(0.10, 0); c.b('l', -0.035, 1.38, 0.34); c.b('r', 0.035, 1.38, 0.34); c.cara(0.36, 0, 1, 0.3); } },
    frota: { d: 3.4, f(c, u) { const s = sin(u * 15) * 0.05; c.p(0.08, 0); c.b('l', -0.04, 1.36 + s, 0.40); c.b('r', 0.04, 1.36 - s, 0.40); c.cara(0.22, sin(u * 1.4) * 0.2, 0.35, -0.4); c.jaw(u > 2 ? 0.45 : 0); } },
    lee: { d: 6, f(c, u) {
      const v = u % 3, k = ss(2.3, 2.6, v) * ss(3, 2.75, v); // pasa la hoja
      c.p(0.04, 0.03);
      if (u > 1) c.b('r', lerp(0.16, -0.24, ss(2.4, 2.75, v)), 1.42 + 0.08 * k, 0.44, k);
      c.cara(0.40, -0.10 + sin(u * 2.6) * 0.09, 0.40, -0.2);
    } },
    explica: { d: 5, f(c, u) {
      c.p(-0.02, sin(u * 0.9) * 0.18);
      c.b('r', 0.40 + sin(u * 1.7) * 0.10, 1.78 + sin(u * 3.4) * 0.08, 0.36);
      c.cara(-0.04, sin(u * 0.9) * 0.5, 0, 0.6 + 0.4 * sin(u * 2.1)); c.habla();
    } },
    escribe: { d: 5.5, f(c, u) {
      const v = (u % 1.8) / 1.8;
      c.p(0.05, 0);
      c.b('r', lerp(-0.16, 0.06, v), 1.42 + abs(sin(u * 14)) * 0.012, 0.43); c.a('r', 0.35, 0.85, -0.25);
      c.cara(0.42, -0.06 + 0.08 * v, 0.40, -0.5);
    } },
    piensa: { d: 3.2, f(c, u) { c.p(-0.04, 0.05); c.b('r', 0.06, 1.72, 0.32); c.a('r', 0.3, 0.9, 0.3); c.cara(-0.16, 0.30 + sin(u) * 0.08, 0.2, 0.9); } },
    moneda: { d: 4.8, f(c, u, w) { // la lanza al aire y la mira girar
      const v = (u % 1.5) / 1.5, aire = v > 0.18 && v < 0.82 ? sin((PI * (v - 0.18)) / 0.64) : 0, y = 1.30 + 0.10 * ss(0, 0.18, v) * ss(0.35, 0.18, v);
      c.p(0, -0.06);
      c.b('r', 0.30, y, 0.46);
      c.obj('obj_moneda', 0.28, y + 0.075 + 0.62 * aire, 0.50, aire ? u * 16 : 0, 0.3);
      c.cara(0.18 - 0.38 * aire, 0.14, 0.1, 0.4 + 0.5 * aire);
    } },
    joya: { d: 5, f(c, u, w) { // la gira a contraluz
      c.p(-0.03, 0.05);
      c.b('r', 0.17, 1.76, 0.50); c.obj('obj_joya', 0.17, 1.81, 0.53, 0, u * 1.8);
      c.cara(0.05, 0.16, 0.45, 0.6);
      if (w > 0.6) c.una(floor(u / 1.1), () => brillo(c.m, 0.17, 1.92, 0.53, 0.03));
    } },
    caja: { d: 5, f(c, u) { // rebusca en la caja
      const s = sin(u * 4.6);
      c.p(0.42, sin(u * 1.5) * 0.12);
      c.b('l', -0.15 + s * 0.06, 1.02 + 0.06 * s, 0.56); c.b('r', 0.17 + s * 0.05, 1.02 - 0.06 * s, 0.56);
      c.cara(0.22, sin(u * 1.5) * 0.25, 0.2, -0.3);
    } },
    acomoda: { d: 4.6, f(c, u) { // ordena lo del mostrador
      const k = 0.5 + 0.5 * sin(u * 1.9);
      c.p(0.22, lerp(-0.2, 0.2, k));
      c.b('l', lerp(-0.42, -0.16, k), 1.18 + 0.08 * abs(cos(u * 1.9)), 0.64); c.b('r', lerp(0.12, 0.44, k), 1.18 + 0.08 * abs(cos(u * 1.9)), 0.64);
      c.cara(0.26, lerp(-0.3, 0.3, k), 0.2, 0);
    } },
    ofrece: { d: 3.6, f(c, u) { c.p(0.06, sin(u * 1.2) * 0.15); c.b('l', -0.46, 1.30, 0.46 + sin(u * 2.4) * 0.05); c.b('r', 0.46, 1.30, 0.46 + sin(u * 2.4) * 0.05); c.cara(-0.06, sin(u * 1.2) * 0.4, 0, 0.8); c.habla(); } },
    otea: { d: 4.4, f(c, u) { c.p(0.06, sin(u * 0.9) * 0.22); c.b('l', -0.13, 2.20, 0.40); c.cara(-0.02, sin(u * 0.9) * 0.45, 0.45, -0.3); } },
    firme: { d: 4, f(c, u) { c.p(-0.05, 0); c.b('r', 0.46, 1.06, 0.30); c.a('r', 0.05, 1, 0.12); c.b('l', -0.44, 0.98, 0.0); c.cara(-0.05, sin(u * 0.8) * 0.5, 0, 0); } },
    filo: { d: 5, f(c, u, w) { // pasa el paño por la hoja
      const k = 0.5 + 0.5 * sin(u * 2.6);
      c.p(0.10, 0.08);
      c.b('r', 0.30, 1.18, 0.40); c.a('r', -0.80, 0.55, 0.25);
      c.b('l', lerp(0.08, -0.26, k), lerp(1.34, 1.56, k), lerp(0.47, 0.53, k));
      c.cara(0.30, lerp(0.05, -0.30, k), 0.35, -0.2);
    } },
    esgrima: { d: 4.2, f(c, u) { // practica dos cortes lentos
      const v = u % 2.1, k = ss(0.1, 0.8, v) * ss(1.25, 1.0, v), z = ss(1.0, 1.25, v) * ss(2.0, 1.6, v);
      c.p(0.05 + 0.12 * z, 0.25 * k - 0.35 * z);
      c.b('r', lerp(0.46, 0.55, k) - 0.50 * z, lerp(1.15, 1.95, k), lerp(0.35, 0.15, k) + 0.25 * z); c.a('r', 0.1 * k - 0.9 * z, 0.3 + 0.7 * k, 0.8 - 0.9 * k);
      c.cara(0, 0, 0.3, -0.8);
    } },
    catalejo: { d: 6, f(c, u) { // el ojo en la punta y barre el horizonte
      const g = sin(u * 0.7) * 0.35;
      c.p(0.02, g);
      const s = sin(g), k = cos(g), x = 0.13, z = 0.62;
      c.b('l', -(x * k) + z * s, 2.03, x * s + z * k); c.a('l', s, 0.05, k);
      c.cara(0, 0, 0.35, -0.5);
    } },
    barre: { d: 6, f(c, u) {
      const s = sin(u * 3.0), dx = 0.30 + s * 0.22, n = hypot(dx, 0.92, 0.26);
      c.p(0.16, s * 0.12);
      const x = 0.20 + s * 0.05, y = 1.38, z = 0.40;
      c.b('r', x, y, z); c.a('r', dx, 0.92, -0.26);
      c.b('l', x - (dx / n) * 0.40, y - (0.92 / n) * 0.40, z + (0.26 / n) * 0.40);
      c.cara(0.36, -s * 0.18, 0.25, 0);
    } },
    apoya: { d: 3.6, f(c, u) { c.p(0.06, 0.05); c.b('r', 0.22, 1.42, 0.38); c.a('r', 0, 1, 0); c.b('l', 0.14, 1.50, 0.38); c.cara(-0.08, sin(u * 1.1) * 0.5, 0.3, 0.5); } },
    pregona: { d: 4.6, f(c, u) {
      c.p(-0.05, sin(u * 1.3) * 0.25);
      c.b('l', -0.46 + sin(u * 1.3) * 0.12, 1.72 + sin(u * 2.6) * 0.10, 0.44);
      c.cara(-0.12, sin(u * 1.3) * 0.5, 0, 0.8); c.habla(1);
    } },
    martillazo: { d: 3.2, f(c, u, w) { // a la una, a las dos…
      const f = (u / 0.95) % 1, n = floor(u / 0.95), s = f < 0.5 ? ss(0, 0.5, f) : 1 - cl((f - 0.5) / 0.12) ** 2;
      c.p(0.14 - 0.12 * s, 0);
      c.b('r', 0.20 + 0.10 * s, lerp(1.21, 1.62, s), lerp(0.42, 0.32, s)); c.a('r', 0, lerp(-0.08, 1, s), lerp(1, 0.15, s));
      c.b('l', -0.16, 1.08, 0.52);
      c.cara(0.16, 0, f > 0.55 && f < 0.75 ? 0.8 : 0, -0.3);
      if (f > 0.6 && w > 0.6) c.una(n, () => brillo(c.m, 0.20, 1.08, 0.69, 0.03));
    } },
    apunta: { d: 3.4, f(c, u) { c.p(0.08, 0.2); c.b('l', lerp(-0.18, -0.05, 0.5 + 0.5 * sin(u * 2)), 1.10, 0.56); c.cara(0.42, -0.12 + sin(u * 2) * 0.1, 0.35, -0.3); } },
    pausa: { d: 2.8, f() {} },
  };

  // Quién hace qué. pone: lo que tiene delante [objeto, x, z, escala, cuántos apilados] · r, l: lo que lleva en cada mano
  // [objeto, escala, corrimiento] · libro: lo sostiene siempre abierto con la izquierda
  const FRAGUA = { pone: ['obj_yunque', 0.10, 0.80, 1], r: ['arma_hammer', 0.58, 0] };
  const ATRIL = { pone: ['obj_atril', 0, 0.75, 1], r: ['obj_mazo', 1, 0] };
  const MORTERO = { pone: ['obj_mortero', 0, 0.52, 0.95], r: ['obj_maja', 1, 0] };
  const OFICIO = {
    herrero: { ...FRAGUA, hace: ['martilla', 'seca', 'revisa', 'pausa'] },
    herrera: { ...FRAGUA, hace: ['revisa', 'martilla', 'pausa', 'martilla', 'seca'] },
    sanadora: { ...MORTERO, hace: ['muele', 'hierbas', 'muele', 'huele', 'pausa'] },
    sanador_oasis: { ...MORTERO, hace: ['hierbas', 'muele', 'huele', 'seca', 'muele', 'pausa'] },
    sanador: { hace: ['bendice', 'reza', 'pausa', 'bendice', 'piensa'] },
    sanadora_nevada: { hace: ['frota', 'bendice', 'pausa', 'reza', 'frota'] },
    maestro: { libro: true, hace: ['lee', 'explica', 'lee', 'piensa'] },
    maestra: { libro: true, hace: ['explica', 'lee', 'piensa', 'explica', 'lee'] },
    mercader: { hace: ['acomoda', 'moneda', 'ofrece', 'pausa'] },
    corvin: { libro: true, r: ['obj_pluma', 1, 0.10], hace: ['escribe', 'piensa', 'escribe', 'otea2'] },
    nilo: { pone: ['obj_caja', 0, 0.68, 0.95, 2], hace: ['caja', 'frota', 'moneda', 'pausa'] },
    safira: { pone: ['obj_caja', 0, 0.68, 0.95, 2], hace: ['joya', 'caja', 'joya', 'ofrece'] },
    capitana: { hace: ['firme', 'otea', 'filo', 'firme'] },
    gremio: { hace: ['esgrima', 'firme', 'filo', 'otea'] },
    guia_nevada: { l: ['obj_catalejo', 1, -0.27], hace: ['catalejo', 'pausa', 'catalejo', 'firme'] },
    establo: { r: ['obj_escoba', 1, 0], palo: true, hace: ['barre', 'apoya', 'barre', 'seca'] },
    subasta_aldea: { ...ATRIL, hace: ['pregona', 'martillazo', 'apunta', 'pausa'] },
    subasta_ciudadela: { ...ATRIL, hace: ['apunta', 'pregona', 'martillazo', 'seca'] },
    subasta_nevada: { ...ATRIL, hace: ['pregona', 'apunta', 'martillazo', 'frota'] },
    subasta_oasis: { ...ATRIL, hace: ['martillazo', 'pregona', 'pausa', 'apunta'] },
  };
  TAREA.otea2 = { d: 3, f(c, u) { c.p(0, sin(u) * 0.15); c.cara(-0.05, sin(u * 1.2) * 0.6, 0.1, 0.3); } };

  function monta(m, id) {
    const O = OFICIO[id];
    if (!O || !m.fig || !m.fig.B.parpL) return;
    if (O.pone) {
      const [q, x, z, s, pisos = 1] = O.pone;
      for (let i = 0; i < pisos; i++) {
        const y = V.Figuras.solid(q, { lod: true, far: 1.4 });
        if (y) { y.position.set(x, i * 0.45 * s, z); y.rotation.y = pisos > 1 ? 0.14 - i * 0.24 : 0; y.scale.setScalar(s); m.root.add(y); }
      }
    }
    for (const l of ['r', 'l']) {
      if (!O[l]) continue;
      const [q, s, dy] = O[l], mano = new THREE.Group();
      const g = V.Figuras.solid(q, q.startsWith('arma_') ? { mats: { hoja: () => V.Pbr.part(0x8d949e, { vertexColors: true, flatShading: false, metalness: 0.3 }, 'metal') } } : {});
      if (!g) continue;
      mano.position.set(...m.grip);
      mano.rotation.x = PI / 2;
      g.scale.setScalar(s);
      g.position.y = dy;
      mano.add(g);
      (l === 'r' ? m.rHand : m.lHand).add(mano);
    }
    if (O.libro) {
      const g = V.Figuras.solid('obj_libro');
      if (g) { m.rig.add(g); m.libro = g; }
    }
    m.oficio = id;
    m.sueltos = {};
  }

  // Cosas que aparecen solo durante una tarea (la moneda, la joya)
  function suelto(m, id) {
    if (!(id in m.sueltos)) {
      const g = (m.sueltos[id] = V.Figuras.solid(id));
      if (g) m.rig.add(g);
    }
    return m.sueltos[id];
  }

  function persona(m, t, walk, atk) {
    const B = m.fig.B, e = estado(m, t), dt = e.dt, O = OFICIO[m.oficio];
    const ve = mirar(m, e, 2.05 * m.scale, 6.5, 0.95), atiende = t < (m.habla || 0);
    const p = foco(), d = p ? hypot(p.x - m.root.position.x, p.z - m.root.position.z) : 99;
    let ceja = 0, lid = 0, gx = 0, gy = 0, ocupado = 0, jaw = 0, dice = atiende ? 1 : 0;
    if (m.sueltos) for (const k in m.sueltos) if (m.sueltos[k]) m.sueltos[k].visible = false;
    if (O && walk < 0.3 && !(atk > 0)) {
      const parar = !V.Oficios.fija && (atiende || (ve && d < 4.6));
      e.of = (e.of || 0) + ((parar ? 0 : 1) - (e.of || 0)) * (1 - Math.exp(-dt * 4.5));
      if (V.Oficios.fija && e.tarea !== V.Oficios.fija) { e.tarea = V.Oficios.fija; e.r0 = t; }
      else if (!e.tarea) { e.ni = e.ni ?? floor(Math.random() * O.hace.length); e.tarea = O.hace[e.ni]; e.r0 = t; e.gn = -1; }
      if (parar && e.of < 0.05) e.r0 = t; // retoma la tarea desde el principio
      let T = TAREA[e.tarea], u = t - e.r0;
      if (u > T.d) { e.ni = ((e.ni || 0) + 1) % O.hace.length; e.tarea = V.Oficios.fija || O.hace[e.ni]; e.r0 = t; e.gn = -1; u = 0; T = TAREA[e.tarea]; }
      // El libro va siempre abierto en la mano izquierda; el palo de la escoba, siempre en pie
      if (O.libro && m.libro) {
        const y = 1.30 + sin(t * 1.9) * 0.006;
        brazo(B, 'l', -0.10, y - 0.05, 0.40, 1);
        m.libro.position.set(-0.10, y, 0.45);
        m.libro.rotation.set(-0.62, 0, 0);
      }
      if (O.palo) { brazo(B, 'r', 0.42, 1.36, 0.36, 1); apunta(B, 'r', 0.06, 1, 0, 1); }
      const w = e.of * ss(0, 0.5, u) * ss(T.d, T.d - 0.5, u);
      if (w > 0.001) {
        const P = B.pecho.rotation;
        T.f({
          m,
          p(x, y) { P.x += x * w; P.y += y * w; },
          b(l, x, y, z, k = 1) { brazo(B, l, x, y, z, w * k); },
          a(l, x, y, z) { apunta(B, l, x, y, z, w); },
          cara(x, y, l, c) { gx = x * w; gy = y * w; lid = l * w; ceja = c * w; },
          jaw(k) { jaw = k * w; },
          habla(k = 0.7) { dice = max(dice, k * w); },
          una(n, fn) { if (e.gn !== n) { e.gn = n; fn(); } },
          obj(id, x, y, z, rx, ry) { const g = suelto(m, id); if (g && w > 0.35) { g.visible = true; g.position.set(x, y, z); g.rotation.set(rx, ry, 0); g.scale.setScalar(ss(0.35, 0.7, w)); } },
        }, u, w);
        ocupado = T === TAREA.pausa ? 0 : w;
      }
    } else if (m.libro) brazo(B, 'l', -0.10, 1.25, 0.40, 1);
    const k = e.lw * (1 - ocupado);
    B.pecho.rotation.y += e.ly * 0.28 * k;
    B.head.rotation.y = B.head.rotation.y * (1 - 0.8 * k) + e.ly * 0.75 * k + gy;
    B.head.rotation.x += e.lp * 0.6 * k + gx;
    // Hablar: la boca sigue sílabas irregulares y la cabeza acompaña
    const sil = dice ? dice * abs(sin(t * 11)) * (0.35 + 0.65 * abs(sin(t * 3.7 + 1))) * (sin(t * 1.9) > -0.75) : 0;
    e.boca = (e.boca || 0) + (max(sil, jaw) - (e.boca || 0)) * (1 - Math.exp(-dt * 24));
    B.labio.scale.set(1 - 0.18 * e.boca, 0.16 + 0.95 * e.boca, 1);
    B.boca.rotation.x = 0.16 * e.boca;
    if (atiende) { B.head.rotation.x += sin(t * 3.7) * 0.05; B.head.rotation.z += sin(t * 2.3) * 0.05; ceja += 0.4 + 0.6 * sin(t * 2.1); }
    if (ve && !e.vio) { e.vio = true; e.sorp = t; }
    if (!ve && d > 9) e.vio = false;
    const so = t - (e.sorp ?? -9);
    if (so < 1.2) ceja += sin((PI * so) / 1.2);
    e.ce = (e.ce || 0) + (ceja - (e.ce || 0)) * (1 - Math.exp(-dt * 12));
    B.cejas.position.y = B.cejas.userData.rest.y + 0.020 * e.ce;
    const hu = t - e.hit;
    ojos(B, max(lid, parpadeo(e, t), hu > 0 && hu < 0.28 ? 1 : 0));
  }

  V.Oficios = { persona, monta, OFICIO, TAREA, fija: null };
})();
