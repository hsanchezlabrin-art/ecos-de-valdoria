// Convierte las capturas de movimiento (BVH) en juego/src/captura_datos.js.
//   node tools/captura.js <carpeta con 02_01.bvh … 02_09.bvh>
// Las capturas son del sujeto 2 de la base de Carnegie Mellon (mocap.cs.cmu.edu), en su versión BVH de
// Bruce Hahne: https://github.com/una-dinosauria/cmu-mocap · uso libre, también comercial.
const fs = require('fs');
const path = require('path');
const { read, THREE } = require('./bvh.js');

// nombre: [archivo, desde, hasta (cuadros a 30 por segundo), tipo]
//  ciclo: busca solo una vuelta completa cerca de ese tramo · ida: se repite de ida y vuelta · uno: una vez
const CLIPS = {
  caminar: ['02', 15, 29, 'ciclo'],
  correr: ['03', 8, 22, 'ciclo'],
  parado: ['04', 90, 120, 'ida'],
  salto: ['04', 8, 62, 'uno'],
  tajo: ['07', 14, 52, 'uno'],
  corte: ['08', 268, 304, 'uno'],
  estocada: ['09', 176, 212, 'uno'],
  golpe: ['05', 104, 134, 'uno'],
  recoger: ['06', 14, 96, 'uno'],
  saludo: ['06', 46, 98, 'uno'],
};
// Hueso propio ← articulación de la captura (y la siguiente, que marca hacia dónde apunta)
const J = [
  ['hips', 'Hips'], ['sp0', 'LowerBack'], ['sp1', 'Spine'], ['sp2', 'Spine1'], ['neck', 'Neck1'], ['head', 'Head'],
  ['lSho', 'LeftShoulder'], ['lArm', 'LeftArm', 'LeftForeArm'], ['lFore', 'LeftForeArm', 'LeftHand'], ['lHand', 'LeftHand', 'LeftHandIndex1'],
  ['rSho', 'RightShoulder'], ['rArm', 'RightArm', 'RightForeArm'], ['rFore', 'RightForeArm', 'RightHand'], ['rHand', 'RightHand', 'RightHandIndex1'],
  ['lUp', 'LeftUpLeg', 'LeftLeg'], ['lLeg', 'LeftLeg', 'LeftFoot'], ['lFoot', 'LeftFoot', 'LeftToeBase'], ['lToe', 'LeftToeBase'],
  ['rUp', 'RightUpLeg', 'RightLeg'], ['rLeg', 'RightLeg', 'RightFoot'], ['rFoot', 'RightFoot', 'RightToeBase'], ['rToe', 'RightToeBase'],
];
// Giro para que el golpe salga hacia el frente (grados). En la estocada la persona se pone de perfil,
// como en esgrima: el cuerpo se abre hacia el rival y solo el brazo del arma conserva su dirección.
const GIRA = { tajo: () => 30, corte: () => 18, estocada: (j) => (/^r(Arm|Fore|Hand)$/.test(j) ? 0 : /Up|Leg|Foot|Toe/.test(j) ? -28 : j === 'rSho' ? -30 : -58) };
const dir = process.argv[2];
const cache = {};
const get = (k) => cache[k] || (cache[k] = read(path.join(dir, `02_${k}.bvh`)));
const dist = (a, b) => J.reduce((s, [, n]) => s + a.Q[n].angleTo(b.Q[n]) ** 2, 0);
const src = get('01');
const stand = get('04').frames.slice(100).reduce((s, f) => s + f.P.Hips.y, 0) / (get('04').frames.length - 100);

const out = {};
for (const [name, [file, a0, b0, type]] of Object.entries(CLIPS)) {
  const { frames: F, leg, fps } = get(file);
  let a = a0, b = b0;
  if (type === 'ciclo') { // b0 = duración aproximada: elige el arranque y el largo cuyas puntas más se parecen
    let best = 1e9;
    for (let s = 3; s < F.length - b0 - 4; s++) for (let n = b0 - 3; n <= b0 + 4 && s + n < F.length; n++) {
      const d = dist(F[s], F[s + n]) + 0.5 * dist(F[s + 1], F[Math.min(F.length - 1, s + n + 1)]);
      if (d < best) (best = d), (a = s), (b = s + n);
    }
    console.log(name, 'cuadros', a, b, 'diferencia', best.toFixed(3));
  }
  const n = type === 'ciclo' ? b - a : b - a + 1;
  const q = J.map(() => []), hip = [];
  const h0 = F[a].P.Hips, travel = F[b].P.Hips.clone().sub(h0);
  for (let i = 0; i < n; i++) {
    const f = F[a + i];
    J.forEach(([, jn], j) => {
      const r = f.Q[jn].clone();
      if (type === 'ciclo') { // la diferencia entre las puntas se reparte en toda la vuelta
        const fix = F[b].Q[jn].clone().invert().premultiply(F[a].Q[jn]);
        r.premultiply(new THREE.Quaternion().slerp(fix, i / n));
      }
      if (GIRA[name]) r.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (GIRA[name](J[j][0]) * Math.PI) / 180));
      const l = q[j];
      if (l.length && l[l.length - 1].dot(r) < 0) r.set(-r.x, -r.y, -r.z, -r.w);
      l.push(r.normalize());
    });
    const p = f.P.Hips, k = type === 'ciclo' ? i / n : 0;
    hip.push([(p.x - h0.x - travel.x * k) / leg, (p.y - (type === 'ciclo' ? travel.y * k : 0)) / stand, (p.z - h0.z - travel.z * k) / leg]);
  }
  const iq = new Int16Array(n * J.length * 4), ih = new Int16Array(n * 3);
  for (let i = 0; i < n; i++) for (let j = 0; j < J.length; j++) q[j][i].toArray().forEach((v, c) => (iq[(i * J.length + j) * 4 + c] = Math.round(v * 32767)));
  hip.forEach((h, i) => h.forEach((v, c) => (ih[i * 3 + c] = Math.round(v * 8192))));
  out[name] = { n, fps: Math.round(fps * 100) / 100, tipo: type, vel: type === 'ciclo' ? +((Math.hypot(travel.x, travel.z) / leg / n) * fps).toFixed(3) : 0, q: Buffer.from(iq.buffer).toString('base64'), h: Buffer.from(ih.buffer).toString('base64') };
  console.log(name, n, 'cuadros', (n / fps).toFixed(2), 's', 'vel', out[name].vel);
}
const by = Object.fromEntries(src.joints.map((j) => [j.name, j]));
const rest = Object.fromEntries(J.filter((j) => j[2]).map(([k, , c]) => [k, by[c].off.clone().normalize().toArray().map((v) => +v.toFixed(4))]));
fs.writeFileSync(
  path.join(__dirname, '../juego/src/captura_datos.js'),
  `// Generado por tools/captura.js. Movimientos de personas reales: Carnegie Mellon Graphics Lab Motion\n// Capture Database (mocap.cs.cmu.edu), base creada con apoyo de NSF EIA-0196217. Uso libre.\n// q: giro de cada hueso en el mundo por cuadro · h: cadera · vel: largos de pierna por segundo\nV.CapturaDatos = {\n  huesos: ${JSON.stringify(J.map((j) => j[0]))},\n  reposo: ${JSON.stringify(rest)},\n  clips: {\n${Object.entries(out).map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`).join('\n')}\n  },\n};\n`
);
