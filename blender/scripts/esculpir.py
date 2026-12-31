"""Escultura por volúmenes para Ecos de Valdoria: monstruos, mascotas, NPC, armas y objetos.

Cada figura (Fig) tiene huesos y piezas. Una pieza es un volumen: suma de formas que se funden entre
sí como arcilla (k = cuánto se funden), con un relieve tallado encima (pelaje, lana, piedra, corteza…).
OpenVDB la convierte en malla, Blender la reduce protegiendo la forma, y los vértices se vuelven a
pegar al volumen original para que las normales conserven el detalle fino. El color, la sombra de
los rincones y los pesos de cada hueso salen de la misma fórmula.

Ejes: los del juego (x = izquierda del personaje, y = arriba, z = adelante), en metros. En el .blend
las figuras se ven de pie. Los huesos no llevan giro propio, así las animaciones del juego
(rotation.x de brazos y patas) funcionan igual que con las figuras antiguas.
"""
import json
import math
import struct

import numpy as np

F = np.float32


def rgb(h):
    return np.array([(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255], F)


def tono(h, k):
    """Color más oscuro (k<1) o más claro (k>1)."""
    c = rgb(h)
    c = c * k if k <= 1 else 1 - (1 - c) * (2 - k)
    r, g, b = (np.clip(c, 0, 1) * 255).astype(int)
    return int(r) << 16 | int(g) << 8 | int(b)


def giro(r):
    x, y, z = r
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return (X @ Y @ Z).astype(F)


# ---------- Ruido ----------
def _hash(i, s=0):
    i = i.astype(np.int64)
    n = (i[..., 0] * 73856093) ^ (i[..., 1] * 19349663) ^ (i[..., 2] * 83492791) ^ (s * 2654435)
    n = (n ^ (n >> 13)) * 1274126177 & 0x7FFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFF).astype(F) / 65535


def ruido(p, s=0):
    i = np.floor(p)
    f = p - i
    f = f * f * (3 - 2 * f)
    r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
                r = r + w * _hash(i + np.array([a, b, c]), s)
    return r


def fbm(p, s=0, n=3):
    r, a = 0, 0.5
    for o in range(n):
        r = r + a * ruido(p * 2 ** o, s + o)
        a *= 0.5
    return r / (1 - 0.5 ** n)


def celdas(p, s=0):
    """Distancias a los dos puntos más cercanos y número al azar de la celda."""
    i = np.floor(p)
    d1 = np.full(len(p), 9, F)
    d2 = d1.copy()
    id_ = np.zeros(len(p), F)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                q = i + np.array([a, b, c])
                o = np.stack([_hash(q, s + 1), _hash(q, s + 2), _hash(q, s + 3)], 1)
                d = np.linalg.norm(q + o * 0.8 + 0.1 - p, axis=1)
                n = d < d1
                d2 = np.where(n, d1, np.minimum(d2, d))
                id_ = np.where(n, _hash(q, s + 4), id_)
                d1 = np.where(n, d, d1)
    return d1, d2, id_


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Relieves: cuánto se levanta la superficie (−1..1). P en metros, e = escala del dibujo
def _pelaje(P, e):
    q = P * np.array([9, 3.2, 9], F) * e
    q = q + (ruido(q * 0.5, 7)[:, None] - 0.5) * 1.2
    q[:, 1] += (ruido(P * 5 * e, 3) - 0.5) * 2
    d1, d2, r = celdas(q, 1)
    return (0.62 - d1) * 1.5 + (r - 0.5) * 0.7 + (ruido(P * np.array([42, 9, 42], F) * e, 5) - 0.5) * 0.5


def _lana(P, e):
    d1, d2, r = celdas(P * 5.2 * e, 2)
    return 1 - 1.7 * d1 * d1 + (ruido(P * 22 * e, 4) - 0.5) * 0.35


def _piedra(P, e):
    q = P * 3.1 * e + (fbm(P * 4 * e, 5, 2)[:, None] - 0.5) * 0.5
    d1, d2, r = celdas(q, 3)
    return (r - 0.5) * 0.9 - (1 - sm(0.0, 0.13, d2 - d1)) * 1.3 + (fbm(P * 13 * e, 8) - 0.5) * 0.7


def _corteza(P, e):
    q = P * np.array([8, 1.5, 8], F) * e
    q = q + (fbm(P * 3 * e, 2, 2)[:, None] - 0.5) * 1.6
    return np.abs(ruido(q, 4) - 0.5) * 3.2 - 0.8 + (fbm(P * 16 * e, 6, 2) - 0.5) * 0.5


def _escamas(P, e):
    a = np.arctan2(P[:, 0], P[:, 1] + 0.0) * 5
    q = np.stack([P[:, 0] * 11, P[:, 1] * 11, P[:, 2] * 11], 1) * e
    d1, d2, r = celdas(q, 6)
    return sm(0.0, 0.35, d2 - d1) * 1.1 - 0.55 + (0.5 - d1) * 0.5


def _pliegues(P, e):
    a = np.arctan2(P[:, 0], P[:, 2])
    y = P[:, 1]
    return np.sin(a * 11 * e + ruido(np.stack([a * 2, y * 2.2, y * 0], 1), 3) * 5) * (0.5 + 0.5 * np.clip(1.2 - y, 0, 1)) * 0.7


def _vendas(P, e):
    y = P[:, 1] * 9 * e + P[:, 0] * 2.2 + np.sin(P[:, 2] * 5 + P[:, 1] * 3) * 0.5 + ruido(P * 3, 2) * 0.7
    f = y - np.floor(y)
    return f * 1.3 - 0.65 - (1 - sm(0, 0.1, f)) * 0.8


def _suave(P, e):
    return (fbm(P * 5 * e, 9, 2) - 0.5) * 1.4


def _hojas(P, e):
    d1, d2, r = celdas(P * np.array([7, 9, 7], F) * e, 8)
    return (0.75 - d1) * 1.7 + (r - 0.5) * 1.1


def _magma(P, e):
    d1, d2, r = celdas(P * 3.6 * e + (fbm(P * 5, 1, 2)[:, None] - 0.5) * 0.7, 3)
    return sm(0.02, 0.2, d2 - d1) * 1.6 - 1 + (r - 0.5) * 0.7


RELIEVES = {k[1:]: v for k, v in list(globals().items()) if k in ("_pelaje", "_lana", "_piedra", "_corteza", "_escamas", "_pliegues", "_vendas", "_suave", "_hojas", "_magma")}


# ---------- Formas ----------
class Forma:
    def __init__(s, fn, c, r, col, hueso, k, resta, radio, col2=None, eje=None):
        s.fn, s.c, s.R, s.col, s.hueso, s.k, s.resta, s.radio = fn, np.array(c, F), giro(r) if any(r) else None, rgb(col), hueso, k, resta, radio
        s.col2 = None if col2 is None else rgb(col2)
        s.eje = eje  # (desde, hasta) en y local para pasar de col a col2

    def loc(s, P):
        q = P - s.c
        return q @ s.R if s.R is not None else q

    def d(s, P):
        return s.fn(s.loc(P)).astype(F)

    def color(s, P):
        if s.col2 is None:
            return s.col[None]
        a, b = s.eje
        t = sm(0, 1, (s.loc(P)[:, 1] - a) / (b - a))[:, None]
        return s.col * (1 - t) + s.col2 * t


def _poli(pts):
    A = np.array(pts, F)
    B = np.roll(A, -1, 0)

    def f(q):
        d = np.full(len(q), 1e9, F)
        dentro = np.zeros(len(q), bool)
        for a, b in zip(A, B):
            e = b - a
            w = q - a
            t = np.clip((w @ e) / (e @ e + 1e-9), 0, 1)
            d = np.minimum(d, np.linalg.norm(w - t[:, None] * e, axis=1))
            cr = (a[1] > q[:, 1]) != (b[1] > q[:, 1])
            with np.errstate(divide="ignore", invalid="ignore"):
                x = a[0] + (q[:, 1] - a[1]) * (e[0]) / (e[1] if e[1] else 1e-9)
            dentro ^= cr & (q[:, 0] < x)
        return np.where(dentro, -d, d)
    return f


def curva(pts, n=10):
    """Contorno suavizado (Catmull-Rom cerrado) para alas, orejas y hojas."""
    P = [np.array(p, float) for p in pts]
    out = []
    for i in range(len(P)):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for t in np.arange(n) / n:
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    return out


class Pieza:
    """Un volumen de un solo material. tipo: piel, tela, cuero, pelo, metal, escama, piedra, hueso,
    ojo, luz (emite), gel (transparente)."""

    def __init__(s, fig, tipo, k=0.06, relieve=None, amp=0.0, e=1.0, paso=None, peso=1.0, pinta=None):
        s.fig, s.tipo, s.k, s.relieve, s.amp, s.e, s.paso, s.peso, s.pinta = fig, tipo, k, relieve, amp, e, paso, peso, pinta
        s.formas = []

    def _mas(s, fn, c, r, col, hueso, k, resta, radio, sim, **kw):
        s.formas.append(Forma(fn, c, r, col, hueso, s.k if k is None else k, resta, radio, **kw))
        if sim:
            c2, r2 = (-c[0], c[1], c[2]), (r[0], -r[1], -r[2])
            h2 = s.fig.espejo(hueso)
            f2 = lambda q: fn(q * np.array([-1, 1, 1], F))
            s.formas.append(Forma(f2, c2, r2, col, h2, s.k if k is None else k, resta, radio, **kw))
        return s

    def elip(s, c, r, col, h, rot=(0, 0, 0), k=None, resta=False, sim=False, **kw):
        r = np.array(r if hasattr(r, "__len__") else (r, r, r), F)

        def fn(q):
            k0 = np.linalg.norm(q / r, axis=1)
            k1 = np.linalg.norm(q / (r * r), axis=1)
            return np.where(k0 < 1e-3, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
        return s._mas(fn, c, rot, col, h, k, resta, r.max(), sim, **kw)

    def caja(s, c, m, col, h, rot=(0, 0, 0), rd=0.05, k=None, resta=False, sim=False, afina=0.0, **kw):
        """m = medidas completas; rd = borde redondeado; afina: cuánto se angosta hacia arriba."""
        b = np.array(m, F) / 2
        rd = min(rd, b.min() * 0.98)

        def fn(q):
            if afina:
                t = 1 - afina * (q[:, 1:2] / (2 * b[1]) + 0.5)
                q = np.concatenate([q[:, :1] / t, q[:, 1:2], q[:, 2:] / t], 1)
            a = np.abs(q) - (b - rd)
            d = np.linalg.norm(np.maximum(a, 0), axis=1) + np.minimum(a.max(1), 0) - rd
            return d * (1 - abs(afina) * 0.6)
        return s._mas(fn, c, rot, col, h, k, resta, float(np.linalg.norm(b)) * (1 + max(0, -afina)), sim, **kw)

    def caps(s, a, b, ra, rb, col, h, k=None, resta=False, sim=False, **kw):
        """Cápsula de a hasta b con radios distintos (patas, brazos, cuernos)."""
        a, b = np.array(a, F), np.array(b, F)
        m = (a + b) / 2
        A, B = a - m, b - m
        e = B - A
        L = float(e @ e) + 1e-9
        inc = max(0.4, math.sqrt(max(0.05, 1 - min(0.95, (ra - rb) ** 2 / L))))

        def fn(q):
            t = np.clip(((q - A) @ e) / L, 0, 1)
            return (np.linalg.norm(q - A - t[:, None] * e, axis=1) - (ra + (rb - ra) * t)) * inc
        return s._mas(fn, tuple(m), (0, 0, 0), col, h, k, resta, float(np.linalg.norm(e)) / 2 + max(ra, rb), sim, **kw)

    def tubo(s, pts, radios, col, h, k=None, sim=False, **kw):
        """Varias cápsulas seguidas. h puede ser un hueso o uno por tramo."""
        if len(pts) == 3 and max(radios) < 0.035:  # trazo fino (bocas, antenas): curva suave
            P, Rr, C, H, n = [np.array(p, float) for p in pts], list(radios), col, h, 8
            m = 2 * P[1] - (P[0] + P[2]) / 2
            T = np.linspace(0, 1, n + 1)
            pts = [tuple((1 - t) ** 2 * P[0] + 2 * t * (1 - t) * m + t * t * P[2]) for t in T]
            radios = [float(np.interp(t, (0, 0.5, 1), Rr)) for t in T]
            col = [C[int(i >= n / 2)] for i in range(n)] if isinstance(C, (list, tuple)) else C
            h = [H[int(i >= n / 2)] for i in range(n)] if isinstance(H, (list, tuple)) else H
        for i in range(len(pts) - 1):
            s.caps(pts[i], pts[i + 1], radios[i], radios[i + 1], col[i] if isinstance(col, (list, tuple)) else col, h[i] if isinstance(h, (list, tuple)) else h, k=k, sim=sim, **kw)
        return s

    def toro(s, c, R, r, col, h, rot=(0, 0, 0), k=None, sim=False, **kw):
        """Aro acostado (eje y)."""
        fn = lambda q: np.hypot(np.hypot(q[:, 0], q[:, 2]) - R, q[:, 1]) - r
        return s._mas(fn, c, rot, col, h, k, False, R + r, sim, **kw)

    def cil(s, c, r, alto, col, h, rot=(0, 0, 0), rd=0.02, r2=None, k=None, resta=False, sim=False, **kw):
        """Cilindro o cono cortado: r abajo, r2 arriba."""
        r2 = r if r2 is None else r2

        def fn(q):
            t = np.clip(q[:, 1] / alto + 0.5, 0, 1)
            R = r + (r2 - r) * t
            x = np.hypot(q[:, 0], q[:, 2]) - R + rd
            y = np.abs(q[:, 1]) - alto / 2 + rd
            i = 1 / math.hypot(1, (r2 - r) / alto)
            return (np.hypot(np.maximum(x, 0), np.maximum(y, 0)) + np.minimum(np.maximum(x, y), 0) - rd) * i
        return s._mas(fn, c, rot, col, h, k, resta, math.hypot(max(r, r2), alto / 2), sim, **kw)

    def gema(s, c, r, col, h, rot=(0, 0, 0), k=None, sim=False, lados=6, **kw):
        """Cristal de puntas: r = (ancho, medio alto)."""
        w, a = r
        n = []
        for i in range(lados):
            t = 2 * math.pi * i / lados
            for sg in (1, -1):
                v = np.array([math.cos(t) * a, sg * w, math.sin(t) * a])
                n.append(v / np.linalg.norm(v))
        N = np.array(n, F)
        o = w * a / math.hypot(w, a)
        cuerpo = np.array([[math.cos(2 * math.pi * i / lados), 0, math.sin(2 * math.pi * i / lados)] for i in range(lados)], F)
        fn = lambda q: np.maximum((q @ N.T).max(1) - o * 1.0, (q @ cuerpo.T).max(1) - w * 0.72)
        return s._mas(fn, c, rot, col, h, k, False, max(w, a), sim, **kw)

    def placa(s, c, pts, grueso, col, h, rot=(0, 0, 0), curva_z=0.0, k=None, sim=False, lomo=0.0, **kw):
        """Lámina con contorno en el plano xy local. curva_z: cuánto se arquea; lomo: más gruesa al centro."""
        f = _poli(pts)
        R = float(np.abs(np.array(pts)).max() * 1.45)

        def fn(q):
            d2 = f(q[:, :2])
            z = q[:, 2] - curva_z * (q[:, 0] ** 2 + q[:, 1] ** 2)
            g = grueso / 2 + lomo * np.clip(-d2, 0, 0.4)
            y = np.abs(z) - g
            return (np.hypot(np.maximum(d2 + grueso * 0.4, 0), np.maximum(y + grueso * 0.4, 0)) + np.minimum(np.maximum(d2, y) + grueso * 0.4, 0) - grueso * 0.4) * (0.8 if curva_z or lomo else 1)
        return s._mas(fn, c, rot, col, h, k, False, R, sim, **kw)

    # ---- evaluación
    def _base(s, P):
        d = np.full(len(P), 1e3, F)
        for f in s.formas:
            x = f.d(P)
            k = max(f.k, 1e-4)
            if f.resta:
                h = np.clip(0.5 - 0.5 * (d + x) / k, 0, 1)
                d = d * (1 - h) - x * h + k * h * (1 - h)
            else:
                h = np.clip(0.5 + 0.5 * (d - x) / k, 0, 1)
                d = d * (1 - h) + x * h - k * h * (1 - h)
        return d

    def d(s, P):
        out = np.empty(len(P), F)
        for i in range(0, len(P), 400000):
            Q = P[i:i + 400000]
            d = s._base(Q)
            if s.relieve:
                m = np.abs(d) < s.amp * 4 + 0.02
                if m.any():
                    d[m] -= RELIEVES[s.relieve](Q[m], s.e).astype(F) * s.amp
            out[i:i + 400000] = d
        return out

    def caja_total(s):
        a = np.min([f.c - f.radio for f in s.formas if not f.resta], 0)
        b = np.max([f.c + f.radio for f in s.formas if not f.resta], 0)
        g = s.amp * 2 + 0.04
        return a - g, b + g

    def grad(s, P, e=0.004):
        n = np.stack([s.d(P + np.eye(3, dtype=F)[i] * e) - s.d(P - np.eye(3, dtype=F)[i] * e) for i in range(3)], 1)
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)

    def tintes(s, P, sc, sh, idx):
        """Color y peso de cada hueso: manda la forma más cercana y se mezclan en las uniones."""
        fs = [f for f in s.formas if not f.resta]
        D = np.stack([f.d(P) for f in fs], 1)
        D -= D.min(1, keepdims=True)
        wc = np.exp(-D / sc)
        wc /= wc.sum(1, keepdims=True)
        C = sum(wc[:, i:i + 1] * f.color(P) for i, f in enumerate(fs))
        W = np.zeros((len(P), len(idx)), F)
        wh = np.exp(-D / sh)
        for i, f in enumerate(fs):
            W[:, idx[f.hueso]] += wh[:, i]
        return C, W


class Fig:
    def __init__(s, nombre, tris=5200):
        s.nombre, s.tris = nombre, tris
        s.huesos = [("rig", None, (0.0, 0.0, 0.0))]
        s.piezas = []
        s.extra = {}
        s.puntos = {}

    def hueso(s, n, padre, p, sim=False):
        """sim: crea también el del otro lado (termina en L / R o empieza con l / r)."""
        s.huesos.append((n, padre, tuple(float(v) for v in p)))
        if sim:
            s.huesos.append((s.espejo(n), s.espejo(padre), (-float(p[0]), float(p[1]), float(p[2]))))
        return n

    @staticmethod
    def espejo(n):
        if n.endswith("L"):
            return n[:-1] + "R"
        if n.startswith("l") and n[1:2].isupper():
            return "r" + n[1:]
        return n

    def pieza(s, tipo, **kw):
        p = Pieza(s, tipo, **kw)
        s.piezas.append(p)
        return p

    def ojos(s, x, y, z, r, h="head", col=0x15110D, brillo=True, blanco=None, alto=1.25, iris=None):
        """Ojos húmedos con chispa de luz. blanco: con globo ocular."""
        s.ojo = (x, y, z, r, h, alto, bool(blanco))
        o = s.pieza("ojo", k=0.001, peso=2.2)
        if blanco:
            o.elip((x, y, z - r * 0.62), (r * 1.5, r * 1.5 * alto * 0.9, r), blanco, h, sim=True)
        if iris:
            o.elip((x, y, z), (r * 1.05, r * 1.05 * alto, r * 0.68), iris, h, sim=True)
        o.elip((x, y, z + (r * 0.12 if iris else 0)), (r * (0.72 if iris else 1), r * alto * (0.72 if iris else 1), r * 0.7), col, h, sim=True)
        if brillo:
            for sx in (1, -1):
                o.elip((sx * x + r * 0.32, y + r * alto * 0.42, z + r * (0.66 if iris else 0.54)), r * 0.3, 0xFFFFFF, h)
        return o

    def parpados(s, x, y, z, r, col, tipo="piel", h="head"):
        """Párpados: gorritos sobre los ojos con su bisagra arriba. El juego los estira para parpadear
        (V.Vida); aplastados quedan como el borde del ojo."""
        s.hueso("parpL", h, (-x, y + r[1], z), sim=True)
        p = s.pieza(tipo, k=0.001, peso=1.4)
        p.elip((-x, y, z), r, col, "parpL", sim=True)
        return p


# ---------- Malla ----------
def _reduce(co, tri, n):
    import bpy
    me = bpy.data.meshes.new("tmp")
    me.from_pydata(co.tolist(), [], tri.tolist())
    ob = bpy.data.objects.new("tmp", me)
    bpy.context.scene.collection.objects.link(ob)
    if len(tri) > n:
        m = ob.modifiers.new("d", "DECIMATE")
        m.ratio = n / len(tri)
        m.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    r = ev.to_mesh()
    r.calc_loop_triangles()
    c = np.empty(len(r.vertices) * 3, F)
    r.vertices.foreach_get("co", c)
    t = np.empty(len(r.loop_triangles) * 3, np.int32)
    r.loop_triangles.foreach_get("vertices", t)
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return c.reshape(-1, 3), t.reshape(-1, 3)


def _extrae(p, paso):
    import openvdb
    a, b = p.caja_total()
    n = np.maximum(np.ceil((b - a) / paso).astype(int) + 1, 4)
    ejes = [a[i] + np.arange(n[i]) * paso for i in range(3)]
    G = np.stack(np.meshgrid(*ejes, indexing="ij"), -1).reshape(-1, 3).astype(F)
    # Primero una malla 4 veces más gruesa: solo se calcula fino cerca de la superficie
    m = (n + 6) // 4 + 1
    g4 = np.stack(np.meshgrid(*[a[i] + np.arange(m[i]) * paso * 4 for i in range(3)], indexing="ij"), -1).reshape(-1, 3).astype(F)
    d4 = p.d(g4).reshape(m)
    i4 = [np.minimum((np.arange(n[i]) + 2) // 4, m[i] - 1) for i in range(3)]
    D = d4[np.ix_(*i4)].reshape(-1).copy()
    cerca = np.abs(D) < paso * 7 + p.amp * 3
    D[cerca] = p.d(G[cerca])
    D = D.reshape(n)
    g = openvdb.FloatGrid(background=float(paso * 6))
    g.copyFromArray(np.clip(D, -paso * 6, paso * 6).astype(np.float32))
    v, q = g.convertToQuads(0.0)
    if len(q) == 0:
        raise RuntimeError(f"{p.fig.nombre}: pieza {p.tipo} vacía")
    v = v.astype(F) * paso + a.astype(F)
    t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]).astype(np.int32)
    # Que las caras miren hacia afuera
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    m = t[::max(1, len(t) // 400)]
    c = v[m].mean(1)
    if (np.einsum("ij,ij->i", p.grad(c), np.cross(v[m[:, 1]] - v[m[:, 0]], v[m[:, 2]] - v[m[:, 0]]))).sum() < 0:
        t = t[:, ::-1]
    return v, t, float(np.linalg.norm(fn, axis=1).sum() / 2)


def construye(fig, lod=0.24):
    """[{tipo, co, no, col, j, w, tri}] por pieza, para el nivel completo y el lejano."""
    idx = {h[0]: i for i, h in enumerate(fig.huesos)}
    fig.piezas = [p for p in fig.piezas if p.formas]
    tam = max(1e-3, float(np.max([p.caja_total()[1] - p.caja_total()[0] for p in fig.piezas])))
    crudas = []
    for p in fig.piezas:
        a, b = p.caja_total()
        paso = p.paso or float(np.clip((b - a).max() / 84, 0.006, 0.024) if tam < 6 else (b - a).max() / 90)
        crudas.append(_extrae(p, paso))
    # Se quitan las caras escondidas dentro de otras piezas
    opacas = [q for q in fig.piezas if q.tipo != "gel"]
    limpias = []
    for p, (v, t, _) in zip(fig.piezas, crudas):
        tapado = np.zeros(len(v), bool)
        for q in opacas:
            if q is p:
                continue
            a, b = q.caja_total()
            m = ((v > a) & (v < b)).all(1)
            if m.any():
                tapado[np.where(m)[0][q.d(v[m]) < -0.03]] = True
        t = t[~tapado[t].all(1)]
        ar = float(np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1).sum() / 2) if len(t) else 0
        limpias.append((v, t, ar))
    tot = sum(math.sqrt(ar) * ar ** 0.25 * p.peso for p, (_, _, ar) in zip(fig.piezas, limpias)) or 1
    niveles = []
    for f in (1.0, lod):
        out = []
        for p, (v, t, ar) in zip(fig.piezas, limpias):
            if not len(t):
                continue
            n = int(max(40 if f == 1 else 12, fig.tris * f * math.sqrt(ar) * ar ** 0.25 * p.peso / tot))
            c, tr = _reduce(v, t, n)
            us, inv = np.unique(tr, return_inverse=True)
            c, tr = c[us], inv.reshape(-1, 3).astype(np.int32)
            for _ in range(2):
                dd = np.clip(p.d(c), -0.03, 0.03)
                c = c - p.grad(c) * dd[:, None] * 0.8
            no = p.grad(c, 0.006 if f == 1 else 0.014)
            C, W = p.tintes(c, 0.0015 if p.tipo == "ojo" else 0.010, 0.035, idx)
            if p.pinta:
                C = np.clip(p.pinta(c, no, C), 0, 1)
            # Sombra de los rincones y hueco del relieve
            if p.tipo not in ("luz", "gel", "ojo"):
                ao = np.ones(len(c), F)
                for dist, fz in ((0.05, 0.35), (0.14, 0.45)):
                    q = c + no * dist
                    m = np.min([np.minimum(o.d(q), dist) for o in opacas if o.tipo != "luz"], 0)
                    ao -= fz * np.clip(1 - m / dist, 0, 1)
                if p.relieve:
                    ao *= 0.93 + 0.12 * np.clip(RELIEVES[p.relieve](c, p.e), -1, 1)
                C = C * (0.56 + 0.44 * np.clip(ao, 0, 1.06))[:, None]
            o4 = np.argsort(-W, 1)[:, :4]
            w4 = np.take_along_axis(W, o4, 1)
            if w4.shape[1] < 4:
                g = 4 - w4.shape[1]
                w4 = np.pad(w4, ((0, 0), (0, g)))
                o4 = np.pad(o4, ((0, 0), (0, g)))
            w4 = w4 / np.maximum(w4.sum(1, keepdims=True), 1e-9)
            w8 = np.round(w4 * 255).astype(int)
            w8[:, 0] += 255 - w8.sum(1)
            o4 = np.where(w8 > 0, o4, 0)
            out.append(dict(tipo=p.tipo, co=c.astype(F), no=no.astype(F), col=np.clip(C, 0, 1), j=o4.astype(np.uint8), w=w8.clip(0, 255).astype(np.uint8), tri=tr))
        niveles.append(out)
    return niveles


def _une(piezas):
    """Junta las piezas del mismo material en una sola."""
    d = {}
    for p in piezas:
        d.setdefault(p["tipo"], []).append(p)
    out = []
    for tipo, l in d.items():
        b, tr = 0, []
        for p in l:
            tr.append(p["tri"] + b)
            b += len(p["co"])
        out.append(dict(tipo=tipo, tri=np.concatenate(tr), **{k: np.concatenate([p[k] for p in l]) for k in ("co", "no", "col", "j", "w")}))
    return out


def escribe_glb(fig, niveles, ruta):
    """GLB estándar: una malla por nivel ('cerca' y 'lejos'), un material por tipo."""
    buf, vistas, acc, mats, mallas, nodos = bytearray(), [], [], [], [], []

    def vista(a, tipo, comp, norm=False, destino=34962, mm=False):
        while len(buf) % 4:
            buf.append(0)
        b = a.tobytes()
        vistas.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(b), "target": destino, **({"byteStride": a.itemsize * a.shape[1]} if a.ndim > 1 and destino == 34962 else {})})
        buf.extend(b)
        x = {"bufferView": len(vistas) - 1, "componentType": comp, "count": len(a), "type": tipo}
        if norm:
            x["normalized"] = True
        if mm:
            x["min"], x["max"] = [float(v) for v in a.min(0)], [float(v) for v in a.max(0)]
        acc.append(x)
        return len(acc) - 1
    mat = {}
    h = fig.huesos
    ix = {b[0]: i for i, b in enumerate(h)}
    for b in h:
        q = h[ix[b[1]]][2] if b[1] else (0, 0, 0)
        nodos.append({"name": b[0], "translation": [b[2][i] - q[i] for i in range(3)], "children": [i for i, c in enumerate(h) if c[1] == b[0]]})
    for n in nodos:
        if not n["children"]:
            del n["children"]
    for nom, piezas in zip(("cerca", "lejos"), niveles):
        pr = []
        for p in _une(piezas):
            if p["tipo"] not in mat:
                mat[p["tipo"]] = len(mats)
                mats.append({"name": p["tipo"], "pbrMetallicRoughness": {"metallicFactor": 0.0, "roughnessFactor": 0.8}})
            n8 = np.pad(np.round(np.clip(p["no"], -1, 1) * 127).astype(np.int8), ((0, 0), (0, 1)))
            c8 = np.pad(np.round(p["col"] * 255).astype(np.uint8), ((0, 0), (0, 1)), constant_values=255)
            chico = len(p["co"]) < 65535
            pr.append({"attributes": {
                "POSITION": vista(p["co"], "VEC3", 5126, mm=True),
                "NORMAL": len(acc), "COLOR_0": 0, "JOINTS_0": 0, "WEIGHTS_0": 0}, "material": mat[p["tipo"]]})
            at = pr[-1]["attributes"]
            # la normal va en bytes (KHR_mesh_quantization)
            while len(buf) % 4:
                buf.append(0)
            vistas.append({"buffer": 0, "byteOffset": len(buf), "byteLength": n8.nbytes, "byteStride": 4, "target": 34962})
            buf.extend(n8.tobytes())
            acc.append({"bufferView": len(vistas) - 1, "componentType": 5120, "normalized": True, "count": len(n8), "type": "VEC3"})
            at["NORMAL"] = len(acc) - 1
            at["COLOR_0"] = vista(c8, "VEC4", 5121, True)
            at["JOINTS_0"] = vista(p["j"], "VEC4", 5121)
            at["WEIGHTS_0"] = vista(p["w"], "VEC4", 5121, True)
            pr[-1]["indices"] = vista(p["tri"].reshape(-1).astype(np.uint16 if chico else np.uint32), "SCALAR", 5123 if chico else 5125, destino=34963)
        mallas.append({"name": nom, "primitives": pr})
    ib = np.tile(np.eye(4, dtype=F), (len(h), 1, 1))
    for i, b in enumerate(h):
        ib[i, 3, :3] = [-v for v in b[2]]
    while len(buf) % 4:
        buf.append(0)
    vistas.append({"buffer": 0, "byteOffset": len(buf), "byteLength": ib.nbytes})
    buf.extend(ib.tobytes())
    acc.append({"bufferView": len(vistas) - 1, "componentType": 5126, "count": len(h), "type": "MAT4"})
    for i, m in enumerate(mallas):
        nodos.append({"name": m["name"], "mesh": i, "skin": 0})
    while len(buf) % 4:
        buf.append(0)
    j = {"asset": {"version": "2.0", "generator": "Ecos de Valdoria · esculpir.py"}, "extensionsUsed": ["KHR_mesh_quantization"], "extensionsRequired": ["KHR_mesh_quantization"],
         "scene": 0, "scenes": [{"nodes": [0] + list(range(len(h), len(h) + len(mallas)))}], "nodes": nodos, "meshes": mallas, "materials": mats,
         "skins": [{"joints": list(range(len(h))), "inverseBindMatrices": len(acc) - 1, "skeleton": 0}], "accessors": acc, "bufferViews": vistas, "buffers": [{"byteLength": len(buf)}]}
    t = json.dumps(j, separators=(",", ":"), ensure_ascii=False).encode()
    t += b" " * (-len(t) % 4)
    with open(ruta, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(buf)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(buf), 0x004E4942) + bytes(buf))
    return 28 + len(t) + len(buf)


def al_blend(fig, piezas, lugar=(0, 0, 0)):
    """Deja la figura en la escena de Blender, con esqueleto, pesos y color, para retocarla a mano."""
    import bpy
    col = bpy.data.collections.new(fig.nombre)
    bpy.context.scene.collection.children.link(col)
    ar = bpy.data.armatures.new(fig.nombre + "_huesos")
    ao = bpy.data.objects.new(fig.nombre + "_huesos", ar)
    col.objects.link(ao)
    ao.location = lugar
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    for n, padre, p in fig.huesos:
        b = ar.edit_bones.new(n)
        b.head = (p[0], -p[2], p[1])
        b.tail = (p[0], -p[2], p[1] + 0.12)
        if padre:
            b.parent = ar.edit_bones[padre]
    bpy.ops.object.mode_set(mode="OBJECT")
    for p in _une(piezas):
        me = bpy.data.meshes.new(f"{fig.nombre}_{p['tipo']}")
        co = p["co"][:, [0, 2, 1]] * np.array([1, -1, 1], F)
        me.from_pydata(co.tolist(), [], p["tri"].tolist())
        me.normals_split_custom_set_from_vertices((p["no"][:, [0, 2, 1]] * np.array([1, -1, 1], F)).tolist())
        a = me.color_attributes.new("Color", "BYTE_COLOR", "POINT")
        a.data.foreach_set("color_srgb", np.pad(p["col"], ((0, 0), (0, 1)), constant_values=1).astype(F).reshape(-1))
        m = bpy.data.materials.get(p["tipo"]) or _material(p["tipo"])
        me.materials.append(m)
        ob = bpy.data.objects.new(me.name, me)
        col.objects.link(ob)
        ob.parent = ao
        for i, h in enumerate(fig.huesos):
            w = (p["w"] * (p["j"] == i)).max(1)
            if w.any():
                g = ob.vertex_groups.new(name=h[0])
                for v in np.unique(w[w > 0]):
                    g.add(np.where(w == v)[0].tolist(), float(v) / 255, "REPLACE")
        ob.modifiers.new("Huesos", "ARMATURE").object = ao


def _material(tipo):
    import bpy
    m = bpy.data.materials.new(tipo)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    v = nt.nodes.new("ShaderNodeVertexColor")
    v.layer_name = "Color"
    nt.links.new(v.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = {"ojo": 0.08, "metal": 0.35, "gel": 0.1, "escama": 0.45}.get(tipo, 0.8)
    if tipo == "luz":
        nt.links.new(v.outputs[0], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 1.5
    if tipo in ("piel", "gel"):
        b.inputs["Subsurface Weight"].default_value = 0.2
    return m
