// Ondas en el agua: un cuadrado de agua simulada que acompaña al personaje. Cada cuadro un sombreador
// resuelve la ecuación de onda sobre una textura; los que caminan, nadan o chapotean la empujan y las
// olas del agua (gfx.js) y sus reflejos (cine.js) la leen. Las gotas que saltan se calculan aparte.
(function () {
  const THREE = window.THREE;
  const { WATER_Y, waterDepth } = V.Terrain;
  const N = 224, SIZE = 24, TX = SIZE / N, MAX = 12, GOTAS = 120;
  const U = { tOnda: { value: null }, uOnda: { value: new THREE.Vector4(0, 0, SIZE, 0) } }; // centro, lado y encendido
  // Altura en r; onda(p) devuelve la pendiente en xy y la altura en z
  const GLSL = `
    uniform sampler2D tOnda; uniform vec4 uOnda;
    vec3 onda(vec2 p){ if (uOnda.w < 0.5) return vec3(0.0); vec2 u = (p - uOnda.xy) / uOnda.z + 0.5; vec2 b = smoothstep(vec2(0.0), vec2(0.08), u) * smoothstep(vec2(1.0), vec2(0.92), u); float k = b.x * b.y; if (k <= 0.0) return vec3(0.0);
      float e = 1.0 / ${N}.0; float h = texture2D(tOnda, u).r; vec2 g = vec2(texture2D(tOnda, u + vec2(e, 0.0)).r - texture2D(tOnda, u - vec2(e, 0.0)).r, texture2D(tOnda, u + vec2(0.0, e)).r - texture2D(tOnda, u - vec2(0.0, e)).r) / (2.0 * e * uOnda.z); return vec3(g, h) * k; }`;

  function create(renderer, scene) {
    if (!renderer.capabilities.isWebGL2 || !(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')) || !V.Gfx.groundMaps) return null;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    qs.add(quad);
    const rt = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const R = [rt(), rt()];
    const src = Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 1, 0));
    const u = { tA: { value: null }, uMove: { value: new THREE.Vector2() }, uC: { value: new THREE.Vector2() }, uS: { value: src }, uNew: { value: 1 }, uHeight: { value: V.Gfx.groundMaps.height } };
    quad.material = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uMove, uC; uniform float uNew; uniform vec4 uS[${MAX}]; ${V.Gfx.GROUND_GLSL}
      void main(){ if (uNew > 0.5){ gl_FragColor = vec4(0.0); return; }
        vec2 q = vUv + uMove; const float e = 1.0 / ${N}.0; vec2 s = texture2D(tA, q).rg; if (min(q.x, q.y) < 0.0 || max(q.x, q.y) > 1.0) s = vec2(0.0);
        float a = texture2D(tA, q + vec2(e, 0)).r + texture2D(tA, q - vec2(e, 0)).r + texture2D(tA, q + vec2(0, e)).r + texture2D(tA, q - vec2(0, e)).r;
        float b = texture2D(tA, q + vec2(e, e)).r + texture2D(tA, q - vec2(e, e)).r + texture2D(tA, q + vec2(e, -e)).r + texture2D(tA, q + vec2(-e, e)).r;
        float n = s.r + (s.r - s.g) * 0.988 + 0.16 * ((a * 4.0 + b) / 20.0 * 6.0 - s.r * 6.0) / 3.0;
        vec2 p = (vUv - 0.5) * ${SIZE.toFixed(1)} + uC;
        for (int i = 0; i < ${MAX}; i++){ vec4 w = uS[i]; if (w.w == 0.0) continue; vec2 d = p - w.xy; float k = dot(d, d) / (w.z * w.z); if (k < 9.0) n += w.w * (1.0 - k) * exp(-k); }
        float hondo = ${WATER_Y.toFixed(2)} - groundH(p); n *= 0.992 * smoothstep(-0.10, 0.10, hondo); vec2 m = smoothstep(vec2(0.0), vec2(0.06), vUv) * smoothstep(vec2(1.0), vec2(0.94), vUv); n *= mix(0.94, 1.0, m.x * m.y);
        gl_FragColor = vec4(clamp(n, -0.35, 0.35), s.r, 0.0, 1.0); }`,
    });

    // Gotas
    const geo = new THREE.BufferGeometry(), gp = new Float32Array(GOTAS * 3), gs = new Float32Array(GOTAS), vel = new Float32Array(GOTAS * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    geo.setAttribute('talla', new THREE.BufferAttribute(gs, 1));
    const look = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uLight: { value: new THREE.Color() }, uH: { value: 800 } },
      vertexShader: 'attribute float talla; uniform float uH; void main(){ vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = talla * uH / max(0.5, -p.z); if (talla <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
      fragmentShader: 'uniform vec3 uLight; void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float d = length(q); if (d > 1.0) discard; float b = smoothstep(0.55, 0.0, length(q - vec2(-0.3, -0.35))); gl_FragColor = vec4(uLight * (vec3(0.72, 0.92, 1.0) + b * 0.7), smoothstep(1.0, 0.6, d) * 0.8); }',
    });
    const pts = new THREE.Points(geo, look);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    scene.add(pts);
    let gi = 0, vivas = 0;
    function salpica(x, z, n, f, vx = 0, vz = 0) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, r = 0.10 + Math.random() * 0.16, k = gi * 3, s = (0.5 + Math.random()) * f;
        gp[k] = x + Math.cos(a) * r; gp[k + 1] = WATER_Y + 0.03; gp[k + 2] = z + Math.sin(a) * r;
        vel[k] = Math.cos(a) * s * 0.75 + vx * 0.35; vel[k + 1] = (1.3 + Math.random() * 1.5) * f; vel[k + 2] = Math.sin(a) * s * 0.75 + vz * 0.35;
        gs[gi] = 0.038 + Math.random() * 0.05;
        gi = (gi + 1) % GOTAS;
      }
      vivas = 1;
    }

    const cx = { x: 1e9, z: 0 }, who = new Map();
    let acc = 0, quieto = 0, nuevo = true, cola = [];
    const empuja = (x, z, r, a) => cola.push([x, z, r, a]);

    // list: [{ id, pos, r: ancho, swim, fly }] los que podrían estar en el agua
    function update(dt, center, list) {
      dt = dt > 0 ? Math.min(dt, 0.05) : 0; // el primer cuadro puede llegar con un tiempo inválido
      if (!center || !(center.x === center.x)) return;
      for (const b of list) {
        const x = b.pos.x, z = b.pos.z;
        if (Math.abs(x - center.x) + Math.abs(z - center.z) > SIZE * 0.6) continue;
        const h = waterDepth(x, z), moja = h > 0.04 && b.pos.y < WATER_Y + (b.fly ? 0.5 : 0.05);
        let w = who.get(b.id);
        if (!w) who.set(b.id, (w = { x, z, d: 0, t: 0, dentro: moja, lado: 1 }));
        w.visto = 0;
        const dx = x - w.x, dz = z - w.z, paso = Math.hypot(dx, dz), v = dt > 0 ? paso / dt : 0;
        w.x = x; w.z = z;
        if (paso > 3) continue;
        const r = b.r || 0.4;
        if (moja && !w.dentro) { empuja(x, z, r * 1.1, -0.07); if (!b.fly) salpica(x, z, 14, 1.2, dx / dt || 0, dz / dt || 0); }
        w.dentro = moja;
        if (!moja) continue;
        const F = b.fly ? 0.35 : 1, hondo = Math.min(1, 0.45 + h);
        if (v > 0.25) {
          w.d += paso;
          empuja(x, z, r, -0.10 * Math.min(1, v / 5) * hondo * F * dt * 9); // surco continuo: abre la estela
          const zanca = b.swim ? 1.0 : 0.62 + v * 0.10;
          if (w.d > zanca) { // cada pisada o brazada
            w.d = 0;
            w.lado = -w.lado;
            const nx = -dz / paso, nz = dx / paso, px = x + nx * w.lado * r * 0.45 + (dx / paso) * 0.3, pz = z + nz * w.lado * r * 0.45 + (dz / paso) * 0.3;
            empuja(px, pz, 0.15 + r * 0.28, -0.105 * F * (0.5 + 0.5 * Math.min(1, v / 5)));
            if (!b.fly) salpica(px, pz, b.swim ? 5 : 3 + ((v * 0.9) | 0), 0.65 + Math.min(0.7, v * 0.09), dx / dt, dz / dt);
          }
        } else if ((w.t += dt) > 1.2) { w.t = 0; empuja(x, z, r * 0.7, -0.075 * F); } // quieto: ondas suaves
      }
      for (const [id, w] of who) if ((w.visto += dt) > 1) who.delete(id);

      if (vivas) {
        vivas = 0;
        for (let i = 0; i < GOTAS; i++) {
          if (gs[i] <= 0) continue;
          const k = i * 3;
          vel[k + 1] -= 9.8 * dt;
          gp[k] += vel[k] * dt; gp[k + 1] += vel[k + 1] * dt; gp[k + 2] += vel[k + 2] * dt;
          if (gp[k + 1] < WATER_Y && vel[k + 1] < 0) { gs[i] = 0; if (cola.length < MAX - 3 && i % 3 === 0) empuja(gp[k], gp[k + 2], 0.16, -0.02); } else vivas++;
        }
        geo.attributes.position.needsUpdate = geo.attributes.talla.needsUpdate = true;
        look.uniforms.uLight.value.copy(V.Gfx.sky.light);
        look.uniforms.uH.value = renderer.domElement.height * 0.9;
      }
      pts.visible = vivas > 0;

      // Sin nadie en el agua no se gasta nada
      quieto = cola.length ? 0 : quieto + dt;
      if (quieto > 7) { U.uOnda.value.w = 0; nuevo = true; acc = 0; return; }
      acc = Math.min((acc || 0) + dt, 0.05) + 1e-9;
      const keep = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const nx = Math.round(center.x / TX) * TX, nz = Math.round(center.z / TX) * TX;
        if (Math.abs(nx - cx.x) + Math.abs(nz - cx.z) > SIZE * 0.5) nuevo = true;
        u.uMove.value.set((nx - cx.x) / SIZE, (nz - cx.z) / SIZE);
        u.uC.value.set(nx, nz);
        cx.x = nx; cx.z = nz;
        u.uNew.value = nuevo ? 1 : 0;
        for (let i = 0; i < MAX; i++) cola[i] ? src[i].set(...cola[i]) : src[i].set(0, 0, 1, 0);
        if (!nuevo) cola = cola.slice(MAX);
        u.tA.value = R[0].texture;
        renderer.setRenderTarget(R[1]);
        renderer.render(qs, cam);
        R.reverse();
        nuevo = false;
      }
      renderer.setRenderTarget(keep);
      renderer.shadowMap.autoUpdate = auto;
      U.tOnda.value = R[0].texture;
      U.uOnda.value.set(cx.x, cx.z, SIZE, 1);
    }
    return { update, salpica, empuja };
  }
  V.Ondas = { create, U, GLSL };
})();
