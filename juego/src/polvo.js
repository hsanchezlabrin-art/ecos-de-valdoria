// Partículas simuladas en la GPU: hojas que caen, polen, luciérnagas de noche y chispas de los golpes.
// La posición y la velocidad de cada una viven en texturas que un shader actualiza en cada cuadro,
// así miles de partículas casi no cuestan CPU. Chocan con el suelo y se apartan del personaje.
// Solo lo usa el cliente. Necesita texturas de coma flotante (WebGL2).
(function () {
  const THREE = window.THREE;
  const SIZE = { baja: 0, media: 48, alta: 96, ultra: 128 };
  const SPARKS = 0.125; // parte reservada a los destellos

  function create(renderer, scene, n = SIZE[V.Gfx.quality]) {
    if (!n || !renderer.capabilities.isWebGL2 || !renderer.extensions.has('EXT_color_buffer_float') || !V.Gfx.groundMaps) return null;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), qs = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    qs.add(quad);
    const rt = () => new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    let P = [rt(), rt()], Q = [rt(), rt()];
    const U = {
      tP: { value: null }, tV: { value: null }, uHeight: { value: V.Gfx.groundMaps.height }, uDt: { value: 0 }, uTime: { value: 0 }, uC: { value: new THREE.Vector3() }, uWho: { value: new THREE.Vector3(0, -99, 0) }, uWhoV: { value: new THREE.Vector3() }, uNight: { value: 0 },
      uBurst: { value: new THREE.Vector4(0, 0, 0, -1) }, uBurstN: { value: new THREE.Vector2(0, 0) }, uBox: { value: 24 }, uLeaves: { value: 1 }, uAir: { value: new THREE.Vector4(1, 0, 0, 0) }, // hojas, nieve, polvo, brasas
    };
    const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const HEAD = `
      varying vec2 vUv; uniform sampler2D tP, tV; uniform float uDt, uTime, uNight, uBox, uLeaves; uniform vec4 uAir; uniform vec3 uC, uWho, uWhoV; uniform vec4 uBurst; uniform vec2 uBurstN; ${V.Gfx.GROUND_GLSL}
      const float N = ${n}.0; const float SPK = ${SPARKS};
      float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float idx(){ vec2 c = floor(vUv * N); return (c.y * N + c.x) / (N * N); }
      vec3 rnd(float s){ vec2 c = floor(vUv * N); return vec3(h1(c + s * 7.13), h1(c * 1.7 + s * 3.31 + 9.0), h1(c * 2.3 + s * 5.77 + 21.0)); }
      // Tipo: 0 hoja, 1 polen, 2 luciérnaga, 3 chispa
      float kind(){ float i = idx(); if (i < SPK) return 3.0; float r = h1(floor(vUv * N) + 3.7); return r < 0.10 ? 0.0 : r < 0.72 ? 1.0 : 2.0; }
      bool born(){ float i = idx(); if (uBurst.w < 0.0 || i >= SPK) return false; float k = i / SPK; float a = uBurstN.x, b = a + uBurstN.y; return (k >= a && k < b) || (b > 1.0 && k < b - 1.0); }`;
    const vel = new THREE.ShaderMaterial({
      vertexShader: VS, depthTest: false, depthWrite: false, uniforms: U,
      fragmentShader: `${HEAD}
      vec3 pot(vec3 p){ return vec3(sin(p.y * 1.3 + p.z * 0.7 + uTime * 0.31), sin(p.z * 1.1 + p.x * 0.9 + uTime * 0.27), sin(p.x * 1.2 + p.y * 0.8 + uTime * 0.23)); }
      vec3 curl(vec3 p){ float e = 0.08; vec3 dx = pot(p + vec3(e,0,0)) - pot(p - vec3(e,0,0)), dy = pot(p + vec3(0,e,0)) - pot(p - vec3(0,e,0)), dz = pot(p + vec3(0,0,e)) - pot(p - vec3(0,0,e)); return vec3(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x) / (2.0 * e); }
      void main(){ vec4 p = texture2D(tP, vUv), v = texture2D(tV, vUv); float k = kind();
        if (k > 2.5){ if (born()){ vec3 r = rnd(uTime) * 2.0 - 1.0; v.xyz = normalize(r + vec3(0.0, 0.5, 0.0)) * (2.0 + 4.5 * rnd(uTime + 1.0).x); } else { v.y -= 9.0 * uDt; v.xyz *= exp(-1.6 * uDt); if (p.y < groundH(p.xz) + 0.05 && v.y < 0.0) v.xyz *= vec3(0.6, -0.45, 0.6); } gl_FragColor = v; return; }
        float g = groundH(p.xz); float gust = 0.55 + 0.45 * sin(uTime * 0.35 + p.x * 0.06 + p.z * 0.04); vec3 c = curl(p.xyz * vec3(0.35, 0.45, 0.35)); vec3 want;
        if (k < 0.5) want = vec3(0.9, 0.0, 0.35) * gust + c * 0.55 + vec3(sin(uTime * 2.3 + vUv.x * 90.0) * 0.6, -0.85, cos(uTime * 1.9 + vUv.y * 90.0) * 0.6);
        else if (k < 1.5) want = vec3(0.35, 0.02, 0.15) * gust + c * 0.22 + uAir.y * vec3(0.5, -1.35, 0.2) + uAir.z * vec3(2.6, 0.05, 1.1) * gust; else if (uAir.w > 0.3) want = c * 0.5 + vec3(0.3, 1.1, 0.1); else want = curl(p.xyz * 0.55 + vUv.xyx * 40.0) * 0.75 + vec3(0.0, (g + 0.9 + h1(vUv * N) * 1.8 - p.y) * 0.8, 0.0);
        float drag = k < 0.5 ? 2.2 : 1.4; v.xyz += (want - v.xyz) * (1.0 - exp(-drag * uDt));
        if (k < 0.5 && p.y < g + 0.06){ v.xyz *= exp(-9.0 * uDt); v.y = max(v.y, 0.0); }
        // Estela del personaje: levanta las hojas al pasar corriendo
        vec3 q = p.xyz - (uWho + vec3(0.0, 0.5, 0.0)); float d = length(q); float sp = length(uWhoV); if (d < 1.7 && sp > 0.5){ float f = (1.7 - d) / 1.7; v.xyz += (normalize(q + 1e-4) * 1.6 + uWhoV * 0.35 + vec3(0.0, 1.5, 0.0)) * f * min(sp, 9.0) * uDt * (k < 0.5 ? 2.6 : 1.4); }
        gl_FragColor = v; }`,
    });
    const pos = new THREE.ShaderMaterial({
      vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { ...U },
      fragmentShader: `${HEAD}
      void main(){ vec4 p = texture2D(tP, vUv), v = texture2D(tV, vUv); float k = kind();
        if (k > 2.5){ if (born()){ gl_FragColor = vec4(uBurst.xyz + (rnd(uTime + 2.0) - 0.5) * 0.25, 1.0); return; } p.xyz += v.xyz * uDt; p.w -= uDt * (1.1 + h1(vUv * N) * 1.2); gl_FragColor = p; return; }
        p.xyz += v.xyz * uDt; p.w -= uDt / (k < 0.5 ? 16.0 : 11.0); float g = groundH(p.xz); if (p.y < g + 0.03){ p.y = g + 0.03; if (k > 0.5 && k < 1.5 && uAir.y > 0.3) p.w -= uDt; }
        vec2 r = p.xz - uC.xz; if (p.w <= 0.0 || abs(r.x) > uBox || abs(r.y) > uBox || uTime < 0.05){ vec3 q = rnd(uTime); vec2 xz = uC.xz + (q.xy * 2.0 - 1.0) * uBox; bool out_ = p.w > 0.0 && uTime > 0.05; if (out_) xz = uC.xz + mod(r + uBox, uBox * 2.0) - uBox; g = groundH(xz); p = vec4(xz.x, g + (k < 0.5 ? 2.0 + q.z * 8.0 : k < 1.5 ? 0.2 + q.z * (6.0 + uAir.y * 6.0) : 0.4 + q.z * 2.2), xz.y, uTime < 0.05 ? q.z : (out_ ? p.w : 1.0)); }
        gl_FragColor = p; }`,
    });
    pos.uniforms.tP = U.tP;

    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const ref = new Float32Array(n * n * 2);
    for (let i = 0; i < n * n; i++) { ref[i * 2] = ((i % n) + 0.5) / n; ref[i * 2 + 1] = (((i / n) | 0) + 0.5) / n; }
    geo.setAttribute('ref', new THREE.InstancedBufferAttribute(ref, 2));
    geo.instanceCount = n * n;
    const look = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { tP: U.tP, tV: { value: null }, uTime: U.uTime, uNight: U.uNight, uLight: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uLeaves: U.uLeaves, uAir: U.uAir },
      vertexShader: `
        attribute vec2 ref; uniform sampler2D tP, tV; uniform float uTime, uNight, uLeaves; uniform vec4 uAir; varying vec2 vQ; varying float vK, vA, vR; varying vec3 vW, vNn;
        float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        mat3 rot(vec3 a, float t){ a = normalize(a); float s = sin(t), c = cos(t), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y-a.z*s, o*a.z*a.x+a.y*s, o*a.x*a.y+a.z*s, o*a.y*a.y+c, o*a.y*a.z-a.x*s, o*a.z*a.x-a.y*s, o*a.y*a.z+a.x*s, o*a.z*a.z+c); }
        void main(){ const float N = ${n}.0; vec2 c = floor(ref * N); float i = (c.y * N + c.x) / (N * N); float r = h1(c + 3.7); vK = i < ${SPARKS} ? 3.0 : r < 0.10 ? 0.0 : r < 0.72 ? 1.0 : 2.0; vec4 p = texture2D(tP, ref), v = texture2D(tV, ref); vR = h1(c * 1.31 + 5.0); vQ = position.xy * 2.0; float life = clamp(p.w, 0.0, 1.0); float edge = smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.94, life);
          vec3 q; vNn = vec3(0.0, 1.0, 0.0);
          if (vK < 0.5){ float sp = length(v.xyz); mat3 m = rot(vec3(vR - 0.5, 0.7, r * 3.0 - 0.4), uTime * (0.8 + vR * 2.0) * smoothstep(0.05, 0.5, sp) + vR * 40.0); q = m * vec3(position.x * 0.13, 0.0, position.y * 0.075) * (0.7 + vR * 0.8) * edge * uAir.x; vNn = m * vNn; vA = 1.0; }
          else { vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float s = vK < 1.5 ? (0.022 + vR * vR * 0.05) * (1.0 + uAir.y * 0.9 + uAir.z * 0.5) : vK < 2.5 ? 0.30 : 0.16 * life; vA = vK < 1.5 ? edge * mix(0.42 * (1.0 - uNight * 0.7), 1.0, uAir.y) : vK < 2.5 ? edge * max(uNight * (1.0 - uAir.y) * (1.0 - uAir.z) * step(uAir.w, 0.3), uAir.w) * pow(0.5 + 0.5 * sin(uTime * (1.2 + vR * 1.6) + vR * 60.0), 2.0) : smoothstep(0.0, 0.5, life);
            if (vK > 2.5 && life > 0.0){ vec3 vv = (viewMatrix * vec4(v.xyz, 0.0)).xyz; vec2 dir = normalize(vv.xy + 1e-4); vec2 e = position.xy; float st = 1.0 + min(length(vv.xy) * 0.35, 3.0); e = vec2(e.x * dir.x * st - e.y * dir.y * 0.6, e.x * dir.y * st + e.y * dir.x * 0.6); q = (X * e.x + Y * e.y) * s; } else q = (X * position.x + Y * position.y) * s; if (vA < 0.01) q *= 0.0; }
          vW = p.xyz + q; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `
        uniform float uNight; uniform vec3 uLight, uSunCol, uSunDir; uniform vec4 uAir; varying vec2 vQ; varying float vK, vA, vR; varying vec3 vW, vNn;
        void main(){ float d = length(vQ);
          if (vK < 0.5){ if (abs(vQ.y) > (1.0 - vQ.x * vQ.x) * (1.0 - vQ.x * 0.35)) discard; vec3 c = vR < 0.5 ? vec3(0.55, 0.64, 0.22) : vR < 0.85 ? vec3(0.80, 0.64, 0.24) : vec3(0.76, 0.44, 0.20); c *= 0.8 + 0.2 * step(0.08, abs(vQ.y)); vec3 vd = normalize(cameraPosition - vW); float b = pow(max(dot(-vd, uSunDir), 0.0), 3.0); gl_FragColor = vec4(c * (uLight * (0.75 + 0.35 * abs(dot(normalize(vNn), uSunDir))) + uSunCol * b * 0.7), 1.0); }
          else if (vK < 1.5){ float a = smoothstep(1.0, 0.1, d) * vA; vec3 vd = normalize(cameraPosition - vW); float b = pow(max(dot(-vd, uSunDir), 0.0), 4.0); vec3 c = (uLight * 0.6 + uSunCol * (0.35 + b * 2.2)) * 0.55; c = mix(c, uLight * vec3(1.05, 1.1, 1.2), uAir.y); c = mix(c, uLight * vec3(0.95, 0.75, 0.45), uAir.z); gl_FragColor = vec4(c * a, a * mix(0.12, 0.95, max(uAir.y, uAir.z * 0.6))); }
          else if (vK < 2.5){ float a = (smoothstep(0.16, 0.02, d) * 3.2 + pow(max(0.0, 1.0 - d), 3.0) * 0.5) * vA; gl_FragColor = vec4(mix(vec3(0.80, 1.0, 0.32), vec3(1.6, 0.55, 0.12), step(0.3, uAir.w)) * a, 0.0); }
          else { float a = pow(max(0.0, 1.0 - d), 1.6) * vA; gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.30), vec3(0.55, 0.75, 1.0), step(0.6, vR)) * a * 2.4, 0.0); } }`,
    });
    const mesh = new THREE.Mesh(geo, look);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);

    const air = new THREE.Vector4();
    let burst = null, slot = 0;
    const last = new THREE.Vector3(), whoV = new THREE.Vector3();
    let t = 0;
    const run = (m, target) => {
      quad.material = m;
      renderer.setRenderTarget(target);
      renderer.render(qs, cam);
    };
    return {
      mesh, count: n * n, size: n,
      dispose() {
        scene.remove(mesh);
        for (const t of [...P, ...Q]) t.dispose();
        for (const x of [geo, look, vel, pos]) x.dispose();
      },
      // Destello de chispas en un punto (golpes, habilidades)
      burst(p, amount = 0.12) { burst = { p: p.clone(), amount }; },
      update(dt, center, who) {
        dt = Math.min(dt, 0.05);
        U.uDt.value = dt;
        U.uTime.value = t;
        t += dt;
        U.uC.value.copy(center);
        if (who) {
          if (last.distanceTo(who) < 4 && dt > 0) whoV.subVectors(who, last).divideScalar(dt);
          last.copy(who);
          U.uWho.value.copy(who);
          U.uWhoV.value.copy(whoV);
        }
        const sky = V.Gfx.sky;
        // Lo que flota en el aire depende del lugar
        const cl = V.Pbr.climate(center.x, center.z), zn = V.Terrain.zoneAt(center), hot = zn && zn.id === 'valle' ? 1 : 0, bare = zn && ['minas', 'canon', 'eclipse', 'valle'].includes(zn.id);
        air.set(bare ? 0 : Math.max(0, 1 - cl[0] * 1.4 - cl[1] * 1.4), cl[0], bare && !hot ? 0.35 : cl[1], hot);
        U.uAir.value.lerp(air, Math.min(1, dt * 0.8));
        U.uNight.value = sky.night;
        look.uniforms.uLight.value.copy(sky.light);
        look.uniforms.uSunCol.value.copy(sky.sunColor).multiplyScalar(sky.sunI * (1 - sky.night * 0.8));
        look.uniforms.uSunDir.value.copy(sky.lightDir);
        if (burst) {
          U.uBurst.value.set(burst.p.x, burst.p.y, burst.p.z, 1);
          U.uBurstN.value.set(slot, burst.amount);
          slot = (slot + burst.amount) % 1;
          burst = null;
        } else U.uBurst.value.w = -1;
        const auto = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        U.tP.value = P[0].texture;
        U.tV.value = Q[0].texture;
        run(vel, Q[1]);
        pos.uniforms.tV.value = Q[1].texture;
        run(pos, P[1]);
        P.reverse();
        Q.reverse();
        U.tP.value = P[0].texture;
        look.uniforms.tV.value = Q[0].texture;
        renderer.shadowMap.autoUpdate = auto;
        renderer.setRenderTarget(null);
      },
    };
  }
  V.Polvo = { create, SIZE };
})();
