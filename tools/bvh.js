// Lector de capturas de movimiento BVH: devuelve posiciones y giros de cada articulación por cuadro.
const fs = require('fs');
const THREE = require('../juego/vendor/three.min.js');
const D = Math.PI / 180;

function read(file, fps = 30) {
  const tok = fs.readFileSync(file, 'utf8').split(/\s+/);
  let i = 0;
  const joints = [], stack = [];
  let cur = null;
  for (; tok[i] !== 'MOTION'; i++) {
    const t = tok[i];
    if (t === 'ROOT' || t === 'JOINT') { cur = { name: tok[++i], parent: stack.length ? stack[stack.length - 1] : -1, end: null }; joints.push(cur); }
    else if (t === 'End') { cur = { fin: joints[stack[stack.length - 1]] }; }
    else if (t === '{') stack.push(cur.fin ? -9 : joints.indexOf(cur));
    else if (t === '}') stack.pop();
    else if (t === 'OFFSET') { const v = new THREE.Vector3(+tok[i + 1], +tok[i + 2], +tok[i + 3]); if (cur.fin) cur.fin.end = v; else cur.off = v; i += 3; }
    else if (t === 'CHANNELS') { cur.ch = tok.slice(i + 2, i + 2 + +tok[i + 1]); i += 1 + +tok[i + 1]; }
  }
  const n = +tok[i + 2], dt = +tok[i + 5];
  i += 6;
  const w = joints.reduce((s, j) => s + j.ch.length, 0), step = Math.round(1 / fps / dt), frames = [];
  const AX = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) }, q = new THREE.Quaternion();
  for (let f = 0; f < n; f += step) {
    let k = i + f * w;
    const P = {}, Q = {};
    for (const j of joints) {
      const r = new THREE.Quaternion(), p = j.off.clone();
      for (const c of j.ch) {
        const v = +tok[k++];
        if (c.endsWith('position')) p[c[0].toLowerCase()] = v;
        else r.multiply(q.setFromAxisAngle(AX[c[0]], v * D));
      }
      const up = j.parent >= 0 ? joints[j.parent].name : null;
      Q[j.name] = up ? Q[up].clone().multiply(r) : r;
      P[j.name] = up ? p.applyQuaternion(Q[up]).add(P[up]) : p;
    }
    frames.push({ P, Q });
  }
  const leg = ['LeftLeg', 'LeftFoot'].reduce((s, n2) => s + joints.find((j) => j.name === n2).off.length(), 0);
  return { joints, frames, leg, fps: 1 / dt / step };
}
module.exports = { read, THREE };
