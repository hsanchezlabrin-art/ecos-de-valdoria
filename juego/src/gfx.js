// Gráficos: niveles de calidad, efectos de cámara (brillo y color), ciclo de día y noche,
// texturas del terreno generadas por código, pasto con viento y agua con olas.
// Solo lo usa el cliente; no cambia nada de la simulación.
(function () {
  const THREE = window.THREE;
  const { WORLD, WATER_Y, FIELD_ZONES, ss, rng, pathDist, heightAt, layout } = V.Terrain;
  const G = V.G;

  // ---------- Calidad ----------

  // Perfiles gráficos. pixel: tope de resolución interna (× densidad de la pantalla);
  // pixelMin: hasta dónde puede bajar la resolución dinámica antes de cambiar de perfil;
  // viewDist: distancia (m) a la que se dibujan personajes; shadowDist: hasta dónde proyectan sombra.
  // Ninguno cambia las mecánicas: solo cuánto se dibuja y con qué detalle.
  const PRESETS = {
    baja: { label: 'Baja', pixel: 1, pixelMin: 0.6, shadows: false, shadowSize: 1024, post: false, grass: 0, grassR: 0, msaa: 0, aniso: 2, viewDist: 70, shadowDist: 0 },
    media: { label: 'Media', pixel: 1, pixelMin: 0.7, shadows: true, shadowSize: 1024, post: true, grass: 4500, grassR: 22, msaa: 0, aniso: 4, viewDist: 95, shadowDist: 25 },
    alta: { label: 'Alta', pixel: 1.5, pixelMin: 0.8, shadows: true, shadowSize: 2048, post: true, grass: 11000, grassR: 30, msaa: 2, aniso: 8, viewDist: 130, shadowDist: 35 },
    ultra: { label: 'Ultra', pixel: 2, pixelMin: 1, shadows: true, shadowSize: 4096, post: true, grass: 16000, grassR: 36, msaa: 4, aniso: 16, viewDist: 180, shadowDist: 45 },
  };
  const ORDER = ['baja', 'media', 'alta', 'ultra'];
  const KEY = 'valdoria-graficos';
  const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;

  // Tope de calidad: en celulares y tabletas nunca Ultra; con poca memoria, menos aún. Ultra solo en
  // computadores con varios núcleos. El resto lo decide el rendimiento medido mientras se juega.
  const MEM = navigator.deviceMemory || 0; // GB aproximados (Chrome/Android; en Safari no existe)
  const CORES = navigator.hardwareConcurrency || 4;
  const MAX_Q = (() => {
    if (MEM && MEM <= 2) return 'media';
    if (isTouch || (MEM && MEM <= 4)) return 'alta';
    return CORES >= 8 && (!MEM || MEM >= 8) ? 'ultra' : 'alta';
  })();
  const maxIdx = ORDER.indexOf(MAX_Q);
  const clampQ = (q) => ORDER[Math.min(ORDER.indexOf(q), maxIdx)];

  function savedQuality() {
    try {
      const q = localStorage.getItem(KEY);
      if (PRESETS[q]) return clampQ(q);
    } catch {
      /* sin almacenamiento */
    }
    return clampQ(isTouch ? 'media' : 'alta');
  }
  // ---------- Ajustes del jugador (Configuración): se guardan en este equipo ----------
  const SET_KEY = 'valdoria-ajustes';
  const DEFAULTS = {
    quality: 'auto', // 'auto' o un perfil fijo
    chars: 'medio', // visibilidad de personajes: cerca / medio / lejos
    view: 'media', // distancia de visión del paisaje: cercana / media / lejana
    fps: isTouch ? 60 : 120, // límite de cuadros por segundo: 30 / 60 / 120
    shadows: true,
    brightness: 100, // en %
    gamma: 100,
    contrast: 100,
    saturation: 100,
    volMaster: 80, // sonido (se usará cuando el juego tenga audio)
    volMusic: 70,
    volSfx: 80,
  };
  const CHOICES = {
    quality: ['auto', ...ORDER],
    chars: ['cerca', 'medio', 'lejos'],
    view: ['cercana', 'media', 'lejana'],
    fps: [30, 60, 120],
  };
  const RANGES = { brightness: [50, 150], gamma: [60, 160], contrast: [50, 150], saturation: [0, 200], volMaster: [0, 100], volMusic: [0, 100], volSfx: [0, 100] };
  function loadSettings() {
    const out = { ...DEFAULTS };
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(SET_KEY) || 'null');
      // Antes había un botón que fijaba la calidad a mano: se respeta esa elección
      if (!raw && localStorage.getItem('valdoria-graficos-manual') === '1') raw = { quality: localStorage.getItem(KEY) };
    } catch {
      raw = null;
    }
    for (const [k, v] of Object.entries(raw || {})) {
      if (CHOICES[k] ? CHOICES[k].includes(v) : RANGES[k] ? typeof v === 'number' : typeof v === typeof DEFAULTS[k]) out[k] = v;
    }
    for (const [k, [a, b]] of Object.entries(RANGES)) out[k] = Math.min(b, Math.max(a, Math.round(out[k])));
    if (out.quality !== 'auto') out.quality = clampQ(out.quality);
    return out;
  }
  const settings = loadSettings();
  const saveSettings = () => {
    try {
      localStorage.setItem(SET_KEY, JSON.stringify(settings));
    } catch {
      /* sin almacenamiento */
    }
  };

  let quality = settings.quality === 'auto' ? savedQuality() : settings.quality;

  // Perfil efectivo: el perfil gráfico con los ajustes del jugador encima (sombras y distancia a la
  // que se ven personajes). Se calcula solo cuando algo cambia (se consulta en cada cuadro).
  const CHAR_DIST = { cerca: 55, medio: null, lejos: 200 };
  const VIEW_DIST = { cercana: [40, 170], media: [70, 270], lejana: [110, 420] };
  let eff = null;
  function computeEffective() {
    const b = PRESETS[quality];
    const vd = CHAR_DIST[settings.chars] || b.viewDist;
    eff = { ...b, shadows: b.shadows && settings.shadows, viewDist: vd, shadowDist: Math.min(b.shadowDist, vd) };
  }
  computeEffective();
  const preset = () => eff;

  // Brillo extra de luces y hechizos: solo con efectos de cámara (sin ellos se vería quemado)
  const glowK = (k) => (preset().post && post && post.hdr ? k : 1);
  const hot = (hex, k) => new THREE.Color(hex).multiplyScalar(glowK(k));

  // ---------- Ruido para texturas ----------

  function hash2(x, y, seed) {
    let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // Ruido de valor que se repite sin costuras cada `cells` celdas
  function tileNoise(size, cells, seed) {
    const out = new Float32Array(size * size);
    const lat = new Float32Array(cells * cells);
    for (let i = 0; i < lat.length; i++) lat[i] = hash2(i % cells, (i / cells) | 0, seed);
    const k = cells / size;
    for (let y = 0; y < size; y++) {
      const fy = y * k;
      const y0 = fy | 0;
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = y0 * cells;
      const r1 = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const fx = x * k;
        const x0 = fx | 0;
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const x1 = (x0 + 1) % cells;
        const a = lat[r0 + x0] + (lat[r0 + x1] - lat[r0 + x0]) * sx;
        const b = lat[r1 + x0] + (lat[r1 + x1] - lat[r1 + x0]) * sx;
        out[y * size + x] = a + (b - a) * sy;
      }
    }
    return out;
  }
  function fbm(size, base, octaves, seed, ridged = false) {
    const out = new Float32Array(size * size);
    let amp = 0.5;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
      const n = tileNoise(size, base << o, seed + o * 31);
      for (let i = 0; i < out.length; i++) out[i] += (ridged ? 1 - Math.abs(n[i] * 2 - 1) : n[i]) * amp;
      total += amp;
      amp *= 0.5;
    }
    for (let i = 0; i < out.length; i++) out[i] /= total;
    return out;
  }

  // Dibuja en un canvas repitiendo en los bordes (para que la textura no tenga costuras)
  function wrapDraw(c, size, x, y, fn) {
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (x + ox < -40 || x + ox > size + 40 || y + oy < -40 || y + oy > size + 40) continue;
      c.save();
      c.translate(x + ox, y + oy);
      fn(c);
      c.restore();
    }
  }

  // Las texturas son de "detalle": su valor medio es ~0,5 y el color base lo pone el terreno
  function makeTexture(kind, size = 512) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    const img = c.createImageData(size, size);
    const d = img.data;
    const r = rng(kind.length * 97 + 5);
    if (kind === 'grass') {
      const big = fbm(size, 4, 4, 11);
      const fine = fbm(size, 64, 2, 12);
      for (let i = 0; i < size * size; i++) {
        const v = 0.36 + big[i] * 0.22 + fine[i] * 0.16;
        d[i * 4] = v * 255 * 0.98;
        d[i * 4 + 1] = v * 255 * 1.04;
        d[i * 4 + 2] = v * 255 * 0.9;
        d[i * 4 + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      // Briznas y matas
      for (let i = 0; i < 9000; i++) {
        const x = r() * size;
        const y = r() * size;
        const l = 3 + r() * 7;
        const a = -Math.PI / 2 + (r() - 0.5) * 1.6;
        const v = 70 + r() * 90;
        const tone = r();
        c.strokeStyle = `rgba(${v * (0.85 + tone * 0.25)},${v * 1.08},${v * (0.7 + tone * 0.15)},${0.35 + r() * 0.4})`;
        c.lineWidth = 0.8 + r() * 1.1;
        wrapDraw(c, size, x, y, (q) => {
          q.beginPath();
          q.moveTo(0, 0);
          q.lineTo(Math.cos(a) * l, Math.sin(a) * l);
          q.stroke();
        });
      }
      // Florecitas sueltas
      for (let i = 0; i < 70; i++) {
        const x = r() * size;
        const y = r() * size;
        c.fillStyle = r() < 0.5 ? 'rgba(200,190,130,.35)' : 'rgba(190,175,205,.3)';
        wrapDraw(c, size, x, y, (q) => q.fillRect(0, 0, 2, 2));
      }
    } else if (kind === 'dirt') {
      const big = fbm(size, 6, 4, 21);
      const fine = fbm(size, 96, 2, 22);
      for (let i = 0; i < size * size; i++) {
        const v = 0.34 + big[i] * 0.24 + fine[i] * 0.18;
        d[i * 4] = v * 255 * 1.05;
        d[i * 4 + 1] = v * 255;
        d[i * 4 + 2] = v * 255 * 0.9;
        d[i * 4 + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      // Piedritas suaves, de color parecido a la tierra: con mucho contraste parpadeaban a lo
      // lejos como brillitos al mover la cámara
      for (let i = 0; i < 420; i++) {
        const x = r() * size;
        const y = r() * size;
        const rad = 2 + r() * r() * 5;
        const v = 92 + r() * 30;
        wrapDraw(c, size, x, y, (q) => {
          q.fillStyle = 'rgba(30,22,14,.18)';
          q.beginPath();
          q.ellipse(0.8, 1.2, rad, rad * 0.75, 0, 0, Math.PI * 2);
          q.fill();
          q.fillStyle = `rgb(${v},${v * 0.94},${v * 0.86})`;
          q.beginPath();
          q.ellipse(0, 0, rad, rad * 0.75, 0, 0, Math.PI * 2);
          q.fill();
        });
      }
    } else {
      // Roca: vetas y grietas
      const ridge = fbm(size, 4, 5, 31, true);
      const fine = fbm(size, 48, 3, 32);
      for (let i = 0; i < size * size; i++) {
        const v = 0.22 + Math.pow(ridge[i], 2.2) * 0.46 + fine[i] * 0.2;
        d[i * 4] = v * 255;
        d[i * 4 + 1] = v * 255 * 0.98;
        d[i * 4 + 2] = v * 255 * 0.95;
        d[i * 4 + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      c.strokeStyle = 'rgba(25,22,20,.55)';
      for (let i = 0; i < 60; i++) {
        let x = r() * size;
        let y = r() * size;
        c.lineWidth = 0.6 + r() * 1.4;
        let a = r() * Math.PI * 2;
        const pts = [[x, y]];
        for (let s = 0; s < 8; s++) {
          a += (r() - 0.5) * 1.2;
          x += Math.cos(a) * 9;
          y += Math.sin(a) * 9;
          pts.push([x, y]);
        }
        wrapDraw(c, size, 0, 0, (q) => {
          q.beginPath();
          pts.forEach(([px, py], j) => (j ? q.lineTo(px, py) : q.moveTo(px, py)));
          q.stroke();
        });
      }
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 1;
    return t;
  }

  // ---------- Mapa de alturas y del suelo (para el pasto y el agua) ----------
  // Un texel por vértice del terreno: así el pasto y la orilla coinciden con el suelo dibujado.

  const SEG = 340; // vértices por lado del terreno (mundo de 760 m: uno cada ~2,2 m)
  const TEX = SEG + 1;
  const H_MIN = -20;
  const H_RANGE = 70;
  let groundMaps = null;

  function buildGroundMaps(colors, grassDensity) {
    const hData = new Uint8Array(TEX * TEX * 4);
    const cData = new Uint8Array(TEX * TEX * 4);
    for (let j = 0; j < TEX; j++) {
      for (let i = 0; i < TEX; i++) {
        // Plano rotado: fila j va de z = -WORLD/2 a +WORLD/2
        const x = -WORLD / 2 + (i / SEG) * WORLD;
        const z = -WORLD / 2 + (j / SEG) * WORLD;
        const h = heightAt(x, z);
        const v = Math.round(Math.min(1, Math.max(0, (h - H_MIN) / H_RANGE)) * 65535);
        const k = (j * TEX + i) * 4;
        hData[k] = v >> 8;
        hData[k + 1] = v & 255;
        hData[k + 2] = Math.round(grassDensity(x, z, h) * 255);
        hData[k + 3] = 255;
        const ci = (j * TEX + i) * 3;
        cData[k] = Math.min(255, colors[ci] * 255);
        cData[k + 1] = Math.min(255, colors[ci + 1] * 255);
        cData[k + 2] = Math.min(255, colors[ci + 2] * 255);
        cData[k + 3] = 255;
      }
    }
    const height = new THREE.DataTexture(hData, TEX, TEX, THREE.RGBAFormat);
    height.magFilter = height.minFilter = THREE.NearestFilter;
    height.needsUpdate = true;
    const color = new THREE.DataTexture(cData, TEX, TEX, THREE.RGBAFormat);
    color.magFilter = color.minFilter = THREE.LinearFilter;
    color.needsUpdate = true;
    groundMaps = { height, color };
    return groundMaps;
  }

  // GLSL: altura del terreno con interpolación manual (la altura viene en 16 bits)
  const GROUND_GLSL = `
    uniform sampler2D uHeight;
    const float G_TEX = ${TEX}.0;
    const float G_SEG = ${SEG}.0;
    float gDecode(vec2 t){ vec4 s = texture2D(uHeight, (t + 0.5) / G_TEX); return (s.r * 255.0 * 256.0 + s.g * 255.0) / 65535.0 * ${H_RANGE.toFixed(1)} + ${H_MIN.toFixed(1)}; }
    vec2 gCoord(vec2 xz){ return clamp((xz + ${(WORLD / 2).toFixed(1)}) / ${WORLD.toFixed(1)} * G_SEG, 0.0, G_SEG - 0.001); }
    float groundH(vec2 xz){
      vec2 g = gCoord(xz); vec2 i = floor(g); vec2 f = g - i;
      float a = gDecode(i), b = gDecode(i + vec2(1.0, 0.0)), c = gDecode(i + vec2(0.0, 1.0)), d = gDecode(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float groundGrass(vec2 xz){ return texture2D(uHeight, (floor(gCoord(xz) + 0.5) + 0.5) / G_TEX).b; }
  `;

  // ---------- Terreno con texturas ----------

  let terrainTex = null;
  function terrainMaterial() {
    terrainTex = terrainTex || { grass: makeTexture('grass'), dirt: makeTexture('dirt'), rock: makeTexture('rock'), macro: null };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.tGrass = { value: terrainTex.grass };
      sh.uniforms.tDirt = { value: terrainTex.dirt };
      sh.uniforms.tRock = { value: terrainTex.rock };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 splat;\nvarying vec3 vSplat;\nvarying vec3 vWorldP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform sampler2D tGrass;\nuniform sampler2D tDirt;\nuniform sampler2D tRock;\nvarying vec3 vSplat;\nvarying vec3 vWorldP;'
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            vec2 uv = vWorldP.xz * 0.22;
            // Dos escalas mezcladas para que no se note la repetición
            vec3 g = mix(texture2D(tGrass, uv).rgb, texture2D(tGrass, uv * 0.27 + 0.31).rgb, 0.35);
            vec3 d = mix(texture2D(tDirt, uv * 0.8).rgb, texture2D(tDirt, uv * 0.21 + 0.17).rgb, 0.35);
            vec3 r = mix(texture2D(tRock, uv * 0.45).rgb, texture2D(tRock, uv * 0.12).rgb, 0.4);
            vec3 w = vSplat / max(0.001, vSplat.x + vSplat.y + vSplat.z);
            vec3 detail = g * w.x + d * w.y + r * w.z;
            float macro = texture2D(tGrass, vWorldP.xz * 0.011).r;
            diffuseColor.rgb *= detail * 2.0 * (0.86 + macro * 0.3);
          }`
        );
    };
    return m;
  }

  // Pesos de textura por vértice: x pasto, y tierra, z roca
  function splatAt(x, z, h, zone) {
    let dirt = 0;
    const sky = zone && zone.ground > 10 ? 1 - ss(zone.r * 0.9, zone.r * 1.6, Math.hypot(x - zone.x, z - zone.z)) : 0;
    let rock = ss(6, 13, h) * (1 - sky * 0.9);
    dirt = Math.max(dirt, 1 - ss(9, 17, Math.hypot(x, z)));
    dirt = Math.max(dirt, 1 - ss(1.4, 3.4, pathDist(x, z)));
    dirt = Math.max(dirt, 1 - ss(WATER_Y - 0.3, WATER_Y + 0.8, h));
    if (zone) {
      const w = 1 - ss(zone.r * 0.55, zone.r * 1.2, Math.hypot(x - zone.x, z - zone.z));
      if (zone.id === 'valle') rock = Math.max(rock, w * 0.8);
      if (zone.id === 'minas') rock = Math.max(rock, w * 0.6);
      if (zone.id === 'minas' || zone.id === 'ciudadela') dirt = Math.max(dirt, w * 0.6);
      // Tierras lejanas: nieve y arena se pintan sobre la textura de tierra (con el color de la zona)
      if (['nevada', 'tundra', 'desierto', 'oasis', 'eclipse'].includes(zone.id)) dirt = Math.max(dirt, w * 0.85);
      if (zone.id === 'canon') rock = Math.max(rock, w * 0.7);
    }
    const bm = V.Terrain.biome(x, z);
    dirt = Math.max(dirt, Math.max(bm.snow, bm.sand) * 0.85);
    rock = Math.min(1, rock);
    dirt = Math.min(1 - rock, dirt);
    return [Math.max(0, 1 - dirt - rock), dirt, rock];
  }

  // Oscurece el suelo bajo árboles, rocas y casas (sombra de contacto horneada)
  function groundAO(x, z) {
    const L = layout();
    let ao = 1;
    for (const o of L.near(x, z)) {
      const dd = Math.hypot(x - o.x, z - o.z);
      ao *= 1 - 0.32 * (1 - ss(o.r * 0.5, o.r * 2.6 + 1.2, dd));
    }
    return Math.max(0.55, ao);
  }

  function grassDensityAt(x, z, h) {
    if (h < WATER_Y + 0.25 || (h > 9 && h < 18)) return 0;
    const d = Math.hypot(x, z);
    if (d > V.Terrain.EDGE - 4) return 0;
    let dens = ss(10, 16, d) * ss(1.6, 3.6, pathDist(x, z));
    const zone = V.Data.ZONES.find((zn) => zn.id !== 'aldea' && Math.hypot(x - zn.x, z - zn.z) < zn.r * 1.25);
    if (zone) {
      const w = 1 - ss(zone.r * 0.5, zone.r * 1.2, Math.hypot(x - zone.x, z - zone.z));
      const keep = { praderas: 1, bosque: 0.75, minas: 0.1, ciudadela: 0.2, valle: 0.05, islas: 0.9, nevada: 0.05, tundra: 0.05, pantano: 0.8, desierto: 0, oasis: 0.3, canon: 0.05, eclipse: 0.3 }[zone.id];
      dens *= 1 - w * (1 - (keep == null ? 1 : keep));
    }
    const bm = V.Terrain.biome(x, z);
    dens *= 1 - Math.max(bm.snow, bm.sand) * 0.9;
    const L = layout();
    for (const o of L.near(x, z)) if (Math.hypot(x - o.x, z - o.z) < o.r + 0.6) return 0;
    return Math.max(0, Math.min(1, dens));
  }

  // ---------- Cielo y ciclo de día y noche ----------

  // Un día dura 32 minutos reales; el 72 % es de día. Todos los jugadores ven la misma hora.
  const DAY_SECONDS = 32 * 60;
  const DAY_FRAC = 0.72;
  const sky = {
    dir: new THREE.Vector3(0.4, 0.8, 0.3),
    lightDir: new THREE.Vector3(),
    night: 0,
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    bottom: new THREE.Color(),
    sunColor: new THREE.Color(),
    fog: new THREE.Color(),
    tint: new THREE.Color(1, 1, 1),
    light: new THREE.Color(),
    sunI: 1,
    hemiI: 0.6,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
  };
  // Claves de color: [elevación del sol, cielo arriba, horizonte, abajo, sol, niebla, intensidad sol, cielo ambiente, intensidad ambiente, tinte]
  const KEYS = [
    { e: -0.5, top: 0x0a1428, hor: 0x24304c, bot: 0x151a24, sun: 0x9fb4ff, fog: 0x1f293d, si: 0.42, hs: 0x5b6c9c, hi: 0.5, tint: [0.8, 0.88, 1.12] },
    { e: -0.08, top: 0x1f2b4f, hor: 0x5a5470, bot: 0x2a2630, sun: 0xb0a8d8, fog: 0x4a4a62, si: 0.4, hs: 0x7a7aa8, hi: 0.5, tint: [0.92, 0.9, 1.05] },
    { e: 0.08, top: 0x46558a, hor: 0xf09a5e, bot: 0x6a5446, sun: 0xff9a55, fog: 0xc99470, si: 0.95, hs: 0xd8b8b0, hi: 0.55, tint: [1.08, 0.98, 0.9] },
    { e: 0.32, top: 0x3d5f92, hor: 0xe8c08e, bot: 0x7d6d5a, sun: 0xffd9a8, fog: 0xcdb494, si: 1.2, hs: 0xcfe0ff, hi: 0.6, tint: [1.04, 1, 0.95] },
    { e: 1.0, top: 0x3a5a86, hor: 0xe6c597, bot: 0x7d6d5a, sun: 0xffe6c0, fog: 0xcdb898, si: 1.3, hs: 0xcfe0ff, hi: 0.62, tint: [1.02, 1, 0.97] },
  ];
  const _a = new THREE.Color();
  const _b = new THREE.Color();
  function lerpHex(out, h1, h2, t) {
    return out.copy(_a.setHex(h1)).lerp(_b.setHex(h2), t);
  }

  function dayPhase() {
    if (typeof G.timeOverride === 'number') return G.timeOverride;
    return ((Date.now() / 1000) % DAY_SECONDS) / DAY_SECONDS;
  }

  function updateSky(phase) {
    let elev;
    let az;
    if (phase < DAY_FRAC) {
      const t = phase / DAY_FRAC;
      elev = Math.sin(Math.PI * t);
      az = Math.PI * t;
    } else {
      const t = (phase - DAY_FRAC) / (1 - DAY_FRAC);
      elev = -Math.sin(Math.PI * t) * 0.6;
      az = Math.PI * (1 + t);
    }
    // Dirección de la luz: de día el sol, de noche la luna (en el lado opuesto)
    const e = elev;
    const showY = e >= 0 ? Math.max(0.04, e) : Math.max(0.25, -e * 0.9 + 0.2);
    const sx = Math.cos(az);
    const sz = Math.sin(az) * 0.55 + 0.3;
    sky.dir.set(e >= 0 ? sx : -sx, showY, e >= 0 ? sz : -sz).normalize();
    sky.lightDir.copy(sky.dir);
    sky.lightDir.y = Math.max(sky.lightDir.y, 0.35);
    sky.lightDir.normalize();

    let i = 0;
    while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++;
    const k0 = KEYS[i];
    const k1 = KEYS[i + 1];
    const t = Math.min(1, Math.max(0, (e - k0.e) / (k1.e - k0.e)));
    const st = t * t * (3 - 2 * t);
    lerpHex(sky.top, k0.top, k1.top, st);
    lerpHex(sky.horizon, k0.hor, k1.hor, st);
    lerpHex(sky.bottom, k0.bot, k1.bot, st);
    lerpHex(sky.sunColor, k0.sun, k1.sun, st);
    lerpHex(sky.fog, k0.fog, k1.fog, st);
    lerpHex(sky.hemiSky, k0.hs, k1.hs, st);
    sky.hemiGround.setHex(0x4a3b28).lerp(_a.setHex(0x1a1a24), 1 - ss(-0.3, 0.1, e));
    sky.sunI = k0.si + (k1.si - k0.si) * st;
    sky.hemiI = k0.hi + (k1.hi - k0.hi) * st;
    sky.tint.setRGB(
      k0.tint[0] + (k1.tint[0] - k0.tint[0]) * st,
      k0.tint[1] + (k1.tint[1] - k0.tint[1]) * st,
      k0.tint[2] + (k1.tint[2] - k0.tint[2]) * st
    );
    sky.night = 1 - ss(-0.2, 0.05, e);
    // Luz aproximada para lo que no usa luces de three (pasto y agua)
    sky.light.copy(sky.sunColor).multiplyScalar(sky.sunI * 0.55).add(_a.copy(sky.hemiSky).multiplyScalar(sky.hemiI * 0.75));
    sky.elev = e;
  }

  const NOISE_GLSL = `
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
  `;

  function skyMaterial() {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: sky.top },
        horizon: { value: sky.horizon },
        bottom: { value: sky.bottom },
        sunDir: { value: sky.dir },
        sunColor: { value: sky.sunColor },
        night: { value: 0 },
        time: { value: 0 },
        hdr: { value: 1 },
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor;
        uniform float night; uniform float time; uniform float hdr; varying vec3 vP;
        ${NOISE_GLSL}
        void main(){
          vec3 d = normalize(vP); float h = d.y;
          vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.5)) : mix(horizon, bottom, min(1.0, -h * 4.0));
          float sd = max(dot(d, sunDir), 0.0);
          c += sunColor * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.35) * (1.0 - night * 0.7);
          float disc = smoothstep(mix(0.99955, 0.99975, night), mix(0.9998, 0.99988, night), sd);
          c = mix(c, sunColor * mix(1.0, 2.6, hdr), disc);
          if (h > -0.02) {
            float hp = max(h, 0.0);
            vec2 uv = d.xz / (hp + 0.12) * 0.9 + vec2(time * 0.0035, time * 0.0012);
            float cl = smoothstep(0.52, 0.82, fbm(uv)) * smoothstep(0.0, 0.2, hp);
            vec3 lit = mix(horizon, vec3(1.0, 0.98, 0.94), 0.55) * (1.0 - night * 0.8) + sunColor * pow(sd, 3.0) * 0.35;
            c = mix(c, lit, cl * 0.82);
            vec2 sp = d.xz / (hp + 0.35) * 110.0;
            float star = step(0.9965, hash(floor(sp))) * smoothstep(0.05, 0.3, hp);
            c += star * night * (1.0 - cl) * (0.6 + 0.4 * sin(time * 2.0 + hash(floor(sp)) * 40.0));
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
  }

  // ---------- Agua ----------

  // Olas de Gerstner: cada punto del agua describe un círculo, por eso las crestas salen afiladas y los
  // valles anchos. La misma suma se usa para mover la malla, para la normal y para los reflejos.
  const WAVES = `
    const vec4 GW[5] = vec4[5](vec4(0.80, 0.60, 13.0, 0.115), vec4(-0.42, 0.91, 8.1, 0.075), vec4(0.98, -0.20, 5.2, 0.048), vec4(-0.75, -0.66, 3.3, 0.028), vec4(0.24, -0.97, 2.1, 0.016)); // dirección, largo y altura
    void waves(vec2 p, float t, float amp, out vec3 disp, out vec3 n){ disp = vec3(0.0); n = vec3(0.0, 1.0, 0.0);
      for (int i = 0; i < 5; i++){ vec4 w = GW[i]; float k = 6.2831853 / w.z, a = w.w * amp, f = k * dot(w.xy, p) - sqrt(9.8 * k) * t * 0.62, c = cos(f), s = sin(f), q = 0.75; disp += vec3(w.x * a * q * c / 0.5, a * s, w.y * a * q * c / 0.5); n -= vec3(w.x * k * a * c, q * k * a * s, w.y * k * a * c); } n = normalize(n); }`;
  // Malla del agua: fina cerca de la cámara y cada vez más ancha hacia el horizonte
  function waterGeometry() {
    const N = 150, g = new THREE.PlaneGeometry(2, 2, N, N).rotateX(-Math.PI / 2), p = g.attributes.position;
    const f = (u) => Math.sign(u) * (Math.abs(u) * 34 + Math.pow(Math.abs(u), 5) * 1000);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, f(p.getX(i)), 0, f(p.getZ(i)));
    return g;
  }
  function waterMaterial() {
    const O = V.Ondas; // ondas de los que caminan por el agua (ondas.js)
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uHeight: { value: null },
          time: { value: 0 },
          top: { value: new THREE.Color() },
          horizon: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3() },
          sunColor: { value: new THREE.Color() },
          light: { value: new THREE.Color() },
          hdr: { value: 1 },
        },
      ]),
      vertexShader: `
        varying vec3 vW; varying vec2 vP0; varying float vAmp, vCrest; uniform float time;
        ${GROUND_GLSL}
        ${WAVES}
        #include <fog_pars_vertex>
        void main(){
          vec4 wp = vec4(position, 1.0); wp.xz += floor(cameraPosition.xz + 0.5); vP0 = wp.xz;
          // En la orilla y a lo lejos el agua se aquieta
          vAmp = smoothstep(0.15, 2.6, ${WATER_Y.toFixed(2)} - groundH(wp.xz)) * (1.0 - smoothstep(50.0, 130.0, length(position.xz)));
          vec3 disp, wn; waves(wp.xz, time, vAmp, disp, wn); wp.xyz += disp; wp.y += ${WATER_Y.toFixed(2)}; vCrest = disp.y; vW = wp.xyz;
          vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform float time; uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 light; uniform float hdr;
        varying vec3 vW; varying vec2 vP0; varying float vAmp, vCrest;
        ${GROUND_GLSL}
        ${WAVES}
        ${O ? O.GLSL : 'vec3 onda(vec2 p){ return vec3(0.0); }'}
        ${NOISE_GLSL}
        #include <fog_pars_fragment>
        void main(){
          vec2 p = vW.xz;
          float depth = ${WATER_Y.toFixed(2)} - groundH(p);
          // Olas: suma de ondas y ruido que se desplaza
          float n1 = vnoise(p * 0.35 + vec2(time * 0.18, time * 0.07));
          float n2 = vnoise(p * 0.9 - vec2(time * 0.11, time * 0.21));
          vec3 wd, n; waves(vP0, time, max(vAmp, 0.25), wd, n);
          n = normalize(n + vec3((n1 - 0.5) * 0.16 + cos((p.x + p.y) * 2.3 + time * 1.7) * 0.02, 0.0, (n2 - 0.5) * 0.16 + cos((p.x - p.y) * 2.1 + time * 1.4) * 0.02));
          vec3 on = onda(p); n = normalize(n - vec3(on.x, 0.0, on.y) * 2.4);
          vec3 v = normalize(cameraPosition - vW);
          float fres = pow(1.0 - max(dot(v, n), 0.0), 4.0);
          vec3 shallow = vec3(0.24, 0.42, 0.40);
          vec3 deep = vec3(0.07, 0.19, 0.25);
          vec3 base = mix(shallow, deep, smoothstep(0.0, 3.5, depth)) * light * 1.25;
          vec3 refl = mix(horizon, top, 0.35);
          // La luz del sol se cuela por las crestas y las vuelve turquesa
          float thru = smoothstep(-0.02, 0.20, vCrest) * (0.35 + 0.65 * pow(max(dot(-v, sunDir), 0.0), 2.0));
          base += vec3(0.10, 0.42, 0.34) * sunColor * thru * 0.55 * smoothstep(0.1, 1.2, depth);
          vec3 c = mix(base, refl, 0.12 + 0.68 * fres);
          vec3 hv = normalize(sunDir + v);
          float spec = pow(max(dot(n, hv), 0.0), 220.0);
          c += sunColor * spec * mix(0.9, 2.2, hdr);
          // Espuma en la orilla
          float edge = 0.28 + 0.12 * sin(time * 1.6 + p.x * 0.7 + p.y * 0.5);
          float foam = (1.0 - smoothstep(0.0, edge, depth)) * smoothstep(0.35, 0.7, vnoise(p * 3.0 + time * 0.4) + 0.3);
          foam = max(foam, smoothstep(0.15, 0.24, vCrest) * smoothstep(0.45, 0.75, vnoise(p * 2.2 + time * 0.3)) * 0.6);
          // Las ondas de los pasos: cresta clara y espuma donde el agua se levanta más
          c *= 1.0 + clamp(dot(on.xy, vec2(0.6, 0.8)) * 1.5 + on.z * 2.0, -0.30, 0.45);
          foam = max(foam, smoothstep(0.030, 0.085, on.z) * smoothstep(0.35, 0.65, vnoise(p * 6.0 + time * 0.5)) * 0.6);
          c = mix(c, light * 1.2, foam * 0.75);
          float a = mix(0.45, 0.9, smoothstep(0.0, 1.6, depth));
          a = max(a, foam * 0.8);
          a *= smoothstep(-0.05, 0.03, depth);
          gl_FragColor = vec4(c, a);
          #include <fog_fragment>
        }`,
    });
    if (O) Object.assign(m.uniforms, O.U);
    return m;
  }

  // ---------- Pasto ----------

  let grass = null;
  function buildGrass(scene, maxCount) {
    // Una mata = 5 briznas de 2 tramos
    const blades = 5;
    const pos = [];
    const tip = [];
    const lado = []; // -1 y 1 en los bordes de la brizna, 0 en la punta
    const idx = [];
    const r = rng(77);
    for (let b = 0; b < blades; b++) {
      const a = r() * Math.PI;
      const ox = (r() - 0.5) * 0.35;
      const oz = (r() - 0.5) * 0.35;
      const w = 0.045 + r() * 0.03;
      const h = 0.7 + r() * 0.5;
      const lean = (r() - 0.5) * 0.25;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const base = pos.length / 3;
      const rows = [
        [w, 0],
        [w * 0.7, 0.5],
        [0, 1],
      ];
      rows.forEach(([ww, t], k) => {
        const lx = ox + -cz * lean * t * t;
        const lz = oz + cx * lean * t * t;
        if (ww > 0) {
          pos.push(lx - cx * ww, t * h, lz - cz * ww, lx + cx * ww, t * h, lz + cz * ww);
          tip.push(t, t);
          lado.push(-1, 1);
        } else {
          pos.push(lx, t * h, lz);
          tip.push(t);
          lado.push(0);
        }
      });
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1));
    geo.setAttribute('lado', new THREE.Float32BufferAttribute(lado, 1));
    geo.setIndex(idx);
    const off = new Float32Array(maxCount * 4);
    const rr = rng(78);
    for (let i = 0; i < maxCount; i++) {
      off[i * 4] = rr();
      off[i * 4 + 1] = rr();
      off[i * 4 + 2] = rr();
      off[i * 4 + 3] = rr() * Math.PI * 2;
    }
    geo.setAttribute('offset', new THREE.InstancedBufferAttribute(off, 4));
    geo.instanceCount = 0;

    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uHeight: { value: null },
          uColor: { value: null },
          uCenter: { value: new THREE.Vector2() },
          uPlayer: { value: new THREE.Vector2() },
          uRadius: { value: 30 },
          time: { value: 0 },
          light: { value: new THREE.Color() },
          sunColor: { value: new THREE.Color() },
        },
      ]),
      vertexShader: `
        attribute float tip; attribute float lado; attribute vec4 offset; varying float vLado;
        uniform sampler2D uColor; uniform vec2 uCenter; uniform vec2 uPlayer; uniform float uRadius; uniform float time;
        varying vec3 vCol; varying float vTip;
        ${GROUND_GLSL}
        #include <fog_pars_vertex>
        void main(){
          float S = uRadius * 2.0;
          vec2 rel = mod(offset.xy * S - uCenter + uRadius, S) - uRadius;
          vec2 wxz = uCenter + rel;
          float dist = length(rel);
          float dens = groundGrass(wxz);
          float keep = step(offset.z, dens) * (1.0 - smoothstep(uRadius * 0.72, uRadius, dist));
          float sc = keep * (0.55 + offset.z * 0.7) * (0.6 + dens * 0.5);
          float c = cos(offset.w), s = sin(offset.w);
          vec3 p = vec3(position.x * c - position.z * s, position.y * sc, position.x * s + position.z * c);
          // Viento y apartarse al paso del jugador
          float t2 = tip * tip;
          float gust = sin(time * 1.6 + wxz.x * 0.32 + wxz.y * 0.21) * 0.6 + sin(time * 0.7 + wxz.x * 0.08) * 0.4;
          p.x += gust * 0.16 * t2 * sc;
          p.z += cos(time * 1.3 + wxz.y * 0.4) * 0.05 * t2 * sc;
          vec2 away = wxz - uPlayer; float ad = length(away);
          if (ad < 1.1 && ad > 0.001) { vec2 push = away / ad * (1.1 - ad) * 0.6 * t2; p.x += push.x; p.z += push.y; p.y -= (1.1 - ad) * 0.3 * t2 * sc; }
          vec3 wp = vec3(wxz.x + p.x, groundH(wxz) - 0.04 + p.y, wxz.y + p.z);
          vec2 cuv = (gCoord(wxz) + 0.5) / G_TEX;
          vCol = texture2D(uColor, cuv).rgb;
          vTip = tip; vLado = lado;
          vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform vec3 light; uniform vec3 sunColor;
        varying vec3 vCol; varying float vTip;
        #include <fog_pars_fragment>
        void main(){
          vec3 c = vCol * mix(0.62, 1.32, vTip) * light * 1.18;
          c += sunColor * pow(vTip, 3.0) * 0.06;
          gl_FragColor = vec4(c, 1.0);
          #include <fog_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.frustumCulled = false;
    scene.add(mesh);
    grass = { mesh, geo, mat: m, max: maxCount };
    return grass;
  }

  // ---------- Efectos de cámara: brillo (bloom) y corrección de color ----------

  let post = null;
  function Post(renderer) {
    const gl2 = renderer.capabilities.isWebGL2;
    const ext = renderer.extensions;
    const hdr = gl2 ? ext.has('EXT_color_buffer_float') || ext.has('EXT_color_buffer_half_float') : false;
    const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const mk = (depth) =>
      new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const main = mk(true);
    // Profundidad de la escena: la usan los efectos de V.Cine (atmósfera, nubes, desenfoque)
    if (gl2) main.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    const levels = [mk(false), mk(false), mk(false), mk(false)];
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const qs = new THREE.Scene();
    qs.add(quad);
    const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const shader = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });
    const bright = shader(
      `uniform sampler2D tDiffuse; uniform vec2 texel; uniform float threshold; varying vec2 vUv;
       void main(){
         vec3 c = (texture2D(tDiffuse, vUv + texel * vec2(-0.5)).rgb + texture2D(tDiffuse, vUv + texel * vec2(0.5)).rgb
                 + texture2D(tDiffuse, vUv + texel * vec2(0.5, -0.5)).rgb + texture2D(tDiffuse, vUv + texel * vec2(-0.5, 0.5)).rgb) * 0.25;
         float l = max(c.r, max(c.g, c.b));
         // Tope: un objeto pequeño muy brillante no puede formar una bola de luz
         vec3 b = c * smoothstep(threshold, threshold + 0.8, l);
         gl_FragColor = vec4(min(b, vec3(0.5)), 1.0);
       }`,
      { tDiffuse: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: hdr ? 2.2 : 0.98 } }
    );
    const down = shader(
      `uniform sampler2D tDiffuse; uniform vec2 texel; varying vec2 vUv;
       void main(){
         vec3 s = texture2D(tDiffuse, vUv).rgb * 4.0;
         s += texture2D(tDiffuse, vUv + texel * vec2(-1.0, -1.0)).rgb + texture2D(tDiffuse, vUv + texel * vec2(1.0, -1.0)).rgb;
         s += texture2D(tDiffuse, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(tDiffuse, vUv + texel * vec2(1.0, 1.0)).rgb;
         gl_FragColor = vec4(s / 8.0, 1.0);
       }`,
      { tDiffuse: { value: null }, texel: { value: new THREE.Vector2() } }
    );
    const up = shader(
      `uniform sampler2D tDiffuse; uniform vec2 texel; varying vec2 vUv;
       void main(){
         vec3 s = vec3(0.0);
         s += texture2D(tDiffuse, vUv + texel * vec2(-2.0, 0.0)).rgb + texture2D(tDiffuse, vUv + texel * vec2(2.0, 0.0)).rgb;
         s += texture2D(tDiffuse, vUv + texel * vec2(0.0, -2.0)).rgb + texture2D(tDiffuse, vUv + texel * vec2(0.0, 2.0)).rgb;
         s += (texture2D(tDiffuse, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(tDiffuse, vUv + texel * vec2(1.0, 1.0)).rgb
             + texture2D(tDiffuse, vUv + texel * vec2(1.0, -1.0)).rgb + texture2D(tDiffuse, vUv + texel * vec2(-1.0, -1.0)).rgb) * 2.0;
         gl_FragColor = vec4(s / 12.0, 1.0);
       }`,
      { tDiffuse: { value: null }, texel: { value: new THREE.Vector2() } },
      { blending: THREE.AdditiveBlending, transparent: true }
    );
    const final = shader(
      `uniform sampler2D tDiffuse; uniform sampler2D tBloom; uniform float bloom; uniform vec3 tint; uniform vec4 adj; varying vec2 vUv;
       // Mapeo tonal de película (curva ACES): las luces fuertes se comprimen sin quemarse y las sombras
       // ganan cuerpo. Se mezcla con una versión que conserva el tono para que los colores no se laven.
       vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
       vec3 film(vec3 c){ vec3 x = pow(max(c, 0.0), vec3(2.2)) * 0.86; float m = max(x.r, max(x.g, x.b)) + 1e-5; vec3 k = x * (aces(vec3(m)).r / m); vec3 f = pow(min(mix(k, aces(x), 0.62) * 1.05, 1.0), vec3(1.0 / 2.2)); return mix(f, 1.0 - exp(-max(c, 0.0) * (1.0 + 0.55 * c)), 0.35); }
       void main(){
         vec3 c = texture2D(tDiffuse, vUv).rgb + texture2D(tBloom, vUv).rgb * bloom;
         c *= tint;
         float l = dot(c, vec3(0.299, 0.587, 0.114));
         c = film(mix(vec3(l), c, 1.10));
         vec2 d = vUv - 0.5;
         c *= 1.0 - dot(d, d) * 0.55;
         // Ajustes del jugador: gamma, brillo, contraste y saturación (x = brillo, y = contraste, z = saturación, w = gamma)
         c = pow(max(c, 0.0), vec3(1.0 / adj.w)) * adj.x;
         c = (c - 0.5) * adj.y + 0.5;
         c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, adj.z);
         c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; // sin franjas en los degradados del cielo
         gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
       }`,
      { tDiffuse: { value: null }, tBloom: { value: null }, bloom: { value: 0.4 }, tint: { value: sky.tint }, adj: { value: new THREE.Vector4(1, 1, 1, 1) } }
    );
    const pass = (m, target) => {
      quad.material = m;
      renderer.setRenderTarget(target);
      renderer.render(qs, cam);
    };
    function setSize(w, h, pr) {
      const W = Math.max(1, Math.floor(w * pr));
      const H = Math.max(1, Math.floor(h * pr));
      main.setSize(W, H);
      let lw = W;
      let lh = H;
      for (const l of levels) {
        lw = Math.max(1, lw >> 1);
        lh = Math.max(1, lh >> 1);
        l.setSize(lw, lh);
      }
    }
    function setSamples(n) {
      if (!gl2 || main.samples === n) return;
      main.samples = n;
      main.dispose();
    }
    function render(scene, camera) {
      renderer.setRenderTarget(main);
      renderer.render(scene, camera);
      let src = main.texture;
      if (V.Gfx.hook) {
        try {
          src = V.Gfx.hook(main, scene, camera);
        } catch (e) {
          // Un efecto que falla se apaga: el juego sigue
          V.Gfx.hook = null;
          console.error('[efectos]', e);
        }
      }
      // Brillo: zonas muy claras → cadena de reducciones → se suman de vuelta
      bright.uniforms.tDiffuse.value = src;
      bright.uniforms.texel.value.set(1 / main.width, 1 / main.height);
      pass(bright, levels[0]);
      for (let i = 1; i < levels.length; i++) {
        down.uniforms.tDiffuse.value = levels[i - 1].texture;
        down.uniforms.texel.value.set(1 / levels[i - 1].width, 1 / levels[i - 1].height);
        pass(down, levels[i]);
      }
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      for (let i = levels.length - 1; i > 0; i--) {
        up.uniforms.tDiffuse.value = levels[i].texture;
        up.uniforms.texel.value.set(1 / levels[i].width, 1 / levels[i].height);
        pass(up, levels[i - 1]);
      }
      renderer.autoClear = auto;
      final.uniforms.tDiffuse.value = src;
      final.uniforms.tBloom.value = levels[0].texture;
      pass(final, null);
    }
    const setAdjust = (b, c, sa, g) => final.uniforms.adj.value.set(b, c, sa, g);
    post = { render, setSize, setSamples, hdr, setAdjust };
    return post;
  }

  // ---------- Conexión con la escena ----------

  const ctx = {};
  function attach(o) {
    Object.assign(ctx, o);
    const { renderer, scene } = ctx;
    Post(renderer);
    const vtf = renderer.capabilities.maxVertexTextures > 0;
    if (vtf && groundMaps) {
      buildGrass(scene, PRESETS.ultra.grass);
      grass.mat.uniforms.uHeight.value = groundMaps.height;
      grass.mat.uniforms.uColor.value = groundMaps.color;
    }
    if (ctx.water) ctx.water.material.uniforms.uHeight.value = groundMaps.height;
    apply();
    let want = /[?&](debug|perf)\b/.test(location.search);
    try {
      want = want || localStorage.getItem('valdoria-monitor') === '1';
    } catch {
      /* sin almacenamiento */
    }
    if (want) monitor.toggle(true);
  }

  // Escala de resolución interna (1 = la del perfil). La baja el ajuste automático antes de cambiar
  // de perfil, porque es lo que menos se nota.
  let resScale = 1;
  const pixelRatio = () => Math.min(devicePixelRatio, preset().pixel) * resScale;
  function applyResolution() {
    const { renderer } = ctx;
    if (!renderer) return;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
  }

  // Distancia de visión: niebla y hasta dónde dibuja la cámara (más cerca = menos trabajo)
  function applyView() {
    const [near, far] = VIEW_DIST[settings.view];
    if (ctx.scene && ctx.scene.fog) {
      ctx.scene.fog.near = near;
      ctx.scene.fog.far = far;
    }
    const cam = G.camera;
    if (cam) {
      G.viewFar = cam.far = Math.max(far + 120, 300);
      cam.updateProjectionMatrix();
    }
  }

  // Brillo, gamma, contraste y saturación. Con efectos de cámara se hace en el mismo paso final
  // (sin costo extra); sin ellos (calidad Baja) con un filtro del navegador sobre el lienzo, y solo
  // si algún valor no es el normal.
  let gammaFilter = null;
  function applyImage() {
    const b = settings.brightness / 100;
    const c = settings.contrast / 100;
    const sa = settings.saturation / 100;
    const g = settings.gamma / 100;
    if (post) post.setAdjust(b, c, sa, g);
    const canvas = ctx.renderer && ctx.renderer.domElement;
    if (!canvas) return;
    const neutral = b === 1 && c === 1 && sa === 1 && g === 1;
    if (preset().post || neutral) {
      canvas.style.filter = '';
      return;
    }
    let f = `brightness(${b}) contrast(${c}) saturate(${sa})`;
    if (g !== 1) {
      if (!gammaFilter) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('width', '0');
        svg.setAttribute('height', '0');
        svg.style.position = 'absolute';
        svg.innerHTML = '<filter id="vGamma" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="gamma" exponent="1"/><feFuncG type="gamma" exponent="1"/><feFuncB type="gamma" exponent="1"/></feComponentTransfer></filter>';
        document.body.append(svg);
        gammaFilter = svg.querySelectorAll('feFuncR, feFuncG, feFuncB');
      }
      for (const fn of gammaFilter) fn.setAttribute('exponent', String(1 / g));
      f += ' url(#vGamma)';
    }
    canvas.style.filter = f;
  }

  function apply() {
    computeEffective();
    const p = preset();
    const { renderer, sun, scene } = ctx;
    if (!renderer) return;
    applyResolution();
    applyView();
    post.setSamples(p.msaa);
    if (renderer.shadowMap.enabled !== p.shadows) {
      renderer.shadowMap.enabled = p.shadows;
      scene.traverse((o) => {
        if (!o.material) return;
        for (const m of [].concat(o.material)) m.needsUpdate = true;
      });
    }
    if (sun.shadow.mapSize.x !== p.shadowSize) {
      sun.shadow.mapSize.set(p.shadowSize, p.shadowSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    if (terrainTex) {
      const aniso = Math.min(p.aniso, renderer.capabilities.getMaxAnisotropy());
      for (const t of [terrainTex.grass, terrainTex.dirt, terrainTex.rock]) {
        t.anisotropy = aniso;
        t.needsUpdate = true;
      }
    }
    if (grass) grass.geo.instanceCount = p.grass;
    if (grass) grass.mat.uniforms.uRadius.value = p.grassR || 1;
    if (grass) grass.mesh.visible = p.grass > 0;
    for (const g of glows) g.mat.color.copy(g.base).multiplyScalar(glowK(g.k));
    applyImage();
  }

  function setQuality(q) {
    if (!PRESETS[q]) return;
    quality = q;
    resScale = 1;
    try {
      localStorage.setItem(KEY, q);
    } catch {
      /* sin almacenamiento */
    }
    apply();
  }
  // Calidad fija elegida en Configuración: desde ahí no se ajusta sola ("Automática" la reactiva)
  let manual = settings.quality !== 'auto';
  const cycleQuality = () => setSetting('quality', ORDER[(ORDER.indexOf(quality) + 1) % (maxIdx + 1)]);

  // Cambiar un ajuste (desde el panel de Configuración)
  function setSetting(key, value) {
    if (!(key in DEFAULTS)) return;
    if (CHOICES[key]) {
      if (!CHOICES[key].includes(value)) return;
    } else if (RANGES[key]) {
      const [a, b] = RANGES[key];
      value = Math.min(b, Math.max(a, Math.round(Number(value) || 0)));
    } else value = !!value;
    if (key === 'quality' && value !== 'auto') value = clampQ(value);
    settings[key] = value;
    saveSettings();
    if (key === 'quality') {
      manual = value !== 'auto';
      gov.ceiling = Infinity;
      if (manual) setQuality(value);
    } else if (key === 'fps') updateTarget();
    if (key !== 'quality' || !manual) apply();
    dispatchEvent(new CustomEvent('valdoria-settings', { detail: { key } }));
  }
  function resetSettings() {
    for (const k of Object.keys(DEFAULTS)) settings[k] = DEFAULTS[k];
    saveSettings();
    manual = false;
    gov.ceiling = Infinity;
    updateTarget();
    apply();
    dispatchEvent(new CustomEvent('valdoria-settings', { detail: { key: '*' } }));
  }

  // ---------- Medición de cada cuadro y ajuste automático ----------
  // Se mide de verdad: cuadros por segundo, tiempo de CPU (lógica + envío del dibujo) y, si el
  // navegador lo permite, tiempo de GPU con consultas de tiempo de WebGL. Cada 3 s se decide:
  //  · va lento 6 s seguidos (menos del 80% de la meta) → baja la resolución interna y, si ya está
  //    al mínimo del perfil, baja un perfil (también sirve si el equipo se calienta y se frena);
  //  · va holgado 12 s seguidos (meta cumplida y carga < 50%) → sube resolución y luego perfil,
  //    sin pasar el tope del equipo y nunca justo después de haber bajado.
  // Si el jugador eligió la calidad a mano, no se cambia nada.
  const stats = {
    fps: 0, fpsAvg: 0, cpuLogic: 0, cpuRender: 0, gpu: null, refresh: 60, target: 60,
    capped: false, calls: 0, tris: 0, lastChange: '',
  };
  const gov = { winStart: 0, frames: 0, last: 0, cpuSum: 0, low: 0, high: 0, lastDown: -1e9, ceiling: Infinity };
  const intervals = [];
  let lastDrawn = 0;

  // Meta de cuadros por segundo: la frecuencia de la pantalla, con tope de 60 en celulares y
  // tabletas (en pantallas de 90/120 Hz eso ahorra mucha batería sin perder fluidez)
  // Se mide con la mediana de 90 intervalos y se vuelve a medir siempre (la ventana puede pasar a
  // otra pantalla). Solo con la página visible y activa: oculta, el navegador frena los cuadros.
  function measureRefresh(dt) {
    if (dt <= 0 || dt > 50 || document.hidden || !document.hasFocus()) return;
    // Con el tope de 60 activo se miden los intervalos de la pantalla, no los dibujados
    intervals.push(dt);
    if (intervals.length < 90) return;
    const sorted = intervals.sort((x, y) => x - y);
    stats.refresh = Math.round(1000 / sorted[45]);
    intervals.length = 0;
    updateTarget();
  }
  // Meta y tope: el límite elegido (30, 60 o 120), sin pasar la frecuencia de la pantalla
  function updateTarget() {
    stats.target = Math.min(settings.fps, stats.refresh);
    stats.capped = settings.fps < stats.refresh - 5;
  }

  // Al empezar cada cuadro: false = saltar este cuadro (tope de 60 en pantallas rápidas)
  function frameBegin(now) {
    const dt = now - gov.last;
    gov.last = now;
    measureRefresh(dt);
    if (stats.capped && now - lastDrawn < 1000 / settings.fps - 2.5) return false;
    lastDrawn = now;
    if (monitor.on) ctx.renderer.info.reset();
    return true;
  }

  function frameEnd(now, logicMs, renderMs) {
    stats.cpuLogic = stats.cpuLogic * 0.9 + logicMs * 0.1;
    stats.cpuRender = stats.cpuRender * 0.9 + renderMs * 0.1;
    if (monitor.on) {
      stats.calls = ctx.renderer.info.render.calls;
      stats.tris = ctx.renderer.info.render.triangles;
    }
    pollGpu();
    // Ventana de 3 s (si hubo una pausa larga — pestaña oculta, carga — se empieza de nuevo).
    // Con la pestaña oculta el navegador frena los cuadros a propósito: eso no cuenta.
    if (document.hidden || !document.hasFocus()) {
      gov.winStart = 0;
      return;
    }
    if (!gov.winStart || now - gov.prevFrame > 400) {
      gov.winStart = now;
      gov.frames = 0;
      gov.cpuSum = 0;
    }
    gov.prevFrame = now;
    gov.frames++;
    gov.cpuSum += logicMs + renderMs;
    gov.total++;
    if (now - gov.winStart < 3000) return;
    const secs = (now - gov.winStart) / 1000;
    stats.fps = gov.frames / secs;
    stats.fpsAvg = stats.fpsAvg ? stats.fpsAvg * 0.8 + stats.fps * 0.2 : stats.fps;
    const cpu = gov.cpuSum / gov.frames;
    gov.winStart = now;
    gov.frames = 0;
    gov.cpuSum = 0;
    if (monitor.on) monitor.draw();
    tune(now, cpu);
  }

  function tune(now, cpu) {
    if (manual || !G.started) return;
    const target = stats.target;
    const budget = 1000 / target;
    const load = Math.max(cpu, stats.gpu || 0) / budget;
    const p = preset();
    // Piso de resolución: respecto a la resolución real que usa el perfil en esta pantalla
    const minScale = Math.min(1, p.pixelMin / Math.min(devicePixelRatio, p.pixel));
    if (stats.fps < target * 0.8) {
      gov.high = 0;
      if (++gov.low < 2) return;
      gov.low = 0;
      gov.lastDown = now;
      if (resScale > minScale + 0.01) {
        resScale = Math.max(minScale, resScale - 0.1);
        applyResolution();
        stats.lastChange = `resolución ${Math.round(resScale * 100)}%`;
      } else if (ORDER.indexOf(quality) > 0) {
        // Este perfil no se sostuvo: en esta sesión no se vuelve a subir hasta él (sin vaivenes)
        gov.ceiling = ORDER.indexOf(quality) - 1;
        setQuality(ORDER[ORDER.indexOf(quality) - 1]);
        stats.lastChange = `perfil ↓ ${preset().label}`;
        dispatchEvent(new CustomEvent('valdoria-gfx', { detail: { auto: true, dir: -1, fps: Math.round(stats.fps) } }));
      }
      return;
    }
    gov.low = 0;
    // Holgura: solo se sube si se sabe que sobra GPU (medida) o, sin esa medida, con mucha holgura de CPU
    const roomy = stats.fps >= target * 0.95 && (stats.gpu != null ? load < 0.5 : cpu / budget < 0.3);
    if (!roomy) {
      gov.high = 0;
      return;
    }
    if (++gov.high < 4 || now - gov.lastDown < 30000) return;
    gov.high = 0;
    if (resScale < 1) {
      resScale = Math.min(1, resScale + 0.1);
      applyResolution();
      stats.lastChange = `resolución ${Math.round(resScale * 100)}%`;
    } else if (ORDER.indexOf(quality) < Math.min(maxIdx, gov.ceiling) && stats.gpu != null) {
      setQuality(ORDER[ORDER.indexOf(quality) + 1]);
      stats.lastChange = `perfil ↑ ${preset().label}`;
      dispatchEvent(new CustomEvent('valdoria-gfx', { detail: { auto: true, dir: 1, fps: Math.round(stats.fps) } }));
    }
  }

  // Tiempo de GPU: una consulta cada 30 cuadros (casi sin costo); solo si el navegador la ofrece
  const gpuQ = { ext: null, gl: null, pending: [], every: 30, n: 0, tried: false };
  function gpuBegin() {
    if (!gpuQ.tried) {
      gpuQ.tried = true;
      try {
        const gl = ctx.renderer.getContext();
        if (ctx.renderer.capabilities.isWebGL2) gpuQ.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
        gpuQ.gl = gl;
      } catch {
        gpuQ.ext = null;
      }
    }
    if (!gpuQ.ext || ++gpuQ.n % gpuQ.every || gpuQ.pending.length > 3) return null;
    const q = gpuQ.gl.createQuery();
    gpuQ.gl.beginQuery(gpuQ.ext.TIME_ELAPSED_EXT, q);
    return q;
  }
  function gpuEnd(q) {
    if (!q) return;
    gpuQ.gl.endQuery(gpuQ.ext.TIME_ELAPSED_EXT);
    gpuQ.pending.push(q);
  }
  function pollGpu() {
    const { gl, ext } = gpuQ;
    if (!ext || !gpuQ.pending.length) return;
    const q = gpuQ.pending[0];
    if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return;
    gpuQ.pending.shift();
    const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
    if (!disjoint) {
      const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
      stats.gpu = stats.gpu == null ? ms : stats.gpu * 0.7 + ms * 0.3;
    }
    gl.deleteQuery(q);
  }

  // ---------- Monitor de rendimiento (F3, ?debug en la dirección) ----------
  // Apagado no cuesta nada: no crea nada en la página ni lee contadores.
  const monitor = {
    on: false,
    el: null,
    toggle(force) {
      this.on = force === undefined ? !this.on : !!force;
      if (this.on && !this.el) {
        this.el = document.createElement('pre');
        this.el.id = 'perfMonitor';
        this.el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:50;margin:0;padding:8px 10px;font:12px/1.35 ui-monospace,Consolas,monospace;color:#d8f5c8;background:rgba(0,0,0,.72);border:1px solid rgba(255,255,255,.18);border-radius:4px;pointer-events:none;white-space:pre';
        document.body.append(this.el);
      }
      if (this.el) this.el.hidden = !this.on;
      if (ctx.renderer) ctx.renderer.info.autoReset = !this.on;
      try {
        localStorage.setItem('valdoria-monitor', this.on ? '1' : '0');
      } catch {
        /* sin almacenamiento */
      }
      if (this.on) this.draw();
    },
    draw() {
      if (!this.el || !ctx.renderer) return;
      const r = ctx.renderer;
      const W = Math.round(innerWidth * r.getPixelRatio());
      const H = Math.round(innerHeight * r.getPixelRatio());
      const mem = performance.memory ? `${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB (JS)` : 'no disponible en este navegador';
      const gpuName = (() => {
        try {
          const gl = r.getContext();
          const d = gl.getExtension('WEBGL_debug_renderer_info');
          return d ? String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)).replace(/^ANGLE \(|\)$/g, '').slice(0, 60) : 'oculto por el navegador';
        } catch {
          return '?';
        }
      })();
      this.el.textContent = [
        `FPS ${stats.fps.toFixed(0)} (prom. ${stats.fpsAvg.toFixed(0)}) · meta ${stats.target}${stats.capped ? ` (límite ${settings.fps})` : ''} · pantalla ${stats.refresh} Hz`,
        `CPU lógica ${stats.cpuLogic.toFixed(2)} ms · CPU envío dibujo ${stats.cpuRender.toFixed(2)} ms`,
        `GPU ${stats.gpu != null ? stats.gpu.toFixed(2) + ' ms' : 'no medible en este navegador'}`,
        `Llamadas de dibujo ${stats.calls} · triángulos ${(stats.tris / 1000).toFixed(0)} mil`,
        `Perfil ${preset().label}${manual ? ' (elegido a mano)' : ' (automático)'} · tope del equipo ${PRESETS[MAX_Q].label}`,
        `Resolución ${W}×${H} (${Math.round(resScale * 100)}% del perfil) · memoria ${mem}`,
        `Motor ${r.capabilities.isWebGL2 ? 'WebGL 2' : 'WebGL 1'} · ${gpuName}`,
        `Sombras ${preset().shadows ? 'sí' : 'no'} · brillo ${preset().post ? (post && post.hdr ? 'HDR' : 'sí') : 'no'} · último ajuste: ${stats.lastChange || '—'}`,
      ].join('\n');
    },
  };
  addEventListener('keydown', (e) => {
    if (e.key === 'F3') {
      e.preventDefault();
      monitor.toggle();
    }
  });

  // Materiales que brillan (llamas, lava, ventanas): su color sube cuando hay bloom
  const glows = [];
  function glow(mat, k) {
    glows.push({ mat, k, base: mat.color.clone() });
    mat.color.multiplyScalar(glowK(k));
  }

  function update(dt, center, player) {
    const { scene, sun, hemi, skyMesh, water } = ctx;
    updateSky(dayPhase());
    const hdr = preset().post && post.hdr ? 1 : 0;
    sun.color.copy(sky.sunColor);
    sun.intensity = sky.sunI;
    hemi.color.copy(sky.hemiSky);
    hemi.groundColor.copy(sky.hemiGround);
    hemi.intensity = sky.hemiI * (V.Cine && V.Cine.state ? 1.12 + sky.night * 1.3 : 1); // el aspecto nuevo pide más luz ambiente, sobre todo de noche
    sun.position.set(center.x + sky.lightDir.x * 110, center.y + sky.lightDir.y * 110, center.z + sky.lightDir.z * 110);
    sun.target.position.copy(center);
    scene.fog.color.copy(sky.fog);
    const su = skyMesh.material.uniforms;
    su.night.value = sky.night;
    su.time.value = G.time;
    su.hdr.value = hdr;
    if (water) {
      const wu = water.material.uniforms;
      wu.time.value = G.time;
      wu.top.value.copy(sky.top);
      wu.horizon.value.copy(sky.horizon);
      wu.sunDir.value.copy(sky.dir);
      wu.sunColor.value.copy(sky.sunColor).multiplyScalar(1 - sky.night * 0.6);
      wu.light.value.copy(sky.light);
      wu.hdr.value = hdr;
    }
    if (grass && grass.mesh.visible) {
      const gu = grass.mat.uniforms;
      gu.time.value = G.time;
      gu.uCenter.value.set(center.x, center.z);
      gu.uPlayer.value.set(player ? player.x : 9999, player ? player.z : 9999);
      gu.light.value.copy(sky.light);
      gu.sunColor.value.copy(sky.sunColor).multiplyScalar(sky.sunI * (1 - sky.night));
    }
    // Las fogatas y ventanas resaltan más de noche
    for (const g of glows) if (g.night) g.mat.color.copy(g.base).multiplyScalar(glowK(g.k) * (1 + sky.night * g.night));
  }

  function render(scene, camera) {
    const q = gpuBegin();
    if (preset().post) post.render(scene, camera);
    else {
      ctx.renderer.setRenderTarget(null);
      ctx.renderer.render(scene, camera);
    }
    gpuEnd(q);
  }

  function resize() {
    applyResolution(); // también recalcula la densidad (al mover la ventana a otra pantalla)
  }

  V.Gfx = {
    PRESETS,
    SEG,
    get quality() {
      return quality;
    },
    preset,
    setQuality,
    cycleQuality,
    terrainMaterial,
    splatAt,
    groundAO,
    grassDensityAt,
    buildGroundMaps,
    skyMaterial,
    waterMaterial,
    waterGeometry,
    WAVES,
    attach,
    update,
    render,
    resize,
    frameBegin,
    frameEnd,
    get settings() {
      return { ...settings };
    },
    DEFAULTS,
    CHOICES,
    RANGES,
    setSetting,
    resetSettings,
    get manual() {
      return manual;
    },
    stats,
    monitor,
    pixelRatio,
    get maxQuality() {
      return MAX_Q;
    },
    glow,
    glowNight: (mat, k, night) => {
      glow(mat, k);
      glows[glows.length - 1].night = night;
    },
    hot,
    sky,
    hook: null, // efectos entre la escena y el brillo (V.Cine); recibe el dibujo y devuelve su textura
    get grass() {
      return grass;
    },
    GROUND_GLSL,
    get groundMaps() {
      return groundMaps;
    },
  };
})();
