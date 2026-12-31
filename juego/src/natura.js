// Naturaleza procedural: árboles, helechos, setas, rocas y flores con geometría generada por código
// a partir de semillas fijas (todos los jugadores ven el mismo bosque). Usa la disposición de
// terrain.js, así que los troncos y las rocas siguen bloqueando el paso donde siempre.
// Solo lo usa el cliente.
(function () {
  const THREE = window.THREE;
  const { rng, heightAt, pathDist, waterDepth, layout } = V.Terrain;
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  // Ruido 3D suave para deformar superficies
  const hash = (x, y, z, s) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(s, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  function noise(x, y, z, s = 0) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const f = (t) => t * t * (3 - 2 * t);
    const u = f(x - i), v = f(y - j), w = f(z - k);
    const l = (a, b, t) => a + (b - a) * t;
    const c = (a, b, d) => hash(i + a, j + b, k + d, s);
    return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
  }

  // Acumulador de triángulos
  const Mesh = () => ({ p: [], n: [], c: [], i: [], x: [], u: [] });
  function finish(m, normals = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3));
    if (m.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3));
    if (m.x.length) g.setAttribute('aux', new THREE.Float32BufferAttribute(m.x, 2));
    if (m.u.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2));
    g.setIndex(m.i);
    if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3));
    else g.computeVertexNormals();
    return g;
  }

  // Tubo a lo largo de una curva. rad(t, ángulo) = radio
  function tube(m, pts, rad, seg) {
    const base = m.p.length / 3;
    const T = v3(), N = v3(), B = v3(), ref = v3(0.31, 0.02, 0.95).normalize();
    pts.forEach((c, k) => {
      T.subVectors(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]).normalize();
      N.crossVectors(T, ref).normalize();
      B.crossVectors(T, N);
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        const r = rad(k / (pts.length - 1), a % (Math.PI * 2));
        m.p.push(c.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, c.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, c.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r);
      }
    });
    const w = seg + 1;
    for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < seg; s++) {
      const a = base + k * w + s;
      m.i.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }

  // ---------- Árboles de copa ----------
  // Escala 1 del coloso: tronco de 3,6 m con raíces que se abren, ramas y copa por racimos. Con small
  // sale un árbol común: más bajo, de tronco fino y copa redonda.
  function giantTree(seed, small = false) {
    const r = rng(seed);
    const wood = Mesh();
    const H = small ? 2.05 + r() * 0.25 : 3.5 + r() * 0.3;
    const lx = (r() - 0.5) * 0.35, lz = (r() - 0.5) * 0.35;
    const spine = (t) => v3(Math.sin(t * 2.4) * lx * t, t * H - 0.12, Math.sin(t * 2.9 + 1) * lz * t);
    const roots = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * 6.283 + r() * 0.6, w: 0.24 + r() * 0.12, k: 0.55 + r() * 0.5 }));
    const pts = Array.from({ length: small ? 10 : 27 }, (_, i) => spine(Math.pow(i / (small ? 9 : 26), 1.5)));
    tube(wood, pts, (t, a) => {
      const y = Math.pow(t, 1.5);
      const flare = Math.exp(-y * 11);
      let lobe = 0;
      for (const q of roots) {
        const d = Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a));
        lobe += Math.exp(-(d * d) / (q.w * q.w)) * q.k;
      }
      const rib = 1 + 0.10 * Math.sin(a * 5 + y * 4 + seed) + 0.05 * Math.sin(a * 11 - y * 9);
      return ((small ? 0.17 - y * 0.07 : 0.25 - y * 0.12) * rib + flare * (small ? 0.03 + lobe * 0.10 : 0.07 + lobe * 0.34)) * (1 + 0.1 * noise(Math.cos(a) * 1.7, y * 7, Math.sin(a) * 1.7, seed) + 0.05 * noise(Math.cos(a) * 6, y * 9, Math.sin(a) * 6, seed + 3));
    }, small ? 12 : 40);
    const puffs = [{ c: spine(1).add(v3(0, 0.55, 0)), r: small ? 0.98 : 1.02 }];
    const nb = small ? 4 : 6;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * 6.283 + r() * 0.5;
      const t0 = 0.56 + r() * 0.24;
      const o = spine(t0);
      const len = (small ? 0.72 : 1.15) + r() * (small ? 0.25 : 0.5);
      const up = 0.45 + r() * 0.5;
      const q = Array.from({ length: 6 }, (_, k) => {
        const u = k / 5;
        return v3(o.x + Math.cos(a) * len * u, o.y + up * u + 0.22 * Math.sin(u * 3.14), o.z + Math.sin(a) * len * u);
      });
      tube(wood, q, (t, b) => ((small ? 0.05 : 0.105) * (1 - t) + (small ? 0.015 : 0.03)) * (1 + 0.12 * Math.sin(b * 3)), small ? 5 : 7);
      puffs.push({ c: q[5].clone().add(v3(0, 0.18, 0)), r: 0.72 + r() * 0.24 });
      if (r() < 0.75) puffs.push({ c: q[3].clone().add(v3((r() - 0.5) * 0.5, 0.62 + r() * 0.3, (r() - 0.5) * 0.5)), r: 0.62 + r() * 0.2 });
    }
    const top = Math.max(...puffs.map((p) => p.c.y + p.r));
    const low = Math.min(...puffs.map((p) => p.c.y - p.r));
    const crown = v3(0, (top + low) / 2, 0);

    // Hojas: ramitas pintadas (textura «ramo») dobladas sobre cada racimo, con la normal del racimo (luz suave, sin parpadeos).
    // aux = [altura en la copa (0..1), azar de la hoja]
    const leaves = (per, size, det) => {
      const m = Mesh();
      const q = rng(seed + 5);
      const n = v3(), t = v3(), b = v3(), p = v3(), e = v3(), nn = v3();
      for (const pf of puffs) {
        const cnt = Math.round(per * pf.r * pf.r);
        for (let i = 0; i < cnt; i++) {
          const y = 1 - 2 * ((i + 0.5) / cnt), rr = Math.sqrt(1 - y * y), a = i * 2.39996 + q() * 0.7;
          n.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
          const bump = 1 + 0.17 * noise(n.x * 2.3 + pf.c.x * 3, n.y * 2.3, n.z * 2.3 + pf.c.z * 3, seed);
          p.copy(pf.c).addScaledVector(n, pf.r * bump * (0.86 + q() * 0.2));
          // Las que quedan dentro de otro racimo no se ven
          if (puffs.some((o) => o !== pf && p.distanceTo(o.c) < o.r * 0.74)) continue;
          t.set(q() - 0.5, -0.55 - q() * 0.5, q() - 0.5).addScaledVector(n, 0.55).normalize();
          b.crossVectors(t, n).normalize();
          e.crossVectors(b, t);
          const s = size * (0.75 + q() * 0.6);
          nn.copy(n).multiplyScalar(0.65).add(e.subVectors(p, crown).normalize().multiplyScalar(0.55)).normalize();
          const h = (p.y - low) / (top - low), k = q(), bi = m.p.length / 3;
          e.crossVectors(b, t);
          const put = (u, w, d, tu, tv) => {
            m.u.push(tu, k > 0.5 ? tv : 1 - tv);
            m.p.push(p.x + (t.x * u + b.x * w + e.x * d) * s, p.y + (t.y * u + b.y * w + e.y * d) * s, p.z + (t.z * u + b.z * w + e.z * d) * s);
            m.n.push(nn.x, nn.y, nn.z);
            m.x.push(h, k);
          };
          put(-0.5, 0.5, 0.02, 0, 1);
          put(-0.5, -0.5, 0.02, 0, 0);
          put(0.5, 0.5, 0.1, 1, 1);
          put(0.5, -0.5, 0.1, 1, 0);
          m.i.push(bi, bi + 1, bi + 2, bi + 2, bi + 1, bi + 3);
        }
        // Relleno oscuro para que no se vea a través
        const ico = new THREE.IcosahedronGeometry(pf.r * 0.84, det), ip = ico.attributes.position, bi = m.p.length / 3;
        for (let i = 0; i < ip.count; i++) {
          n.fromBufferAttribute(ip, i).normalize();
          p.copy(pf.c).addScaledVector(n, pf.r * 0.84 * (1 + 0.17 * noise(n.x * 2.3 + pf.c.x * 3, n.y * 2.3, n.z * 2.3 + pf.c.z * 3, seed)));
          m.p.push(p.x, p.y, p.z);
          nn.copy(n).add(e.subVectors(p, crown).normalize()).normalize();
          m.n.push(nn.x, nn.y, nn.z);
          m.x.push((p.y - low) / (top - low), -1);
          m.u.push(0, 0);
          m.i.push(bi + i);
        }
      }
      return finish(m, true);
    };
    return { wood: finish(wood), near: leaves(small ? 130 : 230, small ? 0.56 : 0.50, 1), mid: leaves(small ? 52 : 70, small ? 0.80 : 0.82, 1), far: leaves(small ? 16 : 24, 1.15, small ? 0 : 1), shade: leaves(0, 1, small ? 0 : 1) };
  }

  // Pino: pisos de ramas caídas. aux = [altura, azar]; el azar negativo marca el relleno interior
  function pine(seed) {
    const r = rng(seed), H = 4.6, wood = Mesh();
    tube(wood, [v3(0, -0.1, 0), v3(0, 0.2, 0), v3(0.02, 1.4, 0), v3(0, 2.8, 0.02), v3(0, H - 0.3, 0)], (t, a) => (0.21 * (1 - t) + 0.03) * (1 + 0.1 * Math.sin(a * 4)) + (t < 0.02 ? 0.1 : 0), 9);
    const crown = (tiers, blades, core) => {
      const m = Mesh(), q = rng(seed + 3);
      for (let k = 0; k < tiers; k++) {
        const u = k / (tiers - 1), y = 0.95 + u * (H - 1.25), R = (1.62 * Math.pow(1 - u, 0.82) + 0.12) * (0.94 + q() * 0.12), n = Math.max(5, Math.round(blades * (1 - u * 0.55))), drop = 0.42 + 0.2 * (1 - u);
        for (let i = 0; i < n; i++) {
          const a = ((i + (k % 2) * 0.5) / n) * 6.283 + (q() - 0.5) * 0.25, L = R * (0.86 + q() * 0.26), w = (R * 4.1) / n, c = Math.cos(a), d = Math.sin(a), b = m.p.length / 3, z = q();
          const put = (rr, yy, ww, ny, h, tu, tv) => { m.u.push(tu, tv); m.p.push(c * rr - d * ww, y + yy, d * rr + c * ww); m.n.push(c * (1 - ny * 0.4) - d * ww * 0.8, ny, d * (1 - ny * 0.4) + c * ww * 0.8); m.x.push(h, z); };
          for (const [e, g] of [[0.62, 1], [-0.62, 0]]) {
            put(0.02, 0.34, w * e * 0.8, 0.9, 0.35 + u * 0.5, 0, g);
            put(L * 0.62, -0.02, w * e, 0.75, 0.5 + u * 0.5, 0.58, g);
            put(L * 1.06, -drop * L * 0.62, w * e, 0.55, 0.75 + u * 0.25, 1, g);
          }
          m.i.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
        }
      }
      if (core) {
        const b = m.p.length / 3, seg = 7;
        for (let i = 0; i <= seg; i++) { const a = (i / seg) * 6.283; m.p.push(Math.cos(a) * 1.05, 0.82, Math.sin(a) * 1.05, 0, H - 0.25, 0); m.n.push(Math.cos(a), 0.3, Math.sin(a), Math.cos(a), 0.3, Math.sin(a)); m.x.push(0.1, -1, 0.6, -1); m.u.push(0, 0, 0, 0); }
        for (let i = 0; i < seg; i++) m.i.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2);
      }
      return finish(m, true);
    };
    return { wood: finish(wood), near: crown(11, 15, true), mid: crown(7, 10, true), far: crown(4, 6, true), shade: crown(5, 7, true) };
  }

  // Árbol seco: tronco torcido y ramas que se dividen
  function deadTree(seed) {
    const r = rng(seed), m = Mesh();
    const limb = (o, dir, len, rad, depth) => {
      const p = [o.clone()], d = dir.clone();
      for (let i = 1; i <= 4; i++) { d.add(v3((r() - 0.5) * 0.5, 0.10, (r() - 0.5) * 0.5)).normalize(); p.push(p[i - 1].clone().addScaledVector(d, len / 4)); }
      tube(m, p, (t, a) => rad * (1 - t * 0.72) * (1 + 0.12 * Math.sin(a * 3 + t * 6)), depth ? 5 : 9);
      if (depth < 2) for (let i = 0; i < 3; i++) limb(p[2 + (i % 3 ? 1 : 0)], d.clone().add(v3(r() * 2 - 1, r() * 0.7, r() * 2 - 1).multiplyScalar(0.95)).normalize(), len * (0.5 + r() * 0.15), rad * 0.45, depth + 1);
    };
    limb(v3(0, -0.1, 0), v3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(), 3.1, 0.21, 0);
    return { wood: finish(m) };
  }

  // Palmera: tronco anillado y curvo, hojas arqueadas con foliolos
  function palm(seed) {
    const r = rng(seed), wood = Mesh(), bend = 0.5 + r() * 0.5;
    const at = (t) => v3(Math.pow(t, 1.8) * bend, t * 3.9 - 0.1, 0);
    tube(wood, Array.from({ length: 19 }, (_, i) => at(i / 18)), (t, a) => (0.17 - t * 0.07) * (1 + ((Math.round(t * 18) % 2) * 0.16)) + (t < 0.05 ? 0.07 : 0), 9);
    const top = at(1);
    const crown = (fr, seg) => {
      const m = Mesh();
      for (let f = 0; f < fr; f++) {
        const a = (f / fr) * 6.283 + (f % 2) * 0.2, L = 1.75 + (f % 3) * 0.2, up = f % 2 ? 0.55 : 0.95, c = Math.cos(a), d = Math.sin(a), p = (u) => v3(top.x + c * L * u, top.y + up * u * 1.5 - 1.75 * u * u, top.z + d * L * u);
        for (let k = 0; k < seg; k++) {
          const ends = [k, k + 1].map((j) => 0.06 + (j / seg) * 0.94);
          for (const s of [-1, 1]) {
            const b = m.p.length / 3;
            for (const u of ends) {
              const o = p(u), w = 0.60 * Math.sin(Math.pow(u, 0.6) * 2.9) + 0.06;
              m.p.push(o.x, o.y, o.z, o.x - d * s * w + c * w * 0.35, o.y - w * 0.45, o.z + c * s * w + d * w * 0.35);
              m.u.push(u * 2.75, 0, u * 2.75, 1);
              for (let j = 0; j < 2; j++) { m.n.push(c * 0.4 * u, 0.9, d * 0.4 * u); m.x.push(j ? 1 : 0.35 + u * 0.4, 0.2 + (f % 4) * 0.15); }
            }
            m.i.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
          }
        }
      }
      return finish(m, true);
    };
    return { wood: finish(wood), near: crown(11, 11), mid: crown(9, 6), far: crown(7, 3), shade: crown(8, 3) };
  }

  // Cactus: columnas con costillas y brazos doblados
  function cactusPlant(seed, seg = 27) {
    const r = rng(seed), m = Mesh();
    const col = (pts, R) => tube(m, pts, (t, a) => R * Math.sqrt(Math.max(0.0, 1 - Math.pow(Math.max(0, t * 1.0 - 0.82) / 0.18, 2))) * (1 + (seg > 18 ? 0.13 * Math.cos(a * 9) : 0.03)), seg);
    col(Array.from({ length: 9 }, (_, i) => v3(0, i * 0.29 - 0.1, 0)), 0.29);
    for (const [s, y, h] of [[1, 0.85 + r() * 0.2, 0.75], [-1, 1.15 + r() * 0.2, 0.6]]) col([[0, 0], [0.28, -0.02], [0.44, 0.04], [0.52, 0.18], [0.54, 0.38], [0.54, h * 0.8], [0.54, h * 0.95], [0.54, h]].map(([x, z]) => v3(x * s, y + z, 0)), 0.155);
    return finish(m);
  }

  // Cristal: prismas facetados en racimo
  function crystal(seed) {
    const r = rng(seed), g = [];
    for (let k = 0; k < 5; k++) {
      const h = k ? 0.55 + r() * 0.7 : 1.55, w = k ? 0.12 + r() * 0.1 : 0.27, c = new THREE.CylinderGeometry(w * 0.88, w * 0.72, h, 6, 1).translate(0, h / 2, 0), t = new THREE.ConeGeometry(w * 0.88, w * 1.5, 6).translate(0, h + w * 0.75, 0), a = r() * 6.283;
      for (const q of [c, t]) { q.rotateZ(k ? 0.35 + r() * 0.1 : 0.06).rotateY(a); if (k) q.translate(Math.cos(a) * -0.16, 0, Math.sin(a) * 0.16); g.push(q.toNonIndexed()); }
    }
    const p = [];
    for (const q of g) p.push(...q.attributes.position.array);
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    o.computeVertexNormals();
    return o;
  }

  // Material de hojas: viento, luz que las atraviesa y color que cambia de la base a la punta
  function leafMaterial({ dark, light, warm, sway = 1, snow = 0, tex = 'ramo' }) {
    const m = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const wind = `
      { float ph = dot(instanceMatrix[3].xz, vec2(0.31, 0.47)); vec3 wq = (instanceMatrix * vec4(transformed, 1.0)).xyz; float sc = length(instanceMatrix[0].xyz);
        float g = sin(uTime * 0.9 + ph + wq.x * 0.10) * 0.6 + sin(uTime * 2.1 + wq.z * 0.35 + ph) * 0.25; float amp = ${sway.toFixed(2)} * position.y * position.y * 0.0042;
        #if PBR_LEVEL > 0
        transformed.x += g * amp * 1.4; transformed.z += cos(uTime * 1.1 + ph) * amp;
        transformed += normal * sin(uTime * 5.0 + aux.y * 40.0 + wq.x) * 0.018 * step(0.0, aux.y);
        #endif
      }`;
    return V.Pbr.craft(m, `hoja${sway}_${snow}${tex}`, (sh) => {
      Object.assign(sh.uniforms, V.Pbr.shared, { uA: { value: new THREE.Color(dark) }, uB: { value: new THREE.Color(light) }, uW: { value: new THREE.Color(warm) }, tS: { value: V.Pbr.sets[tex].color }, tC: { value: V.Pbr.sets.hojas.color } });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aux; varying vec2 vAux; varying vec3 vWP; varying vec3 vWN; varying float vTr; varying vec2 vHoja; varying vec3 vLP; uniform float uTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvAux = aux; vHoja = uv; vLP = position * length(instanceMatrix[0].xyz) * 0.42; vTr = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9, 78.2))) * 437.5);\n${wind}\n${V.Pbr.WORLD_VS}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vAux; varying vec3 vWP; varying vec3 vWN; varying float vTr; varying vec2 vHoja; varying vec3 vLP; uniform sampler2D tS, tC; uniform vec3 uA, uB, uW, uSunDir, uSunCol;')
        .replace(
          '#include <color_fragment>',
          `float core = step(vAux.y, -0.5);
          // De lejos la textura se promedia y las hojas se perderían: se baja el corte para que la copa no adelgace
          vec4 hj = texture2D(tS, vHoja, -0.3); vec2 hx = dFdx(vHoja) * 512.0, hy = dFdy(vHoja) * 512.0; float hl = 0.5 * log2(max(max(dot(hx, hx), dot(hy, hy)), 1.0));
          if (core < 0.5 && hj.a < mix(0.5, 0.33, clamp(hl * 0.25, 0.0, 1.0))) discard;
          vec3 an = abs(vWN), lx = dFdx(vLP), ly = dFdy(vLP); vec4 hc = an.y > an.x && an.y > an.z ? textureGrad(tC, vLP.xz, lx.xz, ly.xz) : an.x > an.z ? textureGrad(tC, vLP.zy, lx.zy, ly.zy) : textureGrad(tC, vLP.xy, lx.xy, ly.xy); vec3 lc = mix(uA, uB, clamp(vAux.x * 1.05 - 0.05 + (vAux.y - 0.5) * 0.35 * (1.0 - core), 0.0, 1.0)); lc = mix(lc, uW, (0.10 + vTr * 0.35) * smoothstep(0.55, 1.0, vAux.y)); lc *= 0.92 + vTr * 0.2;
          lc *= 0.86 + 0.30 * vAux.y; diffuseColor.rgb = mix(lc * hj.rgb * 2.05, uA * hc.rgb * 2.2, core);
          ${snow ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.74, 0.74), 0.62 * core);' : ''}
          ${snow ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.94, 0.99), smoothstep(0.42, 0.72, vWN.y * 0.6 + vAux.x * 0.35 + (vAux.y - 0.5) * 0.3) * (1.0 - core));' : ''}`
        )
        // La normal es la del racimo: no se voltea en la cara de atrás
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;')
        .replace(
          '#include <aomap_fragment>',
          `{ float ao = mix(0.62, 1.0, smoothstep(0.0, 0.75, vAux.x)) * mix(1.0, 0.72, core); reflectedLight.indirectDiffuse *= ao; reflectedLight.directDiffuse *= mix(0.6, 1.0, ao);
            vec3 vd = normalize(cameraPosition - vWP); float back = pow(max(dot(-vd, uSunDir), 0.0), 3.0) + 0.18 * max(0.0, -dot(normalize(vWN), uSunDir)); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.05, 1.15, 0.45) * uSunCol * back * 0.36 * (1.0 - core * 0.45); }`
        );
    });
  }

  // Sombra de las copas con huecos: el sol llega al suelo en manchas y se ven los rayos en el aire
  function leafShadow() {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vSW; uniform vec3 uSunDir; float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <map_fragment>', 'vec2 sq = vSW.xz - uSunDir.xz / uSunDir.y * vSW.y; if (ns(sq * 0.62) * 0.65 + ns(sq * 1.7 + 9.0) * 0.35 > 0.53) discard;');
      sh.uniforms.uSunDir = V.Pbr.shared.uSunDir;
    };
    return m;
  }

  // ---------- Plantas y rocas ----------
  function fern(seed) {
    const r = rng(seed), m = Mesh();
    const fr = 9;
    for (let f = 0; f < fr; f++) {
      const a = (f / fr) * 6.283 + r() * 0.4, len = 0.62 + r() * 0.3, up = 0.5 + r() * 0.35, ca = Math.cos(a), sa = Math.sin(a);
      const at = (u) => v3(ca * len * u, up * (1.5 * u - 1.25 * u * u) + 0.02, sa * len * u);
      const n = 5;
      for (let k = 0; k < n; k++) {
        const ends = [k, k + 1].map((j) => 0.08 + (j / n) * 0.92);
        for (const s of [-1, 1]) {
          const bi = m.p.length / 3, tx = -sa * s, tz = ca * s;
          for (const u of ends) {
            const p = at(u), w = 0.21 * Math.sin(Math.pow(u, 0.75) * 3.0) + 0.02;
            m.p.push(p.x, p.y, p.z, p.x + tx * w + ca * w * 0.25, p.y - w * 0.28, p.z + tz * w + sa * w * 0.25);
            m.u.push(u * 1.75, 0, u * 1.75, 1);
            for (let j = 0; j < 2; j++) { m.n.push(ca * 0.35 * u, 0.93, sa * 0.35 * u); m.x.push(j ? 0.35 + u * 0.65 : u * 0.75, 0.3 + (f % 3) * 0.12); }
          }
          m.i.push(bi, bi + 2, bi + 1, bi + 1, bi + 2, bi + 3);
        }
      }
    }
    return finish(m, true);
  }

  function lathe(m, prof, seg, color, wob = 0) {
    const b = m.p.length / 3;
    prof.forEach(([rr, y], k) => {
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * 6.283, w = 1 + wob * Math.sin(a * 3 + 1);
        m.p.push(Math.cos(a) * rr * w, y, Math.sin(a) * rr * w);
        const c = color(k / (prof.length - 1), s);
        m.c.push(c[0], c[1], c[2]);
      }
    });
    const w = seg + 1;
    for (let k = 0; k < prof.length - 1; k++) for (let s = 0; s < seg; s++) {
      const a = b + k * w + s;
      m.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  // Seta: pie curvo, falda y sombrero con láminas. El color blanco del sombrero se tiñe por instancia
  function mushroom() {
    const m = Mesh();
    const stem = [[0, 0], [0.17, 0], [0.13, 0.12], [0.095, 0.35], [0.10, 0.58], [0.12, 0.70]];
    lathe(m, stem, 7, (t) => [0.90 - 0.15 * (1 - t), 0.86 - 0.2 * (1 - t), 0.72 - 0.25 * (1 - t)]);
    lathe(m, [[0.10, 0.70], [0.30, 0.70], [0.50, 0.66]], 14, (t, s) => (s % 2 ? [0.95, 0.9, 0.78] : [0.72, 0.65, 0.55]));
    const cap = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 5) * 1.62 - 0.05;
      return [Math.max(0, Math.cos(a) * 0.52), 0.68 + Math.sin(a) * 0.36];
    });
    lathe(m, cap, 14, () => [2, 2, 2], 0.03); // 2 = lleva el color de la seta
    return finish(m);
  }

  function rock(seed, det) {
    const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, v = v3();
    const r = rng(seed);
    const cuts = Array.from({ length: 9 }, () => ({ n: v3(r() * 2 - 1, r() * 1.6 - 0.6, r() * 2 - 1).normalize(), d: 0.62 + r() * 0.26 }));
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      let k = 1;
      for (const c of cuts) { const d = v.dot(c.n); if (d > 0.01) k = Math.min(k, c.d / d); } // caras planas talladas
      k *= 1 + 0.05 * noise(v.x * 3, v.y * 3, v.z * 3, seed) + (det > 4 ? 0.022 * noise(v.x * 9, v.y * 9, v.z * 9, seed + 1) : 0);
      p.setXYZ(i, v.x * k, v.y * k * 0.82, v.z * k);
    }
    g.computeVertexNormals();
    // Icosaedro sin índice: se suavizan un poco las normales hacia el centro para que las aristas no corten
    const n = g.attributes.normal, q = v3();
    for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).normalize(); v.fromBufferAttribute(n, i).lerp(q, 0.25).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }

  function flower() {
    const m = Mesh();
    tube(m, [v3(0, 0, 0), v3(0.02, 0.16, 0), v3(0, 0.32, 0.02)], () => 0.012, 4);
    for (let i = 0; i < m.p.length / 3; i++) m.c.push(0.3, 0.5, 0.2);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * 6.283, b = m.p.length / 3, c = Math.cos(a), s = Math.sin(a);
      m.p.push(0, 0.33, 0.02, c * 0.07 - s * 0.045, 0.36, s * 0.07 + c * 0.045 + 0.02, c * 0.07 + s * 0.045, 0.36, s * 0.07 - c * 0.045 + 0.02, c * 0.13, 0.35, s * 0.13 + 0.02);
      for (let j = 0; j < 4; j++) m.c.push(2, 2, 2);
      m.i.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
    lathe(m, [[0.035, 0.34], [0.03, 0.375], [0, 0.385]], 6, () => [1, 0.78, 0.2]);
    return finish(m);
  }

  // ---------- Repartir por el mundo ----------
  // Un campo reparte copias de una misma planta en grupos por distancia (cerca, medio, lejos) y solo
  // manda a dibujar las que caen a la vista. lods: [{ hasta, piezas: [[geometría, material]] }]
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = v3(), _s = v3(), _c = new THREE.Color();
  // Árbol que tapa al personaje: se desvanece entero y parejo. Primero se dibuja solo su profundidad
  // y después el color, así no se ven las hojas de atrás a través de las de adelante.
  const VEIL = 24, VEIL_MIN = 0.3;
  const veiled = (mat, color) => {
    const m = mat.clone(), key = mat.customProgramCacheKey(), make = mat.onBeforeCompile;
    Object.assign(m, { defines: { ...mat.defines }, transparent: true, depthWrite: !color, colorWrite: color });
    m.customProgramCacheKey = () => `${key}velo`;
    m.onBeforeCompile = (sh, r) => {
      make(sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aVeil; varying float vVeil;').replace('#include <begin_vertex>', 'vVeil = aVeil;\n#include <begin_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vVeil;').replace('#include <output_fragment>', '#include <output_fragment>\ngl_FragColor.a = vVeil;');
    };
    return m;
  };
  class Field {
    constructor(root, { lods, tint = false, cast = null, far = 1e9, radius = 3, name = '', veil = null }) {
      Object.assign(this, { root, lods, tint, cast, far, radius, name, veil, fading: [], items: [], cap: 0, meshes: [] });
    }
    // items: { x, y, z, s, rot, c, sx, sy, sz, rx, rz }
    set(items) {
      this.items = items;
      const n = items.length;
      this.mx = new Float32Array(n * 16);
      this.cl = this.tint ? new Float32Array(n * 3) : null;
      items.forEach((t, i) => {
        _e.set(t.rx || 0, t.rot || 0, t.rz || 0);
        _m.compose(_p.set(t.x, t.y, t.z), _q.setFromEuler(_e), _s.set((t.sx || 1) * t.s, (t.sy || 1) * t.s, (t.sz || 1) * t.s));
        _m.toArray(this.mx, i * 16);
        if (this.cl) _c.setHex(t.c === undefined ? 0xffffff : t.c).toArray(this.cl, i * 3);
      });
      if (n > this.cap) {
        for (const l of this.meshes) for (const im of l) { this.root.remove(im); im.dispose(); }
        this.cap = Math.ceil(n * 1.25);
        const mk = (geo, mat) => {
          const im = new THREE.InstancedMesh(geo, mat, this.cap);
          im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          if (this.tint) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 3), 3);
          im.count = 0;
          im.frustumCulled = false;
          im.castShadow = false;
          im.receiveShadow = true;
          im.raycast = () => {};
          im.name = this.name;
          this.root.add(im);
          return im;
        };
        this.meshes = this.lods.map((l) => l.piezas.map(([g, m]) => mk(g, m)));
        if (this.cast) this.meshes.push(this.cast.map(([g, m, depth]) => { const im = mk(g, m); im.castShadow = true; im.receiveShadow = false; if (depth) im.customDepthMaterial = depth; return im; }));
      }
    }
    update(cam, planes, lim, shadowR) {
      const L = this.lods.length, cnt = new Array(this.meshes.length).fill(0), I = this.items;
      const far = Math.min(this.far, lim.far);
      for (let i = 0; i < I.length; i++) {
        const t = I[i], dx = t.x - cam.x, dz = t.z - cam.z, d = Math.hypot(dx, dz), R = this.radius * t.s;
        if (this.cast && d < shadowR + R) this.put(L, cnt, i);
        if (d > far + R || t.v < 1) continue;
        let out = false;
        if (d > R + 4) for (const p of planes) if (p.normal.x * t.x + p.normal.y * (t.y + R * 0.6) + p.normal.z * t.z + p.constant < -R) { out = true; break; }
        if (out) continue;
        let k = 0;
        while (k < L - 1 && d > this.lods[k].hasta * lim.lod) k++;
        this.put(k, cnt, i);
      }
      this.meshes.forEach((l, k) => { for (const im of l) { im.count = cnt[k]; im.visible = cnt[k] > 0; if (cnt[k]) { im.instanceMatrix.needsUpdate = true; im.instanceMatrix.updateRange.count = cnt[k] * 16; if (im.instanceColor) im.instanceColor.needsUpdate = true; } } });
    }
    // ¿Queda este árbol entre la cámara y el personaje? Se prueba la copa (elipsoide) y el tronco
    blocks(t, cam, foc, L) {
      const { r, lo, hi } = this.veil, s = t.s, cy = t.y + (lo + hi) * 0.5 * s, rh = r * s, rv = (hi - lo) * 0.5 * s;
      const ax = foc.x - cam.x, ay = foc.y - cam.y, az = foc.z - cam.z, n = Math.ceil(L / 0.7);
      for (let i = 0; i <= n; i++) {
        const u = (i / n) * Math.max(0, 1 - 1.2 / L), x = cam.x + ax * u - t.x, y = cam.y + ay * u, z = cam.z + az * u - t.z, h = x * x + z * z;
        const e = Math.max(0, 1.8 - u * L * 0.45), a = rh + e, b = rv + e; // junto a la cámara, con más margen
        if (h / (a * a) + ((y - cy) * (y - cy)) / (b * b) < 1) return true;
        if (y > t.y && y < cy && h < 0.45 * s * s) return true;
      }
      return false;
    }
    // Avanza el desvanecido; dice si algún árbol pasó de un grupo a otro
    fade(cam, foc, dt) {
      const L = Math.max(1.3, cam.distanceTo(foc)), lim = L + this.veil.r * 2.2, was = this.fading.length;
      let change = false;
      this.fading.length = 0;
      for (let i = 0; i < this.items.length; i++) {
        const t = this.items[i], dx = t.x - cam.x, dz = t.z - cam.z, near = dx * dx + dz * dz < lim * lim;
        if (!near && !(t.v < 1)) continue;
        const v = t.v === undefined ? 1 : t.v, to = near && this.blocks(t, cam, foc, L) ? VEIL_MIN : 1;
        t.v = to > v ? Math.min(to, v + dt * 2.6) : Math.max(to, v - dt * 3.6);
        if (t.v < 1 && this.fading.length >= VEIL) t.v = 1;
        if ((t.v < 1) !== (v < 1)) change = true;
        if (t.v < 1) this.fading.push(i);
      }
      if (!was && !this.fading.length) return change;
      if (!this.ghosts) {
        const at = (this.veilAt = new THREE.InstancedBufferAttribute(new Float32Array(VEIL), 1));
        this.ghosts = [];
        for (const [g, mat] of this.lods[0].piezas) {
          const geo = new THREE.BufferGeometry();
          geo.setIndex(g.index);
          for (const k in g.attributes) geo.setAttribute(k, g.attributes[k]);
          geo.setAttribute('aVeil', at);
          for (const color of [false, true]) {
            const im = new THREE.InstancedMesh(geo, veiled(mat, color), VEIL);
            Object.assign(im, { frustumCulled: false, castShadow: false, receiveShadow: true, renderOrder: color ? 3 : 2, name: 'velo' });
            im.raycast = () => {};
            this.root.add(im);
            this.ghosts.push(im);
          }
        }
      }
      this.fading.forEach((i, o) => {
        const a = this.mx.subarray(i * 16, i * 16 + 16), v = this.items[i].v;
        this.veilAt.array[o] = v;
        for (const im of this.ghosts) im.instanceMatrix.array.set(a, o * 16);
      });
      this.veilAt.needsUpdate = true;
      for (const im of this.ghosts) { im.count = this.fading.length; im.visible = im.count > 0; im.instanceMatrix.needsUpdate = true; }
      return change;
    }
    put(k, cnt, i) {
      const o = cnt[k]++;
      for (const im of this.meshes[k]) {
        im.instanceMatrix.array.set(this.mx.subarray(i * 16, i * 16 + 16), o * 16);
        if (im.instanceColor) im.instanceColor.array.set(this.cl.subarray(i * 3, i * 3 + 3), o * 3);
      }
    }
  }

  // Saca de la disposición lo que se va a reemplazar (hay que llamarlo antes de V.World.buildWorld).
  // Los obstáculos ya están calculados: los troncos y las rocas siguen bloqueando donde siempre.
  function take() {
    const L = layout(), key = (t) => `${t.x},${t.z}`;
    const cones = new Map(L.pines.map((t) => [key(t), t])), balls = new Map(L.rounds.map((t) => [key(t), t]));
    const o = { coloso: [], pino: [], nevado: [], roble: [], seco: [] };
    for (const t of L.trunks) {
      const c = cones.get(key(t)), b = balls.get(key(t));
      const it = { x: t.x, y: t.y - 0.05, z: t.z, s: t.s, rot: t.rot };
      if (t.tall === 1.4 && b) o.coloso.push(it);
      else if (c) o[c.c > 0xc00000 ? 'nevado' : 'pino'].push(it);
      else if (b) o.roble.push(it);
      else o.seco.push(it);
    }
    Object.assign(o, { palma: L.palms, cactus: L.cacti, rocas: L.rocks, setas: L.shrooms, cristales: L.crystals });
    for (const k of ['trunks', 'pines', 'rounds', 'palms', 'cacti', 'rocks', 'shrooms', 'crystals']) L[k] = [];
    return o;
  }

  function build(scene, W) {
    const P = V.Pbr, root = new THREE.Group(), fields = [];
    root.name = 'natura';
    scene.add(root);
    const field = (o, items) => {
      const f = new Field(root, o);
      if (items) f.set(items);
      fields.push(f);
      return f;
    };
    const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), leafSh = leafShadow();
    const bark = (color, set = 'corteza', top = 'musgo', topColor = 0x6b8c3e) => P.surface({ set, scale: 0.42, bump: 0.9, color, top, topColor, topFrom: top === 'nieve' ? 0.30 : 0.40 });
    const barkG = bark(0xcabca8), barkR = bark(0xb8a48e), barkP = bark(0xc0a48e, 'pino'), barkS = bark(0xa8988a, 'pino', 'nieve', 0xe8f0fa), barkD = bark(0x9a9088), barkPalm = bark(0xe0c8a0, 'palmera');
    const L = {
      coloso: leafMaterial({ dark: 0x3f7030, light: 0x9acb48, warm: 0xe0cc58 }),
      roble: leafMaterial({ dark: 0x4a7a30, light: 0xa4cc50, warm: 0xe8c850, sway: 1.6 }),
      pino: leafMaterial({ dark: 0x23502e, light: 0x5e9a4a, warm: 0x8ab858, tex: 'aguja' }),
      nevado: leafMaterial({ dark: 0x2c5648, light: 0x7aa890, warm: 0xc8dce0, snow: 1, tex: 'aguja' }),
      palma: leafMaterial({ dark: 0x3a7a30, light: 0x8cc848, warm: 0xc8d060, tex: 'fronda' }),
    };
    // Árboles: tres variantes de cada uno, con hojas de verdad de cerca y copas simples de lejos
    const trees = (name, items, gen, wood, leaf, n, near, mid, radius) => {
      for (let k = 0; k < n; k++) {
        const list = items.filter((_, i) => i % n === k);
        if (!list.length) continue;
        const g = gen(31 + k * 17);
        if (leaf) g.near.computeBoundingBox();
        const bb = leaf && g.near.boundingBox;
        field({
          name, radius,
          veil: bb ? { r: Math.max(bb.max.x, -bb.min.x, bb.max.z, -bb.min.z) * 0.92, lo: bb.min.y, hi: bb.max.y } : { r: 0.5, lo: 0, hi: 4.4 },
          lods: leaf ? [{ hasta: near, piezas: [[g.wood, wood], [g.near, leaf]] }, { hasta: mid, piezas: [[g.wood, wood], [g.mid, leaf]] }, { hasta: 1e9, piezas: [[g.far, leaf], [trunkFar(g.wood), wood]] }] : [{ hasta: 1e9, piezas: [[g.wood, wood]] }],
          cast: leaf ? [[g.wood, ghost], [g.shade, ghost, leafSh]] : [[g.wood, ghost]],
        }, list);
      }
    };
    trees('coloso', W.coloso, (s) => giantTree(s), barkG, L.coloso, 3, 44, 120, 4.5);
    trees('roble', W.roble, (s) => giantTree(s + 300, true), barkR, L.roble, 3, 44, 115, 3);
    trees('pino', W.pino, pine, barkP, L.pino, 2, 48, 120, 3);
    trees('nevado', W.nevado, pine, barkS, L.nevado, 2, 48, 120, 3);
    trees('palma', W.palma.map((t) => ({ ...t, s: t.s * 0.98 })), palm, barkPalm, L.palma, 2, 48, 120, 3);
    trees('seco', W.seco, deadTree, barkD, null, 3, 0, 0, 3);

    // Cactus barnizados por el sol
    const cac = P.surface({ set: 'cactus', scale: 0.7, bump: 0.6, color: 0x5fa04a, roughness: 0.75 });
    for (let k = 0; k < 2; k++) field({ name: 'cactus', radius: 2, lods: [{ hasta: 26, piezas: [[cactusPlant(3 + k), cac]] }, { hasta: 75, piezas: [[cactusPlant(3 + k, 9), cac]] }, { hasta: 1e9, piezas: [[cactusPlant(3 + k, 5), cac]] }], cast: [[cactusPlant(3 + k, 9), ghost]] }, W.cactus.filter((_, i) => i % 2 === k).map((t) => ({ x: t.x, y: t.y - 0.05, z: t.z, s: t.s, rot: t.rot })));

    // Rocas: el color y lo que las cubre dependen de la tierra donde están
    const r = rng(911);
    const covers = { verde: [], nieve: [], sola: [] };
    for (const t of W.rocas) {
      const c = P.climate(t.x, t.z), zn = V.Terrain.zoneAt(t);
      const kind = c[0] > 0.4 ? 'nieve' : c[1] > 0.3 || (zn && ['minas', 'valle', 'canon', 'eclipse', 'desierto'].includes(zn.id)) ? 'sola' : 'verde';
      const put = (o, small) => covers[kind].push({ ...o, c: t.c === 0x77716a ? 0xa09a90 : t.c === 0x2f2c2a ? 0x5a5250 : t.c === 0x4a4458 ? 0x6e6684 : t.c === 0xb5703f ? 0xb08a6c : t.c === 0x8a5aa8 ? 0x9a80ac : t.c === 0xc8a46a ? 0xd0b88c : t.c, small });
      put({ x: t.x, y: t.y + t.s * 0.22, z: t.z, s: t.s, rot: t.rot, sx: 1.05, sz: 0.95 }, false);
      if (t.s > 0.75) for (let i = 0; i < 4; i++) {
        const a = r() * 6.283, q = t.s * (1 + r() * 0.8), x = t.x + Math.cos(a) * q, z = t.z + Math.sin(a) * q, s = 0.08 + r() * 0.2;
        put({ x, y: heightAt(x, z) + s * 0.22, z, s, rot: r() * 6 }, true);
      }
    }
    const tops = { verde: ['musgo', 0x6b8c3e, 0.62], nieve: ['nieve', 0xeaf2fa, 0.45], sola: [null, 0, 0] };
    for (const [k, list] of Object.entries(covers)) {
      const m = P.surface({ set: 'roca', scale: 0.38, bump: 0.8, color: 0xffffff, top: tops[k][0], topColor: tops[k][1], topFrom: tops[k][2] });
      for (let v = 0; v < 2; v++) {
        const g = [11, 5, 2].map((d) => rock(5 + v * 7, d));
        field({ name: 'rocas', radius: 1.3, tint: true, lods: [{ hasta: 14, piezas: [[g[0], m]] }, { hasta: 45, piezas: [[g[1], m]] }, { hasta: 1e9, piezas: [[g[2], m]] }], cast: [[g[2], ghost]] }, list.filter((t, i) => !t.small && i % 2 === v));
        field({ name: 'guijarros', radius: 1.5, tint: true, far: 45, lods: [{ hasta: 1e9, piezas: [[g[2], m]] }] }, list.filter((t, i) => t.small && i % 2 === v));
      }
    }

    // Cristales: brillan por dentro y en los bordes
    const cry = P.craft(P.shiny(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.18, metalness: 0, flatShading: true, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1 })), 'cristal', (sh) => {
      Object.assign(sh.uniforms, P.shared, { tP: P.paint[1] });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHy; varying vec3 vCP; varying vec3 vCW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHy = position.y; vCP = position; vCW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHy; varying vec3 vCP; varying vec3 vCW; uniform float uNight, uTime; uniform sampler2D tP;')
        // Vetas a dos profundidades: al moverse la cámara se corren y parece que hay algo dentro
        .replace('#include <color_fragment>', `#include <color_fragment>
          { vec3 cv = normalize(vCW - cameraPosition); vec2 cu = vec2(vCP.x + vCP.z * 0.8, vCP.y * 0.55); float v1 = texture2D(tP, cu * 1.1).g, v2 = texture2D(tP, cu * 0.6 + vec2(cv.x + cv.z, cv.y) * 0.22 + 0.37).r; float sh_ = smoothstep(0.52, 0.72, v2);
            diffuseColor.rgb *= (0.55 + 0.75 * v1) * (0.80 + 0.35 * smoothstep(0.0, 1.6, vHy)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + 0.16, sh_ * 0.7); }`).replace('#include <emissivemap_fragment>', '').replace('#include <aomap_fragment>', '{ float f = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.0), 2.0); totalEmissiveRadiance += vColor * (0.10 + f * 0.45 + smoothstep(0.0, 1.9, vHy) * 0.16) * (0.8 + uNight * 1.3); }');
    });
    for (let v = 0; v < 2; v++) field({ name: 'cristales', radius: 2.4, tint: true, lods: [{ hasta: 1e9, piezas: [[crystal(4 + v), cry]] }], cast: [[crystal(4 + v), ghost]] }, W.cristales.filter((_, i) => i % 2 === v).map((t) => ({ x: t.x, y: t.y - 0.05, z: t.z, s: t.s * 1.05, rot: t.rot, c: { 0xdff4ff: 0x8cc4e4, 0x9fd8ff: 0x5fb0e8, 0xe0d0ff: 0xa58ae0, 0x7fd0ff: 0x3fa8e8, 0xc895ff: 0xa860ec, 0xff9ad5: 0xe85cae, 0xb98cff: 0x8c58ea, 0xffe08a: 0xe8b23c }[t.c] || t.c })));

    // Setas y flores: el color blanco del modelo lo pone cada una
    const soft = (rough, glow) => {
      const o = { vertexColors: true, roughness: rough, metalness: 0, side: THREE.DoubleSide };
      // El sombrero de las setas va barnizado, como mojado por el rocío
      const m = glow ? P.shiny(new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.6 })) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      return P.craft(m, `blando${glow}`, (sh) => {
        Object.assign(sh.uniforms, P.shared, { tP: P.paint[0] });
        // Vértices en 2 = llevan el color de la instancia; el resto conserva el suyo
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCap; varying vec3 vOP;').replace('#include <color_vertex>', 'vCap = step(1.5, color.r); vOP = position;\nvColor = vCap > 0.5 ? vec3(1.0) : color;\n#ifdef USE_INSTANCING_COLOR\nif (vCap > 0.5) vColor = instanceColor;\n#endif');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vCap; varying vec3 vOP; uniform float uNight, uTime; uniform sampler2D tP;')
          // Sombrero y pie: manchas y fibras · Pétalos: rayas finas hacia afuera
          .replace('#include <color_fragment>', `#include <color_fragment>\n{ float oa = atan(vOP.z, vOP.x); ${glow ? 'vec2 mu = mix(vec2(oa * 0.95, vOP.y * 0.8), vOP.xz * 0.8, step(0.52, vOP.y)); vec4 mt = texture2D(tP, mu); diffuseColor.rgb *= 0.62 + 0.76 * mix(mt.a, mt.r * 0.5 + mt.b * 0.5, vCap);' : 'diffuseColor.rgb *= 0.90 + 0.14 * sin(oa * 42.0) * smoothstep(0.02, 0.09, length(vOP.xz));'} }`)
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>' + (glow ? '\nmaterial.clearcoat *= vCap;' : ''))
          .replace('#include <emissivemap_fragment>', glow
            ? `vec3 dv = normalize(vOP - vec3(0.0, 0.55, 0.0)); vec2 sp = vec2(atan(dv.z, dv.x) * 2.4, dv.y * 5.0); vec2 si = floor(sp), sf = fract(sp) - 0.5; float rnd = fract(sin(dot(si, vec2(12.9, 78.2))) * 437.5); float dot_ = vCap * step(0.35, rnd) * smoothstep(0.34, 0.26, length(sf) / (0.6 + rnd * 0.6));
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97, 0.95, 0.86), dot_); totalEmissiveRadiance += vColor * vCap * (0.10 + uNight * 1.5) * (1.0 + 0.15 * sin(uTime * 1.5 + vOP.x * 9.0)) + vec3(0.35) * dot_ * uNight;`
            : '#include <emissivemap_fragment>');
      });
    };
    const big = mushroom(), shroomM = soft(0.42, true);
    field({ name: 'setas', radius: 1.2, tint: true, lods: [{ hasta: 1e9, piezas: [[big, shroomM]] }], cast: [[big, ghost]] }, W.setas.map((t) => ({ x: t.x, y: heightAt(t.x, t.z), z: t.z, s: t.s * 0.95, rot: r() * 6, rx: (r() - 0.5) * 0.25, rz: (r() - 0.5) * 0.25, c: t.c })));

    // ---------- Sotobosque ----------
    // Plantas pequeñas que solo existen cerca del jugador: se calculan por parcelas de 16 m, siempre
    // iguales para todos, según el clima y la zona.
    const small = {
      helecho: field({ name: 'helechos', radius: 1, far: 60, lods: [{ hasta: 1e9, piezas: [[fern(3), leafMaterial({ dark: 0x2a5a22, light: 0x8cc044, warm: 0xa8c850, sway: 6, tex: 'fronda' })]] }] }),
      flor: field({ name: 'flores', radius: 0.5, far: 42, tint: true, lods: [{ hasta: 1e9, piezas: [[flower(), soft(0.7, false)]] }] }),
      seta: field({ name: 'setas chicas', radius: 0.6, far: 46, tint: true, lods: [{ hasta: 1e9, piezas: [[big, shroomM]] }] }),
      seco: field({ name: 'matas secas', radius: 0.8, far: 55, lods: [{ hasta: 1e9, piezas: [[fern(8), leafMaterial({ dark: 0x8a6a3a, light: 0xd0b060, warm: 0xe0c878, sway: 6, tex: 'fronda' })]] }] }),
      piedra: field({ name: 'piedritas', radius: 0.5, far: 34, tint: true, lods: [{ hasta: 1e9, piezas: [[rock(9, 1), P.surface({ set: 'roca', scale: 0.6, bump: 0.6 })]] }] }),
    };
    const CELL = 16, cells = new Map(), tones = [0x5fc8ea, 0xb482f0, 0xe05a48, 0xf09a4a], petals = [0xffffff, 0xf4d84a, 0xc8a0f0, 0xf0a0b8];
    const RICH = { bosque: { helecho: 14, flor: 8, seta: 5 }, praderas: { helecho: 1, flor: 26, seta: 0.5 }, pantano: { helecho: 13, flor: 3, seta: 8 }, islas: { helecho: 3, flor: 20, seta: 1 }, minas: { seco: 2, piedra: 12 }, valle: { seco: 4, piedra: 12 }, canon: { seco: 1, piedra: 14 }, eclipse: { seco: 7, seta: 3, piedra: 8 }, ciudadela: { flor: 5 } };
    function cell(cx, cz) {
      const id = `${cx},${cz}`;
      if (cells.has(id)) return cells.get(id);
      const q = rng(cx * 7919 + cz * 104729 + 17), out = { helecho: [], flor: [], seta: [], seco: [], piedra: [] };
      const mid = { x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL };
      if (Math.hypot(mid.x, mid.z) < V.Terrain.EDGE + 12) {
        const zn = V.Terrain.zoneAt(mid), cl = P.climate(mid.x, mid.z);
        const w = (zn && RICH[zn.id]) || (cl[0] > 0.5 ? { piedra: 3 } : cl[1] > 0.5 ? { seco: 5, piedra: 6 } : { helecho: 3, flor: 7, seta: 0.7, piedra: 1 });
        for (const k in w) {
          let n = Math.floor(w[k] + q());
          while (n-- > 0) {
            const x = (cx + q()) * CELL, z = (cz + q()) * CELL, s = q(), rot = q() * 6.283, c = q();
            if (pathDist(x, z) < 2.1 || (Math.hypot(x, z) < 17 && k !== 'piedra') || waterDepth(x, z) > 0 || layout().near(x, z).some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.12)) continue;
            const y = heightAt(x, z);
            out[k].push(k === 'helecho' || k === 'seco' ? { x, y, z, rot, s: (k === 'seco' ? 0.5 : 0.7) + s * 0.75 } : k === 'flor' ? { x, y, z, rot, s: 0.8 + s * 0.7, c: petals[Math.floor(c * 4)] } : k === 'seta' ? { x, y, z, rot, s: 0.16 + s * 0.32, c: tones[Math.floor(c * 4)], rx: (s - 0.5) * 0.25 } : { x, y: y + 0.02, z, rot, s: 0.06 + s * s * 0.2, c: cl[1] > 0.4 ? 0xc8a878 : 0x9a948c });
          }
        }
      }
      if (cells.size > 500) cells.clear();
      cells.set(id, out);
      return out;
    }
    let cx0 = 1e9, cz0 = 1e9;
    function gather(pos) {
      const cx = Math.floor(pos.x / CELL), cz = Math.floor(pos.z / CELL);
      if (cx === cx0 && cz === cz0) return false;
      cx0 = cx;
      cz0 = cz;
      const all = { helecho: [], flor: [], seta: [], seco: [], piedra: [] };
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        if (i * i + j * j > 18) continue;
        const c = cell(cx + i, cz + j);
        for (const k in all) all[k].push(...c[k]);
      }
      for (const k in all) small[k].set(all[k]);
      return true;
    }

    // ---------- Qué se dibuja en cada cuadro ----------
    // Se recalcula solo cuando la cámara se movió o giró de verdad, con un margen a los lados
    const cam2 = new THREE.PerspectiveCamera(), fr = new THREE.Frustum(), vp = new THREE.Matrix4(), lastP = v3(1e9, 0, 0), dir = v3(), lastD = v3();
    const LIM = { baja: { lod: 0.35, tree: 0.17, under: 0 }, media: { lod: 0.7, tree: 0.38, under: 0.6 }, alta: { lod: 1, tree: 1, under: 1 }, ultra: { lod: 1.6, tree: 1.4, under: 1.25 } };
    let lastQ = '', lastT = 0;
    function update(camera, center) {
      const q = V.Gfx.quality, l = LIM[q], moved = gather(center), now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000);
      lastT = now;
      let veil = false;
      for (const f of fields) if (f.veil && f.fade(camera.position, P.shared.uFocus.value, dt)) veil = true;
      camera.getWorldDirection(dir);
      if (!moved && !veil && q === lastQ && camera.position.distanceToSquared(lastP) < 1.2 && dir.dot(lastD) > 0.9985) return;
      lastQ = q;
      lastP.copy(camera.position);
      lastD.copy(dir);
      cam2.copy(camera, false);
      cam2.fov = Math.min(120, camera.fov + 14);
      cam2.aspect = camera.aspect * 1.08;
      cam2.updateProjectionMatrix();
      vp.multiplyMatrices(cam2.projectionMatrix, camera.matrixWorldInverse);
      const planes = fr.setFromProjectionMatrix(vp).planes.slice(0, 4);
      const sh = V.Gfx.preset().shadows ? V.Gfx.preset().shadowDist + 12 : -1e3, far = Math.min(V.G.viewFar || camera.far, 390);
      for (const f of fields) f.update(camera.position, planes, { lod: f.veil ? l.tree : l.lod, far: f.far < 1e8 ? f.far * l.under : far }, sh);
    }
    return { root, update, fields };
  }
  // Tronco para lejos: el mismo con un cuarto de los anillos
  function trunkFar(g) {
    const b = new THREE.Box3().setFromBufferAttribute(g.attributes.position), h = b.max.y, r = Math.min(0.3, h * 0.07);
    return new THREE.CylinderGeometry(r * 0.6, r, h * 0.8, 6, 1, true).translate(0, h * 0.38, 0);
  }

  V.Natura = { take, build };
})();
