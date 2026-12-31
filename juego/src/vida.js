// Vida de criaturas y aldeanos esculpidos: parpadean, miran, pisan donde corresponde (cinemática
// inversa), toman impulso antes de atacar, acusan los golpes, caen cada uno a su manera y se entretienen
// cuando nadie los molesta. Solo lo usan las figuras que tienen párpados (hueso «parpL»).
// Hay tres cuerpos: «cuatro» (cuatro patas), «bicho» (de pie) y «blando» (saltarines y voladores).
// Los oficios de los aldeanos están en oficios.js.
(function () {
  const THREE = window.THREE;
  const G = V.G;
  const { sin, cos, abs, max, min, PI, hypot, atan2, acos, sqrt, round } = Math;
  const lerp = (a, b, k) => a + (b - a) * k;
  const cl = (x, a = 0, b = 1) => min(b, max(a, x));
  const ss = (a, b, x) => { const k = cl((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const pick = (l) => l[(Math.random() * l.length) | 0];
  const wrap = (a) => atan2(sin(a), cos(a));

  // ---------- Conductas en reposo ----------
  // Cada una mueve canales del cuerpo según los segundos que lleva (u) y su duración (T):
  // hx hy hz: giro de la cabeza · hd hf: la baja o adelanta · pit rol: inclina el cuerpo · dro: lo baja
  // jaw: boca · lid: párpados · ear: orejas atrás · rasca: pata trasera al cuello · tw: meneo de cola
  const REPOSO = {
    pasta: { T: [4, 8], f(o, u) { const m = sin(u * 0.55); o.hd = 0.34; o.hx = 0.68; o.hf = 0.10; o.pit = 0.20; o.hy = sin(u * 0.8) * 0.28; o.jaw = abs(sin(u * 5.5)) * 0.30 * (m > -0.5); o.hx += max(0, sin(u * 2.75)) * 0.10; o.lid = 0.30; } },
    rumia: { T: [3, 5], f(o, u) { o.jaw = (0.5 + 0.5 * sin(u * 6)) * 0.24; o.hz = sin(u * 6) * 0.05; o.lid = 0.45; o.hy = sin(u * 0.5) * 0.3; } },
    mira: { T: [2, 4], f(o, u) { o.hy = sin(u * 1.1) * 0.75; o.hx = -0.12; o.ear = -0.5; } },
    sacude: { T: [1.0, 1.1], f(o, u, T) { const e = sin(PI * cl(u / T)); o.rol = sin(u * 36) * 0.10 * e; o.hz = sin(u * 36 + 1.2) * 0.36 * e; o.lid = 1; o.dro = 0.03; o.ya = 1; } },
    olfatea: { T: [3, 5], f(o, u) { o.hd = 0.40; o.hx = 0.62 + sin(u * 17) * 0.03; o.hf = 0.08; o.pit = 0.13; o.hy = sin(u * 1.5) * 0.55; o.tw = 0.5; } },
    sienta: { T: [4, 7], f(o, u) { o.pit = -0.50; o.dro = 0.13; o.hx = 0.42; o.hy = sin(u * 0.7) * 0.4; o.jaw = 0.22 + sin(u * 9) * 0.05; o.tw = 1; } },
    aulla: { T: [3.6, 4.2], f(o, u, T) { const e = ss(0.5, 1.2, u) * ss(T, T - 0.6, u); o.pit = -0.50; o.dro = 0.13; o.hx = lerp(0.42, -0.62, e); o.jaw = 0.42 * e; o.lid = 0.85 * e; o.ear = 0.8 * e; o.hz = sin(u * 5) * 0.03 * e; } },
    rasca: { T: [2.2, 3], f(o, u) { o.pit = -0.46; o.dro = 0.13; o.hx = 0.45; o.hz = 0.42; o.hy = 0.25; o.rasca = 1; o.lid = 0.7; o.rol = 0.05; } },
    sol: { T: [5, 8], f(o, u) { o.dro = 0.12; o.hd = 0.14; o.hx = 0.10; o.lid = 0.85; o.hy = sin(u * 0.4) * 0.15; } },
    bosteza: { T: [2.6, 3], f(o, u, T) { const e = sin(PI * cl(u / T)); o.hx = -0.42 * e; o.jaw = 0.85 * e; o.lid = 0.95 * e; o.ear = 0.7 * e; } },
    ruge: { T: [2.4, 2.8], f(o, u, T) { const e = ss(0.4, 0.8, u) * ss(T, T - 0.5, u); o.pit = -0.10 * e; o.hx = lerp(0.15, -0.35, e); o.jaw = 0.75 * e; o.hz = sin(u * 26) * 0.05 * e; o.ear = 0.8; o.ala = e; o.lid = 0.3 * e; } },
    aletea: { T: [2.2, 3], f(o, u, T) { const e = sin(PI * cl(u / T)); o.ala = e; o.pit = -0.16 * e; o.hx = -0.15 * e; o.man = 0.25 * e; } },
    duerme: { T: [9, 13], f(o, u, T) { const e = ss(0, 1.6, u) * ss(T, T - 0.8, u); o.dro = 0.17 * e; o.hd = 0.50 * e; o.hf = 0.06 * e; o.hx = 0.18 * e + sin(u * 1.3) * 0.03; o.lid = 1; o.jaw = max(0, sin(u * 1.3)) * 0.12; } },
    estira: { T: [2.8, 3.2], f(o, u, T) { const e = sin(PI * cl(u / T)); o.pit = 0.26 * e; o.dro = 0.07 * e; o.hx = -0.55 * e; o.jaw = 0.55 * e; o.lid = 0.9 * e; o.tw = 0.6; } },
    juega: { T: [2, 3], f(o, u) { o.pit = 0.30; o.dro = 0.05; o.hx = -0.35; o.hz = sin(u * 5) * 0.2; o.jaw = 0.25 + sin(u * 10) * 0.06; o.tw = 1.6; } },
    acicala: { T: [3, 4.5], f(o, u) { o.hy = 1.25; o.hx = 0.45 + sin(u * 13) * 0.09; o.hz = -0.25; o.lid = 0.6; o.ala = 0.10; } },
    acecha: { T: [6, 9], f(o, u) { o.dro = 0.10; o.hd = 0.10; o.hx = 0.08; o.lid = 0.35; o.hy = round(sin(u * 0.7) * 1.4) * 0.45; } },
    enigma: { T: [4, 6], f(o, u) { o.hz = sin(u * 0.8) * 0.24; o.hx = -0.10; o.lid = 0.35; o.jaw = abs(sin(u * 7)) * 0.4 * (sin(u * 1.7) > 0); } },
    pecho: { T: [2.4, 3], f(o, u, T) { const e = ss(0, 0.5, u) * ss(T, T - 0.5, u); o.pit = -0.52 * e; o.dro = 0.06 * e; o.man = e; o.alt = e; o.jaw = 0.6 * e; o.hx = 0.1; } },
  };
  const COSTUMBRES = {
    oveja: { l: ['pasta', 'pasta', 'rumia', 'mira', 'pasta', 'sacude'], ataque: 'topa', cae: 'lado' },
    lobo_madera: { l: ['olfatea', 'sienta', 'mira', 'olfatea', 'aulla', 'rasca', 'sacude'], ataque: 'muerde', cae: 'echado', fiero: 0.26 },
    lagarto_fuego: { l: ['sol', 'mira', 'olfatea', 'sol', 'bosteza'], ataque: 'muerde', cae: 'lado', hd: 0.45, fiero: 0.2 },
    salamandra: { l: ['mira', 'sol', 'sacude', 'mira', 'bosteza'], ataque: 'topa', cae: 'lado', hd: 0.35 },
    dragoncito: { l: ['mira', 'aletea', 'estira', 'olfatea', 'juega'], ataque: 'muerde', cae: 'echado', hd: 0.8 },
    grifo: { l: ['acicala', 'mira', 'aletea', 'sienta', 'sacude'], ataque: 'zarpa', cae: 'echado', hd: 0.5, fiero: 0.25 },
    yeti: { l: ['pecho', 'mira', 'rasca', 'bosteza', 'olfatea'], ataque: 'zarpa', cae: 'lado', hd: 0.35, fiero: 0.2 },
    gargola: { l: ['acecha', 'acecha', 'aletea', 'mira'], ataque: 'zarpa', cae: 'echado', hd: 0.5, fiero: 0.3 },
    ignis: { l: ['duerme', 'duerme', 'bosteza', 'ruge', 'mira'], ataque: 'muerde', cae: 'echado', fiero: 0.2 },
    hidra: { l: ['mira', 'ruge', 'olfatea', 'bosteza'], ataque: 'muerde', cae: 'echado', hd: 0.8, fiero: 0.25 },
    esfinge: { l: ['enigma', 'mira', 'enigma', 'aletea', 'sienta'], ataque: 'zarpa', cae: 'echado', hd: 0.3 },
    perro_pet: { l: ['juega', 'sienta', 'olfatea', 'rasca', 'sacude', 'mira'], ataque: 'muerde', cae: 'echado' },
    dragon_pet: { l: ['mira', 'bosteza', 'acicala'], ataque: 'muerde', cae: 'echado', hd: 0.5 },
    montura: { l: ['mira', 'sacude', 'mira', 'bosteza'], ataque: 'muerde', cae: 'echado', hd: 0.5 },
  };
  const CANALES = ['hx', 'hy', 'hz', 'hd', 'hf', 'pit', 'rol', 'dro', 'jaw', 'lid', 'ear', 'rasca', 'tw', 'ala', 'man', 'alt'];

  const foco = () => V.Vida.foco || (G.player && !G.player.dead && !G.player.hidden ? G.player.pos : null);

  function estado(m, t) {
    let e = m.vida;
    if (!e) {
      e = m.vida = { t, c: Object.fromEntries(CANALES.map((k) => [k, 0])), ph: Math.random(), bl: t + Math.random() * 4, ly: 0, lp: 0, lw: 0, prox: t + 1 + Math.random() * 3, hit: -9, hs: 1, sw: -9, wind: 0, pk: 0, q: [0, 0, 0, 0], sl: 0, sr: 0, hx0: 1e9, hz0: 0, hw0: 0 };
    }
    e.dt = cl(t - e.t, 0, 0.1);
    e.t = t;
    return e;
  }

  // Cuánto está cerrado el ojo por el parpadeo en este instante
  function parpadeo(e, t) {
    const u = t - e.bl;
    if (u > 0.2) e.bl = t + (Math.random() < 0.18 ? 0.12 : 1.6 + Math.random() * 3.6);
    return u > 0 && u < 0.2 ? sin((PI * u) / 0.2) ** 0.6 : 0;
  }
  function ojos(B, k) {
    const s = 0.13 + 0.90 * cl(k);
    B.parpL.scale.y = s;
    B.parpR.scale.y = s;
  }
  // Boca de los que no tienen quijada: un hueco que se abre
  function abre(B, k) {
    if (B.labio) B.labio.scale.set(1 - 0.15 * k, 0.14 + 0.96 * k, 1);
    if (B.boca) B.boca.rotation.x = 0.6 * k;
  }
  // Impulso antes del siguiente golpe (0–1), fuerza de la embestida y sacudida al recibir daño
  function lucha(m, e, t, atk, quieto) {
    if (atk > e.pk + 0.3) e.sw = t;
    e.pk = atk;
    const dt = e.dt, w0 = t - e.sw, carga = m.alerta && quieto && !(atk > 0) ? (w0 < 3 ? ss(0.75, 1.45, w0) : 0.55) : 0;
    e.wind += (carga - e.wind) * (1 - Math.exp(-dt * (carga > e.wind ? 9 : 26)));
    const q = 1 - atk, pega = atk > 0 ? (q < 0.22 ? sin((PI / 2) * (q / 0.22)) : cos((PI / 2) * ((q - 0.22) / 0.78)) ** 1.5) : 0;
    const hu = t - e.hit, h = hu < 0 || hu > 0.9 ? 0 : hu < 0.05 ? hu / 0.05 : Math.exp(-(hu - 0.05) * 7);
    return { pega, h, hu, q };
  }
  // Elige y mantiene lo que hace en reposo; si te acercas, te mira un rato y luego sigue en lo suyo
  function elige(e, t, l, tabla, calma, ve) {
    if (ve && !e.vio) { e.vio = true; e.atento = t + 2.5 + Math.random() * 2; }
    if (!ve) e.vio = false;
    calma = calma && t > (e.atento || 0);
    if (!calma) { e.hace = null; e.prox = max(e.prox, t + 0.35); }
    else if (!e.hace && t > e.prox) { e.hace = V.Vida.fija && tabla[V.Vida.fija] ? V.Vida.fija : pick(l); e.h0 = t; e.hT = lerp(...tabla[e.hace].T, Math.random()); }
    else if (e.hace && t - e.h0 > e.hT) { e.hace = null; e.prox = t + 0.4 + Math.random() * 1.8; }
  }

  // Hacia dónde girar la cabeza para mirar al jugador. Devuelve si lo está mirando
  function mirar(m, e, alto, lejos, tope) {
    const p = foco(), r = m.root.position;
    let ok = false, y = 0, x = 0;
    if (p) {
      const dx = p.x - r.x, dz = p.z - r.z, d = hypot(dx, dz);
      y = wrap(atan2(dx, dz) - m.root.rotation.y);
      ok = d < lejos && d > 0.3 && abs(y) < (e.lw > 0.4 ? 2.3 : 1.9);
      x = -atan2(p.y + 1.7 - (r.y + alto), max(d, 0.8));
    }
    const k = 1 - Math.exp(-e.dt * 6);
    e.lw += ((ok ? 1 : 0) - e.lw) * (1 - Math.exp(-e.dt * 4));
    if (ok) { e.ly += (cl(y, -tope, tope) - e.ly) * k; e.lp += (cl(x, -0.55, 0.5) - e.lp) * k; }
    return ok;
  }

  // ---------- Criaturas de cuatro patas ----------
  const PATAS = [['pataDL', 'rodDL'], ['pataDR', 'rodDR'], ['pataTL', 'rodTL'], ['pataTR', 'rodTR']];
  const PASO = [0.25, 0.75, 0, 0.5], GALOPE = [0.52, 0.64, 0, 0.12]; // orden en que pisan
  const { heightAt } = V.Terrain;
  // Codo o rodilla: ángulos para que una pata de dos huesos llegue a (y, z) desde su articulación
  function pata(a, b, y, z, l1, l2) {
    const D = cl(hypot(y, z), abs(l1 - l2) + 0.02, (l1 + l2) * 0.999);
    a.rotation.x = atan2(-z, -y) - acos(cl((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1));
    b.rotation.x = PI - acos(cl((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1));
  }

  function suelo(m, e, S, hips) {
    const r = m.root.position, w = m.root.rotation.y;
    if (abs(r.x - e.hx0) + abs(r.z - e.hz0) + abs(w - e.hw0) > 0.04) {
      e.hx0 = r.x; e.hz0 = r.z; e.hw0 = w;
      const s = sin(w), c = cos(w);
      e.g = hips.map(([x, , z]) => (heightAt(r.x + (x * c + z * s) * S, r.z + (-x * s + z * c) * S) - r.y) / S);
    }
    const k = 1 - Math.exp(-e.dt * 14), g = e.g;
    for (let i = 0; i < 4; i++) e.q[i] += (cl(g[i], -0.5, 0.5) - e.q[i]) * k;
    const q = e.q;
    e.sl = (q[0] + q[1] - q[2] - q[3]) / 2 / (hips[0][2] - hips[2][2]); // sube hacia delante
    e.sr = (q[1] + q[3] - q[0] - q[2]) / 2 / (hips[1][0] - hips[0][0]); // sube hacia +x
  }

  function cuatro(m, t, walk, atk) {
    const f = m.fig, B = f.B, S = f.rig.scale.y || 1, e = estado(m, t), dt = e.dt, C = COSTUMBRES[f.id] || COSTUMBRES.montura, silla = !!m.saddle, vuela = m.form === 'glider' || (m.form === 'pet' && m.petType !== 'perro');
    if (e.cae) return;
    const v = V.Captura.speed(m, dt) / S, hips = f.hips || (f.hips = PATAS.map(([p]) => B[p].userData.at)), L = hips[0][1];
    const mov = min(walk, v / 0.5), run = cl((v / L - 5) / 3.5), bravo = !!m.alerta;

    const { pega, h, hu, q } = lucha(m, e, t, atk, walk < 0.4);
    const mira = mirar(m, e, (B.head.userData.at[1] + 0.05) * S, bravo ? 16 : 7.5, 1.05) && !silla;
    elige(e, t, silla ? COSTUMBRES.montura.l : C.l, REPOSO, mov < 0.12 && !bravo && !(atk > 0) && h < 0.05, mira);
    const o = { hx: 0, hy: 0, hz: 0, hd: 0, hf: 0, pit: 0, rol: 0, dro: 0, jaw: 0, lid: bravo ? C.fiero || 0.1 : 0, ear: bravo ? 0.55 : 0, rasca: 0, tw: 0, ala: 0, man: 0, alt: 0 };
    if (e.hace) REPOSO[e.hace].f(o, t - e.h0, e.hT);
    if (silla) o.pit = o.dro = o.rol = o.rasca = o.man = 0; // lleva jinete: el lomo queda firme
    o.hd *= C.hd || 1;
    const k = 1 - Math.exp(-dt * (o.ya ? 40 : bravo || mov > 0.2 ? 11 : 5.5)), c = e.c;
    for (const n of CANALES) c[n] += (o[n] - c[n]) * k;

    // Pasos: el pie apoyado retrocede justo lo que avanza el cuerpo, así no resbala
    const D = L * lerp(1.55, 3.1, run), duty = lerp(0.62, 0.36, run), sweep = D * duty, alza = L * lerp(0.17, 0.32, run);
    e.ph = (e.ph + (min(v, 14) / D) * dt) % 1;
    const br = sin(t * 2.1 + f.seed), cerca = f.near !== false;
    if (cerca && !vuela) suelo(m, e, S, hips);
    else e.sl = e.sr = 0;
    const ciclo = e.ph * 2 * PI;
    let z = 0, y = 0, pit = c.pit, rol = c.rol, hx = c.hx, jaw = c.jaw, dro = c.dro + L * (0.04 + 0.03 * mov);
    y += mov * lerp(sin(ciclo * 2) * 0.014, max(0, sin(ciclo - 1.0)) * L * 0.20, run);
    pit += mov * run * sin(ciclo + 0.6) * 0.13;
    rol += mov * (1 - run) * sin(ciclo) * 0.035;
    if (C.ataque === 'muerde') {
      z += -0.17 * e.wind + 0.60 * pega; dro += 0.15 * e.wind; pit += 0.10 * e.wind - 0.20 * pega; hx += -0.16 * e.wind + 0.22 * pega; y += 0.20 * pega;
      jaw += 0.22 * e.wind + (atk > 0 ? (q < 0.2 ? 0.75 : 0.75 * Math.exp(-(q - 0.2) * 14)) : 0);
    } else if (C.ataque === 'zarpa') { // se alza y cae con las garras
      z += -0.10 * e.wind + 0.42 * pega; pit += -0.42 * e.wind + 0.16 * pega; hx += 0.18 * e.wind + 0.10 * pega; y += 0.06 * e.wind + 0.12 * pega; jaw += 0.35 * e.wind + 0.3 * pega;
    } else {
      z += -0.20 * e.wind + 0.52 * pega; dro += 0.05 * e.wind; pit += 0.10 * e.wind + 0.08 * pega; hx += 0.55 * e.wind + 0.80 * pega; y += 0.10 * pega;
    }
    z -= 0.17 * h; pit -= 0.13 * h; rol += e.hs * 0.15 * h; dro += 0.05 * h; hx -= 0.32 * h;

    // El cuerpo sigue la pendiente a medias; las patas ponen el resto
    const incl = -Math.atan(e.sl) * (silla ? 0.35 : 0.75), lad = Math.atan(e.sr) * (silla ? 0.2 : 0.5);
    pit += incl; rol += lad;
    m.rig.position.set(0, (y - dro) * S, z * S);
    m.rig.rotation.set(pit, 0, rol);
    B.lomo.rotation.set(0, mov * sin(ciclo) * 0.05, -rol * 0.25);
    B.lomo.scale.setScalar(1 + br * 0.012);

    const cp = cos(pit), sp = sin(pit);
    for (let i = 0; i < 4; i++) {
      const [p, r] = PATAS[i], hip = hips[i], l1 = hip[1] - B[r].userData.at[1], l2 = B[r].userData.at[1];
      const ph = (e.ph + lerp(PASO[i], GALOPE[i], run)) % 1;
      let fz, fy = 0;
      if (ph < duty) fz = sweep * (0.5 - ph / duty);
      else { const u = (ph - duty) / (1 - duty); fz = sweep * (ss(0, 1, u) - 0.5); fy = alza * sin(PI * u); }
      fz = hip[2] + fz * mov;
      fy *= mov;
      if (pega > 0) { fz += z * 0.7; fy += y * 0.8; }
      if (C.ataque === 'topa' && i === 0 && e.wind > 0.5) { const s = sin(t * 11); fz += s * 0.12; fy += max(0, cos(t * 11)) * 0.10; } // escarba
      if (i < 2 && c.man > 0.02) { const b = c.alt > 0.02 ? 0.5 + 0.5 * sin(t * 16 + i * PI) : 1; fz += (0.10 + 0.16 * b) * c.man; fy += (0.22 + 0.34 * b) * c.man; }
      if (C.ataque === 'zarpa' && i < 2) { fy += (0.30 + 0.12 * i) * e.wind; fz += 0.12 * e.wind + 0.24 * pega; }
      if (c.pit < -0.2) fz += (i < 2 ? 0.03 : 0.10) * cl(-c.pit * 2); // sentado: patas traseras adelante
      if (i === 3 && c.rasca > 0.02) { fz = lerp(fz, 0.16 + sin(t * 30) * 0.07, c.rasca); fy = lerp(fy, 0.62 + cos(t * 30) * 0.05, c.rasca); }
      // Del mundo al cuerpo inclinado
      const wy = (cerca ? e.q[i] : 0) + fy - (y - dro), wz = fz - z;
      const ly = wy * cp + wz * sp - hip[0] * sin(rol), lz = -wy * sp + wz * cp;
      if (vuela) { B[p].rotation.set(0.55 + sin(t * 2.2 + i) * 0.10, 0, 0); B[r].rotation.x = 0.7; continue; } // cuelgan en el aire
      pata(B[p], B[r], ly - hip[1], lz - hip[2], l1, l2);
      B[p].rotation.z = -rol * 0.8;
    }

    // Cabeza, mirada y cara
    const H = B.head, rest = H.userData.rest, lw = e.lw * (e.hace ? (e.hace === 'rumia' || e.hace === 'sienta' ? 0.8 : 0) : 1) * (1 - 0.7 * pega);
    e.lk = (e.lk || 0) + (lw - (e.lk || 0)) * (1 - Math.exp(-dt * 7));
    H.position.set(rest.x, rest.y - c.hd + br * 0.008, rest.z + c.hf + 0.10 * pega);
    if (B.cuello) { // el cuello de los dragones acompaña a la cabeza
      const n = B.cuello.userData.at, k0 = H.userData.at;
      B.cuello.rotation.set(atan2(k0[2] - n[2] + c.hf + 0.10 * pega, k0[1] - n[1] - c.hd) - atan2(k0[2] - n[2], k0[1] - n[1]), 0, 0);
    }
    H.rotation.set(hx - pit * 0.6 + e.lp * e.lk * 0.7 + mov * sin(ciclo * 2 + 1) * lerp(0.04, 0.08, run), c.hy * (1 - e.lk) + e.ly * e.lk, c.hz + e.hs * 0.26 * h - rol * 0.5);
    B.boca.rotation.x = jaw * (B.cuello ? 0.55 : 1);
    if (B.labio) B.labio.scale.set(1, 0.14 + 0.95 * cl(jaw * 1.6), 1);
    const guiño = max(c.lid, parpadeo(e, t), hu > 0 && hu < 0.28 ? 1 : 0);
    ojos(B, guiño);
    for (const [n, g] of [['L', 1], ['R', -1]]) { // cabezas de los lados de la hidra: cada una a lo suyo
      const cu = B['cuello' + n], ca = B['cab' + n];
      if (!cu) break;
      const w = e.wind, r = max(0, sin(t * 0.9 + g * 2)), d = e.hace === 'ruge' ? 1 : 0;
      cu.rotation.set(sin(t * 1.4 + g) * 0.10 - 0.25 * w + 0.55 * pega, sin(t * 0.9 + g * 2) * 0.16, g * 0.08 * w);
      ca.rotation.set(sin(t * 1.7 + g * 2) * 0.12 - 0.3 * d + 0.25 * pega, lerp(sin(t * 1.1 + g) * 0.35, e.ly - g * 0.35, e.lw * 0.8), sin(t * 0.8 + g) * 0.10);
      const s = 0.13 + 0.9 * max(guiño * (hu < 0.3 ? 1 : 0), sin((t + g) * 0.7) > 0.985 ? 1 : 0, bravo ? 0.2 : r * 0.25);
      B['parpa' + n].scale.y = B['parpb' + n].scale.y = s;
    }
    e.al = c.ala + 0.6 * e.wind;
    e.ore = c.ear + 0.9 * h + 0.5 * pega;
    e.cola = c.tw;
  }

  // Lo que cuelga se mueve primero en V.Figuras; aquí se le suma el ánimo
  function remate(m, t) {
    const e = m.vida, B = m.fig.B;
    if (!e || e.cae) return;
    if (e.colax && B.cola0) B.cola0.rotation.x += e.colax; // aguijón al frente
    if (e.ha > 0.01 && B.halo) B.halo.rotation.z += sin(t * 3) * 0.25 * e.ha;
    if (m.kind === 'hum' && B.alaL) { B.alaL.rotation.y += (e.alL || 0) - 0.12; B.alaR.rotation.y += (e.alR || 0) + 0.12; }
    if (B.orejaL) { B.orejaL.rotation.x -= (e.ore || 0) * 0.6; B.orejaR.rotation.x -= (e.ore || 0) * 0.6; }
    if (e.cola > 0.02 && B.cola0) B.cola0.rotation.y += sin(t * 9) * 0.35 * e.cola;
    if (m.alerta && B.cola0) B.cola0.rotation.x += 0.35; // cola tiesa
    if (B.alaL && e.al > 0.01 && m.kind === 'quad') for (const [n, g] of [['L', 1], ['R', -1]]) B['ala' + n].rotation.z += g * e.al * sin(t * 13) * 0.55;
  }

  // Caída: la oveja da un saltito y rueda de lado; el lobo dobla las patas y apoya la cabeza
  function cae(m, k) {
    if (m.kind === 'hum') return caePie(m, k);
    if (m.kind === 'blob' || !m.fig.B.pataTL) return caeBlando(m, k);
    const e = estado(m, G.time), B = m.fig.B, S = m.rig.scale.y || 1;
    if (!(k > 0)) {
      if (e.cae) {
        e.cae = 0;
        e.hx0 = 1e9;
        m.rig.position.set(0, 0, 0);
        m.rig.rotation.set(0, 0, 0);
      }
      return;
    }
    if (!e.cae) { e.cae = G.time; e.c0 = B.head.rotation.x; }
    const u = G.time - e.cae, C = COSTUMBRES[m.fig.id] || COSTUMBRES.montura;
    B.lomo.rotation.set(0, 0, 0);
    if (C.cae === 'lado') {
      const g = ss(0.10, 0.55, u), reb = u > 0.55 ? abs(sin((u - 0.55) * 11)) * Math.exp(-(u - 0.55) * 7) : 0, a = (PI / 2) * g - reb * 0.22;
      m.rig.rotation.set(0, 0, a * e.hs);
      m.rig.position.set(sin(a) * 0.55 * S * e.hs, (sin(a) * (C.hd ? 0.32 : 0.42) + sin(PI * cl(u / 0.4)) * 0.28 + reb * 0.10) * S, 0);
      PATAS.forEach(([p, r], i) => {
        const tie = Math.exp(-max(0, u - 0.5) * 3); // tiesas y luego se aflojan
        B[p].rotation.set((i < 2 ? -0.45 : 0.45) * g * (0.5 + 0.5 * tie), 0, 0);
        B[r].rotation.x = 0.55 * g * (1 - tie);
      });
      B.head.rotation.set(lerp(e.c0, -0.25 + 0.4 * ss(0.6, 1.1, u), ss(0, 0.3, u)), 0, 0.18 * g * e.hs);
      B.boca.rotation.x = 0.22 * g;
    } else {
      const g = ss(0, 0.45, u), d = ss(0.15, 0.7, u), cab = ss(0.45, 1.0, u), L = B.pataDL.userData.at[1];
      const pit = 0.28 * g * (1 - d), dro = L * (0.45 * g + 0.33 * d), cp = cos(pit), sp = sin(pit);
      m.rig.rotation.set(pit, 0, 0.10 * d * e.hs);
      m.rig.position.set(0, -dro * S, 0);
      for (let i = 0; i < 4; i++) {
        const [p, r] = PATAS[i], hip = B[p].userData.at, l2 = B[r].userData.at[1], fz = hip[2] + (i < 2 ? 0.38 : -0.34) * d, wy = dro + 0.03;
        pata(B[p], B[r], wy * cp + fz * sp - hip[1], -wy * sp + fz * cp - hip[2], hip[1] - l2, l2);
        B[p].rotation.z = (i % 2 ? 1 : -1) * 0.28 * d;
      }
      const H = B.head, rest = H.userData.rest, baja = 0.36 * (C.hd ? min(1.4, H.userData.at[1] / 1.02) * max(0.5, C.hd) : B.cuello ? 1.6 : 1);
      H.position.set(rest.x, rest.y - baja * cab, rest.z + 0.10 * cab);
      if (B.cuello) { const n = B.cuello.userData.at, k0 = H.userData.at; B.cuello.rotation.x = atan2(k0[2] - n[2] + 0.10 * cab, k0[1] - n[1] - baja * cab) - atan2(k0[2] - n[2], k0[1] - n[1]); }
      for (const [n, g] of [['L', 1], ['R', -1]]) {
        if (B['ala' + n]) B['ala' + n].rotation.set(0, 0, g * lerp(-0.4, 0.42, ss(0.2, 0.9, u)));
        if (B['cuello' + n]) { B['cuello' + n].rotation.set(0.9 * cab, 0, 0); B['cab' + n].rotation.set(0.2 * cab, 0, g * 0.2 * cab); B['parpa' + n].scale.y = B['parpb' + n].scale.y = 0.13 + 0.9 * cab; }
      }
      H.rotation.set(lerp(-0.3 * g, 0.10, cab), 0, 0.22 * cab * e.hs);
      B.boca.rotation.x = 0.12 * (1 - cab);
      for (let i = 0; i < 3; i++) if (B['cola' + i]) B['cola' + i].rotation.set(-0.45 * d, 0.12 * d * e.hs, 0);
    }
    ojos(B, max(ss(0.35, 0.8, u), u < 0.2 ? 1 : 0));
    if (B.orejaL) { B.orejaL.rotation.x = -0.6; B.orejaR.rotation.x = -0.6; }
  }


  // Chispa o polvillo donde pasa algo (solo cerca de la cámara)
  const _b = new THREE.Vector3();
  function brillo(m, x, y, z, n = 0.06) {
    if (G.dust && G.camera && m.root.position.distanceTo(G.camera.position) < 32) G.dust.burst(m.rig.localToWorld(_b.set(x, y, z)), n);
  }

  // ---------- Criaturas de pie ----------
  // px py pz: giro del pecho · hx hy hz: cabeza · la lz lf: brazo izquierdo (arriba, afuera, codo) ·
  // ra rz rf: derecho · br: cuánto mandan esos brazos · dro: se agacha · jaw lid ala
  const POSTURA = {
    mira: { T: [2.4, 4], f(o, u) { o.hy = sin(u * 1.1) * 0.8; o.py = sin(u * 1.1 - 0.4) * 0.2; } },
    otea: { T: [3, 4.5], f(o, u) { o.br = 1; o.ra = -2.05; o.rz = 0.25; o.rf = -1.75; o.la = 0.1; o.hy = sin(u * 0.9) * 0.6; o.px = 0.08; } },
    rasca: { T: [2, 3], f(o, u) { o.br = 1; o.ra = -2.55; o.rz = 0.3; o.rf = -1.5 + sin(u * 22) * 0.16; o.hz = -0.22; o.hx = 0.12; o.lid = 0.4; } },
    bosteza: { T: [2.8, 3.4], f(o, u, T) { const e = sin(PI * cl(u / T)); o.br = e; o.la = o.ra = -2.75; o.lz = o.rz = 0.4; o.lf = o.rf = -0.5; o.px = -0.16 * e; o.hx = -0.35 * e; o.jaw = 0.95 * e; o.lid = 0.95 * e; } },
    dormita: { T: [7, 11], f(o, u) { const c = (u % 4.2) / 4.2; o.hx = 0.15 + 0.50 * ss(0, 0.8, c) * ss(1, 0.93, c); o.px = 0.12; o.lid = c < 0.93 ? 1 : 0.1; o.jaw = 0.15 + 0.12 * sin(u * 1.6); } },
    rie: { T: [1.8, 2.6], f(o, u) { const k = abs(sin(u * 13)); o.px = -0.12 + k * 0.07; o.hx = -0.22 + k * 0.09; o.jaw = 0.45 + k * 0.5; o.lid = 0.75; o.br = 1; o.la = o.ra = -0.35; o.lz = o.rz = 0.45; o.lf = o.rf = -1.5; } },
    trama: { T: [2.5, 4], f(o, u) { o.br = 1; o.la = o.ra = -0.95; o.lz = o.rz = -0.28; o.lf = -1.15 + sin(u * 11) * 0.12; o.rf = -1.15 - sin(u * 11) * 0.12; o.px = 0.20; o.hy = sin(u * 1.6) * 0.5; o.hz = sin(u * 2.2) * 0.12; o.lid = 0.35; o.jaw = 0.2; } },
    baila: { T: [2.6, 3.6], f(o, u) { o.pz = sin(u * 7) * 0.20; o.py = sin(u * 3.5) * 0.4; o.br = 1; o.la = -1.6 + sin(u * 7) * 0.8; o.ra = -1.6 - sin(u * 7) * 0.8; o.lz = o.rz = 0.5; o.lf = o.rf = -0.8; o.dro = 0.05 + 0.05 * abs(sin(u * 7)); o.jaw = 0.5; } },
    pecho: { T: [2, 2.8], f(o, u) { const a = sin(u * 14); o.br = 1; o.la = -0.85 - 0.25 * a; o.ra = -0.85 + 0.25 * a; o.lz = o.rz = -0.05; o.lf = -1.75 + 0.35 * a; o.rf = -1.75 - 0.35 * a; o.px = -0.14; o.hx = -0.2; o.jaw = 0.8; } },
    cruje: { T: [2.4, 3], f(o, u, T) { const e = sin(PI * cl(u / T)); o.py = sin(u * 2.4) * 0.55; o.hy = -sin(u * 2.4) * 0.4; o.br = e; o.la = o.ra = -0.3; o.lz = o.rz = 0.75; o.lf = o.rf = -1.2; o.lid = 0.6 * e; } },
    estatua: { T: [4, 8], f(o) { o.lid = 0.55; o.hx = 0.10; } },
    robot: { T: [3.5, 5], ya: 1, f(o, u) { const p = Math.floor(u * 1.6); o.hy = [0.8, -0.8, 0, 0.4, -0.4, 0][p % 6]; o.br = 1; o.la = p % 2 ? -1.5 : 0; o.ra = p % 2 ? 0 : -1.5; o.lf = o.rf = -1.45; o.py = p % 2 ? 0.14 : -0.14; o.ya = 1; } },
    escanea: { T: [3.4, 3.8], f(o, u, T) { o.vuelta = 2 * PI * ss(0.2, T - 0.2, u); o.lid = 0.3; o.ya = 1; } },
    aletea: { T: [1.8, 2.8], f(o, u) { o.br = 1; o.lz = o.rz = 0.75 + sin(u * 22) * 0.45; o.hx = -0.2; o.jaw = 0.4 * (sin(u * 5) > 0); o.pz = sin(u * 11) * 0.06; } },
    sacude: { T: [0.9, 1.1], ya: 1, f(o, u, T) { const e = sin(PI * cl(u / T)); o.py = sin(u * 34) * 0.28 * e; o.hy = sin(u * 34 + 1) * 0.35 * e; o.lid = 1; o.ya = 1; } },
    espada: { T: [3, 4], f(o, u) { o.br = 1; o.ra = -1.25; o.rz = -0.15; o.rf = -0.85; o.la = -0.95; o.lz = -0.2; o.lf = -0.9 + sin(u * 3) * 0.12; o.hx = 0.24; o.hy = 0.15 + sin(u * 1.5) * 0.2; } },
    firme: { T: [4, 6], f(o, u) { o.px = -0.06; o.hx = -0.06; o.hy = round(sin(u * 0.8) * 1.3) * 0.5; } },
    alza: { T: [2.8, 3.4], f(o, u, T) { const e = ss(0, 0.7, u) * ss(T, T - 0.6, u); o.br = e; o.ra = -2.9; o.rz = 0.15; o.rf = -0.1; o.la = 0.1; o.lz = 0.4; o.px = -0.16 * e; o.hx = -0.30 * e; o.jaw = 0.8 * e; o.ala = e; } },
    conjura: { T: [3, 4], f(o, u, T) { const e = ss(0, 0.8, u) * ss(T, T - 0.7, u); o.br = e; o.la = -1.5 + sin(u * 2.2) * 0.35; o.ra = -1.5 + sin(u * 2.2 + 1.2) * 0.35; o.lz = o.rz = 0.35; o.lf = o.rf = -0.55; o.hx = -0.12; o.lid = 0.55 * e; o.chispa = 1; } },
    reverencia: { T: [2.4, 2.8], f(o, u, T) { const e = sin(PI * cl(u / T)); o.px = 0.42 * e; o.hx = 0.18 * e; o.br = e; o.la = 0.2; o.lz = 0.75; o.ra = -0.9; o.rz = -0.25; o.rf = -1.2; o.lid = 0.9 * e; } },
    impera: { T: [3, 4], f(o, u, T) { const e = ss(0, 0.8, u) * ss(T, T - 0.7, u); o.br = e; o.la = o.ra = -0.75; o.lz = o.rz = 0.95; o.lf = o.rf = -0.25; o.px = -0.14 * e; o.hx = -0.18 * e; o.halo = e; o.ala = 0.5 * e; } },
    pisa: { T: [2, 2.4], f(o, u) { const c = (u % 1) < 0.5 ? sin(PI * (u % 1) * 2) : 0; o.pie = c; o.pz = c * 0.10; o.hx = 0.1; o.br = 1; o.la = o.ra = -0.25; o.lz = o.rz = 0.4; o.lf = o.rf = -0.9; } },
    calienta: { T: [2.6, 3.6], f(o, u) { o.br = 1; o.la = o.ra = -1.35; o.lz = o.rz = -0.30; o.lf = o.rf = -1.05 + sin(u * 14) * 0.08; o.hx = 0.25; o.jaw = 0.5 * (sin(u * 3) > 0); o.lid = 0.4; } },
  };
  const DE_PIE = {
    duende: { l: ['trama', 'rie', 'mira', 'rasca', 'baila'], ataque: 'brinco', cae: 'espalda' },
    pinguino: { l: ['aletea', 'mira', 'sacude', 'aletea', 'baila'], ataque: 'brinco', cae: 'espalda' },
    muneco_nieve: { l: ['mira', 'sacude', 'baila', 'rie'], ataque: 'brazos', cae: 'derrite' },
    momia: { l: ['dormita', 'dormita', 'bosteza', 'rasca'], ataque: 'brazos', cae: 'espalda' },
    golem_piedra: { l: ['estatua', 'cruje', 'rasca', 'mira'], ataque: 'mazazo', cae: 'derrumba' },
    golem_magma: { l: ['cruje', 'pecho', 'estatua', 'pisa'], ataque: 'mazazo', cae: 'derrumba' },
    golem_cristal: { l: ['estatua', 'mira', 'cruje'], ataque: 'mazazo', cae: 'derrumba' },
    caballero_nube: { l: ['firme', 'espada', 'mira', 'alza'], ataque: 'espada', cae: 'rodillas' },
    caballero_sombra: { l: ['firme', 'espada', 'otea', 'rie'], ataque: 'espada', cae: 'rodillas' },
    rey_tronco: { l: ['rie', 'pisa', 'bosteza', 'cruje', 'pecho'], ataque: 'mazazo', cae: 'derrumba' },
    mega_automata: { l: ['robot', 'escanea', 'robot', 'pisa'], ataque: 'mazazo', cae: 'derrumba' },
    guardian: { l: ['firme', 'alza', 'espada', 'impera'], ataque: 'espada', cae: 'rodillas' },
    reina_escarcha: { l: ['conjura', 'reverencia', 'mira', 'impera'], ataque: 'espada', cae: 'rodillas' },
    coloso: { l: ['pecho', 'cruje', 'pisa', 'estatua'], ataque: 'mazazo', cae: 'derrumba' },
    rey_eclipse: { l: ['impera', 'rie', 'alza', 'espada'], ataque: 'espada', cae: 'rodillas' },
  };
  const CPIE = ['px', 'py', 'pz', 'hx', 'hy', 'hz', 'la', 'lz', 'lf', 'ra', 'rz', 'rf', 'br', 'dro', 'jaw', 'lid', 'ala', 'pie', 'halo'];
  const cero = (l) => Object.fromEntries(l.map((k) => [k, 0]));

  function bicho(m, t, walk, atk) {
    const f = m.fig, B = f.B, e = estado(m, t), dt = e.dt, C = DE_PIE[f.id] || DE_PIE.golem_piedra, S = m.scale, bravo = !!m.alerta;
    if (e.cae) return;
    if (!e.p) e.p = cero(CPIE);
    const { pega, h, hu } = lucha(m, e, t, atk, walk < 0.4), w = e.wind;
    const ve = mirar(m, e, B.head.userData.at[1] * S, bravo ? 18 : 7.5 + S, 0.95);
    elige(e, t, C.l, POSTURA, walk < 0.15 && !bravo && !(atk > 0) && h < 0.05, ve);
    const o = cero(CPIE);
    if (bravo) o.lid = 0.22;
    if (e.hace) POSTURA[e.hace].f(o, t - e.h0, e.hT);
    const k = 1 - Math.exp(-dt * (o.ya ? 30 : bravo ? 12 : 6.5)), c = e.p;
    for (const n of CPIE) c[n] += (o[n] - c[n]) * k;

    const P = B.pecho.rotation, H = B.head.rotation;
    P.x += c.px; P.y += c.py; P.z += c.pz;
    const brazos = (b, la, lz, lf, ra, rz, rf) => {
      if (!(b > 0.001)) return;
      const L = B.lArm.rotation, R = B.rArm.rotation;
      L.set(lerp(L.x, la, b), L.y * (1 - b), lerp(L.z, -lz, b)); R.set(lerp(R.x, ra, b), R.y * (1 - b), lerp(R.z, rz, b));
      B.lAnte.rotation.x = lerp(B.lAnte.rotation.x, lf, b); B.rAnte.rotation.x = lerp(B.rAnte.rotation.x, rf, b);
    };
    brazos(c.br, c.la, c.lz, c.lf, c.ra, c.rz, c.rf);
    let z = 0, y = 0, dro = c.dro;
    if (C.ataque === 'mazazo') { // alza los dos puños y los descarga
      const g = max(w, atk > 0 ? 1 : 0), q = 1 - atk, baja = atk > 0 ? ss(0.02, 0.22, q) : 0, vuelve = atk > 0 ? ss(0.45, 1, q) : 0, b = g * (1 - vuelve);
      brazos(b, lerp(-2.85, -0.75, baja), 0.10, lerp(-0.7, -0.15, baja), lerp(-2.85, -0.75, baja), 0.10, lerp(-0.7, -0.15, baja));
      P.x = lerp(P.x, lerp(-0.26, 0.55, baja), b); P.y *= 1 - b; z += 0.22 * pega; dro += 0.06 * b * baja;
    } else if (C.ataque === 'brazos') { // manotazo con los brazos estirados
      brazos(max(w * 0.9, pega), lerp(-0.5, -1.7, pega), 0.25 * w, -0.2, lerp(-0.5, -1.7, pega), 0.25 * w, -0.2);
      P.x += -0.20 * w + 0.35 * pega; z += -0.10 * w + 0.35 * pega;
    } else if (C.ataque === 'brinco') {
      dro += 0.10 * w; P.x += 0.22 * w; brazos(w, 0.7, 0.3, -0.5, 0.7, 0.3, -0.5); z += -0.12 * w + 0.48 * pega; y += 0.30 * pega;
    } else { // espada: la lleva atrás y arriba antes de cortar
      P.y += -0.45 * w; P.x += -0.10 * w;
      if (w > 0.01) { B.rArm.rotation.x = lerp(B.rArm.rotation.x, -2.3, w); B.rArm.rotation.z = lerp(B.rArm.rotation.z, 0.5, w); B.rAnte.rotation.x = lerp(B.rAnte.rotation.x, -0.9, w); }
      z += -0.08 * w + 0.30 * pega; H.y += 0.35 * w;
    }
    // Golpe recibido
    P.x -= 0.30 * h; P.z += e.hs * 0.16 * h; H.x -= 0.28 * h; H.z += e.hs * 0.22 * h; z -= 0.16 * h; dro += 0.04 * h;
    brazos(0.6 * h, 0.4, 0.7, -0.6, 0.4, 0.7, -0.6);

    // Agacharse: las rodillas se doblan lo justo
    const lp = B.lLeg.userData.at[1];
    if (dro > 0.002) { const a = acos(cl(1 - dro / lp, 0, 1)); for (const n of ['l', 'r']) { B[n + 'Leg'].rotation.x -= a; B[n + 'Pie'].rotation.x += 2 * a; } y -= dro; }
    if (c.pie > 0.01) { B.rLeg.rotation.x -= 0.75 * c.pie; B.rPie.rotation.x += 0.9 * c.pie; }
    if (o.pie < 0.02 && e.piso > 0.5) { brillo(m, 0.25, 0.05, 0.1, 0.05); e.piso = 0; } else if (o.pie > 0.5) e.piso = 1;
    m.rig.position.y += y * S;
    m.rig.position.z = z * S;

    const lw = e.lw * (e.hace && e.hace !== 'estatua' && e.hace !== 'firme' ? 0 : 1);
    e.lk = (e.lk || 0) + (lw - (e.lk || 0)) * (1 - Math.exp(-dt * 7));
    H.x += c.hx * (1 - e.lk) + e.lp * 0.6 * e.lk - P.x * 0.4;
    H.y = H.y * (1 - e.lk) + c.hy * (1 - e.lk) + e.ly * 0.8 * e.lk + (o.vuelta || 0);
    H.z += c.hz;
    P.y += e.ly * 0.2 * e.lk;
    abre(B, cl(c.jaw + 0.5 * w + 0.8 * pega + h));
    ojos(B, max(c.lid, parpadeo(e, t), hu > 0 && hu < 0.28 ? 1 : 0));
    if (o.chispa && t > (e.chis || 0)) { e.chis = t + 0.45; brillo(m, sin(t * 3) * 0.5, 1.7, 0.6, 0.05); }
    e.al = c.ala + 0.5 * w; e.ha = c.halo;
    if (B.alaL) for (const [n, g] of [['L', 1], ['R', -1]]) e['al' + n] = g * (0.12 + e.al * (0.35 + 0.35 * sin(t * 9)));
  }

  // Dobla las rodillas hasta apoyarlas (g: 0–1). Devuelve cuánto baja el cuerpo
  function arrodilla(B, g) {
    const hip = B.lLeg.userData.at[1], pie = B.lPie.userData.at[1];
    for (const n of ['l', 'r']) { B[n + 'Leg'].rotation.set(-0.12 * g, 0, 0); B[n + 'Pie'].rotation.set(1.62 * g, 0, 0); if (B[n + 'Tob']) B[n + 'Tob'].rotation.x = 0; }
    return min(pie, hip) * 0.86 * g;
  }
  function repone(m, e) {
    e.cae = 0;
    e.hx0 = 1e9;
    m.rig.position.set(0, 0, 0);
    m.rig.rotation.set(0, 0, 0);
    m.rig.scale.setScalar(m.scale);
  }
  function caePie(m, k) {
    const e = estado(m, G.time), B = m.fig.B, S = m.scale;
    if (!(k > 0)) { if (e.cae) repone(m, e); return; }
    if (!e.cae) { e.cae = G.time; e.c0 = B.head.rotation.x; }
    const u = G.time - e.cae, C = DE_PIE[m.fig.id] || DE_PIE.golem_piedra, lento = S > 2 ? 0.6 : 1, v = u * lento;
    const P = B.pecho.rotation, H = B.head.rotation, brazos = (x, z, f) => { B.lArm.rotation.set(x, 0, -z); B.rArm.rotation.set(x, 0, z); B.lAnte.rotation.x = B.rAnte.rotation.x = f; };
    if (C.cae === 'derrumba') { // se vence por las rodillas y queda hecho un montón
      const g = ss(0.05, 0.45, v), d = ss(0.40, 0.85, v) ** 1.4, reb = v > 0.85 ? abs(sin((v - 0.85) * 12)) * Math.exp(-(v - 0.85) * 7) : 0, a = (PI / 2) * d - 0.10 * reb;
      const y = arrodilla(B, g);
      P.set(0.30 * g * (1 - d), 0.06 * d * e.hs, 0); // y cae de bruces
      H.set(lerp(0.3 * g, -0.25, d), 0.5 * d * e.hs, 0.15 * d * e.hs);
      brazos(lerp(0, -2.5, d), 0.55 * g, -0.35 * (1 - d));
      for (const n of ['l', 'r']) B[n + 'Pie'].rotation.x *= 1 - 0.75 * d;
      m.rig.rotation.set(a, 0, 0);
      m.rig.position.set(0, (-y * cos(a) + sin(a) * 0.40) * S, -0.55 * sin(a) * S);
      if (d > 0.9 && !e.polvo) { e.polvo = 1; brillo(m, 0, 0.6, 0.5, 0.22); }
    } else if (C.cae === 'derrite') {
      const g = ss(0.1, 1.3, u);
      m.rig.scale.set(S * (1 + 0.45 * g), S * (1 - 0.72 * g), S * (1 + 0.45 * g));
      brazos(0.2, 0.3 + 0.9 * g, 0);
      P.set(0, 0, 0.06 * sin(u * 9) * (1 - g)); H.set(0.2 * g, 0, 0.35 * g * e.hs);
    } else if (C.cae === 'rodillas') { // cae de rodillas, aguanta un momento y se desploma de lado
      const g = ss(0, 0.45, v), d = ss(0.75, 1.25, v), reb = v > 1.25 ? abs(sin((v - 1.25) * 11)) * Math.exp(-(v - 1.25) * 7) : 0, a = ((PI / 2) * d - 0.12 * reb) * e.hs, y = arrodilla(B, g);
      P.set(0.30 * g * (1 - 0.6 * d), 0, 0); H.set(0.45 * g, 0, 0.2 * d * e.hs);
      brazos(-0.35 * g, 0.18, -0.4 * g);
      m.rig.rotation.set(0, 0, a);
      m.rig.position.set(sin(a) * y * S * 0.6, (-y * cos(a) + abs(sin(a)) * 0.34 + 0.05 * reb) * S, 0);
    } else { // de espaldas, con los pies al aire
      const g = ss(0.05, 0.50, u), reb = u > 0.5 ? abs(sin((u - 0.5) * 10)) * Math.exp(-(u - 0.5) * 6) : 0, pies = 0.9 * g * Math.exp(-max(0, u - 0.5) * 3);
      m.rig.rotation.set((-PI / 2) * g + 0.16 * reb, 0, 0);
      m.rig.position.set(0, (0.30 * g + 0.10 * reb + 0.25 * sin(PI * cl(u / 0.45))) * S, -0.35 * g * S);
      P.set(0, 0, 0); H.set(lerp(e.c0, 0.25, g), 0, 0.25 * g * e.hs);
      brazos(-0.5 * (1 - g), 1.1 * g, -0.3);
      B.lLeg.rotation.set(-pies, 0, -0.12 * g); B.rLeg.rotation.set(-pies * 0.7, 0, 0.12 * g);
      B.lPie.rotation.x = B.rPie.rotation.x = pies * 0.8;
    }
    if (B.alaL) { B.alaL.rotation.set(0, 0.5, 0.3 * ss(0.2, 0.8, u)); B.alaR.rotation.set(0, -0.5, -0.3 * ss(0.2, 0.8, u)); }
    if (k >= 1 && u > 2) e.polvo = 0;
    abre(B, 0.5 * ss(0, 0.2, u) * ss(1.2, 0.7, u));
    ojos(B, max(ss(0.35, 0.8, u), u < 0.2 ? 1 : 0));
  }

  // ---------- Saltarines y voladores ----------
  // q: aplasta (<0) o estira (>0) · hx hy hz: cabeza · yy: sube · gy: gira · jaw lid br (brazos u hojas) pin (pinzas)
  const RATO = {
    mira: { T: [2, 3.6], f(o, u) { o.hy = sin(u * 1.2) * 0.7; } },
    brinca: { T: [1.5, 1.7], f(o, u) { const j = abs(sin(u * 4)); o.yy = j * 0.22; o.q = 0.10 * j - 0.05; o.br = j; o.jaw = 0.5 * j; } },
    baila: { T: [2.6, 3.8], f(o, u) { o.hz = sin(u * 6) * 0.22; o.q = sin(u * 12) * 0.06; o.br = 0.5 + 0.5 * sin(u * 6); o.gy = sin(u * 3) * 0.35; } },
    bosteza: { T: [2.4, 3], f(o, u, T) { const e = sin(PI * cl(u / T)); o.jaw = e; o.lid = 0.95 * e; o.q = 0.10 * e; o.hx = -0.25 * e; o.br = e; } },
    duerme: { T: [6, 10], f(o, u) { o.lid = 1; o.q = -0.10 + sin(u * 1.7) * 0.05; o.hx = 0.14; o.yy = -0.02; } },
    esporas: { T: [2, 2.4], f(o, u, T) { o.q = u < 0.9 ? -0.16 * ss(0, 0.8, u) : 0.14 * ss(1.4, 0.9, u); o.lid = u < 0.9 ? 0.9 : 0; if (u > 0.9) o.puf = 1; } },
    croa: { T: [3, 4.4], f(o, u) { const c = max(0, sin(u * 4.2)); o.pap = c; o.jaw = 0.25 * c; o.q = 0.03 * c; o.lid = 0.3 * c; } },
    caza: { T: [2.4, 3], f(o, u) { const c = u % 1.1; o.jaw = c < 0.7 ? ss(0.1, 0.6, c) : 0; o.hy = sin(u * 2.4) * 0.6; o.hx = c < 0.7 ? -0.25 : 0.15; o.ya = c > 0.68; } },
    pinzas: { T: [2, 3], f(o, u) { o.pin = 0.6 + 0.4 * sin(u * 9); o.yy = 0.03 * abs(sin(u * 4.5)); o.hz = sin(u * 4.5) * 0.08; } },
    acicala: { T: [2, 3], f(o, u) { o.pat = sin(u * 26); o.hx = 0.35; o.lid = 0.6; o.yy = -0.12; } },
    pirueta: { T: [1.3, 1.5], f(o, u, T) { o.vuelta = 2 * PI * ss(0.1, T - 0.1, u); o.yy = 0.35 * sin(PI * cl(u / T)); o.lid = 0.5; } },
    posa: { T: [3, 5], f(o, u, T) { const e = ss(0, 0.9, u) * ss(T, T - 0.9, u); o.yy = -0.45 * e; o.hy = sin(u * 1.6) * 0.5; o.lid = 0.2; } },
    menea: { T: [2, 3], f(o, u) { o.hz = sin(u * 9) * 0.20; o.q = 0.05 * sin(u * 18); o.lid = 0.7; o.jaw = 0.25; } },
  };
  const BLANDOS = {
    hongo: { l: ['esporas', 'mira', 'brinca', 'duerme'], alto: 0.34, cae: 'tumba' },
    slime: { l: ['menea', 'mira', 'brinca', 'bosteza'], alto: 0.38, blando: 1.6, cae: 'charco' },
    rana: { l: ['croa', 'croa', 'mira', 'brinca'], alto: 0.55, cae: 'panza' },
    cactus: { l: ['baila', 'mira', 'bosteza', 'brinca'], alto: 0.30, ataque: 'giro', cae: 'tumba' },
    glotona: { l: ['caza', 'caza', 'mira', 'menea', 'bosteza'], alto: 0.10, ataque: 'bocado', cae: 'marchita' },
    cangrejo: { l: ['pinzas', 'mira', 'pinzas', 'duerme'], alto: 0, ataque: 'pinza', cae: 'panza' },
    avispa: { l: ['acicala', 'pirueta', 'mira', 'posa'], ataque: 'aguijon', cae: 'cae' },
    escarabajo: { l: ['acicala', 'mira', 'posa'], ataque: 'topa', cae: 'cae' },
    luciernaga: { l: ['pirueta', 'mira', 'posa', 'acicala'], ataque: 'aguijon', cae: 'cae' },
    murcielago: { l: ['mira', 'pirueta', 'bosteza', 'posa'], ataque: 'picado', cae: 'cae' },
    murcielago_luna: { l: ['mira', 'pirueta', 'bosteza', 'posa'], ataque: 'picado', cae: 'cae' },
    elemental: { l: ['pirueta', 'baila', 'mira'], ataque: 'giro', cae: 'esfuma' },
    espiritu_prisma: { l: ['baila', 'pirueta', 'mira', 'duerme'], ataque: 'giro', cae: 'esfuma' },
  };
  const CB = ['q', 'hx', 'hy', 'hz', 'yy', 'gy', 'jaw', 'lid', 'br', 'pin', 'pat', 'pap'];
  const par = (B, n, fn) => { if (B[n + 'L']) { fn(B[n + 'L'], 1); fn(B[n + 'R'], -1); } };

  function blando(m, t, walk, atk) {
    const f = m.fig, B = f.B, s = f.seed, e = estado(m, t), dt = e.dt, C = BLANDOS[f.id] || BLANDOS.slime, S = m.scale || 1, bravo = !!m.alerta;
    if (e.cae) return;
    if (!e.p) e.p = cero(CB);
    const { pega, h, hu } = lucha(m, e, t, atk, walk < 0.4), w = e.wind, vuela = m.fly;
    const v = V.Captura.speed(m, dt) / S, mov = min(walk, v / 0.5), br = sin(t * 2.1 + s);
    const ve = mirar(m, e, (vuela || 0) + 0.6 * S, bravo ? 16 : 7.5, 0.85);
    elige(e, t, C.l, RATO, mov < 0.12 && !bravo && !(atk > 0) && h < 0.05, ve);
    const o = cero(CB);
    if (bravo) o.lid = 0.2;
    if (e.hace) RATO[e.hace].f(o, t - e.h0, e.hT);
    const k = 1 - Math.exp(-dt * (o.ya ? 34 : bravo ? 13 : 8)), c = e.p;
    for (const n of CB) c[n] += (o[n] - c[n]) * k;
    if (o.puf && !e.puf) { e.puf = 1; brillo(m, 0, 1.0, 0, 0.10); } else if (!o.puf) e.puf = 0;

    let x = 0, y = c.yy, z = 0, q = c.q + br * 0.012, rx = 0, ry = c.gy + (o.vuelta || 0), rz = 0, aire = 0;
    const g = 1 + 0.6 * ((C.blando || 1) - 1);
    if (vuela) {
      // Se inclina al avanzar y al girar, y flota con un vaivén irregular
      const yaw = m.root.rotation.y, gv = cl(wrap(yaw - (e.yaw ?? yaw)) / max(dt, 0.005), -5, 5);
      e.yaw = yaw;
      e.inc = (e.inc || 0) + (gv * 0.10 - (e.inc || 0)) * (1 - Math.exp(-dt * 5));
      y += vuela / S + (sin(t * 3 + s) * 0.10 + sin(t * 1.3 + s * 2) * 0.08) * (1 - 0.5 * mov);
      x = sin(t * 1.1 + s) * 0.10 * (1 - mov);
      rx = 0.26 * mov; rz = -e.inc + sin(t * 1.7 + s) * 0.04;
    } else if (C.alto) {
      // Brinco: se encoge, se estira en el aire y se aplasta al caer
      e.ph = (e.ph + (min(v, 9) / (1.0 + 1.6 * C.alto)) * dt) % 1;
      const p = e.ph;
      aire = p > 0.22 && p < 0.80 ? sin((PI * (p - 0.22)) / 0.58) : 0;
      const pisa = p < 0.22 ? sin(PI * (p / 0.22)) : p > 0.80 ? sin((PI * (p - 0.80)) / 0.20) : 0;
      y += aire * C.alto * mov;
      q += ((p > 0.22 && p < 0.45 ? 0.16 : 0.05 * aire) - 0.24 * pisa) * mov * g;
      rx = (p < 0.5 ? -0.10 : 0.14) * aire * mov;
      if (p < 0.22 && e.pp > 0.8 && mov > 0.6 && walk > 0.8 && Math.random() < 0.5) brillo(m, 0, 0.03, 0, 0.02);
      e.pp = p;
    } else { // cangrejo: corre de lado
      e.lado = (e.lado || 0) + (mov * 1.25 - (e.lado || 0)) * (1 - Math.exp(-dt * 7));
      ry += e.lado * (bravo ? 0.8 : 1);
      y += abs(sin(t * 18)) * 0.03 * mov;
    }
    // Ataque: cada uno con su gracia
    let cx = 0, jaw = c.jaw, cola = 0;
    const A = C.ataque;
    if (A === 'aguijon') { rx += -0.25 * w - 0.95 * pega; z += -0.22 * w + 0.50 * pega; y += 0.18 * w; cola = -0.4 * w - 0.8 * pega; }
    else if (A === 'picado') { y += 0.40 * w - 0.35 * pega; z += -0.25 * w + 0.70 * pega; rx += -0.35 * w + 0.7 * pega; jaw += 0.4 * w + pega; }
    else if (A === 'giro') { z += -0.10 * w + 0.45 * pega; q -= 0.12 * w; if (atk > 0) ry += 2 * PI * ss(0, 0.75, 1 - atk); y += 0.15 * pega; rz += sin(t * 30) * 0.05 * w; }
    else if (A === 'bocado') { jaw += w + (atk > 0 && atk > 0.80 ? 1 : 0); cx += -0.45 * w + 0.55 * pega; z += 0.15 * pega; }
    else if (A === 'pinza') { z += -0.12 * w + 0.35 * pega; y += 0.05 * w; }
    else if (A === 'topa') { z += -0.28 * w + 0.65 * pega; rx += 0.25 * w; }
    else { z += -0.12 * w + 0.60 * pega; y += 0.42 * sin(PI * cl((1 - atk) / 0.6)) * (atk > 0 ? 1 : 0); q += -0.22 * w * g + 0.12 * pega; jaw += 0.7 * pega; }
    // Golpe recibido
    z -= 0.20 * h; q -= 0.18 * h * g; rz += e.hs * 0.22 * h; rx -= 0.20 * h; jaw += 0.6 * h;

    const sy = max(0.4, 1 + q), sx = 1 / sqrt(sy);
    m.rig.scale.set(S * sx, S * sy, S * sx);
    // Mirar: los que no tienen cabeza aparte giran el cuerpo
    const entero = f.id === 'hongo' || f.id === 'cangrejo', lw = e.lw * (e.hace ? 0 : 1);
    e.lk = (e.lk || 0) + (lw - (e.lk || 0)) * (1 - Math.exp(-dt * 7));
    if (entero) ry += e.ly * 0.75 * e.lk * (1 - mov) + c.hy * 0.5;
    m.rig.position.set(x * S, y * S, z * S);
    m.rig.rotation.set(rx, ry, rz);
    B.head.rotation.set(cx + c.hx + (entero ? 0 : e.lp * 0.5 * e.lk) + 0.15 * aire * mov, entero ? 0 : c.hy * (1 - e.lk) + e.ly * 0.8 * e.lk, c.hz + sin(t * 1.6 + s) * 0.03);
    if (B.punta) B.punta.rotation.set(-0.4 * mov * (aire - 0.3) + 0.5 * h, 0, sin(t * 3 + s) * 0.10 + 0.3 * sin(t * 20) * h);
    if (B.tallo) B.tallo.rotation.set(-0.28 * w + 0.35 * pega + sin(t * 1.5 + s) * 0.05, 0, sin(t * 1.1 + s) * 0.06 + 0.10 * mov * sin(e.ph * 2 * PI));
    if (cola && B.cola0) e.colax = cola; else e.colax = 0;
    if (B.boca) B.boca.rotation.x = 0.06 + 0.95 * cl(jaw);
    if (B.labio) B.labio.scale.set(1 - 0.15 * cl(jaw), 0.14 + 0.96 * cl(jaw), 1);
    if (B.papada) B.papada.scale.setScalar(1 + 0.65 * c.pap + max(0, sin(t * 2.4 + s)) * 0.06);
    const bat = m.form === 'bat', fl = bat ? 11 : 38;
    par(B, 'ala', (b, n) => (b.rotation.z = n * sin(t * fl + s) * (bat ? 0.75 : 0.55) * (1 - 0.35 * w)));
    par(B, 'elitro', (b, n) => b.rotation.set(0.25, 0, -n * (0.55 + 0.2 * w)));
    for (let i = 0; i < 4; i++) if (B['sat' + i]) { B['sat' + i].rotation.y = t * 1.8 + (atk > 0 ? (1 - atk) * 9 : 0); B['sat' + i].scale.setScalar(1 - 0.25 * w + 0.35 * pega); }
    par(B, 'anca', (b) => (b.rotation.x = -aire * mov * 0.95 + 0.25 * w));
    par(B, 'brazo', (b, n) => b.rotation.set(-1.1 * pega + 0.4 * w, 0, -n * (0.10 * br + 0.75 * c.br + 0.6 * aire * mov + 0.4 * h)));
    par(B, 'hoja', (b, n) => (b.rotation.z = n * (0.06 * br + 0.35 * c.br + 0.30 * aire * mov + 0.25 * w)));
    par(B, 'pinza', (b, n) => b.rotation.set(-0.55 * w - 0.35 * c.pin - 0.3 * pega, n * (-0.45 * w + 0.75 * pega), n * sin(t * 2 + s) * 0.08));
    par(B, 'dedo', (b, n) => (b.rotation.y = -n * (0.08 + 0.45 * w + 0.40 * c.pin * abs(sin(t * 9 + n)) + max(0, sin(t * 3 + s)) * 0.12 * (1 - pega))));
    par(B, 'patas', (b, n) => b.rotation.set(vuela ? 0.25 * mov + 0.18 * c.pat : 0, vuela ? n * 0.3 * c.pat : sin(t * 22 + n) * 0.26 * mov, vuela ? n * 0.05 * br : 0));
    ojos(B, max(c.lid, parpadeo(e, t), hu > 0 && hu < 0.28 ? 1 : 0));
  }

  function caeBlando(m, k) {
    const e = estado(m, G.time), B = m.fig.B, S = m.scale || 1, vuela = m.fly || 0;
    if (!(k > 0)) { if (e.cae) repone(m, e); return; }
    if (!e.cae) { e.cae = G.time; e.y0 = m.rig.position.y; }
    const u = G.time - e.cae, C = BLANDOS[m.fig.id] || BLANDOS.slime, bota = (a, f = 10, d = 6) => (u > a ? abs(sin((u - a) * f)) * Math.exp(-(u - a) * d) : 0);
    B.head.rotation.set(0, 0, 0);
    if (C.cae === 'charco') {
      const g = ss(0, 0.7, u), y = 1 - 0.86 * g + 0.10 * bota(0.6);
      m.rig.scale.set(S * (1 + 0.75 * g), S * y, S * (1 + 0.75 * g));
      m.rig.rotation.set(0, 0, 0); m.rig.position.set(0, 0, 0);
    } else if (C.cae === 'esfuma') { // sube girando y se encoge
      const g = ss(0.05, 1.0, u);
      m.rig.rotation.set(0, u * 9, 0);
      m.rig.position.set(0, e.y0 + 0.9 * g * S, 0);
      m.rig.scale.setScalar(S * max(0.001, 1 - g));
      if (g > 0.5 && !e.polvo) { e.polvo = 1; brillo(m, 0, 0.9, 0, 0.12); }
    } else if (C.cae === 'marchita') {
      const g = ss(0.1, 0.9, u);
      m.rig.rotation.set(0, 0, 0); m.rig.position.set(0, 0, 0); m.rig.scale.setScalar(S);
      B.tallo.rotation.set(1.15 * g - 0.10 * bota(0.9), 0, 0.35 * g * e.hs);
      B.head.rotation.x = 0.5 * g;
      par(B, 'hoja', (b, n) => (b.rotation.z = -n * 0.35 * g));
    } else if (C.cae === 'cae') { // pierde el vuelo en espiral y rebota de espaldas
      const T = 0.65, f = cl(u / T), alto = 0.22 * S;
      m.rig.position.set(sin(f * 5) * 0.25 * (1 - f), lerp(e.y0, alto, f * f), 0);
      m.rig.rotation.set(0, f * 7, PI * ss(0.2, 1, f) * e.hs);
      if (f >= 1) m.rig.position.y = (B.head.userData.at[1] + 0.22) * S + 0.22 * bota(T);
      m.rig.scale.setScalar(S);
      par(B, 'ala', (b, n) => (b.rotation.z = n * (sin(G.time * 26) * 0.5 * (1 - f) - 0.25 * f)));
      par(B, 'patas', (b) => b.rotation.set(sin(u * 24) * 0.2 * Math.exp(-u * 2), 0, 0));
    } else if (C.cae === 'panza') { // patas arriba
      const g = ss(0.02, 0.45, u), a = PI * g * e.hs, h0 = 1.72 * B.head.userData.at[1];
      m.rig.scale.setScalar(S);
      m.rig.rotation.set(0, 0, a + 0.10 * sin(u * 11) * Math.exp(-u * 2.2));
      m.rig.position.set(0, (h0 * (1 - cos(a)) / 2 + 0.45 * sin(PI * cl(u / 0.45)) + 0.08 * bota(0.45)) * S, 0);
      const t2 = sin(u * 20) * Math.exp(-u * 1.6);
      par(B, 'patas', (b, n) => b.rotation.set(0.25 * t2, 0.2 * t2 * n, 0));
      par(B, 'anca', (b, n) => (b.rotation.x = -0.6 * g + 0.3 * t2 * n));
      par(B, 'pinza', (b, n) => b.rotation.set(0.3 * g, -0.4 * g * n, 0));
    } else { // tumba: cae de lado, tieso, y rebota
      const g = ss(0.05, 0.5, u) ** 1.5, a = ((PI / 2) * g - 0.22 * bota(0.5)) * e.hs;
      m.rig.scale.setScalar(S);
      m.rig.rotation.set(0, 0, a);
      m.rig.position.set(0, (abs(sin(a)) * 0.28 + 0.10 * bota(0.5)) * S, 0);
    }
    if (u > 2) e.polvo = 0;
    abre(B, 0.7 * ss(0, 0.15, u) * ss(1.0, 0.5, u));
    ojos(B, max(ss(0.35, 0.8, u), u < 0.2 ? 1 : 0));
  }

  // Búhos: el cuerpo lo mueve V.Figuras; aquí solo parpadean, miran y giran la cabeza
  function cara(m, t) {
    const B = m.fig.B, e = estado(m, t);
    mirar(m, e, 1.2 * m.scale, 6, 1.2);
    e.gi = e.gi || 0;
    if (t > (e.gt || 0)) { e.gt = t + 1.5 + Math.random() * 3; e.gi = (Math.random() - 0.5) * 2.6; e.gz = (Math.random() - 0.5) * 0.7; }
    const k = 1 - Math.exp(-e.dt * 10), y = lerp(e.gi, e.ly, m.saddle ? 0 : e.lw);
    e.gy = (e.gy || 0) + (y - (e.gy || 0)) * k;
    e.gz2 = (e.gz2 || 0) + ((e.gz || 0) - (e.gz2 || 0)) * k;
    B.head.rotation.y = e.gy; B.head.rotation.z = e.gz2;
    ojos(B, parpadeo(e, t));
  }
  // Golpe recibido (fuerza 0–1)
  function golpe(m) {
    if (!m || !m.fig || !m.fig.B.parpL) return;
    const e = m.vida;
    if (!e || e.t - e.hit < 0.18) return;
    e.hit = e.t;
    e.hs = Math.random() < 0.5 ? -1 : 1;
  }

  V.Vida = { cuatro, bicho, blando, cara, remate, cae, golpe, foco: null, fija: null, tablas: { REPOSO, COSTUMBRES, POSTURA, DE_PIE, RATO, BLANDOS }, U: { estado, parpadeo, mirar, ojos, foco, lucha, brillo } };
})();
