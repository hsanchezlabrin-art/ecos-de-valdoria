// Atmósfera y cámara: dispersión de la luz en el aire (cielo y lejanía), nubes volumétricas con
// sombra, rayos de luz entre los árboles y desenfoque de movimiento. Se engancha a los efectos de
// cámara de gfx.js (V.Gfx.hook), entre el dibujo de la escena y el brillo.
// Solo lo usa el cliente. Necesita WebGL2; sin él (o en calidad Baja) queda la niebla de siempre.
(function () {
  const THREE = window.THREE;
  const G = V.G;
  // Qué hace cada perfil. steps: pasos de la nube · shafts: pasos de los rayos · res: divisor de resolución
  const LEVELS = {
    baja: null,
    media: { clouds: 10, cres: 5, ares: 3, shafts: 0, blur: 0 },
    alta: { refl: 14, clouds: 22, cres: 4, ares: 2, shafts: 10, blur: 6, dof: 18 },
    ultra: { refl: 24, clouds: 40, cres: 3, ares: 2, shafts: 16, blur: 10, dof: 34 },
  };
  const on = { atmos: true, clouds: true, shafts: true, blur: true, humo: true, dof: true };

  const ATMOS = `
    const float RG = 6360.0, RT = 6420.0; const vec3 BR = vec3(5.8e-3, 13.5e-3, 33.1e-3); const float BM = 4.5e-3; const vec3 BO = vec3(0.65e-3, 1.88e-3, 0.085e-3);
    vec2 rsi(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r * r, q = b * b - c; if (q < 0.0) return vec2(1e5, -1e5); q = sqrt(q); return vec2(-b - q, -b + q); }
    vec3 dens(float h){ return vec3(exp(-h / 8.0), exp(-h / 1.2), max(0.0, 1.0 - abs(h - 25.0) / 15.0)); }
    vec3 trans(vec3 p, vec3 s){ float t = rsi(p, s, RT).y / 6.0; vec3 od = vec3(0.0); for (int i = 0; i < 6; i++) od += dens(length(p + s * (float(i) + 0.5) * t) - RG) * t; vec2 g = rsi(p, s, RG); float sh = (g.x > 0.0 && g.y > g.x) ? 0.0 : 1.0; return exp(-(BR * od.x + BM * 1.1 * od.y + BO * od.z)) * sh; }
    // Luz que llega al ojo desde la dirección d (una dispersión + un aporte suave por las siguientes)
    vec3 scatter(vec3 d, vec3 s){ vec3 o = vec3(0.0, RG + 0.25, 0.0); float t = rsi(o, d, RT).y; vec2 g = rsi(o, d, RG); if (g.x > 0.0) t = min(t, g.x); const int N = 18; float mu = dot(d, s); float pr = 0.0597 * (1.0 + mu * mu), gg = 0.76, pm = 0.119 * (1.0 - gg * gg) * (1.0 + mu * mu) / ((2.0 + gg * gg) * pow(1.0 + gg * gg - 2.0 * gg * mu, 1.5));
      vec3 od = vec3(0.0), L = vec3(0.0); float tp = 0.0; for (int i = 0; i < N; i++){ float tn = t * pow((float(i) + 1.0) / float(N), 2.0), dt = tn - tp; vec3 p = o + d * (tp + dt * 0.5); tp = tn; vec3 q = dens(length(p) - RG) * dt; od += q; vec3 T = exp(-(BR * od.x + BM * 1.1 * od.y + BO * od.z)); L += T * trans(p, s) * (BR * q.x * (pr + 0.035) + BM * q.y * (pm + 0.02)); } return L; }`;
  // Dirección ↔ tabla del cielo: u = ángulo con el sol, v = altura (más detalle en el horizonte)
  const LUT = `
    uniform sampler2D tSky; uniform vec2 uSunAz;
    vec2 lutUv(vec3 d){ vec2 h = normalize(d.xz + 1e-5); float u = acos(clamp(dot(h, uSunAz), -1.0, 1.0)) / 3.14159265; float e = asin(clamp(d.y, -1.0, 1.0)) / 1.5707963; return vec2(mix(0.004, 0.996, u), 0.5 + 0.5 * sign(e) * sqrt(abs(e))); }
    vec3 skyAt(vec3 d){ return textureLod(tSky, lutUv(d), 0.0).rgb; }`;
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const REC = `
    uniform sampler2D tDepth; uniform mat4 uIVP; uniform vec3 uCam;
    vec3 wpos(vec2 uv, float z){ vec4 q = uIVP * vec4(vec3(uv, z) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
    float ign(vec2 p, float f){ p += f * 5.588238; return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;
  // Nubes: capa entre CB y CT metros. La forma sale de una textura 3D de ruido
  const CLOUD = `
    uniform highp sampler3D tNoise; uniform float uTime; uniform float uCover;
    const float CB = 260.0, CT = 470.0;
    vec3 wind(vec3 p){ return p + vec3(uTime * 5.0, 0.0, uTime * 1.8); }
    float cover(vec2 p){ vec4 a = textureLod(tNoise, vec3(p * 0.00052, 0.37), 0.0); vec4 b = textureLod(tNoise, vec3(p * 0.0017 + 0.4, 0.71), 0.0); return clamp((a.r * 0.72 + b.r * 0.42 - (1.0 - uCover)) * 2.6, 0.0, 1.0); }
    float cloud(vec3 p, bool fine){ float h = (p.y - CB) / (CT - CB); if (h < 0.0 || h > 1.0) return 0.0; p = wind(p); float c = cover(p.xz); if (c <= 0.0) return 0.0;
      float prof = smoothstep(0.0, 0.10, h) * (1.0 - smoothstep(0.25 + 0.4 * c, 1.0, h + (1.0 - c) * 0.35)); vec4 n = textureLod(tNoise, p * 0.0052, 0.0); float d = prof * c - (1.0 - (n.r * 0.55 + n.g * 0.45)) * 0.62;
      if (fine && d > -0.12){ vec4 m = textureLod(tNoise, p * 0.021, 0.0); d -= (1.0 - m.g) * 0.16 * (1.0 - h * 0.4); } return clamp(d * 3.6, 0.0, 1.0); }`;

  let S = null; // recursos

  function install({ renderer, scene, camera, sun, skyMesh, water }) {
    if (!renderer.capabilities.isWebGL2) return false;
    const ext = renderer.extensions;
    if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) return false;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const qs = new THREE.Scene();
    qs.add(quad);
    const rt = (w, h, type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const mat = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false });
    const pass = (m, target) => {
      quad.material = m;
      renderer.setRenderTarget(target);
      renderer.render(qs, cam);
    };

    // Ruido 3D (64³) calculado en la GPU: r = nubes grandes, g = bolitas (Worley)
    const N3 = 64;
    const nm = mat(
      `varying vec2 vUv;
      uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
      float h(vec3 c, float per, float s){ c = mod(c, per); return float(pcg(uint(c.x) + pcg(uint(c.y) + pcg(uint(c.z) + pcg(uint(s)))))) / 4294967295.0; }
      float vn(vec3 p, float per, float s){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0, 1);
        return mix(mix(mix(h(i, per, s), h(i + e.yxx, per, s), f.x), mix(h(i + e.xyx, per, s), h(i + e.yyx, per, s), f.x), f.y), mix(mix(h(i + e.xxy, per, s), h(i + e.yxy, per, s), f.x), mix(h(i + e.xyy, per, s), h(i + e.yyy, per, s), f.x), f.y), f.z); }
      float wo(vec3 p, float per, float s){ vec3 i = floor(p), f = fract(p); float d = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int q = -1; q <= 1; q++){ vec3 g = vec3(x, y, q); vec3 o = vec3(h(i + g, per, s), h(i + g, per, s + 7.0), h(i + g, per, s + 13.0)); d = min(d, length(g + o - f)); } return 1.0 - min(d, 1.0); }
      void main(){ vec2 tl = floor(vUv * 8.0); vec3 p = vec3(fract(vUv * 8.0), (tl.y * 8.0 + tl.x + 0.5) / 64.0); float w = wo(p * 4.0, 4.0, 1.0) * 0.6 + wo(p * 8.0, 8.0, 2.0) * 0.27 + wo(p * 16.0, 16.0, 3.0) * 0.13; float v = vn(p * 4.0, 4.0, 4.0) * 0.5 + vn(p * 8.0, 8.0, 5.0) * 0.27 + vn(p * 16.0, 16.0, 6.0) * 0.15 + vn(p * 32.0, 32.0, 8.0) * 0.08; gl_FragColor = vec4(mix(v, w, 0.35), w, v, 1.0); }`,
      {}
    );
    // Se calculan los 64 cortes en un mosaico de 8 × 8 y se copian a la textura 3D
    const atlas = rt(N3 * 8, N3 * 8, THREE.UnsignedByteType);
    pass(nm, atlas);
    const px = new Uint8Array(N3 * N3 * 64 * 4), vol = new Uint8Array(N3 * N3 * N3 * 4);
    renderer.readRenderTargetPixels(atlas, 0, 0, N3 * 8, N3 * 8, px);
    atlas.dispose();
    for (let z = 0; z < N3; z++) for (let y = 0; y < N3; y++) {
      const o = (((z >> 3) * N3 + y) * N3 * 8 + (z & 7) * N3) * 4;
      vol.set(px.subarray(o, o + N3 * 4), (z * N3 + y) * N3 * 4);
    }
    const noise = new THREE.Data3DTexture(vol, N3, N3, N3);
    Object.assign(noise, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });

    // Tabla del cielo: se recalcula solo cuando el sol se mueve
    const skyRT = rt(160, 160);
    const U = {
      tSky: { value: skyRT.texture }, uSunAz: { value: new THREE.Vector2(1, 0) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uNight: { value: 0 },
      uTime: { value: 0 }, uCover: { value: 0.55 }, tNoise: { value: noise }, tDepth: { value: null }, uIVP: { value: new THREE.Matrix4() }, uPVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uFrame: { value: 0 }, uFlat: { value: 0 },
    };
    const skyM = mat(
      `varying vec2 vUv; uniform vec3 uSun; uniform float uNight; ${ATMOS}
      void main(){ float u = clamp((vUv.x - 0.004) / 0.992, 0.0, 1.0) * 3.14159265; float q = vUv.y * 2.0 - 1.0; float e = sign(q) * q * q * 1.5707963; vec3 s = normalize(vec3(sqrt(max(0.0, 1.0 - uSun.y * uSun.y)), uSun.y, 0.0)); vec3 d = vec3(cos(e) * cos(u), sin(e), cos(e) * sin(u));
        float below = smoothstep(0.0, -0.25, d.y); d.y = max(d.y, 0.004); d = normalize(d); vec3 L = scatter(d, s) * mix(17.0, 0.5, uNight); L = mix(L, L * vec3(0.55, 0.72, 1.25) + vec3(0.004, 0.007, 0.018), uNight); vec3 c = pow(1.0 - exp(-L * 1.15), vec3(1.0 / 2.2)); c = max(mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.0 + 0.35 * (1.0 - uNight)), 0.0); gl_FragColor = vec4(c * mix(1.0, 0.72, below), 1.0); }`,
      { uSun: U.uSun, uNight: U.uNight }
    );
    // Bóveda del cielo: tabla + disco del sol o la luna + estrellas
    skyMesh.material = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }',
      fragmentShader: `varying vec3 vP; uniform vec3 uSun, uSunCol; uniform float uNight, uTime, uFlat; uniform highp sampler3D tNoise; ${LUT} float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){ vec3 d = normalize(vP); vec3 c = skyAt(d); float m = dot(d, uSun); float disc = smoothstep(mix(0.99955, 0.99965, uNight), mix(0.99972, 0.99978, uNight), m); c += uSunCol * (pow(max(m, 0.0), 900.0) * 0.5) * (1.0 - uNight * 0.6); c = mix(c, uSunCol * mix(3.2, 1.5, uNight), disc * step(0.0, d.y));
          if (d.y > 0.0 && uNight > 0.01){ vec2 sp = d.xz / (d.y + 0.35) * 120.0, f = fract(sp) - 0.5; float h = hash(floor(sp)); c += step(0.986, h) * smoothstep(0.32, 0.0, length(f)) * uNight * smoothstep(0.02, 0.3, d.y) * (0.5 + 0.5 * sin(uTime * 2.0 + h * 900.0)) * (h - 0.98) * 60.0; }
          // Sin efectos de cámara (Baja): nubes pintadas en el cielo
          if (uFlat > 0.5 && d.y > 0.02){ vec2 p = d.xz / (d.y + 0.10) * 0.30 + vec2(uTime * 0.0016, uTime * 0.0006); float a = textureLod(tNoise, vec3(p * 0.55, 0.37), 0.0).r * 0.62 + textureLod(tNoise, vec3(p * 1.7, 0.71), 0.0).r * 0.38; float k = smoothstep(0.50, 0.66, a) * smoothstep(0.02, 0.22, d.y); c = mix(c, mix(vec3(0.95, 0.97, 1.0), uSunCol, 0.25) * mix(1.0, 0.20, uNight) * (0.86 + 0.2 * smoothstep(0.5, 0.75, a)), k * 0.85); }
          gl_FragColor = vec4(c, 1.0); }`,
    });
    skyMesh.renderOrder = 3; // al final: solo donde no hay nada delante
    skyMesh.material.uniforms.time = { value: 0 };
    skyMesh.material.uniforms.night = { value: 0 };
    skyMesh.material.uniforms.hdr = { value: 1 };

    // Nubes en baja resolución, acumuladas en el tiempo
    const cloudM = mat(
      `varying vec2 vUv; uniform vec3 uSun, uSunCol; uniform float uNight, uFrame; uniform mat4 uPVP; uniform sampler2D tPrev; uniform vec2 uRes; ${REC} ${LUT} ${CLOUD}
      float hg(float m, float g){ return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * m, 1.5) * 0.0796; }
      void main(){ vec3 d = normalize(wpos(vUv, 1.0) - uCam); vec2 px = 1.5 / uRes; float z = max(max(texture2D(tDepth, vUv + px).r, texture2D(tDepth, vUv - px).r), max(texture2D(tDepth, vUv + vec2(px.x, -px.y)).r, texture2D(tDepth, vUv + vec2(-px.x, px.y)).r));
        bool on = d.y > 0.035 && z > 0.9999999;
        float t0 = (CB - uCam.y) / d.y, t1 = min((CT - uCam.y) / d.y, 5200.0); vec4 r = vec4(0.0); float T = 1.0; vec3 L = vec3(0.0); float dist = 0.0;
        if (on && t0 < 4600.0){ float dt = (t1 - t0) / float(STEPS); float t = t0 + dt * ign(gl_FragCoord.xy, mod(uFrame, 64.0)); float m = dot(d, uSun); float ph = mix(hg(m, 0.65), hg(m, -0.2), 0.4) * 4.0 + 0.32;
          vec3 up = skyAt(vec3(uSunAz.x * 0.3, 0.95, uSunAz.y * 0.3)), hz = skyAt(vec3(d.x, 0.12, d.z)); vec3 sc = uSunCol * mix(1.25, 0.42, uNight);
          for (int i = 0; i < STEPS; i++){ vec3 p = uCam + d * t; float c = cloud(p, true);
            if (c > 0.005){ float od = 0.0; float sl = 13.0; vec3 q = p; for (int k = 0; k < 4; k++){ q += uSun * sl; od += cloud(q, false) * sl; sl *= 1.7; } float h = (p.y - CB) / (CT - CB);
              float beer = max(exp(-od * 0.030), exp(-od * 0.008) * 0.42); float powder = 1.0 - exp(-c * 9.0) * 0.3; vec3 e = sc * beer * powder * ph * 1.15 + mix(mix(hz, up, 0.4), vec3(0.80, 0.86, 0.95) * mix(1.0, 0.16, uNight), 0.55) * (0.62 + h * 0.38); float a = 1.0 - exp(-c * 0.045 * dt); L += T * a * e; dist += T * a * t; T *= 1.0 - a; if (T < 0.02) break; }
            t += dt; } }
        float a = 1.0 - T; float far = a > 0.001 ? exp(-dist / a * 0.00042) : 0.0; vec3 bg = skyAt(d); L = mix(bg * a, L, far); a *= smoothstep(0.035, 0.12, d.y); L *= smoothstep(0.035, 0.12, d.y); r = on ? vec4(L, a) : vec4(0.0);
        // Mezcla con el cuadro anterior mirando en la misma dirección
        vec4 q = uPVP * vec4(d * 4000.0 + uCam, 1.0); vec2 u = q.xy / q.w * 0.5 + 0.5; if (q.w > 0.0 && all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0)))){ vec4 h = textureLod(tPrev, u, 0.0); float w = on ? 0.88 * step(0.0001, h.a + step(a, 0.0)) : 0.0; r = r * (1.0 - w) + h * w; } // sin mix(): en Windows el compilador lo anulaba
        gl_FragColor = r; }`,
      { ...U, tPrev: { value: null }, uRes: { value: new THREE.Vector2() } },
      { STEPS: 26 }
    );

    // Aire entre la cámara y cada punto: niebla que toma el color del cielo y rayos de luz que las
    // copas recortan (recorre el mapa de sombras del sol). rgb = luz añadida · a = lo que deja pasar
    const airM = mat(
      `varying vec2 vUv; uniform vec3 uSun, uSunCol; uniform float uNight, uFrame, uFar, uShafts; uniform sampler2D tShadow; uniform mat4 uSM; ${REC} ${LUT}
      float unpk(vec4 v){ return dot(v, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0) * (255.0 / 256.0)); }
      void main(){ float z = texture2D(tDepth, vUv).r; vec3 p = wpos(vUv, z); vec3 v = p - uCam; float D = length(v); vec3 d = v / D; bool sky = z > 0.9999999; if (sky) D = 60.0;
        // Bruma: más densa abajo (integral exacta a lo largo del rayo)
        float H = 14.0, y0 = uCam.y; float k = d.y / H; float od = exp(-y0 / H) * (abs(k) < 1e-4 ? D : (1.0 - exp(-k * D)) / k) * 0.0052 + D * 0.0010; float T = exp(-od); float fk = min(D / uFar, 1.0); if (!sky) T *= exp(-pow(fk, 5.0) * 2.5); else T = 1.0;
        vec3 flat_ = normalize(vec3(d.x, max(0.05, d.y * 0.4 + 0.08), d.z)); flat_ = normalize(mix(flat_, d, fk * fk * 0.8)); vec3 air = skyAt(flat_) * mix(0.92, 1.0, uNight); vec3 L = air * (1.0 - T);
        if (uShafts > 0.5 && SHAFTS > 0){ float m = dot(d, uSun), g = 0.62; float ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * m, 1.5) * 0.0796 + 0.030; ph = min(ph, 0.15); /* de frente al sol no debe encandilar */ float mx = min(D, 46.0), dt = mx / float(SHAFTS + 1), t = dt * ign(gl_FragCoord.xy, mod(uFrame, 32.0)); float s = 0.0;
          for (int i = 0; i < SHAFTS; i++){ vec3 q = uCam + d * t; vec4 c = uSM * vec4(q, 1.0); float lit = 1.0; if (all(greaterThan(c.xyz, vec3(0.0))) && all(lessThan(c.xyz, vec3(1.0)))) lit = step(c.z - 0.001, unpk(texture2D(tShadow, c.xy))); s += lit * exp(-max(q.y, 0.0) / 16.0); t += dt; }
          L += uSunCol * s * dt * ph * 0.095 * mix(1.0, 0.30, uNight); }
        gl_FragColor = vec4(L, T); }`,
      { ...U, tShadow: { value: null }, uSM: { value: new THREE.Matrix4() }, uFar: { value: 300 }, uShafts: { value: 1 } },
      { SHAFTS: 10 }
    );

    // Une escena, aire y nubes, y da la sombra de las nubes sobre el suelo
    const mixM = mat(
      `varying vec2 vUv; uniform sampler2D tScene, tAir, tClouds; uniform vec2 uLow; uniform vec3 uSun; uniform float uNight, uAtmos, uClouds, uDay; uniform mat4 uVP; ${REC} ${CLOUD} ${LUT} ${V.Gfx.WAVES} ${V.Ondas ? V.Ondas.GLSL : 'vec3 onda(vec2 p){ return vec3(0.0); }'}
      float lin(float z){ return 1.0 / max(1e-5, 1.0 - z); }
      // Reflejo de la escena en el agua: sigue el rayo reflejado por la imagen hasta chocar con algo
      vec3 water(vec3 c, float z){ vec3 g = wpos(vUv, z); vec3 r = c;
        #if REFL > 0
          const float WY = ${V.Terrain.WATER_Y.toFixed(2)}; if (g.y < WY - 0.04 && uCam.y > WY + 0.1){ vec3 d = normalize(g - uCam); float D = (WY - uCam.y) / d.y; vec3 p = uCam + d * D; vec3 disp, n; waves(p.xz, uTime, max(smoothstep(0.15, 2.6, (WY - g.y)), 0.25) * (1.0 - smoothstep(50.0, 130.0, D)), disp, n); vec3 on = onda(p.xz); n = normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.55) - vec3(on.x, 0.0, on.y) * 1.1);
            vec3 R = reflect(d, n); R.y = abs(R.y); float t = 0.35 * (0.6 + 0.8 * ign(gl_FragCoord.xy, 0.0)); float hit = 0.0; vec2 hu = vec2(0.0);
            for (int i = 0; i < REFL; i++){ vec3 q = p + R * t; vec4 s = uVP * vec4(q, 1.0); vec2 u = s.xy / s.w * 0.5 + 0.5; float on = step(0.0, s.w) * step(0.0, u.x) * step(u.x, 1.0) * step(0.0, u.y) * step(u.y, 1.0); float zz = textureLod(tDepth, u, 0.0).r; vec3 h = wpos(u, zz); float a = distance(q, uCam), b = distance(h, uCam);
              if (hit < 0.5 && on > 0.5 && zz < 0.9999999 && a > b && a - b < 0.6 + t * 0.55 && h.y > WY - 0.1){ hit = 1.0; hu = u; } t *= 1.0 + 6.0 / float(REFL); }
            if (hit > 0.5){ float F = 0.12 + 0.68 * pow(1.0 - max(dot(-d, n), 0.0), 4.0); vec2 e = smoothstep(vec2(0.0), vec2(0.10), min(hu, 1.0 - hu)); r = max(c + (textureLod(tScene, hu, 0.0).rgb - skyAt(normalize(R + vec3(0.0, 0.02, 0.0)))) * F * e.x * e.y * 0.9 * smoothstep(0.0, 0.8, WY - g.y), 0.0); } }
        #endif
        return r; }
      void main(){ vec3 c = texture2D(tScene, vUv).rgb; float z = texture2D(tDepth, vUv).r;
        // Borde contra el cielo: con suavizado el color trae parte del objeto, así que se usa su distancia
        if (z > 0.9999999){ vec2 e = 1.0 / vec2(textureSize(tDepth, 0)); z = min(min(texture2D(tDepth, vUv + vec2(e.x, 0)).r, texture2D(tDepth, vUv - vec2(e.x, 0)).r), min(texture2D(tDepth, vUv + vec2(0, e.y)).r, texture2D(tDepth, vUv - vec2(0, e.y)).r)); }
        bool sky = z > 0.9999999; if (!sky) c = water(c, z);
        if (uClouds > 0.5){ if (sky){ vec4 k = texture2D(tClouds, vUv); c = c * (1.0 - k.a) + k.rgb; } else { vec3 p = wpos(vUv, z); vec2 q = p.xz + uSun.xz / max(uSun.y, 0.25) * (CB - p.y) + vec2(uTime * 5.0, uTime * 1.8); c *= 1.0 - smoothstep(0.15, 0.75, cover(q)) * 0.34 * uDay; } }
        if (uAtmos > 0.5){ // Ampliación que respeta los bordes de los objetos
          vec2 f = vUv * uLow - 0.5, b = floor(f); f -= b; float lz = lin(z); vec4 s = vec4(0.0); float w = 0.0;
          for (int y = -WIDE; y < 2 + WIDE; y++) for (int x = -WIDE; x < 2 + WIDE; x++){ vec2 u = (b + vec2(x, y) + 0.5) / uLow; vec2 e = vec2(x, y) - f; float k = exp(-dot(e, e) * 0.35); k = (k + 0.002) / (0.02 + abs(lin(texture2D(tDepth, u).r) - lz) / lz); s += texture2D(tAir, u) * k; w += k; } s /= w; c = c * s.a + s.rgb; }
        gl_FragColor = vec4(c, 1.0); }`,
      { ...U, ...(V.Ondas ? V.Ondas.U : {}), tScene: { value: null }, tAir: { value: null }, tClouds: { value: null }, uLow: { value: new THREE.Vector2() }, uAtmos: { value: 1 }, uClouds: { value: 1 }, uDay: { value: 1 }, uVP: { value: new THREE.Matrix4() } },
      { WIDE: 1, REFL: 14 }
    );

    // Desenfoque de movimiento: cada píxel se estira en la dirección en que se movió en pantalla. Los
    // personajes (cápsulas) usan su propio movimiento, así el tuyo queda nítido cuando corre el fondo.
    const MAXB = 12;
    const blurM = mat(
      `varying vec2 vUv; uniform sampler2D tScene; uniform mat4 uPVP; uniform float uShutter, uMaxPx, uFrame; uniform vec2 uRes; uniform vec4 uBody[${MAXB}]; uniform vec4 uMove[${MAXB}]; uniform int uBodies; ${REC}
      int body(vec3 p){ for (int i = 0; i < uBodies; i++){ vec3 q = p - uBody[i].xyz; if (length(q.xz) < uBody[i].w && q.y > 0.03 && q.y < uMove[i].w) return i; } return -1; }
      void main(){ float z = texture2D(tDepth, vUv).r; vec3 p = wpos(vUv, z); int b = z > 0.9999999 ? -1 : body(p); vec3 o = b >= 0 ? p - uMove[b].xyz : p; vec4 q = uPVP * vec4(o, 1.0); vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * uShutter; vec2 px = v * uRes; float l = length(px); vec3 c = texture2D(tScene, vUv).rgb; if (l < 0.75 || q.w <= 0.0){ gl_FragColor = vec4(c, 1.0); return; }
        v *= min(1.0, uMaxPx / l); float w = 1.0; float j = ign(gl_FragCoord.xy, mod(uFrame, 16.0)) - 0.5;
        for (int i = 0; i < TAPS; i++){ vec2 u = clamp(vUv + v * ((float(i) + 0.5 + j) / float(TAPS) - 0.5), 0.0, 1.0); float zz = texture2D(tDepth, u).r; int k = zz > 0.9999999 ? -1 : body(wpos(u, zz)); if (k == b){ c += texture2D(tScene, u).rgb; w += 1.0; } } gl_FragColor = vec4(c / w, 1.0); }`,
      { ...U, tScene: { value: null }, uShutter: { value: 0.5 }, uMaxPx: { value: 24 }, uRes: { value: new THREE.Vector2() }, uBody: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) }, uMove: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) }, uBodies: { value: 0 } },
      { TAPS: 6 }
    );

    // Profundidad de campo: lo que queda lejos del punto de interés se desenfoca como en una cámara.
    // Jugando es apenas un velo en la lejanía; al hablar con alguien, el fondo se ablanda de verdad.
    // cocM deja en el alfa cuánto se desenfoca cada punto (+ lejos, − cerca), dofM junta muestras en
    // un disco y finM lo mezcla con la imagen nítida.
    const COC = `uniform vec4 uRange; uniform vec2 uAmt; float coc(float z, vec2 uv){ float D = z > 0.9999999 ? 1e4 : length(wpos(uv, z) - uCam); return smoothstep(uRange.z, uRange.w, D) * uAmt.y - (1.0 - smoothstep(uRange.x, uRange.y, D)) * uAmt.x; }`;
    const du = { ...U, tScene: { value: null }, tHalf: { value: null }, uRange: { value: new THREE.Vector4() }, uAmt: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() } };
    const cocM = mat(`varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uPx; ${REC} ${COC} void main(){ vec4 s = vec4(0.0); float w = 0.0; float c0 = coc(texture2D(tDepth, vUv).r, vUv); for (int i = 0; i < 4; i++){ vec2 u = vUv + (vec2(i & 1, i >> 1) - 0.5) * uPx; vec3 c = texture2D(tScene, u).rgb; float k = 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * 0.25); s.rgb += c * k; w += k; } gl_FragColor = vec4(s.rgb / w, c0); }`, du);
    const dofM = mat(
      `varying vec2 vUv; uniform sampler2D tHalf; uniform vec2 uPx; uniform float uFrame; ${REC}
      void main(){ vec4 c = texture2D(tHalf, vUv); float R = 0.0; for (int i = 0; i < 6; i++){ float a = float(i) * 1.0472; R = max(R, -texture2D(tHalf, vUv + vec2(cos(a), sin(a)) * uPx * 7.0).a); } float me = abs(c.a); float rad = max(me, R); if (rad < 0.02){ gl_FragColor = c; return; }
        vec3 s = c.rgb; float w = 1.0, near = 0.0; float j = ign(gl_FragCoord.xy, 0.0) * 6.2832;
        for (int i = 0; i < TAPS; i++){ float r = sqrt((float(i) + 0.5) / float(TAPS)), a = float(i) * 2.39996 + j; vec4 q = texture2D(tHalf, vUv + vec2(cos(a), sin(a)) * r * rad * uPx); float f = q.a < 0.0 ? smoothstep(r * rad - 1.5, r * rad + 0.5, -q.a) : min(smoothstep(r * rad - 2.0, r * rad + 0.5, q.a) + 0.0, step(0.0, c.a + 0.02)); s += q.rgb * f; w += f; near += q.a < -0.3 ? f : 0.0; }
        gl_FragColor = vec4(s / w, max(me, near / float(TAPS) * R * 1.6)); }`,
      du, { TAPS: 18 }
    );
    const finM = mat(`varying vec2 vUv; uniform sampler2D tScene, tHalf; uniform vec2 uPx; ${REC} ${COC} void main(){ vec3 c = texture2D(tScene, vUv).rgb; vec4 b = vec4(0.0); for (int i = 0; i < 4; i++) b += texture2D(tHalf, vUv + (vec2(i & 1, i >> 1) - 0.5) * uPx) * 0.25; float k = max(abs(coc(texture2D(tDepth, vUv).r, vUv)), b.a * step(uRange.x + 0.01, 1e3) * step(0.01, uAmt.x)); gl_FragColor = vec4(mix(c, b.rgb, smoothstep(0.35, 1.6, k)), 1.0); }`, du);

    const T = { half: rt(1, 1), dof: rt(1, 1), fin: rt(1, 1), air: rt(1, 1), c0: rt(1, 1), c1: rt(1, 1), mix: rt(1, 1), blur: rt(1, 1) };
    T.air.texture.minFilter = T.air.texture.magFilter = THREE.NearestFilter;
    S = { renderer, sun, U, T, pass, skyM, skyRT, cloudM, airM, mixM, blurM, cocM, dofM, finM, du, talk: 0, w: 0, h: 0, q: '', lastSun: new THREE.Vector3(9, 9, 9), lastNight: 9, vp: new THREE.Matrix4(), prevVP: new THREE.Matrix4(), prevCam: new THREE.Vector3(), prevT: 0, bodies: new Map(), pmrem: new THREE.PMREMGenerator(renderer), env: null, envSun: new THREE.Vector3(9, 9, 9), fog: null, scene, camera };
    // Color del horizonte, para la niebla simple de la calidad Baja
    S.hzM = mat(`${LUT} void main(){ gl_FragColor = vec4((skyAt(normalize(vec3(1.0, 0.10, 0.0))) + skyAt(normalize(vec3(-1.0, 0.10, 0.0))) + skyAt(normalize(vec3(0.0, 0.10, 1.0)))) / 3.0, 1.0); }`, U);
    S.hzRT = rt(1, 1, THREE.UnsignedByteType);
    S.hz = new THREE.Color();
    // Reflejos y luz ambiente sacados del propio cielo
    S.envScene = new THREE.Scene();
    S.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U }, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 vP; ${LUT} void main(){ vec3 d = normalize(vP); vec3 c = skyAt(d); vec3 g = dot(skyAt(vec3(d.x, 0.4, d.z)), vec3(0.33)) * vec3(0.30, 0.36, 0.17); gl_FragColor = vec4(mix(g, c, smoothstep(-0.12, 0.06, d.y)), 1.0); }` })));
    // El agua refleja el cielo de verdad (con su color según la hora)
    if (water) {
      const m = water.material;
      Object.assign(m.uniforms, { tSky: U.tSky, uSunAz: U.uSunAz });
      m.fragmentShader = m.fragmentShader.replace('void main(){', `${LUT}\nvoid main(){`).replace('vec3 refl = mix(horizon, top, 0.35);', 'vec3 rd = reflect(-v, n); rd.y = abs(rd.y) + 0.02; vec3 refl = skyAt(normalize(rd));');
      m.needsUpdate = true;
    }
    renderer.setRenderTarget(null);
    V.Gfx.hook = hook;
    return true;
  }

  // Antes de dibujar la escena: cielo, reflejos y valores que comparten los materiales
  function update(dt) {
    if (!S) return;
    const sky = V.Gfx.sky, { U } = S;
    U.uSun.value.copy(sky.dir);
    U.uSunAz.value.set(sky.dir.x, sky.dir.z).normalize();
    U.uSunCol.value.copy(sky.sunColor);
    U.uNight.value = sky.night;
    U.uTime.value = G.time;
    if (S.lastSun.distanceTo(sky.dir) > 0.002 || Math.abs(S.lastNight - sky.night) > 0.01) {
      S.lastSun.copy(sky.dir);
      S.lastNight = sky.night;
      S.pass(S.skyM, S.skyRT);
      if (S.envSun.distanceTo(sky.dir) > 0.04 || !S.env) {
        S.envSun.copy(sky.dir);
        const e = S.pmrem.fromScene(S.envScene, 0.02, 0.1, 20);
        if (S.env) S.env.dispose();
        S.env = e;
        const px = new Uint8Array(4);
        S.pass(S.hzM, S.hzRT);
        S.renderer.readRenderTargetPixels(S.hzRT, 0, 0, 1, 1, px);
        S.hz.setRGB(px[0] / 255, px[1] / 255, px[2] / 255);
        // Solo para los personajes: aplicado a todo el paisaje duplicaba el costo de cada píxel
        if (V.Pbr) V.Pbr.setEnv(e.texture);
      }
      S.renderer.setRenderTarget(null);
    }
    const P = V.Pbr && V.Pbr.shared;
    if (P) {
      P.uTime.value = G.time;
      P.uSunDir.value.copy(sky.lightDir);
      P.uSunCol.value.copy(sky.sunColor).multiplyScalar(sky.sunI * (1 - sky.night * 0.75));
      P.uNight.value = sky.night;
      const sm = S.sun.shadow.map;
      P.tShadow.value = sm ? sm.texture : null;
      P.uShade.value = sm && S.renderer.shadowMap.enabled ? 1 : 0;
      P.uSM.value.copy(S.sun.shadow.matrix);
    }
    const lv = LEVELS[V.Gfx.quality];
    U.uFlat.value = lv && on.clouds ? 0 : 1;
    if (P && S.level !== V.Gfx.quality) {
      S.level = V.Gfx.quality;
      V.Pbr.setLevel(S.level, [S.scene]);
    }
    const f = S.scene.fog;
    if (f) { // la niebla de siempre se apaga: la reemplaza la atmósfera
      if (f.far < 9e4) S.fog = [f.near, f.far];
      f.color.copy(lv ? V.Gfx.sky.fog : S.hz);
      if (lv && on.atmos) f.near = 9e4, f.far = 1e5;
      else if (S.fog) [f.near, f.far] = S.fog;
    }
    // Con la atmósfera el terreno se dibuja entero (las montañas se pierden en la bruma, no en un corte);
    // lo demás sigue recortado por la distancia elegida en las opciones
    const far = lv && on.atmos ? 1400 : G.viewFar || S.camera.far;
    if (S.camera.far !== far) {
      S.camera.far = far;
      S.camera.updateProjectionMatrix();
    }
    S.dt = dt;
  }

  function hook(main, scene, camera) {
    const lv = LEVELS[V.Gfx.quality];
    if (!S || !lv || !main.depthTexture) return main.texture;
    const { U, T, renderer } = S, W = main.width, H = main.height;
    if (S.w !== W || S.h !== H || S.q !== V.Gfx.quality) {
      S.w = W;
      S.h = H;
      S.q = V.Gfx.quality;
      const c = lv.cres;
      T.air.setSize(Math.ceil(W / lv.ares), Math.ceil(H / lv.ares));
      T.c0.setSize(Math.ceil(W / c), Math.ceil(H / c));
      T.c1.setSize(Math.ceil(W / c), Math.ceil(H / c));
      T.mix.setSize(W, H);
      T.blur.setSize(W, H);
      T.half.setSize(lv.dof ? W >> 1 : 1, lv.dof ? H >> 1 : 1);
      T.dof.setSize(T.half.width, T.half.height);
      T.fin.setSize(lv.dof ? W : 1, lv.dof ? H : 1);
      S.dofM.defines.TAPS = lv.dof || 1;
      S.dofM.needsUpdate = true;
      S.cloudM.defines.STEPS = lv.clouds;
      S.airM.defines.SHAFTS = lv.shafts;
      S.blurM.defines.TAPS = Math.max(1, lv.blur);
      S.mixM.defines.WIDE = lv.shafts ? 1 : 0; // sin rayos no hay grano que suavizar
      S.mixM.defines.REFL = lv.refl || 0;
      S.mixM.needsUpdate = S.cloudM.needsUpdate = S.airM.needsUpdate = S.blurM.needsUpdate = true;
    }
    S.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    U.uIVP.value.copy(S.vp).invert();
    S.mixM.uniforms.uVP.value.copy(S.vp);
    U.uCam.value.setFromMatrixPosition(camera.matrixWorld);
    if (!S.prevT) S.prevVP.copy(S.vp);
    U.uPVP.value.copy(S.prevVP);
    U.tDepth.value = main.depthTexture;
    U.uFrame.value = (U.uFrame.value + 1) % 4096;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;

    if (on.clouds) {
      S.cloudM.uniforms.tPrev.value = T.c1.texture;
      S.cloudM.uniforms.uRes.value.set(T.c0.width, T.c0.height);
      S.pass(S.cloudM, T.c0);
    }
    if (on.atmos) {
      const sm = S.sun.shadow.map, au = S.airM.uniforms;
      au.uShafts.value = on.shafts && lv.shafts && sm && renderer.shadowMap.enabled ? 1 : 0;
      au.tShadow.value = sm ? sm.texture : null;
      au.uSM.value.copy(S.sun.shadow.matrix);
      au.uFar.value = (G.viewFar || 390) * 1.7;
      S.pass(S.airM, T.air);
      if (V.Humo) V.Humo.draw(S, T.air, camera);
    }
    const mu = S.mixM.uniforms;
    mu.tScene.value = main.texture;
    mu.tAir.value = T.air.texture;
    mu.tClouds.value = T.c0.texture;
    mu.uLow.value.set(T.air.width, T.air.height);
    mu.uAtmos.value = on.atmos ? 1 : 0;
    mu.uClouds.value = on.clouds ? 1 : 0;
    mu.uDay.value = Math.max(0, 1 - V.Gfx.sky.night * 1.2);
    S.pass(S.mixM, T.mix);
    [T.c0, T.c1] = [T.c1, T.c0];

    let out = T.mix;
    const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0.004, now - S.prevT));
    const jump = U.uCam.value.distanceTo(S.prevCam) > 6; // viaje o reaparición: sin estela
    if (on.blur && lv.blur && S.prevT && !jump && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const bu = S.blurM.uniforms;
      let n = 0;
      const seen = new Map(); // solo los de este cuadro: quien reaparece no deja estela
      for (const b of api.bodies()) {
        if (n >= MAXBODIES) break;
        const p = S.bodies.get(b.id) || new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
        bu.uBody.value[n].set(b.pos.x, b.pos.y, b.pos.z, b.r);
        bu.uMove.value[n].set(b.pos.x - p.x, b.pos.y - p.y, b.pos.z - p.z, b.h);
        seen.set(b.id, p.set(b.pos.x, b.pos.y, b.pos.z));
        n++;
      }
      S.bodies = seen;
      bu.uBodies.value = n;
      bu.tScene.value = T.mix.texture;
      bu.uShutter.value = Math.min(1.4, 1 / 55 / dt); // obturador de 1/55 s a cualquier velocidad de cuadros
      bu.uMaxPx.value = H * 0.026;
      bu.uRes.value.set(W, H);
      S.pass(S.blurM, T.blur);
      out = T.blur;
    }
    if (on.dof && lv.dof) {
      const f = api.focus(U.uCam.value), d = S.du;
      S.talk += ((f.talk ? 1 : 0) - S.talk) * Math.min(1, dt * 3.5);
      const k = S.talk * S.talk * (3 - 2 * S.talk), mix = (a, b) => a + (b - a) * k;
      if (f.talk) (S.fn = f.near), (S.ff = f.far);
      const fn = S.fn || f.near, ff = S.ff || f.far, px = H / 720; // radios en píxeles a media resolución
      d.uRange.value.set(fn * 0.35, fn * 0.75, mix(f.far + 26, ff + 1.2), mix(f.far + 110, ff + 15));
      d.uAmt.value.set(k * 3.5 * px, mix(1.7, 6.5) * px);
      d.tScene.value = out.texture;
      d.uPx.value.set(1 / W, 1 / H);
      S.pass(S.cocM, T.half);
      d.tHalf.value = T.half.texture;
      d.uPx.value.set(1 / T.half.width, 1 / T.half.height);
      S.pass(S.dofM, T.dof);
      d.tHalf.value = T.dof.texture;
      S.pass(S.finM, T.fin);
      out = T.fin;
    }
    renderer.shadowMap.autoUpdate = auto;
    S.prevVP.copy(S.vp);
    S.prevCam.copy(U.uCam.value);
    S.prevT = now;
    return out.texture;
  }
  const MAXBODIES = 12;

  const api = (V.Cine = {
    install, update, on, LEVELS,
    // Qué debe verse nítido: distancias desde la cámara, y si se está hablando con alguien
    focus(cam) {
      const p = G.player && G.player.pos, n = G.npcSel, d = p ? cam.distanceTo(p) : 8;
      if (p && n && n.root && Math.hypot(n.root.position.x - p.x, n.root.position.z - p.z) < 6) {
        const e = cam.distanceTo(n.root.position);
        return { near: Math.min(d, e), far: Math.max(d, e), talk: true };
      }
      return { near: d, far: d, talk: false };
    },
    bodies: () => [], // personajes en pantalla: { id, pos, r (radio), h (altura) }
    get uniforms() { return S && S.U; },
    get state() { return S; },
    LUT,
  });
})();
