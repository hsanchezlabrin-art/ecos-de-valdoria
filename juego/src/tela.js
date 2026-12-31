// Tela simulada: capas y banderas. Cada paño es una malla de puntos unidos por hilos (Verlet) que
// cae, ondea con el viento y no atraviesa la espalda. Se calcula en coordenadas del mundo, así
// reacciona sola a correr, girar y saltar. Solo lo usa el cliente.
(function () {
  const THREE = window.THREE;
  const G = V.G;
  const cloths = new Set();
  const STEP = 1 / 60;
  const RANGE = { baja: 12, media: 24, alta: 40, ultra: 60 }; // más lejos queda quieta
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _inv = new THREE.Matrix4(), _n = new THREE.Vector3(), _o = new THREE.Vector3();

  // w × h metros. flag: sujeta por el costado (bandera) en vez de por arriba (capa). La capa cuelga
  // hacia abajo desde el origen y la espalda queda hacia +z.
  function create(w, h, material, { flag = false, nx = flag ? 11 : 7, ny = flag ? 7 : 10, flare = flag ? 1 : 1.3 } = {}) {
    const n = nx * ny, rest = new Float32Array(n * 3), idx = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1), v = j / (ny - 1), k = j * nx + i;
      rest[k * 3] = flag ? u * w : (u - 0.5) * w * (1 + (flare - 1) * v);
      rest[k * 3 + 1] = -v * h;
      rest[k * 3 + 2] = flag ? 0 : -0.03 * Math.cos((u - 0.5) * 3) - v * 0.18 * h;
      if (i < nx - 1 && j < ny - 1) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(rest.slice(), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('rest', new THREE.BufferAttribute(rest, 3)); // el tejido se dibuja según el paño estirado
    geo.setIndex(idx);
    geo.computeVertexNormals();
    material.flatShading = false;
    if (material.userData.pbr) material.defines.TELA = 1;
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    // Hilos: vecinos, diagonales y uno de por medio (da cuerpo y evita que se arrugue como papel)
    const links = [];
    const link = (a, b, k) => links.push([a, b, Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]), k]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      if (i + 1 < nx) link(k, k + 1, 1);
      if (j + 1 < ny) link(k, k + nx, 1);
      if (i + 1 < nx && j + 1 < ny) link(k, k + nx + 1, 0.5), link(k + 1, k + nx, 0.5);
      if (i + 2 < nx) link(k, k + 2, 0.18);
      if (j + 2 < ny) link(k, k + nx * 2, 0.18);
    }
    const pinned = (k) => (flag ? k % nx === 0 : k < nx);
    const c = { mesh, geo, rest, links, pinned: Uint8Array.from({ length: n }, (_, k) => (pinned(k) ? 1 : 0)), n, nx, p: new Float32Array(n * 3), q: new Float32Array(n * 3), flag, acc: 0, live: false, seed: Math.random() * 9 };
    mesh.userData.tela = c;
    cloths.add(c);
    return mesh;
  }

  function reset(c) {
    for (let k = 0; k < c.n; k++) {
      _v.fromArray(c.rest, k * 3).applyMatrix4(c.mesh.matrixWorld);
      _v.toArray(c.p, k * 3);
      _v.toArray(c.q, k * 3);
    }
    c.live = true;
  }

  function step(c, m, t) {
    const { p, q, n } = c, gust = 0.55 + 0.45 * Math.sin(t * 0.9 + c.seed) * Math.sin(t * 0.37 + 1), W = c.flag ? 9 : 1.3;
    for (let k = 0; k < n; k++) {
      const a = k * 3;
      if (c.pinned[k]) {
        _v.fromArray(c.rest, a).applyMatrix4(m);
        p[a] = q[a] = _v.x;
        p[a + 1] = q[a + 1] = _v.y;
        p[a + 2] = q[a + 2] = _v.z;
        continue;
      }
      const x = p[a], y = p[a + 1], z = p[a + 2], f = Math.sin(t * 5.3 + x * 2.1 + y * 3.7 + c.seed), g = Math.cos(t * 4.1 + z * 2.6 + y * 2.9);
      const d = c.flag ? 0.975 : 0.955;
      p[a] += (x - q[a]) * d + W * gust * (0.85 + f * 0.5) * STEP * STEP;
      p[a + 1] += (y - q[a + 1]) * d + (c.flag ? -3.2 : -9.8) * STEP * STEP;
      p[a + 2] += (z - q[a + 2]) * d + W * gust * (0.35 + g * 0.7) * STEP * STEP;
      q[a] = x;
      q[a + 1] = y;
      q[a + 2] = z;
    }
    for (let it = 0; it < 4; it++) {
      for (const [a, b, L, s] of c.links) {
        const i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.hypot(dx, dy, dz) || 1e-6, wa = c.pinned[a] ? 0 : 1, wb = c.pinned[b] ? 0 : 1;
        if (!(wa + wb)) continue;
        const e = ((l - L) / l) * s / (wa + wb);
        p[i] += dx * e * wa; p[i + 1] += dy * e * wa; p[i + 2] += dz * e * wa;
        p[j] -= dx * e * wb; p[j + 1] -= dy * e * wb; p[j + 2] -= dz * e * wb;
      }
      // La espalda: ningún punto pasa hacia adelante de ella (inclinada hacia atrás para librar las piernas)
      if (!c.flag) for (let k = c.nx; k < n; k++) {
        const a = k * 3, d = (p[a] - _o.x) * _n.x + (p[a + 1] - _o.y) * _n.y + (p[a + 2] - _o.z) * _n.z;
        if (d > 0) { p[a] -= _n.x * d; p[a + 1] -= _n.y * d; p[a + 2] -= _n.z * d; }
      }
    }
  }

  function update(dt, center) {
    const R = RANGE[V.Gfx.quality];
    for (const c of cloths) {
      let top = c.mesh;
      while (top.parent) top = top.parent;
      if (!top.isScene) { // se quitó la armadura o el personaje se fue
        c.live = false;
        if (c.seen) { cloths.delete(c); c.geo.dispose(); }
        continue;
      }
      c.seen = true;
      c.mesh.updateWorldMatrix(true, false);
      const m = c.mesh.matrixWorld;
      _w.setFromMatrixPosition(m);
      if (top === G.scene && center && Math.hypot(_w.x - center.x, _w.z - center.z) > R) {
        if (c.live) { c.live = false; c.geo.attributes.position.array.set(c.rest); c.geo.attributes.position.needsUpdate = true; c.geo.computeVertexNormals(); }
        continue;
      }
      _v.fromArray(c.p, 0);
      if (!c.live || _v.distanceTo(_n.fromArray(c.rest, 0).applyMatrix4(m)) > 2) reset(c);
      _n.set(0, -0.16, 1).transformDirection(m);
      _o.copy(_w);
      c.acc = Math.min(c.acc + dt, STEP * 3);
      while (c.acc >= STEP) {
        step(c, m, G.time);
        c.acc -= STEP;
      }
      _inv.copy(m).invert();
      const out = c.geo.attributes.position;
      for (let k = 0; k < c.n; k++) _v.fromArray(c.p, k * 3).applyMatrix4(_inv).toArray(out.array, k * 3);
      out.needsUpdate = true;
      c.geo.computeVertexNormals();
    }
  }

  // ---------- Faldas y túnicas ----------
  // La malla esculpida se conserva: en vez de moverse de una pieza, sus vértices cuelgan de un anillo de
  // tiras (dos huesos cada una) que se simulan como hilos: caen, se quedan atrás al correr, las empujan
  // las rodillas y el viento, y no pasan del suelo.
  const NS = 8, skirts = new Set();
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _pq = new THREE.Quaternion(), _s = new THREE.Vector3();

  // Reparte los pesos: cada vértice de la falda (el que diga `is`) pasa a las dos tiras más cercanas.
  // Medidas en el espacio de la malla: c = centro, top/bot = alturas, base = índice del primer hueso nuevo
  function weigh(geo, is, c, top, bot, base) {
    const pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
    const I = new Uint16Array(pos.count * 4), W = new Float32Array(pos.count * 4), w = [0, 0, 0, 0], ix = [0, 0, 0, 0];
    let n = 0;
    for (let i = 0; i < pos.count; i++) {
      ix[0] = si.getX(i); ix[1] = si.getY(i); ix[2] = si.getZ(i); ix[3] = si.getW(i);
      w[0] = sw.getX(i); w[1] = sw.getY(i); w[2] = sw.getZ(i); w[3] = sw.getW(i);
      const y = pos.getY(i), h = (top - y) / (top - bot), f = h > -0.05 ? is(ix, w, pos.getX(i), y, pos.getZ(i)) : 0;
      if (f > 0.001) {
        n++;
        const a = ((Math.atan2(pos.getX(i) - c.x, pos.getZ(i) - c.z) / (Math.PI * 2) + 1) % 1) * NS, i0 = Math.floor(a) % NS, i1 = (i0 + 1) % NS, u = a - Math.floor(a);
        const lo = Math.min(1, Math.max(0, (h - 0.40) / 0.25)); // bisagra a media falda
        const e = [[base + i0 * 2, (1 - u) * (1 - lo)], [base + i1 * 2, u * (1 - lo)], [base + i0 * 2 + 1, (1 - u) * lo], [base + i1 * 2 + 1, u * lo]].map(([b, v]) => [b, v * f]);
        if (f < 0.999) for (let k = 0; k < 4; k++) if (w[k] > 0) e.push([ix[k], w[k] * (1 - f)]);
        e.sort((p, q) => q[1] - p[1]);
        const sum = e.slice(0, 4).reduce((s, q) => s + q[1], 0) || 1;
        for (let k = 0; k < 4; k++) { I[i * 4 + k] = e[k] ? e[k][0] : 0; W[i * 4 + k] = e[k] ? e[k][1] / sum : 0; }
      } else for (let k = 0; k < 4; k++) { I[i * 4 + k] = ix[k]; W[i * 4 + k] = w[k]; }
    }
    if (!n) return false;
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    return true;
  }

  // Crea las tiras. parent: hueso del que cuelga · m4: del espacio de la malla (en reposo) al del padre ·
  // c, top, bot, r0, r1: forma en el espacio de la malla · legs: [[muslo, rodilla, tobillo], …] · root: modelo
  function strands(parent, m4, { c, top, bot, r0, r1, legs, root, k = 1 }) {
    const bones = [], S = [], rot = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    m4.decompose(pos, rot, scl);
    for (let i = 0; i < NS; i++) {
      const a = (i / NS) * Math.PI * 2, dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const P = [0, 0.52, 1].map((h) => new THREE.Vector3(c.x + dir.x * (r0 + (r1 - r0) * h), top + (bot - top) * h, c.z + dir.z * (r0 + (r1 - r0) * h)));
      const A = new THREE.Bone(), B = new THREE.Bone();
      A.name = `tira${i}a`;
      B.name = `tira${i}b`;
      A.position.copy(P[0]).applyMatrix4(m4);
      A.quaternion.copy(rot);
      A.scale.copy(scl);
      B.position.subVectors(P[1], P[0]); // hijo: ya en ejes de la malla
      parent.add(A);
      A.add(B);
      bones.push(A, B);
      S.push({ A, B, a0: A.position.clone(), qA: rot.clone(), d1: P[1].clone().sub(P[0]), d2: P[2].clone().sub(P[1]), p: [new THREE.Vector3(), new THREE.Vector3()], q: [new THREE.Vector3(), new THREE.Vector3()] });
    }
    const f = { parent, S, bones, rest: rot, legs, root, k, acc: 0, live: false, seed: Math.random() * 9 };
    skirts.add(f);
    const inv = [];
    for (const s of S) for (const b of [s.A, s.B]) {
      const at = b === s.A ? s.a0.clone().applyMatrix4(m4.clone().invert()) : s.a0.clone().applyMatrix4(m4.clone().invert()).add(s.d1);
      inv.push(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    }
    return { bones, inv, skirt: f };
  }

  function seg(p, a, b, out) { // punto más cercano del segmento
    _d.subVectors(b, a);
    const t = Math.min(1, Math.max(0, out.subVectors(p, a).dot(_d) / (_d.lengthSq() || 1)));
    return out.copy(a).addScaledVector(_d, t);
  }
  const legP = [0, 1].map(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]), rest1 = Array.from({ length: NS }, () => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);

  function swish(f, dt) {
    f.parent.updateWorldMatrix(true, false);
    f.parent.matrixWorld.decompose(_v, _pq, _s);
    const W = f.k * f.root.getWorldScale(_o).y, ground = f.root.getWorldPosition(_w).y + 0.015;
    f.legs.forEach((l, i) => l.forEach((b, j) => { b.updateWorldMatrix(true, false); legP[i][j].setFromMatrixPosition(b.matrixWorld); }));
    // Pose de descanso en el mundo: la falda cuelga derecha aunque la cadera se incline
    const e = _q2.copy(_pq).multiply(f.rest);
    f.S.forEach((s, i) => {
      const r = rest1[i], m = s.unit || (s.unit = s.A.scale.x);
      r[0].copy(s.a0).applyMatrix4(f.parent.matrixWorld);
      const g = _s.x * m;
      r[1].copy(s.d1).multiplyScalar(g).applyQuaternion(e).add(r[0]);
      r[2].copy(s.d2).multiplyScalar(g).applyQuaternion(e).add(r[1]);
      s.l1 = s.d1.length() * g;
      s.l2 = s.d2.length() * g;
    });
    if (!f.live || f.S[0].p[0].distanceTo(rest1[0][1]) > 2) {
      f.S.forEach((s, i) => { s.p[0].copy(rest1[i][1]); s.q[0].copy(s.p[0]); s.p[1].copy(rest1[i][2]); s.q[1].copy(s.p[1]); });
      f.live = true;
    }
    f.acc = Math.min(f.acc + dt, STEP * 3);
    const t = G.time, gust = 0.5 + 0.5 * Math.sin(t * 0.8 + f.seed) * Math.sin(t * 0.31);
    while (f.acc >= STEP) {
      f.acc -= STEP;
      f.S.forEach((s, i) => {
        for (let k = 0; k < 2; k++) {
          const p = s.p[k], q = s.q[k], r = rest1[i][k + 1];
          _a.subVectors(p, q).multiplyScalar(0.93);
          q.copy(p);
          p.add(_a);
          p.x += (1.1 * gust * (0.8 + 0.5 * Math.sin(t * 3.1 + i + f.seed))) * STEP * STEP;
          p.z += (0.6 * gust * (0.6 + 0.6 * Math.cos(t * 2.6 + i * 1.3))) * STEP * STEP;
          p.addScaledVector(_b.subVectors(r, p), k ? 0.016 : 0.036); // peso y armado de la tela
        }
      });
      for (let it = 0; it < 3; it++) {
        f.S.forEach((s, i) => {
          for (const l of legP) for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) { // las piernas empujan
            const p = s.p[k], R = (j ? 0.125 : 0.17) * W;
            seg(p, l[j], l[j + 1], _a);
            const D = _b.subVectors(p, _a).length();
            if (D < R && D > 1e-5) p.addScaledVector(_b, (R - D) / D);
          }
          for (let k = 0; k < 2; k++) { // tiras vecinas
            const o = f.S[(i + 1) % NS].p[k], p = s.p[k], L = rest1[i][k + 1].distanceTo(rest1[(i + 1) % NS][k + 1]) || 0.1, D = _b.subVectors(o, p).length() || 1e-5, x = ((D - L) / D) * (D > L * 1.25 || D < L * 0.6 ? 0.25 : 0.05);
            p.addScaledVector(_b, x);
            o.addScaledVector(_b, -x);
          }
          _b.subVectors(s.p[0], rest1[i][0]).setLength(s.l1);
          s.p[0].copy(rest1[i][0]).add(_b);
          _b.subVectors(s.p[1], s.p[0]).setLength(s.l2);
          s.p[1].copy(s.p[0]).add(_b);
          if (s.p[1].y < ground) s.p[1].y = ground;
        });
      }
    }
    // Huesos: cada tramo gira hacia donde quedó su punto
    _pq.invert();
    f.S.forEach((s, i) => {
      _a.subVectors(s.p[0], rest1[i][0]).normalize();
      _b.copy(s.d1).normalize().applyQuaternion(e);
      const w1 = _q.setFromUnitVectors(_b, _a).multiply(e).clone(); // giro del tramo 1 en el mundo
      s.A.quaternion.copy(_pq).multiply(w1);
      _a.subVectors(s.p[1], s.p[0]).normalize();
      _b.copy(s.d2).normalize().applyQuaternion(w1);
      _q.setFromUnitVectors(_b, _a).multiply(w1);
      s.B.quaternion.copy(w1).invert().multiply(_q);
    });
  }

  function updateSkirts(dt, center) {
    const R = RANGE[V.Gfx.quality] * 0.7;
    for (const f of skirts) {
      let top = f.root;
      while (top.parent) top = top.parent;
      if (!top.isScene) { if (f.seen) skirts.delete(f); continue; }
      f.seen = true;
      f.root.getWorldPosition(_w);
      if (!f.root.visible || (top === G.scene && center && Math.hypot(_w.x - center.x, _w.z - center.z) > R)) {
        if (f.live) { f.live = false; for (const s of f.S) { s.A.quaternion.copy(s.qA); s.B.quaternion.identity(); } }
        continue;
      }
      swish(f, dt);
    }
  }

  V.Tela = { create, update: (dt, c) => { update(dt, c); updateSkirts(dt, c); }, weigh, strands, drop: (f) => { skirts.delete(f); for (const s of f.S) if (s.A.parent) s.A.parent.remove(s.A); }, count: () => cloths.size + skirts.size, skirts };
})();
