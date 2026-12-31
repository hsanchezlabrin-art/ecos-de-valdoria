// Humo con volumen: chimeneas, fogatas, géiseres, explosiones y polvo de los golpes de los jefes.
// Cada humo es una caja en el mundo; un shader la recorre por dentro sumando densidad de una textura
// 3D de ruido, con la luz del sol y su propia sombra. Se dibuja sobre la capa de aire de V.Cine (baja
// resolución), así casi no cuesta. En calidad Baja quedan bocanadas simples. Solo lo usa el cliente.
(function () {
  const THREE = window.THREE;
  const G = V.G;
  const LEVELS = { baja: null, media: { steps: 10, max: 4, far: 45 }, alta: { steps: 14, max: 7, far: 75 }, ultra: { steps: 22, max: 10, far: 110 } };
  const fixed = []; // fuentes permanentes
  const puffs = []; // nubes pasajeras
  const _v = new THREE.Vector3(), _c = new THREE.Color();
  let R = null, soft = null;

  // Columna de humo. x, y, z: boca · r: ancho abajo · h: alto · color · dens: 0..1 · vapor(t): fuerza variable
  function column(o) {
    const f = { r: 0.25, h: 6, color: 0xd8d4cc, dens: 0.7, glow: 0, ...o, seed: (o.x * 1.7 + o.z * 2.3) % 40, col: new THREE.Color(o.color === undefined ? 0xd8d4cc : o.color) };
    fixed.push(f);
    return f;
  }

  // Nube que nace, se abre y se disipa. kind: 'polvo' (a ras del suelo) o 'boom' (bola con brasa al nacer)
  function puff(at, r = 2, { kind = 'polvo', color = 0xc9b79a, life = 1.6, dens = 0.8 } = {}) {
    if (!R || !LEVELS[V.Gfx.quality]) return;
    if (puffs.length > 7) puffs.shift();
    puffs.push({ x: at.x, y: at.y, z: at.z, r, kind, col: new THREE.Color(color), life, dens, t: 0, seed: Math.random() * 40 });
  }

  const VS = 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  function setup(S) {
    const U = {
      ...S.U, uMin: { value: new THREE.Vector3() }, uMax: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector4() }, uKind: { value: 0 }, uCol: { value: new THREE.Color() },
      uWind: { value: new THREE.Vector2(0.75, 0.35) }, uSeed: { value: 0 }, uAge: { value: 0 }, uDens: { value: 1 }, uH: { value: 1 }, uLow2: { value: new THREE.Vector2() }, uFade: { value: 1 }, uAmb: { value: new THREE.Color() },
    };
    const m = new THREE.ShaderMaterial({
      vertexShader: VS, uniforms: U, defines: { STEPS: 14 }, side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor,
      fragmentShader: `varying vec3 vW; uniform sampler2D tDepth; uniform mat4 uIVP; uniform vec3 uCam, uSun, uSunCol, uMin, uMax; uniform vec4 uAt; uniform highp sampler3D tNoise; uniform float uTime, uNight, uFrame, uKind, uSeed, uAge, uDens, uH, uFade; uniform vec3 uCol, uAmb; uniform vec2 uWind, uLow2;
      float ign(vec2 p, float f){ p += f * 5.588238; return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      float n3(vec3 p){ vec4 a = textureLod(tNoise, p, 0.0); return a.r * 0.6 + a.g * 0.4; }
      float abre(float n){ return clamp((n - 0.35) / 0.29, 0.0, 1.0); } // el ruido vive entre 0.35 y 0.65: se estira para que haya bultos y huecos
      void bulto(vec3 p, bool fine, inout float o){ // con «inout» y no «return»: Direct3D exige un valor inicial
        vec3 q = p - uAt.xyz; float d, s = 1.0 / max(uAt.w, 0.2);
        if (uKind < 0.5){ // columna
          float h = q.y / uH; if (h < 0.0 || h > 1.0) return;
          vec2 c = uWind * pow(h, 1.5) * uH * 0.55 + vec2(sin(uTime * 0.7 + h * 5.0 + uSeed), cos(uTime * 0.6 + h * 4.3 + uSeed * 2.0)) * uAt.w * 0.9 * h;
          float r = uAt.w * (0.8 + 3.6 * pow(h, 0.75)); d = 1.0 - length(q.xz - c) / r; if (d <= 0.0) return;
          vec3 w = vec3(q.x - c.x * 0.6, q.y - uTime * 1.15, q.z - c.y * 0.6) * 0.15 / max(0.45, uAt.w * 2.4) + uSeed;
          float n = n3(w); if (fine) n = n * 0.72 + textureLod(tNoise, w * 3.1 + vec3(0.0, uTime * 0.02, 0.0), 0.0).g * 0.28;
          d = min(d * 1.7, 1.0) - (1.0 - abre(n)) * (0.75 + 0.6 * h); o = clamp(d * 4.5, 0.0, 1.0) * smoothstep(0.0, 0.03, h) * (1.0 - smoothstep(0.35, 1.0, h)); return; }
        float k = uAge, g = 1.0 - pow(1.0 - k, 3.0); // nube que se abre
        float R = uAt.w * (0.35 + 0.65 * g);
        if (uKind < 1.5){ float r = length(q.xz) / R, y = q.y / (uAt.w * (0.16 + 0.34 * g)); if (y < 0.0) return; d = 1.0 - length(vec2((r - 0.62 * g) / (1.0 - 0.62 * g), y)); }
        else { q.y -= uAt.w * (0.25 + 0.55 * k); d = 1.0 - length(q * vec3(1.0, 1.15, 1.0)) / R; }
        if (d <= 0.0) return; vec3 w = q * 0.36 * s / (0.6 + 0.8 * g) + uSeed + vec3(0.0, -k * 0.12, 0.0);
        float n = n3(w); if (fine) n = n * 0.7 + textureLod(tNoise, w * 2.9, 0.0).g * 0.3;
        o = clamp((min(d * 1.8, 1.0) - (1.0 - abre(n)) * (0.85 + 0.6 * k)) * 5.0, 0.0, 1.0) * (1.0 - smoothstep(0.45, 1.0, k)); return; }
      float dens(vec3 p, bool fine){ float o = 0.0; bulto(p, fine, o); return o; }
      void main(){
        vec3 d = normalize(vW - uCam); vec2 uv = gl_FragCoord.xy / uLow2; float z = texture2D(tDepth, uv).r; vec4 g = uIVP * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); float D = z > 0.9999999 ? 1e5 : length(g.xyz / g.w - uCam);
        vec3 a = (uMin - uCam) / d, b = (uMax - uCam) / d, lo = min(a, b), hi = max(a, b); float t0 = max(max(lo.x, lo.y), max(lo.z, 0.3)), t1 = min(min(hi.x, hi.y), min(hi.z, D)); if (t1 <= t0) discard;
        float dt = (t1 - t0) / float(STEPS), t = t0 + dt * ign(gl_FragCoord.xy, mod(uFrame, 32.0)), T = 1.0; vec3 L = vec3(0.0); float sz = max(uAt.w, 0.35);
        float ext = uKind < 0.5 ? 2.4 / max(0.35, uAt.w) : 6.5 / uAt.w; float mu = dot(d, uSun), ph = 0.75 + 0.5 * pow(max(mu, 0.0), 4.0); vec3 sun = uSunCol * mix(0.80, 0.22, uNight) * ph;
        for (int i = 0; i < STEPS; i++){ vec3 p = uCam + d * t; float c = dens(p, true);
          if (c > 0.01){ float sh = dens(p + uSun * sz * 0.45, false) + dens(p + uSun * sz * 1.1, false); vec3 e = uCol * (sun * max(exp(-sh * 1.7), 0.12) + uAmb * (1.0 - 0.38 * c));
            if (uKind > 1.5) e += vec3(1.5, 0.62, 0.16) * c * pow(max(0.0, 1.0 - uAge * 2.6), 2.0);
            float o = 1.0 - exp(-c * uDens * ext * dt); L += T * o * e; T *= 1.0 - o; if (T < 0.03) break; }
          t += dt; }
        float f = uFade * smoothstep(0.4, 2.2, t1); gl_FragColor = vec4(L * f, mix(1.0, T, f)); }`,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m), scene = new THREE.Scene();
    mesh.frustumCulled = false;
    scene.add(mesh);
    scene.autoUpdate = true;
    R = { U, m, mesh, scene, frustum: new THREE.Frustum(), box: new THREE.Box3() };
  }

  // Lo llama V.Cine con su capa de aire recién hecha
  function draw(S, target, camera) {
    const lv = LEVELS[V.Gfx.quality];
    if (!R) setup(S);
    if (!lv || !V.Cine.on.humo) return 0;
    if (R.m.defines.STEPS !== lv.steps) { R.m.defines.STEPS = lv.steps; R.m.needsUpdate = true; }
    R.frustum.setFromProjectionMatrix(S.vp);
    const cam = S.U.uCam.value, list = [];
    for (const f of fixed) {
      const k = f.fuerza ? f.fuerza() : 1, h = f.h * (0.35 + 0.65 * k);
      if (k < 0.05) continue;
      const d = Math.hypot(f.x - cam.x, f.z - cam.z);
      if (d > lv.far) continue;
      const w = f.r * 4.6, W = R.U.uWind.value, ex = W.x * h * 0.55, ez = W.y * h * 0.55;
      R.box.min.set(f.x - w, f.y, f.z - w);
      R.box.max.set(f.x + w + ex, f.y + h, f.z + w + ez);
      if (R.frustum.intersectsBox(R.box)) list.push({ d, k: 0, f, h, dens: f.dens * k, fade: 1 - Math.max(0, d / lv.far - 0.7) / 0.3, lo: R.box.min.clone(), hi: R.box.max.clone() });
    }
    for (const f of puffs) {
      const d = Math.hypot(f.x - cam.x, f.z - cam.z), r = f.r * 1.05, boom = f.kind === 'boom';
      R.box.min.set(f.x - r, f.y - (boom ? r * 0.2 : 0), f.z - r);
      R.box.max.set(f.x + r, f.y + r * (boom ? 1.75 : 0.6), f.z + r);
      if (d < lv.far && R.frustum.intersectsBox(R.box)) list.push({ d, k: boom ? 2 : 1, f, h: 1, dens: f.dens, fade: Math.min(1, d / 6), age: f.t / f.life, lo: R.box.min.clone(), hi: R.box.max.clone() });
    }
    list.sort((a, b) => a.d - b.d);
    const use = list.slice(0, lv.max).reverse(), r = S.renderer, auto = r.autoClear, U = R.U, sky = V.Gfx.sky;
    if (!use.length) return 0;
    r.autoClear = false;
    r.setRenderTarget(target);
    U.uLow2.value.set(target.width, target.height);
    U.uAmb.value.setRGB(0.86, 0.90, 0.97).multiplyScalar(1 - 0.72 * sky.night);
    for (const q of use) {
      const f = q.f;
      U.uMin.value.copy(q.lo);
      U.uMax.value.copy(q.hi);
      U.uAt.value.set(f.x, f.y, f.z, f.r);
      U.uKind.value = q.k;
      U.uSeed.value = f.seed;
      U.uAge.value = q.age || 0;
      U.uDens.value = q.dens;
      U.uH.value = q.h;
      U.uFade.value = q.fade;
      U.uCol.value.copy(f.col);
      R.mesh.position.addVectors(q.lo, q.hi).multiplyScalar(0.5);
      R.mesh.scale.subVectors(q.hi, q.lo);
      R.m.uniformsNeedUpdate = true;
      r.render(R.scene, camera);
    }
    r.autoClear = auto;
    return use.length;
  }

  // Calidad Baja: bocanadas planas que suben (un solo dibujo para todas)
  const PER = 6;
  function simple(scene) {
    const n = fixed.length * PER, P = new Float32Array(n * 3), A = new Float32Array(n * 4), C = new Float32Array(n * 3);
    fixed.forEach((f, i) => { for (let k = 0; k < PER; k++) { const j = i * PER + k; P.set([f.x, f.y, f.z], j * 3); A.set([k / PER, f.r, f.h, f.dens], j * 4); C.set([f.col.r, f.col.g, f.col.b], j * 3); } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('dat', new THREE.BufferAttribute(A, 4));
    g.setAttribute('col', new THREE.BufferAttribute(C, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uPx: { value: 500 }, uL: { value: 1 } },
      vertexShader: 'attribute vec4 dat; attribute vec3 col; uniform float uT, uPx, uL; varying vec4 vC; void main(){ float k = fract(dat.x + uT * 0.11); vec3 p = position; p.y += k * dat.z; p.xz += vec2(0.75, 0.35) * pow(k, 1.5) * dat.z * 0.55 + vec2(sin(k * 9.0 + position.x), cos(k * 8.0 + position.z)) * dat.y * k; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = min(190.0, dat.y * (1.6 + 5.0 * k) * uPx / max(0.5, -v.z)); vC = vec4(col * uL, dat.w * 0.95 * smoothstep(0.0, 0.1, k) * (1.0 - k) * (1.0 - smoothstep(35.0, 50.0, -v.z)) * smoothstep(1.0, 3.0, -v.z)); if (vC.a < 0.01) gl_Position = vec4(9.0); }',
      fragmentShader: 'varying vec4 vC; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float a = 1.0 - dot(p, p); if (a <= 0.0) discard; gl_FragColor = vec4(vC.rgb * (0.86 - p.y * 0.14), vC.a * a); }',
    });
    soft = new THREE.Points(g, m);
    soft.frustumCulled = false;
    soft.raycast = () => {};
    scene.add(soft);
  }

  function update(dt, scene) {
    for (let i = puffs.length - 1; i >= 0; i--) if ((puffs[i].t += dt) >= puffs[i].life) puffs.splice(i, 1);
    const low = !LEVELS[V.Gfx.quality];
    if (low && !soft && fixed.length) simple(scene);
    if (soft) {
      soft.visible = low;
      soft.material.uniforms.uT.value = G.time;
      soft.material.uniforms.uL.value = 1 - 0.7 * V.Gfx.sky.night;
      soft.material.uniforms.uPx.value = (G.renderer ? G.renderer.domElement.height : 700) * 0.95;
    }
  }

  V.Humo = { column, puff, draw, update, fixed, puffs, LEVELS };
})();
