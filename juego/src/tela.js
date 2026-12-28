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

  V.Tela = { create, update, count: () => cloths.size };
})();
