// Figuras esculpidas en Blender (blender/scripts/criaturas.py, gente.py y objetos.py): una malla con
// piel y esqueleto por figura. Los huesos se crean al instante con las medidas de figuras_datos.js y
// la malla se engancha apenas baja su archivo, así el juego nunca espera.
(function () {
  const THREE = window.THREE;
  const G = V.G;
  const DATA = V.FigurasDatos || {};
  const FAR = { baja: 9, media: 17, alta: 28, ultra: 46 }; // metros a los que se cambia a la malla liviana
  const files = new Map();
  const mats = new Map();
  const live = new Set();
  const done = new Map(); // las que ya bajaron

  // Solo con el aspecto nuevo: en modo clásico (o si V.Pbr no arrancó) quedan las figuras de bloques
  const on = (id) => !!(DATA[id] && THREE.GLTFLoader && V.Pbr && V.Pbr.sets);

  function material(kind) {
    let m = mats.get(kind);
    if (m) return m;
    const pbr = V.Pbr && V.Pbr.sets;
    const o = { vertexColors: true, flatShading: false };
    if (kind === 'luz') Object.assign(o, { emissive: 0xffffff, emissiveIntensity: 0.85 });
    if (kind === 'gel' || kind === 'agua') Object.assign(o, { transparent: true, opacity: 0.8, roughness: 0.16, metalness: 0 });
    if (kind === 'ala') Object.assign(o, { transparent: true, opacity: 0.68, roughness: 0.25, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
    if (kind === 'metal') o.metalness = 0.14;
    if (pbr) m = V.Pbr.part(0xffffff, o, kind === 'agua' ? 'gel' : kind);
    else m = new THREE.MeshStandardMaterial({ roughness: kind === 'metal' || kind === 'ojo' ? 0.35 : 0.8, metalness: 0.05, ...o });
    mats.set(kind, m);
    return m;
  }

  // Baja y prepara una figura: sus geometrías por nivel, compartidas por todas las copias
  function fetchFigure(id) {
    let p = files.get(id);
    if (p) return p;
    p = new Promise((res, rej) => new THREE.GLTFLoader().load(`assets/models/figuras/${id}.glb?v=${V.VERSION || ''}`, res, undefined, rej)).then((g) => {
      const out = { cerca: [], lejos: [], box: new THREE.Box3() };
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const lvl = /lejos/.test(o.name) || (o.parent && /lejos/.test(o.parent.name)) ? 'lejos' : 'cerca';
        const geo = o.geometry;
        geo.computeBoundingBox();
        out.box.union(geo.boundingBox);
        out[lvl].push({ geo, kind: o.material.name });
      });
      const s = out.box.getBoundingSphere(new THREE.Sphere());
      s.radius *= 1.3; // margen para brazos y alas en movimiento
      for (const l of [out.cerca, out.lejos]) for (const q of l) q.geo.boundingSphere = s;
      done.set(id, out);
      return out;
    });
    files.set(id, p);
    p.catch(() => setTimeout(() => files.delete(id), 4000)); // sin conexión: se reintenta más tarde
    return p;
  }

  // Tocar una figura: basta su caja (probar cada triángulo de una malla con huesos es lento)
  const _inv = new THREE.Matrix4(), _ray = new THREE.Ray(), _p = new THREE.Vector3();
  function boxRaycast(box) {
    return function (raycaster, hits) {
      _inv.copy(this.matrixWorld).invert();
      _ray.copy(raycaster.ray).applyMatrix4(_inv);
      if (!_ray.intersectBox(box, _p)) return;
      const point = _p.clone().applyMatrix4(this.matrixWorld);
      const distance = raycaster.ray.origin.distanceTo(point);
      if (distance >= raycaster.near && distance <= raycaster.far) hits.push({ distance, point, object: this });
    };
  }

  function attach(f, tries = 0) {
    fetchFigure(f.id).then((src) => {
      const inv = f.data.h.map((h) => new THREE.Matrix4().makeTranslation(-h[2][0], -h[2][1], -h[2][2]));
      // La falda se mueve como tela: sus vértices pasan del hueso «falda» a un anillo de tiras simuladas
      const fi = f.data.h.findIndex((h) => h[0] === 'falda');
      let bones = f.bones;
      if (fi >= 0 && f.B.lPie && V.Tela) {
        const T = { c: { x: 0, z: 0 }, top: 0.93, bot: 0.04, r0: 0.30, r1: 0.43 }, base = f.bones.length;
        const e = V.Tela.strands(f.B.rig, new THREE.Matrix4(), { ...T, legs: [[f.B.lLeg, f.B.lPie, f.B.lTob || f.B.lPie], [f.B.rLeg, f.B.rPie, f.B.rTob || f.B.rPie]], root: f.root });
        bones = [...f.bones, ...e.bones];
        inv.push(...e.inv);
        if (!src.falda) {
          src.falda = true;
          const is = (ix, w) => { let v = 0; for (let k = 0; k < 4; k++) if (ix[k] === fi) v += w[k]; return v; };
          for (const l of [src.cerca, src.lejos]) for (const q of l) V.Tela.weigh(q.geo, is, T.c, T.top, T.bot, base);
        }
      }
      const sk = new THREE.Skeleton(bones, inv);
      const ray = boxRaycast(src.box);
      const id = new THREE.Matrix4();
      for (const lvl of ['cerca', 'lejos']) {
        f[lvl] = src[lvl].map(({ geo, kind }, i) => {
          const m = new THREE.SkinnedMesh(geo, f.swap ? f.swap(kind, material(kind)) : material(kind));
          m.bind(sk, id);
          m.castShadow = kind !== 'ala' && kind !== 'luz';
          m.receiveShadow = true;
          m.raycast = i ? () => {} : ray;
          m.visible = lvl === 'cerca';
          Object.assign(m.userData, f.root.userData, { figura: kind });
          f.rig.add(m);
          return m;
        });
      }
      f.ready = true;
      if (f.onReady) f.onReady(f);
    }).catch((e) => {
      if (tries < 5) setTimeout(() => attach(f, tries + 1), 5000 * (tries + 1));
      else console.warn('Figura sin malla:', f.id, e);
    });
  }

  // Devuelve { root, rig, B: huesos por nombre } o null si esa figura no existe
  function build(id, opt = {}) {
    const data = DATA[id];
    if (!on(id)) return null;
    const root = new THREE.Group();
    const B = {};
    const bones = data.h.map(([name, parent, p]) => {
      const b = new THREE.Bone();
      b.name = name;
      const q = parent ? B[parent].userData.at : [0, 0, 0];
      b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      b.userData.at = p;
      b.userData.rest = b.position.clone();
      (parent ? B[parent] : root).add(b);
      B[name] = b;
      return b;
    });
    const f = { id, data, root, rig: B.rig, B, bones, cerca: [], lejos: [], ready: false, seed: Math.random() * 20, ...opt };
    live.add(f);
    attach(f);
    return f;
  }

  // ---------- Objetos rígidos: armas, casas, cofres… ----------
  // De lejos, todo lo que no lleva color propio ni brillo se junta en una sola malla (menos dibujos)
  const APART = new Set(['hoja', 'muro', 'tejado', 'ventana', 'luz', 'velo', 'gel', 'agua', 'cristal']);
  function fused(src) {
    if (src.junta) return src.junta;
    const rest = src.lejos.filter((q) => !APART.has(q.kind));
    const out = src.lejos.filter((q) => APART.has(q.kind));
    if (rest.length) {
      const g = new THREE.BufferGeometry();
      for (const [n, s] of [['position', 3], ['normal', 3], ['color', 0]]) {
        const at = rest.map((q) => q.geo.attributes[n]);
        const size = s || at[0].itemSize;
        const a = new Float32Array(at.reduce((k, x) => k + x.count, 0) * size);
        let o = 0;
        for (const x of at) for (let i = 0; i < x.count; i++) for (let c = 0; c < size; c++) a[o++] = [x.getX(i), x.getY(i), x.getZ(i), size > 3 ? x.getW(i) : 0][c];
        g.setAttribute(n, new THREE.BufferAttribute(a, size));
      }
      const idx = [];
      let base = 0;
      for (const q of rest) {
        for (const i of q.geo.index.array) idx.push(i + base);
        base += q.geo.attributes.position.count;
      }
      g.setIndex(idx);
      g.boundingSphere = rest[0].geo.boundingSphere;
      out.push({ geo: g, kind: rest.some((q) => q.kind === 'madera') ? 'madera' : 'piedra' });
    }
    return (src.junta = out);
  }

  // Grupo que se llena con la malla de la figura. mats: material propio por tipo (o función que lo da
  // al llegar la malla) · lod: cambia a la malla liviana de lejos · pick: se puede tocar
  function solid(id, { mats: own = {}, lod = false, pick = false, far = 1, shadow = true } = {}) {
    if (!on(id)) return null;
    const g = new THREE.Group();
    const f = { id, root: g, rig: g, cerca: [], lejos: [], ready: false, far };
    const fill = (src) => {
      const make = (list, vis) =>
        list.map(({ geo, kind }, i) => {
          const w = own[kind];
          const m = new THREE.Mesh(geo, (typeof w === 'function' ? w() : w) || material(kind));
          m.castShadow = shadow && !['luz', 'velo', 'gel', 'agua', 'ventana'].includes(kind);
          m.receiveShadow = true;
          m.visible = vis;
          m.raycast = pick && !i ? boxRaycast(src.box) : () => {};
          Object.assign(m.userData, g.userData, { figura: kind });
          g.add(m);
          return m;
        });
      const low = V.Gfx.quality === 'baja' && !lod;
      if (!low) f.cerca = make(src.cerca, true);
      if (low || lod) f.lejos = make(fused(src), low);
      f.ready = true;
    };
    const get = (tries) =>
      fetchFigure(id).then(fill).catch((e) => {
        if (tries < 5) setTimeout(() => get(tries + 1), 5000 * (tries + 1));
        else console.warn('Objeto sin malla:', id, e);
      });
    if (done.has(id)) fill(done.get(id));
    else get(0);
    if (lod) live.add(f);
    return g;
  }

  // Cambia la geometría de un adorno repetido (InstancedMesh) por la esculpida, cuando llega
  function instanced(id, list, mat) {
    if (!on(id)) return;
    fetchFigure(id).then((src) => {
      for (const im of list) {
        const s = im.geometry.boundingSphere, g = new THREE.BufferGeometry(), q = src[V.Gfx.quality === 'baja' ? 'lejos' : 'cerca'][0].geo;
        for (const n of ['position', 'normal', 'color']) g.setAttribute(n, q.attributes[n]);
        g.setIndex(q.index);
        g.boundingSphere = s;
        im.geometry.dispose();
        im.geometry = g;
        im.material = mat;
      }
    }).catch(() => {});
  }

  // Nivel de detalle según la distancia. Se revisa unas pocas veces por segundo.
  let wait = 0;
  function update(dt, cam) {
    wait -= dt;
    if (wait > 0) return;
    wait = 0.25;
    const far = FAR[V.Gfx.quality] || 28;
    for (const f of live) {
      let top = f.root;
      while (top.parent) top = top.parent;
      if (!top.isScene) {
        if (f.seen) live.delete(f);
        continue;
      }
      f.seen = true;
      if (!f.ready) continue;
      const near = f.root.position.distanceTo(cam) < far * (f.far || Math.max(0.8, f.rig.scale.x));
      if (near === f.near) continue;
      f.near = near;
      for (const m of f.cerca) m.visible = near;
      for (const m of f.lejos) m.visible = !near;
    }
  }

  // ---------- Movimiento: marcha, ataque y todo lo que cuelga (colas, orejas, bocas, alas) ----------
  const { sin, cos, abs, max } = Math;
  function anima(m, t, walk, swing, atk = 0) {
    const f = m.fig, B = f.B, s = f.seed;
    t += 0;
    const rx = (n, v) => B[n] && (B[n].rotation.x = v);
    const ry = (n, v) => B[n] && (B[n].rotation.y = v);
    const rz = (n, v) => B[n] && (B[n].rotation.z = v);
    const both = (n, fn) => { if (B[n + 'L']) { fn(B[n + 'L'], 1); fn(B[n + 'R'], -1); } };
    const br = sin(t * 2.1 + s), vivo = !!B.parpL && !!V.Vida;
    if (m.kind === 'hum') {
      // Movimiento capturado a personas (V.Captura), con respiración y mirada encima
      const K = V.Captura, dt = m.lastT == null ? 0 : Math.min(0.1, max(0, t - m.lastT));
      m.lastT = t;
      const hip = B.lLeg.userData.at[1], S = f.rig.scale.y || 1, v = K.speed(m, dt) / S;
      const run = v < 0.3 ? 0 : Math.min(1, max(0, (v - 2.6) / 1.6)), R = walk * run, W = walk * (1 - run);
      m.paso = (m.paso || s) + dt * Math.min(1.8, max(0.55, v / ((run > 0.5 ? 3.08 : 1.97) * hip))) * (m.height > 5 ? 0.8 : 1);
      for (const n of ['lArm', 'rArm', 'lAnte', 'rAnte', 'lMano', 'rMano', 'lLeg', 'rLeg', 'lPie', 'rPie', 'lTob', 'rTob']) if (B[n]) B[n].rotation.set(0, 0, 0);
      B.pecho.rotation.set(0, 0, 0);
      B.head.rotation.set(0, 0, 0);
      let h = K.pose(B, 'parado', t * 0.5 + s, 0.75);
      if (W > 0.01) h += (K.pose(B, 'caminar', m.paso, W) - h) * W;
      if (R > 0.01) h += (K.pose(B, 'correr', m.paso, R) - h) * R;
      const g = m.gesto;
      if (g) { // saludo, recoger algo…: solo quieto
        const c = K.info(g.id), T = c.n / c.fps / g.ritmo, u = t - g.t0;
        if (u > T || u < 0 || walk > 0.3 || swing > 0) m.gesto = null;
        else { const w = Math.min(1, u / 0.35, (T - u) / 0.45); h += (K.pose(B, g.id, u * g.ritmo, w) - h) * w; }
      }
      const bow = m.weaponType === 'bow', staff = m.weaponType === 'staff';
      if (swing > 0 && atk > 0 && !bow && !staff) {
        if (atk > (m.atkPrev || 0)) m.golpeN = ((m.golpeN || 0) + 1) % 2;
        const id = m.weaponType ? (m.golpeN ? 'corte' : 'tajo') : 'golpe', c = K.info(id), w = Math.min(1, (1 - atk) * 6, atk * 5);
        h += (K.pose(B, id, (1 - atk) * (c.n / c.fps), w) - h) * w;
      } else if (swing > 0) {
        B.pecho.rotation.set(B.pecho.rotation.x + swing * 0.22, -swing * 0.35, 0);
        B.lArm.rotation.set(bow ? -swing * 1.5 : B.lArm.rotation.x, 0, -0.06);
        B.rArm.rotation.set(-swing * (bow ? 1.4 : 1.7), 0, 0.06);
        if (bow) rx('lAnte', 0);
        rx('rAnte', -0.75 * (1 - swing));
      }
      m.atkPrev = atk;
      for (const n of ['lArm', 'rArm']) B[n].rotation.z += (n === 'lArm' ? -1 : 1) * (f.data.abre || 0.06); // manga y cuerpo anchos
      B.pecho.scale.setScalar(1 + br * 0.010);
      const mira = (1 - walk) * (swing > 0 || g ? 0.2 : 1);
      B.head.rotation.y += sin(t * 0.7 + s) * 0.16 * mira;
      B.head.rotation.z += br * 0.02;
      m.rig.position.y = (h - 1) * hip * S;
      if (vivo) (B.cejas ? V.Oficios.persona : V.Vida.bicho)(m, t, walk, atk);
    } else if (vivo && m.kind === 'quad' && B.pataTL) {
      V.Vida.cuatro(m, t, walk, atk);
      both('ala', (b, g) => { b.rotation.set(0, 0, g * (-0.42 + sin(t * (walk > 0.4 ? 7 : 2.2) + s) * (0.12 + 0.22 * walk) - swing * 0.6)); });
    } else if (m.kind === 'quad') {
      const w = t * 10, a = 0.62 * walk;
      const L = [['pataDL', 'rodDL', 0], ['pataDR', 'rodDR', Math.PI], ['pataTL', 'rodTL', Math.PI], ['pataTR', 'rodTR', 0]];
      for (const [p, r, o] of L) {
        rx(p, sin(w + o) * a);
        rx(r, max(0, -cos(w + o)) * (p[4] === 'D' ? 1 : 0.8) * walk);
      }
      if (B.lomo) {
        B.lomo.rotation.set(sin(w * 2) * 0.025 * walk - swing * 0.10, 0, sin(w) * 0.04 * walk);
        B.lomo.scale.setScalar(1 + br * 0.010);
      }
      const h = B.head, r = h.userData.rest;
      h.position.set(r.x, r.y + br * 0.01, r.z + swing * 0.22);
      h.rotation.set(swing * 0.45 + sin(t * 1.3 + s) * 0.05 + sin(w * 2) * 0.03 * walk, sin(t * 0.6 + s) * 0.22 * (1 - walk), 0);
      rx('boca', swing * 0.6 + max(0, sin(t * 1.1 + s)) * 0.05);
      for (const k of ['L', 'R']) { // cabezas de los lados de la hidra
        const c = B['cuello' + k], q = B['cab' + k], g = k === 'L' ? 1 : -1;
        if (c) c.rotation.set(sin(t * 1.4 + g) * 0.10 + swing * 0.3, sin(t * 0.9 + g * 2) * 0.16, 0);
        if (q) q.rotation.set(sin(t * 1.7 + g * 2) * 0.12, sin(t * 1.1 + g) * 0.22, 0);
      }
      m.rig.position.y = abs(sin(w)) * 0.05 * walk;
      both('ala', (b, g) => { b.rotation.z = g * (-0.42 + sin(t * (walk > 0.4 ? 7 : 2.2) + s) * (0.12 + 0.22 * walk) - swing * 0.6); });
      if (vivo) V.Vida.cara(m, t);
    } else if (vivo) {
      V.Vida.blando(m, t, walk, atk);
    } else {
      // Saltarines y voladores
      if (m.fly) {
        m.rig.position.y = m.fly + sin(t * 3 + s) * 0.13;
        m.rig.rotation.x = m.dying ? 0 : 0.10 * walk;
        const bat = m.form === 'bat';
        both('ala', (b, g) => { b.rotation.z = g * sin(t * (bat ? 11 : 38) + s) * (bat ? 0.75 : 0.55); });
        both('elitro', (b, g) => b.rotation.set(0.25, 0, -g * 0.55));
        for (let i = 0; i < 4; i++) ry('sat' + i, t * 1.8);
      } else {
        const j = abs(sin(t * 7)) * walk;
        m.rig.position.y = j * 0.35;
        const q = 1 - (1 - abs(sin(t * 7))) * 0.16 * walk + br * 0.018, S = m.scale || 1;
        m.rig.scale.set(S / Math.sqrt(q), S * q, S / Math.sqrt(q));
        both('anca', (b) => (b.rotation.x = -j * 0.9));
        both('brazo', (b, g) => b.rotation.set(-swing * 0.8, 0, -g * (0.12 * br + 0.5 * j)));
        both('hoja', (b, g) => (b.rotation.z = g * (0.06 * br + 0.35 * j)));
      }
      m.rig.position.z = swing * 0.4;
      rx('head', swing * 0.35 + br * 0.03);
      rz('head', sin(t * 1.6 + s) * 0.04);
      rx('boca', swing * 0.7 + 0.10 + max(0, sin(t * 2.2 + s)) * 0.16);
      rx('tallo', sin(t * 1.5 + s) * 0.06);
      if (B.papada) B.papada.scale.setScalar(1 + max(0, sin(t * 2.4 + s)) * 0.14);
      both('pinza', (b, g) => b.rotation.set(-swing * 0.5, g * swing * 0.4, g * sin(t * 2 + s) * 0.08));
      both('dedo', (b, g) => (b.rotation.y = -g * (0.10 + max(0, sin(t * 3 + s)) * 0.18 + swing * 0.3)));
      both('patas', (b, g) => b.rotation.set(0, sin(t * 14) * 0.22 * walk, m.fly ? g * 0.05 * br : 0));
    }
    // Lo que cuelga
    const wag = m.wag || 0, vel = 2 + 5 * wag, amp = 0.13 + 0.10 * walk + 0.18 * wag;
    for (let i = 0; i < 4; i++) if (B['cola' + i]) { ry('cola' + i, sin(t * vel - i * 0.7 + s) * amp); rx('cola' + i, sin(t * 1.4 - i * 0.6 + s) * 0.05); }
    const tw = max(0, sin(t * 0.9 + s) - 0.93) * 9;
    both('oreja', (b, g) => b.rotation.set(-0.25 * walk + 0.03 * br, 0, g * (0.04 * sin(t * 1.9 + s) + tw * 0.35)));
    both('bran', (b, g) => b.rotation.set(0, g * 0.12 * sin(t * 2.2 + s), g * 0.08 * br));
    rx('gorro0', -0.12 * walk + 0.05 * br);
    rz('gorro0', 0.07 * sin(t * 1.7 + s));
    rx('gorro1', -0.22 * walk + 0.08 * sin(t * 1.7 + s - 0.8));
    rz('gorro1', 0.12 * sin(t * 1.7 + s - 0.8));
    rx('pluma', -0.22 * walk + 0.08 * sin(t * 2.6 + s));
    for (const n of ['bufanda', 'venda0', 'venda1']) if (B[n]) B[n].rotation.set(-0.30 * walk * (n === 'bufanda' ? -1 : 1) + 0.07 * sin(t * 2.7 + s), 0, 0.09 * sin(t * 2.1 + s + 1));
    for (const n of ['pelo0', 'pelo1']) if (B[n]) B[n].rotation.set(0.10 * walk + 0.03 * sin(t * 1.9 + s), 0, 0.04 * sin(t * 1.6 + s));
    rx('falda', 0.05 * walk);
    rz('falda', sin(t * 9) * 0.05 * walk + 0.012 * br);
    rz('engranaje', t * 1.2);
    rz('llave', t * 0.8);
    rz('antena', 0.10 * sin(t * 6 + s) * (0.3 + walk));
    ry('copa', 0.02 * br);
    rx('copa', 0.025 * sin(t * 1.3 + s));
    if (B.halo) f.id === 'guardian' ? ry('halo', t * 0.6) : rz('halo', t * 0.15);
    if (m.kind === 'hum') both('ala', (b, g) => (b.rotation.y = g * (0.12 + 0.12 * sin(t * 1.8 + s) + swing * 0.3)));
    if (vivo) V.Vida.remate(m, t);
  }

  // Hace un gesto capturado: 'saludo' (levanta el brazo) o 'recoger' (se agacha y alza algo)
  function gesto(m, id, ritmo = 1) {
    if (m && m.fig && m.kind === 'hum' && !m.gesto && V.Captura) m.gesto = { id, ritmo, t0: m.lastT || 0 };
  }

  V.Figuras = { gesto, build, solid, instanced, on, update, anima, material, preload: fetchFigure, live };
})();
