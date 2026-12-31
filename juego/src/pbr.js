// Materiales PBR generados por código. Cada superficie (musgo, tierra, roca, corteza, hojas) se
// calcula una sola vez en la GPU como dos texturas que se repiten sin costuras:
//   color:   rgb = variación de color (media 0,5; se multiplica por el color base) · a = altura
//   relieve: rg = pendiente (normal) · b = rugosidad · a = oclusión
// Los materiales las proyectan en tres planos (triplanar), así no hacen falta coordenadas UV.
// Solo lo usa el cliente.
(function () {
  const THREE = window.THREE;

  const NOISE = `
    uint pcg(uint v){ uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
    float h1(vec2 c, float per, float seed){ c = mod(c, per); return float(pcg(uint(c.x) + pcg(uint(c.y) + pcg(uint(seed))))) / 4294967295.0; }
    vec2 h2(vec2 c, float per, float seed){ return vec2(h1(c, per, seed), h1(c, per, seed + 57.0)); }
    float vn(vec2 p, float per, float seed){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0);
      return mix(mix(h1(i,per,seed), h1(i+vec2(1,0),per,seed), f.x), mix(h1(i+vec2(0,1),per,seed), h1(i+vec2(1,1),per,seed), f.x), f.y); }
    float fb(vec2 uv, float per, int oct, float seed){ float s = 0.0, a = 0.5, t = 0.0; for (int i = 0; i < oct; i++){ s += a * vn(uv * per, per, seed + float(i)); t += a; per *= 2.0; a *= 0.5; } return s / t; }
    float rg(vec2 uv, float per, int oct, float seed){ float s = 0.0, a = 0.5, t = 0.0; for (int i = 0; i < oct; i++){ s += a * (1.0 - abs(vn(uv * per, per, seed + float(i)) * 2.0 - 1.0)); t += a; per *= 2.0; a *= 0.5; } return s / t; }
    // Ruido estirado: per = cuántas celdas caben a lo ancho y a lo alto (así las vetas no dejan costura)
    float va(vec2 uv, vec2 per, float seed){ vec2 p = uv * per, i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(h1(mod(i, per), 4096.0, seed), h1(mod(i+vec2(1,0), per), 4096.0, seed), f.x), mix(h1(mod(i+vec2(0,1), per), 4096.0, seed), h1(mod(i+vec2(1,1), per), 4096.0, seed), f.x), f.y); }
    float fa(vec2 uv, vec2 per, int oct, float seed){ float s = 0.0, a = 0.5, t = 0.0; for (int i = 0; i < oct; i++){ s += a * va(uv, per, seed + float(i)); t += a; per *= 2.0; a *= 0.5; } return s / t; }
    // Celdas: x = distancia al centro, y = distancia al borde, z = número de la celda
    vec3 vo(vec2 p, vec2 per, float seed){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 c = mod(i + g, per); vec2 o = h2(c, 4096.0, seed); float d = length(g + o * 0.86 + 0.07 - f);
        if (d < a){ b = a; a = d; id = h1(c, 4096.0, seed + 9.0); } else if (d < b) b = d; } return vec3(a, b - a, id); }
    // Una capa de hojas sueltas. Devuelve x = altura (0 = nada), y = tono al azar, z = nervadura
    vec3 leaf(vec2 uv, float n, float seed, float len, float wid){ vec2 p = uv * n, i = floor(p), f = fract(p); vec3 r = vec3(0.0); float best = -1.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y); vec2 c = i + g; float k = h1(c, n, seed + 3.0); vec2 q = f - g - h2(c, n, seed); float a = h1(c, n, seed + 5.0) * 6.2832;
        q = vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)); float u = q.x / len; float w = wid * (1.0 - u * u) * (1.0 - u * 0.45);
        if (abs(u) < 1.0 && abs(q.y) < w && k > best){ best = k; float e = abs(q.y) / w; r = vec3(0.35 + 0.65 * sqrt(1.0 - e * e) - 0.2 * abs(u), h1(c, n, seed + 7.0), 1.0 - smoothstep(0.0, 0.12, e) * 0.8 - 0.2 * step(0.8, fract(u * 4.0 + e))); } }
      return r; }
  `;
  // Cada receta calcula: H (altura 0..1), C (color, media 0,5) y R (rugosidad)
  const RECIPES = {
    // Suelo de bosque: musgo mullido con hojas caídas
    musgo: `
      float m = fb(uv, 8.0, 5, 1.0), g = fb(uv, 64.0, 2, 8.0), big = fb(uv, 3.0, 3, 20.0);
      vec3 tuft = vo(uv * 34.0, vec2(34.0), 4.0);
      H = m * 0.5 + (1.0 - tuft.x) * 0.3 + g * 0.12;
      C = mix(vec3(0.40, 0.45, 0.32), vec3(0.58, 0.62, 0.45), m * 0.7 + g * 0.3) * (0.82 + 0.3 * (1.0 - tuft.x)) * (0.85 + big * 0.35);
      R = 0.95;
      for (int i = 0; i < 3; i++){ float s = 40.0 + float(i) * 13.0; vec3 l = leaf(uv, 11.0 + float(i) * 4.0, s, 0.36, 0.17); float on = step(0.42, l.y) * step(0.001, l.x) * smoothstep(0.38, 0.62, fb(uv, 4.0, 2, s));
        vec3 lc = l.y > 0.85 ? vec3(0.86, 0.60, 0.26) : l.y > 0.68 ? vec3(0.74, 0.42, 0.22) : vec3(0.56, 0.50, 0.26);
        H = mix(H, 0.62 + l.x * 0.34, on); C = mix(C, lc * (0.75 + 0.25 * l.z), on); R = mix(R, 0.62, on); }`,
    // Sendero: tierra pisada con piedritas
    tierra: `
      float m = fb(uv, 5.0, 5, 2.0), g = fb(uv, 96.0, 2, 3.0); H = m * 0.55 + g * 0.1; R = 0.93;
      C = mix(vec3(0.40, 0.36, 0.30), vec3(0.62, 0.56, 0.46), m) * (0.86 + g * 0.28);
      for (int i = 0; i < 2; i++){ float n = 13.0 + float(i) * 15.0; vec3 v = vo(uv * n, vec2(n), 60.0 + float(i)); float on = step(0.72 + float(i) * 0.06, v.z) * smoothstep(0.40, 0.28, v.x) * smoothstep(0.38, 0.60, fb(uv, 3.0, 2, 71.0 + float(i))); float dome = sqrt(max(0.0, 1.0 - v.x * v.x * 6.0));
        H = mix(H, 0.55 + dome * 0.4, on); C = mix(C, vec3(0.52, 0.50, 0.47) * (0.75 + 0.5 * h1(vec2(floor(v.z * 97.0), 0.0), 97.0, 4.0)), on); R = mix(R, 0.7, on); }`,
    // Roca: capas inclinadas, pocas grietas finas, granos y liquen
    roca: `
      vec2 w = uv + (vec2(fb(uv, 3.0, 4, 5.0), fb(uv, 3.0, 4, 6.0)) - 0.5) * 0.20; vec3 v = vo(w * 4.0, vec2(4.0), 7.0); float r = rg(uv, 5.0, 5, 9.0), g = fb(uv, 80.0, 2, 10.0), big = fb(uv, 4.0, 5, 11.0);
      float st = va(w, vec2(2.0, 16.0), 21.0) * 0.6 + va(w, vec2(4.0, 34.0), 22.0) * 0.4; float ck = abs(fb(w, 3.0, 4, 33.0) * 2.0 - 1.0), crack = smoothstep(0.0, 0.035, ck + 0.05 * smoothstep(0.45, 0.6, big)); float ch = smoothstep(0.0, 0.05, v.y);
      H = (0.34 + v.z * 0.10 + st * 0.22 + big * 0.24) * (0.45 + 0.55 * crack) * (0.86 + 0.14 * ch) + r * 0.10 + g * 0.07;
      C = mix(vec3(0.27, 0.265, 0.265), vec3(0.67, 0.65, 0.615), clamp((big - 0.5) * 1.5 + (st - 0.5) * 0.9 + 0.5, 0.0, 1.0)) * (0.55 + 0.45 * crack) * (0.93 + 0.07 * ch) * (0.86 + g * 0.28); C = mix(C, vec3(0.70, 0.69, 0.66), smoothstep(0.70, 0.78, fb(uv, 60.0, 2, 51.0)) * 0.5);
      float li = smoothstep(0.60, 0.68, fb(uv, 6.0, 5, 12.0)); C = mix(C, vec3(0.62, 0.66, 0.46), li * 0.55); R = mix(0.84, 0.95, li);`,
    // Corteza de árbol frondoso: crestas largas que se juntan y se separan, con vetas finas y liquen
    corteza: `
      vec2 w = uv; w.x += (fa(uv, vec2(3.0, 3.0), 3, 5.0) - 0.5) * 0.16; float n = va(w, vec2(13.0, 3.0), 3.0) * 0.62 + va(w, vec2(26.0, 7.0), 13.0) * 0.38; float z = abs(n * 2.0 - 1.0);
      float cr = smoothstep(0.02, 0.36, z), fib = fa(w, vec2(48.0, 5.0), 3, 14.0), g = fb(uv, 90.0, 2, 15.0), cut = smoothstep(0.0, 0.10, abs(va(w, vec2(9.0, 17.0), 23.0) * 2.0 - 1.0));
      H = cr * (0.48 + 0.12 * step(0.5, n)) + fib * 0.26 * cr + cut * 0.08 + g * 0.05; C = mix(vec3(0.27, 0.225, 0.19), vec3(0.60, 0.525, 0.44), cr * 0.60 + fib * 0.40) * (0.88 + 0.12 * cut) * (0.90 + g * 0.2) * (0.86 + 0.28 * fb(uv, 3.0, 2, 31.0));
      float li = smoothstep(0.58, 0.66, fb(uv, 6.0, 4, 41.0)) * cr; C = mix(C, vec3(0.55, 0.60, 0.44), li * 0.6); R = 0.94;`,
    // Corteza de pino: escamas rojizas en capas
    pino: `
      vec2 w = uv + (vec2(fb(uv, 5.0, 3, 5.0), fb(uv, 5.0, 3, 6.0)) - 0.5) * 0.10; vec3 v = vo(w * vec2(9.0, 5.0), vec2(9.0, 5.0), 7.0); float fib = fa(uv, vec2(40.0, 9.0), 3, 14.0), g = fb(uv, 90.0, 2, 15.0);
      float gr = smoothstep(0.03, 0.26, v.y), cap = floor((v.y + (fib - 0.5) * 0.18) * 5.0) / 5.0; H = gr * 0.42 + clamp(cap, 0.0, 0.7) * 0.42 + fib * 0.14 + g * 0.05;
      C = mix(vec3(0.27, 0.20, 0.17), mix(vec3(0.62, 0.43, 0.31), vec3(0.57, 0.50, 0.43), v.z), gr * 0.6 + fib * 0.4) * (0.82 + 0.35 * clamp(cap, 0.0, 0.6)) * (0.92 + g * 0.16); R = 0.92;`,
    // Tronco de palmera: anillos con la marca de las hojas viejas y fibras cruzadas
    palmera: `
      float y = uv.y * 7.0 + (fb(uv, 6.0, 3, 5.0) - 0.5) * 0.7, id = floor(y), f = fract(y), x = uv.x * 8.0 + mod(id, 2.0) * 0.5; float dx = abs(fract(x) - 0.5) * 2.0, lip = smoothstep(0.0, 0.12, f - 0.30 * dx * dx) * (1.0 - 0.55 * f);
      float t1 = fa(uv + vec2(uv.y, 0.0), vec2(40.0, 10.0), 2, 3.0), t2 = fa(uv - vec2(uv.y, 0.0), vec2(40.0, 10.0), 2, 9.0), fib = max(t1, t2), g = fb(uv, 90.0, 2, 15.0);
      H = lip * 0.6 + fib * 0.24 + g * 0.05; C = mix(vec3(0.30, 0.25, 0.20), vec3(0.62, 0.55, 0.45), lip * 0.62 + fib * 0.38) * (0.92 + g * 0.16); R = 0.93;`,
    // Piel de cactus: costillas suaves, motas y ramilletes de espinas
    cactus: `
      float n = fb(uv, 7.0, 4, 3.0), g = fb(uv, 80.0, 2, 4.0); H = n * 0.35 + g * 0.08; C = mix(vec3(0.42, 0.45, 0.37), vec3(0.56, 0.57, 0.48), n) * (0.90 + g * 0.2); R = 0.72;
      vec2 q = uv * 7.0; q.x += mod(floor(q.y), 2.0) * 0.5; vec2 id = mod(floor(q), 7.0), f = fract(q) - 0.5; f += (h2(id, 4096.0, 5.0) - 0.5) * 0.25; float d = length(f), a = atan(f.y, f.x); float sp = step(d, 0.30) * smoothstep(0.80, 0.95, cos(a * 7.0 + h1(id, 4096.0, 8.0) * 6.28)) * smoothstep(0.32, 0.10, d);
      float ar = smoothstep(0.10, 0.06, d); C = mix(C, vec3(0.66, 0.58, 0.40), ar * 0.8); C = mix(C, vec3(0.98, 0.94, 0.80), clamp(sp * 1.4, 0.0, 1.0)); H += ar * 0.35 + sp * 0.2;`,
    // Copa: hojas apiladas
    hojas: `
      H = 0.08; C = vec3(0.18, 0.25, 0.14); R = 0.85;
      for (int i = 0; i < 4; i++){ float s = 70.0 + float(i) * 17.0; vec3 l = leaf(uv, 9.0, s, 0.62, 0.34); float on = step(0.001, l.x); H = mix(H, 0.18 + float(i) * 0.17 + l.x * 0.3, on);
        C = mix(C, mix(vec3(0.36, 0.48, 0.28), vec3(0.62, 0.70, 0.40), l.y) * (0.55 + 0.45 * l.x) * (0.62 + float(i) * 0.16), on); R = mix(R, 0.55 + 0.2 * l.y, on); }`,
    // Nieve: ondulada por el viento, con brillitos
    nieve: `
      float m = fb(uv, 4.0, 4, 2.0), g = fb(uv, 110.0, 2, 3.0), w = fb(uv * vec2(1.0, 1.0) + vec2(0.0, fb(uv, 3.0, 2, 7.0) * 0.12), 9.0, 3, 5.0); H = m * 0.6 + w * 0.3 + g * 0.05; C = mix(vec3(0.47, 0.50, 0.545), vec3(0.545, 0.55, 0.555), m * 0.6 + w * 0.4) * (0.97 + g * 0.06); R = 0.62 + g * 0.2;`,
    // Arena: ondas y granos
    arena: `
      float b = fb(uv, 3.0, 3, 4.0), g = fb(uv, 120.0, 2, 3.0); float y = uv.y * 14.0 + sin(uv.x * 12.566) * 0.8 + (b - 0.5) * 5.0; float r = 1.0 - abs(fract(y) * 2.0 - 1.0); r = r * r * (3.0 - 2.0 * r);
      H = r * 0.20 + b * 0.35 + g * 0.08; C = mix(vec3(0.485, 0.475, 0.45), vec3(0.545, 0.535, 0.51), r * 0.35 + b * 0.65) * (0.9 + g * 0.2); R = 0.9; vec3 v = vo(uv * 22.0, vec2(22.0), 60.0); float on = step(0.9, v.z) * smoothstep(0.3, 0.2, v.x); H = mix(H, 0.85, on); C = mix(C, vec3(0.42, 0.40, 0.38), on);`,
    // Tablas de madera con vetas, juntas y clavos
    madera: `
      float n = 5.0; float x = uv.x * n; float id = floor(x), f = fract(x); float off = h1(vec2(id, 0.0), n, 3.0); float yy = uv.y * 2.0 + off; float yi = floor(yy), yf = fract(yy); float t = h1(vec2(id, mod(yi, 2.0)), 64.0, 5.0);
      float gap = smoothstep(0.0, 0.035, min(f, 1.0 - f)) * smoothstep(0.0, 0.010, min(yf, 1.0 - yf)); float v = fb(vec2(uv.x * 4.0, uv.y * 0.5) + t * 0.0, 8.0, 5, 7.0 + floor(t * 6.0)), q = rg(vec2(uv.x * 4.0, uv.y * 0.5), 8.0, 3, 17.0);
      H = gap * (0.62 + t * 0.12) + v * 0.16 + q * 0.06; C = mix(vec3(0.40, 0.385, 0.365), vec3(0.60, 0.585, 0.56), v * 0.7 + q * 0.3) * (0.80 + t * 0.34) * (0.45 + 0.55 * gap); R = 0.72 + 0.15 * v; vec2 k = vec2((min(f, 1.0 - f) - 0.16) / n, (min(yf, 1.0 - yf) - 0.05) / 2.0); float na = smoothstep(0.012, 0.008, length(k)); C = mix(C, vec3(0.26), na); H -= na * 0.1; R = mix(R, 0.4, na);`,
    // Tejas redondeadas, en hileras
    tejas: `
      float ny = 7.0, nx = 7.0; float y = uv.y * ny; float row = floor(y); float best = -1.0; H = 0.0; C = vec3(0.2); R = 0.7;
      for (int i = 0; i < 2; i++){ float rr = row + float(i); float fy = y - rr; float x = uv.x * nx + mod(rr, 2.0) * 0.5 * 1.0; float id = floor(x), fx = fract(x) - 0.5; float t = h1(vec2(mod(id, nx), mod(rr, ny)), 64.0, 4.0); float edge = -0.42 + 0.34 * fx * fx * 4.0; if (fy > edge){ float d = (fy - edge); float h = 0.95 - d * 0.42 - fx * fx * 0.55; if (h > H){ H = h; C = vec3(0.52) * (0.74 + t * 0.44) * smoothstep(-0.01, 0.10, d) * (0.92 + 0.12 * fb(uv, 60.0, 2, 6.0)) * mix(0.62, 1.0, smoothstep(0.5, 0.40, abs(fx))); R = 0.55 + t * 0.2; } } }`,
    // Bloques de piedra tallada
    ladrillo: `
      float ny = 6.0; float y = uv.y * ny, row = floor(y); float x = uv.x * 3.0 + mod(row, 2.0) * 0.5; float id = floor(x); vec2 f = vec2(fract(x), fract(y)); float t = h1(vec2(mod(id, 3.0), mod(row, ny)), 64.0, 8.0); vec2 e = min(f, 1.0 - f) * vec2(2.0, 1.0); float n = fb(uv, 12.0, 4, 9.0), g = fb(uv, 90.0, 2, 10.0);
      float m = smoothstep(0.02, 0.10, min(e.x, e.y) + (n - 0.5) * 0.06); H = m * (0.6 + t * 0.12) + n * 0.18 + g * 0.05; C = mix(vec3(0.36), vec3(0.545, 0.54, 0.525) * (0.84 + t * 0.26), m) * (0.86 + n * 0.28); R = 0.86;`,
    // Muro encalado, con manchas suaves y algún desconchado
    estuco: `
      float n = fb(uv, 6.0, 5, 3.0), g = fb(uv, 70.0, 3, 4.0), b = rg(uv, 10.0, 4, 5.0); H = n * 0.4 + g * 0.18 + b * 0.12; C = vec3(0.50, 0.495, 0.485) * (0.86 + n * 0.22 + g * 0.08); R = 0.92; float c = smoothstep(0.66, 0.70, fb(uv, 5.0, 4, 15.0)); H -= c * 0.18; C = mix(C, vec3(0.40, 0.37, 0.33), c * 0.7);`,
  };
  // Ramitas pintadas sobre las copas: C = color (media 0,5), A = dónde hay hoja.
  // u va del nacimiento a la punta; en la fronda, u se repite a lo largo del nervio y v va hacia afuera
  const RAMAS = {
    // Rama con hojas alternas, su nervio y sus venas
    ramo: `
      float st = smoothstep(0.013, 0.007, abs(uv.y - 0.5)) * step(0.02, uv.x) * step(uv.x, 0.75); A = st; C = mix(C, vec3(0.42, 0.34, 0.24), st);
      for (int i = 0; i < 13; i++){ float k = float(i) / 12.0, r1 = h1(vec2(float(i), 1.0), 64.0, 3.0), r2 = h1(vec2(float(i), 2.0), 64.0, 3.0), sd = mod(float(i), 2.0) * 2.0 - 1.0; float an = i == 12 ? 0.0 : sd * (mix(1.25, 0.42, k) + (r1 - 0.5) * 0.3), L = mix(0.38, 0.29, k) * (0.92 + r2 * 0.14);
        vec2 q = uv - vec2(0.05 + k * 0.63, 0.5); q = vec2(q.x * cos(an) + q.y * sin(an), q.y * cos(an) - q.x * sin(an)); float u = q.x / L; if (u <= 0.0 || u >= 1.0) continue;
        float w = L * 0.31 * sin(3.1416 * pow(u, 0.72)) * (1.0 - 0.25 * u), d = w - abs(q.y); if (d <= 0.0) continue; float e = abs(q.y) / w, vn_ = abs(fract(u * 6.5 - e * 1.1) - 0.5) * 2.0;
        vec3 lc = mix(vec3(0.38, 0.46, 0.28), vec3(0.62, 0.64, 0.40), r1 * 0.6 + k * 0.4) * (q.y * sd > 0.0 ? 1.12 : 0.90) * mix(0.62, 1.05, smoothstep(0.0, 0.45, u)) * (1.0 - 0.28 * smoothstep(0.72, 1.0, e)); lc *= 1.0 - 0.16 * smoothstep(0.72, 0.95, vn_) * (1.0 - e * 0.5); lc = mix(lc, vec3(0.74, 0.76, 0.52), smoothstep(0.13, 0.05, e) * 0.75);
        float on = smoothstep(0.0, 0.005, d); C = mix(C, lc, on); A = max(A, on); }`,
    // Ramita de pino: agujas en dos capas
    aguja: `
      float y = uv.y - 0.5, ay = abs(y), sd = y < 0.0 ? 11.0 : 29.0;
      for (int i = 0; i < 2; i++){ float sl = i == 0 ? 0.75 : 1.15, s = uv.x - ay * sl; if (s < 0.0) continue; float n = s * (i == 0 ? 21.0 : 17.0), id = floor(n), f = abs(fract(n) - 0.5) * 2.0, r1 = h1(vec2(id, sd + float(i)), 256.0, 5.0); float W = 0.47 * (1.0 - s * 0.82) * (0.80 + r1 * 0.2), tp = ay / W; if (tp > 1.0) continue;
        float on = smoothstep(0.0, 0.14, 0.86 - 0.66 * tp * tp - f); vec3 lc = mix(vec3(0.33, 0.42, 0.33), vec3(0.62, 0.66, 0.46), r1 * 0.45 + tp * 0.55) * (i == 0 ? 0.80 : 1.08) * (1.12 - 0.35 * f); C = mix(C, lc, on); A = max(A, on); }
      float st = smoothstep(0.022, 0.012, ay) * step(uv.x, 0.9); C = mix(C, vec3(0.50, 0.38, 0.26), st); A = max(A, st);`,
    // Fronda de palmera o helecho: foliolos inclinados hacia la punta
    fronda: `
      float n = uv.x * 8.0 - uv.y * 1.3, id = mod(floor(n), 8.0), f = abs(fract(n) - 0.5) * 2.0, r1 = h1(vec2(id, 1.0), 64.0, 5.0), tp = uv.y / (0.86 + r1 * 0.12);
      float half_ = 0.94 * sqrt(max(0.0, 1.0 - tp * tp)), on = tp < 1.0 ? smoothstep(0.0, 0.10, half_ - f) : 0.0; vec3 lc = mix(vec3(0.38, 0.47, 0.30), vec3(0.60, 0.63, 0.42), r1 * 0.5 + tp * 0.5) * (fract(n) < 0.5 ? 1.12 : 0.88) * mix(0.72, 1.0, smoothstep(0.0, 0.3, uv.y)) * (0.94 + 0.12 * step(0.5, fract(f * 4.0)));
      C = mix(C, mix(lc, vec3(0.76, 0.76, 0.52), smoothstep(0.16, 0.05, f) * 0.7), on); A = on; float st = smoothstep(0.075, 0.045, uv.y); C = mix(C, vec3(0.62, 0.60, 0.36), st); A = max(A, st);`,
  };
  // Detalle de los personajes: una altura por canal (r piel · g tela · b cuero · a pelo)
  const FABRIC = `
    float sk = fb(uv, 48.0, 3, 1.0) * 0.5 + (1.0 - vo(uv * 60.0, vec2(60.0), 2.0).x) * 0.3;
    vec2 q = uv * 40.0; vec2 c = floor(q), f = fract(q) - 0.5; float chk = mod(c.x + c.y, 2.0); float th = chk > 0.5 ? (1.0 - f.y * f.y * 3.2) * (0.75 + 0.25 * cos(f.x * 6.2832)) : (1.0 - f.x * f.x * 3.2) * (0.75 + 0.25 * cos(f.y * 6.2832));
    float cl = th * 0.75 + fb(uv, 20.0, 3, 5.0) * 0.25;
    vec3 v = vo(uv * 26.0, vec2(26.0), 6.0); float le = smoothstep(0.0, 0.22, v.y) * (0.6 + v.z * 0.15) + fb(uv, 12.0, 4, 7.0) * 0.3;
    float ha = fb(vec2(uv.x * 4.0, uv.y * 0.5), 8.0, 5, 8.0) * 0.6 + rg(vec2(uv.x * 4.0, uv.y), 8.0, 4, 9.0) * 0.4;
    gl_FragColor = vec4(sk, cl, le, ha);`;

  // Pintura de personajes y objetos: cuánto se aclara u oscurece el color (media 0,5), un material por canal
  const PINTAS = [
    // r piel · g tela · b cuero · a pelo
    `float sk = 0.5 + (fb(uv, 5.0, 4, 1.0) - 0.5) * 0.9 + (fb(uv, 26.0, 3, 2.0) - 0.5) * 0.7;
    float cl = 0.5 + (fb(uv, 4.0, 4, 5.0) - 0.5) * 0.8 + (fa(uv, vec2(44.0, 4.0), 3, 6.0) - 0.5) * 0.7 + (fa(uv, vec2(4.0, 44.0), 3, 7.0) - 0.5) * 0.45;
    float cr = abs(fb(uv, 7.0, 4, 8.0) * 2.0 - 1.0); float le = 0.30 + 0.24 * smoothstep(0.0, 0.14, cr) + (fb(uv, 5.0, 4, 9.0) - 0.5) * 0.9 + (fb(uv, 40.0, 2, 10.0) - 0.5) * 0.4;
    vec2 w = uv; w.x += (fa(uv, vec2(3.0, 2.0), 3, 11.0) - 0.5) * 0.14; float lk = va(w, vec2(15.0, 2.0), 12.0), ha = 0.5 + (lk - 0.5) * 0.55 + (fa(w, vec2(36.0, 3.0), 4, 13.0) - 0.5) * 1.1;
    gl_FragColor = clamp(vec4(sk, cl, le, ha), 0.0, 1.0);`,
    // r piedra · g madera · b lana · a escamas
    `float ck = abs(fb(uv, 4.0, 4, 21.0) * 2.0 - 1.0); float pi = 0.5 + (fb(uv, 5.0, 5, 22.0) - 0.5) * 1.1 + (fb(uv, 60.0, 2, 23.0) - 0.5) * 0.5 - 0.30 * (1.0 - smoothstep(0.0, 0.05, ck)) + 0.16 * smoothstep(0.66, 0.74, fb(uv, 38.0, 2, 24.0));
    vec2 w = uv; w.x += (fa(uv, vec2(3.0, 1.0), 3, 25.0) - 0.5) * 0.16; vec3 kn = vo(uv * vec2(4.0, 2.0), vec2(4.0, 2.0), 26.0); float kd = smoothstep(0.34, 0.0, kn.x) * step(0.72, kn.z); w.x += kd * 0.05;
    float ri = va(w, vec2(16.0, 1.0), 27.0), ma = 0.5 + (abs(fract(ri * 3.0) - 0.5) * 2.0 - 0.5) * 0.34 + (fa(w, vec2(46.0, 3.0), 3, 28.0) - 0.5) * 0.9 - kd * 0.34;
    vec3 cu = vo((uv + (vec2(fb(uv, 6.0, 2, 29.0), fb(uv, 6.0, 2, 30.0)) - 0.5) * 0.06) * 13.0, vec2(13.0), 31.0); float la = 0.24 + 0.46 * smoothstep(0.62, 0.05, cu.x) + 0.12 * sin(cu.x * 26.0 + cu.z * 6.0) * smoothstep(0.6, 0.2, cu.x) + cu.z * 0.10;
    float es = 0.3; vec2 q = uv * vec2(14.0, 18.0); for (int i = 1; i >= 0; i--){ float ro = floor(q.y) + float(i); vec2 p = vec2(q.x + mod(ro, 2.0) * 0.5, q.y - ro); float ix = floor(p.x), d = length(vec2((fract(p.x) - 0.5) * 1.15, p.y * 0.62)); float t = h1(vec2(mod(ix, 14.0), mod(ro, 18.0)), 4096.0, 33.0);
      if (d < 0.62 && p.y > -1.0) es = (0.44 + t * 0.20) * (1.0 - 0.55 * smoothstep(0.46, 0.62, d)) * (0.78 + 0.5 * smoothstep(-0.2, 0.9, p.y)); }
    gl_FragColor = clamp(vec4(pi, ma, la, es), 0.0, 1.0);`,
  ];

  const fabric = { value: null }, paint = [{ value: null }, { value: null }];
  let sets = null;
  function build(renderer, size = 1024) {
    if (sets) return sets;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const sc = new THREE.Scene();
    sc.add(quad);
    const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const rt = (s, mip = true) => {
      const t = new THREE.WebGLRenderTarget(s, s, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: mip });
      t.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return t;
    };
    const run = (fs, uniforms, target) => {
      quad.material = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
      renderer.setRenderTarget(target);
      renderer.render(sc, cam);
      quad.material.dispose();
    };
    const prev = renderer.getRenderTarget();
    const out = {};
    for (const [name, code] of Object.entries(RECIPES)) {
      const sz = ['musgo', 'tierra', 'roca'].includes(name) ? size : size / 2;
      const col = rt(sz);
      const nrm = rt(sz);
      run(`varying vec2 vUv; ${NOISE} void main(){ vec2 uv = vUv; float H = 0.5, R = 0.9; vec3 C = vec3(0.5); ${code} gl_FragColor = vec4(clamp(C, 0.0, 1.0), clamp(H, 0.0, 1.0)); }`, {}, col);
      // La rugosidad se recalcula con la receta; la pendiente y la oclusión salen de la altura
      run(
        `varying vec2 vUv; uniform sampler2D t; uniform float px; ${NOISE}
        float hh(vec2 o){ return textureLod(t, vUv + o * px, 0.0).a; }
        void main(){ vec2 uv = vUv; float H = 0.5, R = 0.9; vec3 C = vec3(0.5); { ${code} }
          vec2 g = vec2(hh(vec2(1,0)) - hh(vec2(-1,0)), hh(vec2(0,1)) - hh(vec2(0,-1))) * ${(sz / 1024).toFixed(2)} * 5.0;
          float c = hh(vec2(0)), ao = 0.0; for (int i = 0; i < 16; i++){ float a = float(i) * 2.4; ao += max(0.0, hh(vec2(cos(a), sin(a)) * (2.0 + float(i) * 1.3)) - c); }
          gl_FragColor = vec4(clamp(g * 0.5 + 0.5, 0.0, 1.0), R, clamp(1.0 - ao / 16.0 * 3.2, 0.0, 1.0)); }`,
        { t: { value: col.texture }, px: { value: 1 / sz } },
        nrm
      );
      out[name] = { color: col.texture, relief: nrm.texture };
    }
    for (const [name, code] of Object.entries(RAMAS)) {
      const col = rt(512);
      run(`varying vec2 vUv; ${NOISE} void main(){ vec2 uv = vUv; float A = 0.0; vec3 C = vec3(0.46, 0.51, 0.34); ${code} gl_FragColor = vec4(clamp(C, 0.0, 1.0), clamp(A, 0.0, 1.0)); }`, {}, col);
      out[name] = { color: col.texture };
    }
    // La de telas se copia a memoria: la usan también los retratos y la vista previa, que se dibujan en otro lienzo
    [[FABRIC, fabric], [PINTAS[0], paint[0]], [PINTAS[1], paint[1]]].forEach(([code, to]) => {
      const F = 512, fab = rt(F, false), data = new Uint8Array(F * F * 4);
      run(`varying vec2 vUv; ${NOISE} void main(){ vec2 uv = vUv; ${code} }`, {}, fab);
      renderer.readRenderTargetPixels(fab, 0, 0, F, F, data);
      fab.dispose();
      const ft = new THREE.DataTexture(data, F, F);
      Object.assign(ft, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
      to.value = ft;
    });
    renderer.setRenderTarget(prev);
    sets = out;
    return out;
  }

  // ---------- Nivel de detalle ----------
  // 0 (Baja): solo color, una lectura · 1 (Media): color y relieve en el plano dominante · 2: los tres planos
  const LEVEL = { baja: 0, media: 1, alta: 2, ultra: 2 };
  let level = LEVEL[V.Gfx.quality];
  // Cada receta de shader necesita su propia clave: three compara el texto de la función, y dos
  // materiales de la misma fábrica con distintos valores compartirían programa por error
  // En Baja la luz es solo difusa: el brillo de cada píxel cuesta más que todo lo demás junto
  const CHEAP = `
    #if PBR_LEVEL == 0
      void RE_Direct_Simple(const in IncidentLight directLight, const in GeometricContext geometry, const in PhysicalMaterial material, inout ReflectedLight reflectedLight){ reflectedLight.directDiffuse += saturate(dot(geometry.normal, directLight.direction)) * directLight.color * BRDF_Lambert(material.diffuseColor); }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Simple
    #endif`;
  function craft(m, key, fn) {
    m.defines = { ...(m.defines || {}), PBR_LEVEL: level };
    m.userData.pbr = true;
    m.customProgramCacheKey = () => key;
    m.onBeforeCompile = (sh, r) => {
      fn(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${CHEAP}`);
    };
    return m;
  }
  function setLevel(q, scenes) {
    if (LEVEL[q] === level) return;
    level = LEVEL[q];
    for (const sc of scenes) sc.traverse((o) => {
      for (const m of [].concat(o.material || [])) if (m.userData && m.userData.pbr && m.defines) {
        m.defines.PBR_LEVEL = level;
        m.needsUpdate = true;
      }
    });
  }

  // ---------- Piezas comunes de los materiales ----------

  // Valores que comparten todos los materiales (los actualiza V.Cine en cada cuadro)
  const shared = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
    uSunCol: { value: new THREE.Color() },
    uNight: { value: 0 },
    tShadow: { value: null }, // mapa de sombras del sol, para los materiales que no usan las luces de three
    uSM: { value: new THREE.Matrix4() },
    uShade: { value: 0 },
    uFocus: { value: new THREE.Vector3(1e4, 0, 0) }, // personaje: lo que tapa la cámara se vuelve traslúcido
  };
  // Inclina la normal con la pendiente del relieve (g: pendiente por metro en el espacio de vP)
  const BUMP = `
    vec3 bumpN(vec3 N, vec3 g, vec3 vp){ vec3 sp = -vViewPosition; vec3 sx = dFdx(sp), sy = dFdy(sp); vec2 dH = vec2(dot(g, dFdx(vp)), dot(g, dFdy(vp)));
      vec3 R1 = cross(sy, N), R2 = cross(N, sx); float det = dot(sx, R1) * (gl_FrontFacing ? 1.0 : -1.0); vec3 q = sign(det) * (dH.x * R1 + dH.y * R2); vec3 r = abs(det) * N - q; return dot(r, r) > 1e-16 ? normalize(r) : N; }`;
  const TRI = `
    struct Surf { vec3 c; float h; vec3 g; float r; float ao; };
    vec3 triW(vec3 n){ vec3 a = abs(n);
      #if PBR_LEVEL > 1
        vec3 w = max(pow(a, vec3(5.0)) - 0.03, 0.0); return w / (w.x + w.y + w.z);
      #else
        return a.y >= a.x && a.y >= a.z ? vec3(0, 1, 0) : a.x > a.z ? vec3(1, 0, 0) : vec3(0, 0, 1);
      #endif
    }
    Surf tri(sampler2D tc, sampler2D tn, vec3 p, vec3 w){
      #if PBR_LEVEL > 1
        vec4 c = vec4(0.0); vec3 g = vec3(0.0); vec2 q = vec2(0.0); vec3 px = dFdx(p), py = dFdy(p);
        if (w.x > 0.0){ c += textureGrad(tc, p.zy, px.zy, py.zy) * w.x; vec4 n = textureGrad(tn, p.zy, px.zy, py.zy); g += vec3(0.0, n.y - 0.5, n.x - 0.5) * w.x; q += n.zw * w.x; }
        if (w.y > 0.0){ c += textureGrad(tc, p.xz, px.xz, py.xz) * w.y; vec4 n = textureGrad(tn, p.xz, px.xz, py.xz); g += vec3(n.x - 0.5, 0.0, n.y - 0.5) * w.y; q += n.zw * w.y; }
        if (w.z > 0.0){ c += textureGrad(tc, p.xy, px.xy, py.xy) * w.z; vec4 n = textureGrad(tn, p.xy, px.xy, py.xy); g += vec3(n.x - 0.5, n.y - 0.5, 0.0) * w.z; q += n.zw * w.z; }
        return Surf(c.rgb, c.a, g * 2.0, q.x, q.y);
      #else
        vec3 px = dFdx(p), py = dFdy(p); vec2 u = w.x > 0.5 ? p.zy : w.y > 0.5 ? p.xz : p.xy, ux = w.x > 0.5 ? px.zy : w.y > 0.5 ? px.xz : px.xy, uy = w.x > 0.5 ? py.zy : w.y > 0.5 ? py.xz : py.xy; vec4 c = textureGrad(tc, u, ux, uy);
        #if PBR_LEVEL > 0
          vec4 n = textureGrad(tn, u, ux, uy); vec2 e = (n.xy - 0.5) * 2.0; return Surf(c.rgb, c.a, w.x > 0.5 ? vec3(0.0, e.y, e.x) : w.y > 0.5 ? vec3(e.x, 0.0, e.y) : vec3(e, 0.0), n.z, n.w);
        #else
          return Surf(c.rgb, c.a, vec3(0.0), 0.85, 1.0);
        #endif
      #endif
    }`;
  // Deja ver al personaje cuando una copa o un tronco queda entre él y la cámara
  const REVEAL = `
    { vec3 a = uFocus - cameraPosition; float L = length(a); a /= L; vec3 b = vWP - cameraPosition; float t = dot(b, a); float d = length(b - a * t);
      float k = smoothstep(1.2 + t * 0.12, 3.0 + t * 0.12, d) + smoothstep(L - 2.2, L - 1.0, t) + (t < 0.0 ? 1.0 : 0.0); k = min(k, smoothstep(1.0, 5.0, length(b)) + 0.0 * k) ;
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (k < ign * 0.98 + 0.01) discard; }`;

  const WORLD_VS = `
    #ifdef USE_INSTANCING
      vec4 wpp = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);
    #else
      vec4 wpp = modelMatrix * vec4(transformed, 1.0); vWN = normalize(mat3(modelMatrix) * objectNormal);
    #endif
    vWP = wpp.xyz;`;

  // Superficie triplanar (rocas, troncos, edificios). La textura se pega al mundo o, con obj, al
  // propio objeto (para lo que se mueve). top: segunda superficie sobre lo que mira hacia arriba.
  function surface({ set, scale = 0.4, bump = 1, color = 0xffffff, top = null, topColor = 0x6d9a3c, topFrom = 0.45, reveal = false, obj = false, vertexColors = false, flat = false, roughness = 1, metalness = 0, side = THREE.FrontSide, emissive = 0, emissiveIntensity = 1, tintTop = false }) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors, flatShading: flat, side, emissive, emissiveIntensity });
    return craft(m, ['sup', set, scale, bump, top, topFrom, reveal, obj, tintTop].join(), (sh) => {
      Object.assign(sh.uniforms, shared, { tC: { value: sets[set].color }, tN: { value: sets[set].relief }, uTop: { value: new THREE.Color(topColor) } });
      if (top) Object.assign(sh.uniforms, { tC2: { value: sets[top].color }, tN2: { value: sets[top].relief } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec3 vTP; varying vec3 vTN; uniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${WORLD_VS}\n${obj ? 'vTP = transformed; vTN = objectNormal;' : 'vTP = vWP; vTN = vWN;'}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying vec3 vTP; varying vec3 vTN; uniform sampler2D tC, tN${top ? ', tC2, tN2' : ''}; uniform vec3 uTop, uFocus;\n${TRI}`)
        .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${BUMP}`)
        .replace(
          '#include <color_fragment>',
          `${top && tintTop ? '' : '#include <color_fragment>'}
          ${reveal ? REVEAL : ''}
          #ifdef FLAT_SHADED
            vec3 wn = normalize(cross(dFdx(vWP), dFdy(vWP))); vec3 tn0 = normalize(cross(dFdx(vTP), dFdy(vTP)));
          #else
            vec3 wn = normalize(vWN), tn0 = normalize(vTN);
          #endif
          vec3 tw = triW(tn0); Surf S = tri(tC, tN, vTP * ${scale.toFixed(3)}, tw); vec3 base = diffuseColor.rgb * S.c * 2.0;
          ${top ? `if (wn.y > ${(topFrom - 0.36).toFixed(2)}){ float k = smoothstep(${(topFrom - 0.12).toFixed(2)}, ${(topFrom + 0.16).toFixed(2)}, wn.y + (0.5 - S.h) * 0.45);
            #if PBR_LEVEL > 0
              Surf T = tri(tC2, tN2, vTP * 0.45, tw); base = mix(base, ${tintTop ? 'vColor' : 'uTop'} * T.c * 2.0, k); S.g = mix(S.g, T.g, k); S.r = mix(S.r, T.r, k); S.ao = mix(S.ao, T.ao, k);
            #else
              base = mix(base, ${tintTop ? 'vColor' : 'uTop'} * 0.9, k);
            #endif
          }` : ''}
          diffuseColor.rgb = base;`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * S.r;')
        .replace('#include <normal_fragment_maps>', `
          #if PBR_LEVEL > 0
            normal = bumpN(normal, S.g * ${bump.toFixed(2)}, vTP);
          #endif`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= S.ao; reflectedLight.indirectSpecular *= S.ao; reflectedLight.directDiffuse *= mix(1.0, S.ao, 0.45);');
    });
  }

  // Material para una pieza del decorado según su color: madera, piedra o encalado
  function deco(color, extra = {}, set = null) {
    const c = new THREE.Color(color), mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b), sat = mx ? (mx - mn) / mx : 0;
    const kind = set || (sat > 0.28 && c.r > c.g && c.g > c.b && mx < 0.62 ? 'madera' : sat < 0.16 && mx < 0.75 ? 'ladrillo' : 'estuco');
    const o = { madera: { scale: 0.55, bump: 0.7 }, tejas: { scale: 0.34, bump: 0.8, roughness: 0.95 }, ladrillo: { scale: 0.42, bump: 0.8 }, estuco: { scale: 0.45, bump: 0.6 }, roca: { scale: 0.4, bump: 0.8 }, musgo: { scale: 0.45 } }[kind] || {};
    // Colores muy oscuros: el dibujo de la textura se perdería
    return surface({ set: kind, color, flat: true, ...o, ...extra });
  }

  // ---------- Terreno ----------
  // Clima de cada punto: x nieve, y arena (los caminos y las zonas mandan sobre la región)
  function climate(x, z) {
    const { biome, OUTER_ZONES, ss, pathDist } = V.Terrain;
    const b = biome(x, z);
    let snow = b.snow, sand = b.sand;
    for (const zn of OUTER_ZONES) {
      const w = 1 - ss(zn.r * 0.6, zn.r * 1.3, Math.hypot(x - zn.x, z - zn.z));
      if (w <= 0) continue;
      const s = zn.snow ? 1 : 0, a = zn.id === 'desierto' || zn.id === 'oasis' ? 1 : 0;
      snow += (s - snow) * w;
      sand += (a - sand) * w;
    }
    const road = 1 - ss(1.2, 3.0, pathDist(x, z));
    return [snow * (1 - road * 0.75), sand * (1 - road * 0.5)];
  }

  // Suelo de alta densidad: una malla fina que acompaña al jugador, con el relieve de piedras y musgo
  // hecho geometría. El terreno normal se recorta debajo de ella.
  const patch = { uPatch: { value: new THREE.Vector4(0, 0, 0, 0.2) }, uGCol: { value: null }, uGSplat: { value: null }, uGClim: { value: null } };
  const DENSE = { baja: null, media: null, alta: [19, 160], ultra: [26, 300] }; // [radio en m, divisiones]

  // Mezcla musgo, tierra (o nieve, o arena) y roca según la altura de cada textura: los bordes quedan
  // recortados por piedras y hojas, no difuminados
  function terrain(dense = false) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: !dense, roughness: 1, metalness: 0 });
    return craft(m, dense ? 'suelo-denso' : 'suelo', (sh) => {
      Object.assign(sh.uniforms, shared, patch);
      if (dense) sh.uniforms.uHeight = { value: V.Gfx.groundMaps.height };
      for (const [k, n] of [['A', 'musgo'], ['B', 'tierra'], ['C', 'roca'], ['D', 'nieve'], ['E', 'arena']]) Object.assign(sh.uniforms, { [`tC${k}`]: { value: sets[n].color }, [`tN${k}`]: { value: sets[n].relief } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 splat; attribute vec2 climate; varying vec3 vSp; varying vec2 vCl; varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSp = splat; vCl = climate; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      if (dense) {
        // Cada vértice lee la altura del mundo y se levanta con el relieve de la textura
        sh.vertexShader = sh.vertexShader
          .replace('attribute vec3 splat; attribute vec2 climate;', `uniform sampler2D uGCol, uGSplat, uGClim, tCA, tCB, tCC, tCD, tCE; uniform vec4 uPatch; varying vec3 vGC;\n${V.Gfx.GROUND_GLSL}
            vec3 groundHG(vec2 xz){ vec2 g = gCoord(xz), i = floor(g), f = g - i; float a = gDecode(i), b = gDecode(i + vec2(1.0, 0.0)), c = gDecode(i + vec2(0.0, 1.0)), d = gDecode(i + vec2(1.0, 1.0)); float k = G_SEG / ${V.Terrain.WORLD.toFixed(1)}; return vec3(mix(mix(a, b, f.x), mix(c, d, f.x), f.y), mix(b - a, d - c, f.y) * k, mix(c - a, d - b, f.x) * k); }
            float relief(vec2 p, vec3 w, vec2 cl){ float a = textureLod(tCA, p * 0.27, 3.5).a, b = textureLod(tCB, p * 0.31, 3.0).a, c = textureLod(tCC, p * 0.17, 3.0).a; float d = b * 0.17 - 0.085; if (cl.x > 0.02) d = mix(d, textureLod(tCD, p * 0.16, 2.5).a * 0.22 - 0.11, cl.x); if (cl.y > 0.02) d = mix(d, textureLod(tCE, p * 0.22, 2.5).a * 0.16 - 0.07, cl.y); return dot(vec3(a * 0.15 - 0.085, d, c * 0.30 - 0.16), w); }`)
          .replace('#include <beginnormal_vertex>', `vec2 gp = position.xz + uPatch.xy; vec2 guv = (gCoord(gp) + 0.5) / G_TEX; vec3 gs = texture2D(uGSplat, guv).rgb; gs /= max(0.001, gs.x + gs.y + gs.z); vec2 gc = texture2D(uGClim, guv).rg; float gf = 1.0 - smoothstep(uPatch.z * 0.72, uPatch.z * 0.94, length(position.xz));
            float ge = uPatch.w; vec3 g0 = groundHG(gp); float r0 = relief(gp, gs, gc) * gf; float gh = g0.x + r0; float gx = g0.y * ge + relief(gp + vec2(ge, 0.0), gs, gc) * gf - r0, gz = g0.z * ge + relief(gp + vec2(0.0, ge), gs, gc) * gf - r0;
            vec3 objectNormal = normalize(vec3(-gx, ge, -gz));`)
          .replace('vSp = splat; vCl = climate; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;', 'vSp = gs; vCl = gc; vGC = texture2D(uGCol, guv).rgb; transformed.y = gh; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vSp; varying vec2 vCl; varying vec3 vWP; uniform sampler2D tCA, tNA, tCB, tNB, tCC, tNC, tCD, tND, tCE, tNE; uniform vec4 uPatch;${dense ? ' varying vec3 vGC;' : ''}`)
        .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${BUMP}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          ${dense ? 'diffuseColor.rgb *= vGC; if (length(vWP.xz - uPatch.xy) > uPatch.z) discard;' : 'if (length(vWP.xz - uPatch.xy) < uPatch.z - 0.25) discard;'}
          vec3 tg = vec3(0.0); float tr = 0.92, tao = 1.0;
          { vec2 p = vWP.xz; vec2 dx = dFdx(p), dy = dFdy(p); vec2 ua = p * 0.27, ub = p * 0.31, uc = p * 0.17; vec3 w = vSp / max(0.001, vSp.x + vSp.y + vSp.z);
            // De la tierra, qué parte es nieve o arena
            vec4 b = texture2D(tCB, ub); float sn = smoothstep(0.35, 0.65, vCl.x + (b.a - 0.5) * 0.5), sa = smoothstep(0.35, 0.65, vCl.y + (b.a - 0.5) * 0.5) * (1.0 - sn); vec4 a = texture2D(tCA, ua);
            #if PBR_LEVEL > 0
              vec4 na = texture2D(tNA, ua), nb = texture2D(tNB, ub), nc = vec4(0.5, 0.5, 0.9, 1.0), c = vec4(0.5); if (w.z > 0.004){ c = textureGrad(tCC, uc, dx * 0.17, dy * 0.17); nc = textureGrad(tNC, uc, dx * 0.17, dy * 0.17); }
              if (sn > 0.01){ b = mix(b, textureGrad(tCD, p * 0.16, dx * 0.16, dy * 0.16), sn); nb = mix(nb, textureGrad(tND, p * 0.16, dx * 0.16, dy * 0.16), sn); } if (sa > 0.01){ b = mix(b, textureGrad(tCE, p * 0.22, dx * 0.22, dy * 0.22), sa); nb = mix(nb, textureGrad(tNE, p * 0.22, dx * 0.22, dy * 0.22), sa); }
            #else
              vec4 c = vec4(vec3(0.5), 0.5); if (w.z > 0.004) c = textureGrad(tCC, uc, dx * 0.17, dy * 0.17); if (sn > 0.01) b = mix(b, textureGrad(tCD, p * 0.16, dx * 0.16, dy * 0.16), sn); if (sa > 0.01) b = mix(b, textureGrad(tCE, p * 0.22, dx * 0.22, dy * 0.22), sa);
            #endif
            vec3 hw = vec3(a.a, b.a, c.a) * 0.55 + w * 1.15 - (1.0 - step(0.004, w)) * 9.0; float mx = max(hw.x, max(hw.y, hw.z)) - 0.16; w = max(hw - mx, 0.0); w /= w.x + w.y + w.z;
            // Variación grande para que no se note la repetición
            float mac = 0.5;
            #if PBR_LEVEL > 0
              mac = texture2D(tCA, p * 0.013).a;
            #endif
            float farK = smoothstep(35.0, 130.0, length(vViewPosition)); vec3 tcol = a.rgb * w.x + b.rgb * w.y + c.rgb * w.z; float mid = texture2D(tCC, p * 0.021).a; tcol = mix(tcol, vec3(0.40 + mid * 0.22), farK * 0.85);
            diffuseColor.rgb *= tcol * 2.0 * (0.83 + mac * 0.40);
            #if PBR_LEVEL == 0
              diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.33))), diffuseColor.rgb, 0.80) * 0.94; // sin corrección de color final el verde queda chillón
            #endif
            #if PBR_LEVEL > 0
              vec4 n = na * w.x + nb * w.y + nc * w.z; float fade = 1.0 / (1.0 + dot(vViewPosition, vViewPosition) * 0.0006); tg = vec3(n.x - 0.5, 0.0, n.y - 0.5) * 2.0 * 0.9 * fade; tr = n.z; tao = mix(1.0, n.w, fade);
            #endif
          }`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tr;')
        .replace('#include <normal_fragment_maps>', `
          #if PBR_LEVEL > 0
            normal = bumpN(normal, tg, vWP);
          #endif`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= tao; reflectedLight.directDiffuse *= mix(1.0, tao, 0.5);');
    });
  }

  // Viste el terreno que creó world.js: agrega el clima y cambia el material
  function dressTerrain(mesh) {
    const g = mesh.geometry, p = g.attributes.position, a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const c = climate(p.getX(i), p.getZ(i));
      a[i * 2] = c[0];
      a[i * 2 + 1] = c[1];
    }
    g.setAttribute('climate', new THREE.BufferAttribute(a, 2));
    // La malla entera queda solo para los clics; se dibuja por bloques, y los que no se ven se saltan
    const mat = terrain(), seg = V.Gfx.SEG, n = seg + 1, B = 34;
    mesh.material = new THREE.MeshBasicMaterial({ visible: false });
    for (let bz = 0; bz < seg; bz += B) {
      for (let bx = 0; bx < seg; bx += B) {
        const ix = [], box = new THREE.Box3(), v = new THREE.Vector3();
        for (let z = bz; z <= Math.min(seg, bz + B); z++) {
          for (let x = bx; x <= Math.min(seg, bx + B); x++) {
            const a = z * n + x;
            box.expandByPoint(v.fromBufferAttribute(p, a));
            if (z < Math.min(seg, bz + B) && x < Math.min(seg, bx + B)) ix.push(a, a + n, a + 1, a + n, a + n + 1, a + 1);
          }
        }
        const c = new THREE.BufferGeometry();
        for (const k in g.attributes) c.setAttribute(k, g.attributes[k]);
        c.setIndex(ix);
        c.boundingBox = box;
        c.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        const m = new THREE.Mesh(c, mat);
        m.name = 'terrain';
        m.receiveShadow = true;
        m.renderOrder = 2; // después de árboles y edificios: no se calcula el suelo que tapan
        m.raycast = () => {};
        mesh.add(m);
      }
    }
  }
  function denseGround(scene, terrainMesh) {
    const n = V.Gfx.SEG + 1, at = terrainMesh.geometry.attributes;
    const tex = (src, k) => {
      const d = new Uint8Array(n * n * 4);
      for (let i = 0; i < n * n; i++) for (let j = 0; j < k; j++) d[i * 4 + j] = Math.round(Math.min(1, Math.max(0, src[i * k + j])) * 255);
      const t = new THREE.DataTexture(d, n, n);
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.needsUpdate = true;
      return t;
    };
    patch.uGSplat.value = tex(at.splat.array, 3);
    patch.uGClim.value = tex(at.climate.array, 2);
    patch.uGCol.value = V.Gfx.groundMaps.color;
    const mat = terrain(true);
    let mesh = null, q = '';
    return (pos) => {
      if (q !== V.Gfx.quality) {
        q = V.Gfx.quality;
        if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh = null; }
        const c = DENSE[q];
        patch.uPatch.value.z = 0;
        if (c) {
          const g = new THREE.PlaneGeometry(c[0] * 2, c[0] * 2, c[1], c[1]).rotateX(-Math.PI / 2);
          mesh = new THREE.Mesh(g, mat);
          mesh.frustumCulled = false;
          mesh.receiveShadow = true;
          mesh.raycast = () => {};
          mesh.name = 'suelo denso';
          mesh.renderOrder = 1;
          scene.add(mesh);
          patch.uPatch.value.z = c[0] - 0.5;
          patch.uPatch.value.w = (c[0] * 2) / c[1];
        }
      }
      if (!mesh) return;
      const e = patch.uPatch.value.w, x = Math.round(pos.x / e) * e, z = Math.round(pos.z / e) * e; // a saltos de una celda: el relieve no se desliza
      mesh.position.set(x, 0, z);
      patch.uPatch.value.x = x;
      patch.uPatch.value.y = z;
    };
  }

  // Sombras suaves: nítidas donde el objeto toca el suelo y más difusas cuanto más lejos está lo que
  // las proyecta (busca primero qué tapa el sol y ajusta el borde según esa distancia). Cambia la
  // función de three para todos los materiales: hay que llamarla antes de crear la escena.
  function softShadows(sun) {
    const C = THREE.ShaderChunk, k = 'shadowmap_pars_fragment';
    sun.shadow.normalBias = 0.07; // las figuras redondeadas se daban sombra a sí mismas con grano
    if (C[k].includes('vogel')) return;
    const cam = sun.shadow.camera, span = (cam.far - cam.near).toFixed(1), wide = (cam.right - cam.left).toFixed(1);
    const fn = `
      vec2 vogel(float i, float n, float a){ float r = sqrt((i + 0.5) / n), t = i * 2.399963 + a; return vec2(cos(t), sin(t)) * r; }
      float softShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, vec4 shadowCoord ) {
        shadowCoord.xyz /= shadowCoord.w; float z = shadowCoord.z + shadowBias; if (any(lessThan(shadowCoord.xyz, vec3(0.0))) || any(greaterThan(shadowCoord.xyz, vec3(1.0)))) return 1.0;
        float a = mod(floor(gl_FragCoord.x), 2.0) * 1.2 + 0.4; float tx = 1.0 / shadowMapSize.x; vec2 uv = shadowCoord.xy;
        float sr = 0.55 / ${wide}, sum = 0.0, n = 0.0; 
      #if defined(PBR_LEVEL) && PBR_LEVEL < 2
        float f = 0.0; for (int i = 0; i < 5; i++) f += step(z, unpackRGBAToDepth(textureLod(shadowMap, uv + vogel(float(i), 5.0, a) * tx * 1.9, 0.0))); return f / 5.0; }
      #else
        if (vViewPosition.z > 26.0){ float f = 0.0; for (int i = 0; i < 4; i++) f += step(z, unpackRGBAToDepth(textureLod(shadowMap, uv + vogel(float(i), 4.0, a) * tx * 1.8, 0.0))); return f / 4.0; }
        for (int i = 0; i < 5; i++){ float d = unpackRGBAToDepth(textureLod(shadowMap, uv + vogel(float(i), 5.0, a) * sr, 0.0)); if (d < z - 0.0008){ sum += d; n += 1.0; } }
        if (n < 0.5) return 1.0; if (n > 4.5 && z - sum / n > 0.09) return 0.0; float gap = max(0.0, z - sum / n) * ${span}; float r = clamp(gap * 0.040, 0.0, 0.85) / ${wide} + tx * 2.1; float s = 0.0; float b = r * ${wide} / ${span} * 0.35;
        for (int i = 0; i < 9; i++) s += step(z - b, unpackRGBAToDepth(textureLod(shadowMap, uv + vogel(float(i), 9.0, a) * r, 0.0))); return s / 9.0; }
      #endif
      // Promedia con el píxel vecino (solo en x: D3D da una sola derivada por cada 2x2): quita el grano sin leer más el mapa de sombras
      float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
        float s = softShadow(shadowMap, shadowMapSize, shadowBias, shadowCoord); s += dFdx(s) * (0.5 - mod(floor(gl_FragCoord.x), 2.0)); return clamp(s, 0.0, 1.0); }`;
    C[k] = C[k].replace('float getShadow(', `${fn}\n\tfloat getShadowThree(`);
  }

  // Pasto: recibe la sombra de los árboles, deja pasar la luz a contraluz y varía por matas
  function grass(m) {
    Object.assign(m.uniforms, shared);
    m.vertexShader = m.vertexShader.replace('varying float vTip;', 'varying float vTip; varying vec3 vGW; varying float vHue;').replace('vTip = tip;', 'vTip = tip; vGW = wp; vHue = fract(offset.x * 17.3) * 0.6 + 0.4 * (0.5 + 0.5 * sin(wxz.x * 0.45 + wxz.y * 0.3) );');
    m.fragmentShader = `
      uniform vec3 light, sunColor, uSunDir; uniform sampler2D tShadow; uniform mat4 uSM; uniform float uShade, uNight; varying vec3 vCol, vGW; varying float vTip, vHue, vLado;
      #include <fog_pars_fragment>
      float unpk(vec4 v){ return dot(v, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0) * (255.0 / 256.0)); }
      void main(){ float sh = 1.0; if (uShade > 0.5){ vec4 c = uSM * vec4(vGW, 1.0); if (all(greaterThan(c.xyz, vec3(0.0))) && all(lessThan(c.xyz, vec3(1.0)))){ vec2 e = 1.4 / vec2(textureSize(tShadow, 0)); float z = c.z - 0.0016; sh = 0.25 * (step(z, unpk(texture2D(tShadow, c.xy + e * vec2(1, 0.3)))) + step(z, unpk(texture2D(tShadow, c.xy + e * vec2(-0.3, 1)))) + step(z, unpk(texture2D(tShadow, c.xy + e * vec2(-1, -0.3)))) + step(z, unpk(texture2D(tShadow, c.xy + e * vec2(0.3, -1))))); } }
        vec3 b = vCol * mix(vec3(0.86, 0.95, 0.72), vec3(1.16, 1.06, 0.78), vHue); vec3 v = normalize(cameraPosition - vGW); float back = pow(max(dot(-v, uSunDir), 0.0), 2.5);
        vec3 c = b * light * mix(0.50, 1.18, vTip) * mix(0.86, 1.40, sh); c += b * sunColor * vec3(1.1, 1.2, 0.5) * vTip * sh * (back * 1.1 + 0.10); c += sunColor * 0.05 * pow(vTip, 4.0) * sh;
        float e = abs(vLado); c *= mix(1.26, 0.88, smoothstep(0.0, 0.40, e)) * (0.94 + 0.12 * step(0.5, fract(e * 2.5))); // nervio y vetas de la brizna
        gl_FragColor = vec4(c, 1.0);
        #include <fog_fragment>
      }`;
    m.needsUpdate = true;
  }

  // ---------- Personajes, monstruos y objetos ----------
  // Los modelos traen un color plano por parte. Según ese color se decide de qué está hecha y cada
  // una tiene su relieve, su brillo y su forma de recibir la luz. El relieve va pegado a la pose
  // original del modelo, así no resbala al animarse.
  // K: r piel · g tela · b cuero o escamas · a pelo;  E: r ojo o vidrio · g metal
  const KINDS = { piel: [1, 0, 0, 0, 0, 0], tela: [0, 1, 0, 0, 0, 0], cuero: [0, 0, 1, 0, 0, 0], pelo: [0, 0, 0, 1, 0, 0], ojo: [0, 0, 0, 0, 1, 0], metal: [0, 0, 0, 0, 0, 1], escama: [0.1, 0.16, 0.74, 0, 0.05, 0],
    // Solo figuras esculpidas (el relieve ya viene en la malla)
    piedra: [0, 0, 0, 0, 0, 0], madera: [0, 0, 0, 0, 0, 0], lana: [0, 0, 0, 0, 0, 0], hueso: [0.2, 0, 0, 0, 0, 0], cuerno: [0.1, 0, 0.1, 0, 0, 0], gelpiel: [0.6, 0, 0, 0, 0.12, 0], nieve: [0, 0.05, 0, 0, 0, 0], arena: [0, 0.08, 0, 0, 0, 0], brillante: [0.2, 0, 0, 0, 0.2, 0], cristal: [0, 0, 0, 0, 0.4, 0], luz: [0, 0, 0, 0, 0, 0] };
  // Aspereza mínima de los tipos lisos, y dispersión interna: color de la luz que atraviesa y cuánta
  const ROUGH = { piedra: 0.86, madera: 0.74, lana: 0.94, hueso: 0.42, cuerno: 0.40, gelpiel: 0.30, nieve: 0.62, arena: 0.85, brillante: 0.34, cristal: 0.12, luz: 0.6 };
  const INNER = { piel: [1.0, 0.42, 0.30, 0.55], gelpiel: [1.0, 0.72, 0.52, 0.65], hueso: [1.0, 0.86, 0.62, 0.40], cuerno: [1.0, 0.78, 0.50, 0.35], nieve: [0.62, 0.84, 1.0, 0.60], cristal: [1.0, 0.92, 1.0, 1.1], brillante: [1.0, 0.85, 0.55, 0.9], gel: [1.0, 0.95, 0.8, 0.6], lana: [1.0, 0.94, 0.84, 0.45], tela: [1.0, 0.92, 0.80, 0.22], pelo: [1.0, 0.90, 0.72, 0.28], ala: [1.0, 1.0, 1.0, 1.2] };
  // Luz que entra por un lado y sale por el otro: se ve al mirar a contraluz y suaviza el borde de la sombra
  const SSS = (k) => {
    const s = INNER[k];
    return s ? `{ vec3 sv = normalize(vViewPosition), sl = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float sn = dot(normal, sl); float sb = pow(clamp(dot(sv, -normalize(sl + normal * 0.40)), 0.0, 1.0), 2.5); float sw = smoothstep(-0.65, 0.15, sn) * (1.0 - smoothstep(0.10, 0.70, sn)); float st = pow(1.0 - clamp(dot(normal, sv), 0.0, 1.0), 2.0);
      reflectedLight.directDiffuse += ${s[3].toFixed(2)} * uSunCol * sqrt(max(diffuseColor.rgb, 0.0)) * vec3(${s.slice(0, 3).map((v) => v.toFixed(2)).join()}) * (sw * 0.10 + sb * (0.12 + 0.30 * st)); }` : '';
  };
  const key = (r, g, b) => `${Math.round(r * 50)},${Math.round(g * 50)},${Math.round(b * 50)}`;
  const table = (o) => new Map(Object.entries(o).flatMap(([k, l]) => l.map((c) => [key(...c), k])));
  // Colores que la regla general no acierta (cabellos, barbas, escamas y vidrios de cada raza)
  const RACE = {
    elfo: table({ pelo: [[0.36, 0.58, 0.2], [0.25, 0.46, 0.14]], tela: [[0.78, 0.65, 0.44]] }),
    gnomo: table({ pelo: [[0.64, 0.37, 0.17]], ojo: [[0.58, 0.8, 0.84]] }),
    lagarto: table({ escama: [[0.4, 0.56, 0.27], [0.8, 0.74, 0.47], [0.8, 0.72, 0.48], [0.16, 0.2, 0.12]] }),
  };
  function classify(r, g, b, race, cloth = 'tela') {
    const t = race && RACE[race] && RACE[race].get(key(r, g, b));
    if (t) return t;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    if (mx < 0.17) return 'ojo';
    if (r > 0.8 && b > 0.40 && r > g && g > b && sat < 0.55) return 'piel';
    if (r > 0.66 && g > r * 0.6 && b < r * 0.48 && g < r * 0.86) return 'metal'; // oro
    if (sat < 0.24 && mx > 0.26 && mx < 0.62) return 'metal'; // acero
    if (r > g && g > b && mx < 0.64 && r - b > 0.12) return 'cuero';
    return cloth;
  }
  function kinds(geo, race, cloth) {
    if (geo.attributes.kA) return;
    const c = geo.attributes.color, n = c.count, a = new Uint8Array(n * 4), e = new Uint8Array(n * 2), memo = new Map();
    for (let i = 0; i < n; i++) {
      const r = c.getX(i), g = c.getY(i), b = c.getZ(i), q = key(r, g, b);
      let k = memo.get(q);
      if (!k) memo.set(q, (k = KINDS[classify(r, g, b, race, cloth)]));
      for (let j = 0; j < 4; j++) a[i * 4 + j] = k[j] * 255;
      e[i * 2] = k[4] * 255;
      e[i * 2 + 1] = k[5] * 255;
    }
    geo.setAttribute('kA', new THREE.BufferAttribute(a, 4, true));
    geo.setAttribute('kE', new THREE.BufferAttribute(e, 2, true));
  }

  const FAB_GLSL = `
    uniform sampler2D tF, tP;
    // Una sola lectura, en el plano que más mira a la superficie
    float pinta(vec3 q, vec3 w, vec4 k){ vec3 px = dFdx(q), py = dFdy(q); return dot(w.x > w.y && w.x > w.z ? textureGrad(tP, q.zy, px.zy, py.zy) : w.y > w.z ? textureGrad(tP, q.xz, px.xz, py.xz) : textureGrad(tP, q.xy, px.xy, py.xy), k); }
    float fh(vec2 uv, vec4 k){ return dot(texture2D(tF, uv), k); }
    // Pendiente del relieve de la tela en cada eje; h = altura
    vec3 fgrad(vec3 p, vec3 w, vec4 k, float s, out float h){ vec3 g = vec3(0.0); h = 0.0; vec2 e = vec2(1.0 / 512.0, 0.0); vec3 q = p * s; vec2 u; float c, a, b;
      #if PBR_LEVEL > 1
        u = q.zy; c = fh(u, k); a = fh(u + e, k) - c; b = fh(u + e.yx, k) - c; g += vec3(0.0, b, a) * w.x; h += c * w.x;
        u = q.xz; c = fh(u, k); a = fh(u + e, k) - c; b = fh(u + e.yx, k) - c; g += vec3(a, 0.0, b) * w.y; h += c * w.y;
        u = q.xy; c = fh(u, k); a = fh(u + e, k) - c; b = fh(u + e.yx, k) - c; g += vec3(a, b, 0.0) * w.z; h += c * w.z;
      #elif PBR_LEVEL > 0
        vec3 px = dFdx(q), py = dFdy(q); bool X = w.x > w.y && w.x > w.z, Y = !X && w.y > w.z; u = X ? q.zy : Y ? q.xz : q.xy; vec2 ux = X ? px.zy : Y ? px.xz : px.xy, uy = X ? py.zy : Y ? py.xz : py.xy;
        c = dot(textureGrad(tF, u, ux, uy), k); a = dot(textureGrad(tF, u + e, ux, uy), k) - c; b = dot(textureGrad(tF, u + e.yx, ux, uy), k) - c; g = X ? vec3(0.0, b, a) : Y ? vec3(a, 0.0, b) : vec3(a, b, 0.0); h = c;
      #else
        h = 0.5;
      #endif
      return g * 512.0; }`;
  // Parte del shader que comparten personajes, monstruos y armas. Espera K, eye, metal y vBP, bw
  const FAB_COLOR = (scale) => `
    float fhgt; vec3 fg = fgrad(vBP, bw, K, ${scale.toFixed(2)}, fhgt); vec3 fp = fwidth(vBP); float fade = clamp(1.35 - max(fp.x, max(fp.y, fp.z)) * ${(scale * 42).toFixed(1)}, 0.0, 1.0); fhgt = mix(0.5, fhgt, min(1.0, dot(K, vec4(1.0))));
    float bmp = dot(K, vec4(0.0003, 0.0020, 0.0014, 0.0035)) * fade; float cav = mix(1.0, 0.62 + fhgt * 0.62, dot(K, vec4(0.25, 0.75, 0.9, 1.0)) * fade); diffuseColor.rgb *= cav;`;
  // Lo mismo para lo que no lleva tela: piedra, madera, lana y escamas (lámina 2)
  const PAINT2 = { piedra: [1, 0, 0, 0, 0.75, 1], madera: [0, 1, 0, 0, 0.85, 1], lana: [0, 0, 1, 0, 1.1, 1], escama: [0, 0, 0, 1, 1.0, 0.9], hueso: [1, 0, 0, 0, 1.2, 0.45], cuerno: [0, 1, 0, 0, 1.4, 0.7], arena: [1, 0, 0, 0, 0.9, 0.5], gelpiel: [1, 0, 0, 0, 0.8, 0.35] };
  const FAB_ROUGH = 'float roughnessFactor = dot(K, vec4(0.52, 0.92, 0.50, 0.46)) + eye * 0.10 + metal * 0.34 + (0.5 - fhgt) * dot(K, vec4(0.1, 0.0, 0.35, 0.25)); roughnessFactor = clamp(roughnessFactor, 0.08, 1.0);';
  const FAB_LIGHT = `{ vec3 vd = normalize(vViewPosition); vec3 sd = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float nv = 1.0 - max(dot(normal, vd), 0.0); float nl = dot(normal, sd);
    // Piel: la luz se cuela por dentro y enrojece la sombra · Tela: pelusa · Pelo: contraluz
    reflectedLight.directDiffuse += K.r * uSunCol * diffuseColor.rgb * vec3(0.85, 0.32, 0.20) * smoothstep(-0.45, 0.15, nl) * (1.0 - smoothstep(0.15, 0.6, nl)) * 0.13;
    // Orejas, dedos y telas finas a contraluz
    float sb = pow(clamp(dot(vd, -normalize(sd + normal * 0.40)), 0.0, 1.0), 2.5); reflectedLight.directDiffuse += (K.r * vec3(1.0, 0.36, 0.22) * 0.30 + K.g * vec3(1.0, 0.92, 0.80) * 0.07) * sqrt(max(diffuseColor.rgb, 0.0)) * uSunCol * sb * (0.35 + 0.65 * nv);
    reflectedLight.directDiffuse += (K.g * 0.30 + K.a * 0.26) * diffuseColor.rgb * uSunCol * pow(nv, 3.0) * (0.45 + 0.55 * max(dot(-vd, sd), 0.0)); }`;
  // Barniz transparente: ojos húmedos, cuero encerado, escamas y metal pulido
  const FAB_COAT = '#include <lights_physical_fragment>\nmaterial.clearcoat = clamp(eye + metal * 0.6 + K.b * 0.55 + K.a * 0.16, 0.0, 1.0); material.clearcoatRoughness = mix(0.34, 0.05, eye);';

  // Reflejo del cielo: solo lo llevan personajes, armas y setas
  let env = null;
  let shinies = [];
  function setEnv(t) {
    env = t;
    shinies = shinies.filter((r) => {
      const m = r.deref();
      if (m) m.envMap = t;
      return m;
    });
  }
  function shiny(m, reflect = true) {
    if (!reflect) return m;
    m.envMap = env;
    shinies.push(new WeakRef(m));
    return m;
  }

  // Cuerpo o armadura con color por vértice (o textura, el Oso). size: altura del modelo en su pose
  function hero(src, size = 1.49, reflect = true) {
    const tex = !!src.map, soft = !src.flatShading;
    const m = shiny(new THREE.MeshPhysicalMaterial({ vertexColors: !tex, map: src.map || null, flatShading: !soft, color: src.color, roughness: 1, metalness: 0, envMapIntensity: 0.55, clearcoat: 0.01, clearcoatRoughness: 0.16 }), reflect);
    m.userData = { ...src.userData };
    return craft(m, `heroe${tex}${size.toFixed(2)}`, (sh) => {
      Object.assign(sh.uniforms, shared, { tF: fabric, tP: paint[0] });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vBP; varying vec3 vBN; varying vec4 vKA; varying vec2 vKE; ${tex ? '' : 'attribute vec4 kA; attribute vec2 kE;'}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvBP = position; vBN = normal; ${tex ? 'vKA = vec4(0.0); vKE = vec2(0.0);' : 'vKA = kA; vKE = kE;'}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vBP; varying vec3 vBN; varying vec4 vKA; varying vec2 vKE; uniform vec3 uSunDir, uSunCol;\n${FAB_GLSL}`)
        .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${BUMP}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec4 K = vKA; float eye = vKE.x, metal = vKE.y;
          ${tex ? '{ vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); float brown = step(c.b, c.g) * step(c.g, c.r) * smoothstep(0.10, 0.22, (mx - mn) / max(mx, 0.01)); eye = smoothstep(0.12, 0.07, mx); K = vec4(0.0, 1.0 - brown, 0.0, brown) * (1.0 - eye); }' : ''}
          vec3 bw = pow(abs(normalize(vBN)), vec3(4.0)); bw /= bw.x + bw.y + bw.z;
          ${FAB_COLOR(2.6 * 1.49 / size)}
          diffuseColor.rgb *= mix(1.0, 0.62 + 0.76 * pinta(vBP * ${(1.25 * 1.49 / size).toFixed(3)}, bw, K), dot(K, vec4(0.40, 0.75, 1.0, 1.0)));
          float hy = vBP.y / ${size.toFixed(3)};
          // Polvo del camino en las botas
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.41, 0.28), K.b * smoothstep(0.075, 0.0, hy - fhgt * 0.03) * 0.5); diffuseColor.rgb *= mix(1.0, mix(0.80, 1.16, smoothstep(0.66, 0.97, hy + (fhgt - 0.5) * 0.13)), K.a * ${tex ? '0.0' : '1.0'});`)
        .replace('#include <roughnessmap_fragment>', FAB_ROUGH)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal * 0.72;')
        .replace('#include <normal_fragment_maps>', `
          #if PBR_LEVEL > 0
            normal = bumpN(normal, fg * ${(2.6 * 1.49 / size).toFixed(3)} * bmp, vBP);
          #endif`)
        .replace('#include <lights_physical_fragment>', FAB_COAT)
        .replace('#include <aomap_fragment>', FAB_LIGHT);
    });
  }

  // Piezas de un solo color (monstruos, NPC, mascotas y armas): lo mismo, con el tipo según el color
  function part(color, extra = {}, kind = null) {
    const c = new THREE.Color(color), k = kind || (extra.emissive && extra.emissive !== 0 ? 'ojo' : classify(c.r, c.g, c.b, null)), K = KINDS[k] || KINDS.cuero;
    const o = { color, roughness: 0.82, metalness: 0.05, flatShading: true, ...extra };
    // Gelatina: lisa y con barniz
    if (kind === 'gel' || kind === 'ala') {
      const g = shiny(new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9 }));
      return craft(g, kind, (sh) => {
        Object.assign(sh.uniforms, shared);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSunDir, uSunCol;')
          // Más opaca en los bordes: se nota el espesor
          .replace('#include <aomap_fragment>', `${SSS(kind)}\ndiffuseColor.a = mix(diffuseColor.a, 1.0, pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0) * 0.75);`);
      });
    }
    const m = new THREE.MeshStandardMaterial(o);
    m.userData.kind = k;
    const p2 = PAINT2[k], hard = p2 && !K.slice(0, 4).some((v) => v > 0.3), KP = p2 ? `vec4(${p2.slice(0, 4).map((v) => v.toFixed(1)).join()})` : 'K';
    // Las piezas sin tela sacan también el relieve de su lámina
    const relief = hard ? `float fhgt; vec3 fg = fgrad(vBP, bw, ${KP}, ${p2[4].toFixed(2)}, fhgt); vec3 fp = fwidth(vBP); float bmp = ${(0.004 * p2[5]).toFixed(4)} * clamp(1.35 - max(fp.x, max(fp.y, fp.z)) * ${(p2[4] * 30).toFixed(1)}, 0.0, 1.0);` : FAB_COLOR(1.5);
    const amount = p2 ? p2[5].toFixed(2) : 'dot(K, vec4(0.45, 0.85, 1.0, 1.0))';
    return craft(m, `pieza${k}`, (sh) => {
      Object.assign(sh.uniforms, shared, { tF: hard ? paint[1] : fabric, tP: paint[p2 ? 1 : 0] });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP; varying vec3 vBN;\n#ifdef TELA\nattribute vec3 rest;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = position; vBN = normal;\n#ifdef TELA\nvBP = rest; vBN = vec3(0.0, 0.0, 1.0);\n#endif');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vBP; varying vec3 vBN; uniform vec3 uSunDir, uSunCol;\n${FAB_GLSL}`)
        .replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${BUMP}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nconst vec4 K = vec4(${K.slice(0, 4).map((v) => v.toFixed(2)).join()}); const float eye = ${K[4].toFixed(2)}, metal = ${K[5].toFixed(2)}; vec3 bw = pow(abs(normalize(vBN)), vec3(4.0)); bw /= bw.x + bw.y + bw.z;\n${relief}\ndiffuseColor.rgb *= mix(1.0, 0.55 + 0.90 * pinta(vBP * ${(p2 ? p2[4] : 0.9).toFixed(2)}, bw, ${KP}), clamp(${amount}, 0.0, 1.0));`)
        .replace('#include <roughnessmap_fragment>', ROUGH[k] ? `${FAB_ROUGH}\nroughnessFactor = max(roughnessFactor, ${ROUGH[k].toFixed(2)});` : FAB_ROUGH)
        .replace('#include <emissivemap_fragment>', k === 'luz' ? 'totalEmissiveRadiance *= vColor.rgb;' : '#include <emissivemap_fragment>')
        .replace('#include <normal_fragment_maps>', `
          #if PBR_LEVEL > 0
            normal = bumpN(normal, fg * ${(hard ? p2[4] : 1.5).toFixed(2)} * bmp * 1.6, vBP);
          #endif`)
        .replace('#include <aomap_fragment>', FAB_LIGHT + (k === 'piel' || k === 'tela' ? '' : SSS(k)));
    });
  }

  // Cambia los materiales de un personaje ya armado por V.Actors. reflect: false en otros lienzos
  // (vista previa), que no pueden leer el reflejo del cielo de la escena principal.
  const bodies = new Map(); // un material por cuerpo original, compartido entre todos los que lo usan
  function dress(model, reflect = true) {
    if (!fabric.value || !model) return;
    const race = (model.raceKey || '').split('_')[0];
    const swap = (from, to) => {
      for (const k of ['armorRainbow', 'rainbowMats']) if (model[k]) model[k] = model[k].map((x) => (x === from ? to : x));
      if (model.bladeMat === from) model.bladeMat = to;
    };
    const parts = new Set(model.armorParts || []);
    if (model.scene) model.scene.traverse((o) => {
      const s = o.material;
      if (!o.isSkinnedMesh || Array.isArray(s) || !s.isMeshStandardMaterial || s.userData.pbr || s.transparent) return;
      const g = o.geometry, armor = parts.has(o);
      if (!g.attributes.color && !s.map) return;
      if (!s.vertexColors && !s.map) return; // armadura pintada de un color: queda como está
      if (!g.boundingBox) g.computeBoundingBox();
      if (g.attributes.color) kinds(g, armor ? null : race, armor ? { elfo: 'cuero', lagarto: 'escama' }[race] || 'tela' : 'tela');
      let body = null;
      if (!armor) model.pbrH = body = Math.max(model.pbrH || 0, g.boundingBox.max.y - Math.min(0, g.boundingBox.min.y));
      const h = body || model.pbrH || 1.49, id = `${s.uuid}${reflect}`;
      let m = armor ? null : bodies.get(id);
      if (!m) {
        m = hero(s, h, reflect);
        if (!armor) bodies.set(id, m);
      }
      swap(s, m);
      o.material = m;
    });
    // Arma lacada
    const done = new Map();
    for (const g of model.weaponParts || []) g.traverse((o) => {
      const s = o.material;
      if (!o.isMesh || !s.isMeshStandardMaterial || s.isMeshPhysicalMaterial) return;
      if (o.userData.figura && o.userData.figura !== 'hoja') return; // arma esculpida: solo la hoja va lacada
      let m = done.get(s);
      if (!m) {
        m = shiny(new THREE.MeshPhysicalMaterial({ color: s.color, emissive: s.emissive, emissiveIntensity: s.emissiveIntensity, metalness: s.metalness, roughness: 0.5, flatShading: s.flatShading, vertexColors: s.vertexColors, side: s.side, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.9 }), reflect);
        done.set(s, m);
        swap(s, m);
      }
      o.material = m;
    });
  }

  V.Pbr = { build, craft, setLevel, surface, deco, part, terrain, dressTerrain, denseGround, climate, grass, hero, dress, setEnv, shiny, softShadows, shared, paint, REVEAL, WORLD_VS, TRI, get sets() { return sets; }, get level() { return level; } };
})();
