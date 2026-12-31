"""Armas y objetos del mundo, esculpidos. arma_<forma>: con la empuñadura en el origen y la punta
hacia +y. obj_<nombre>: apoyados en y = 0.
Tipos que el juego tiñe: 'hoja' (color del grado), 'muro' y 'tejado' (color de cada casa),
'ventana' (se enciende de noche)."""
import math

import numpy as np
from criaturas import MARFIL, NEGRO, ala_plumas, humanoide
from esculpir import RELIEVES, Fig, curva, fbm, sm, tono, _hash

FIGS = {}
ORO, MADERA, HIERRO, CUERO = 0xD8A84A, 0x7A5432, 0x9AA2AE, 0x4A3222
BL = 0xFFFFFF


def figura(fn):
    FIGS[fn.__name__] = fn
    return fn


# ---------- Relieves de construcción ----------
def _filas(u, y, ancho, alto, junta=0.05):
    """Piezas en filas trabadas: (distancia a la junta 0..1, al azar por pieza)."""
    fy = y / alto
    j = np.floor(fy)
    fu = u / ancho + 0.5 * (j % 2) + 0.13 * np.sin(j * 7.3)
    i = np.floor(fu)
    a, b = fy - j, fu - i
    r = _hash(np.stack([i, j, i * 0], -1), 5)
    d = np.minimum(np.minimum(b, 1 - b) * ancho, np.minimum(a, 1 - a) * alto)
    return sm(0, junta, d), r, a


def _cara(P):
    return np.where(np.abs(P[:, 0]) / 2.9 > np.abs(P[:, 2]) / 2.6, P[:, 2], P[:, 0])


def _tejas(P, e):
    m, r, a = _filas(_cara(P), P[:, 1], 0.42 / e, 0.30 / e)
    return (0.55 - a) * 1.3 * m - (1 - m) * 0.9 + (r - 0.5) * 0.7


def _tejas_redondas(P, e):
    ang = np.arctan2(P[:, 0], P[:, 2])
    m, r, a = _filas(ang, P[:, 1], math.pi / 9, 0.28 / e)
    return (0.55 - a) * 1.3 * m - (1 - m) * 0.9 + (r - 0.5) * 0.6


def _bloques(P, e):
    """Sillares alrededor de una torre, columna o arco."""
    ang = np.arctan2(P[:, 0], P[:, 2])
    m, r, _ = _filas(ang * 1.3, P[:, 1], 0.68 / e, 0.44 / e, 0.045)
    return m * 1.1 - 0.7 + (r - 0.5) * 0.5 + (fbm(P * 6, 3, 2) - 0.5) * 0.5


def _tablas(P, e):
    y = P[:, 1] / 0.24 * e
    f = y - np.floor(y)
    return sm(0, 0.12, np.minimum(f, 1 - f)) * 1.0 - 0.6 + (fbm(P * np.array([2, 26, 2]), 4, 2) - 0.5) * 0.7


def _veta(P, e):
    return (fbm(P * np.array([24, 2.2, 24]) * e, 4, 2) - 0.5) * 1.6


RELIEVES.update(tejas=_tejas, tejas_redondas=_tejas_redondas, bloques=_bloques, tablas=_tablas, veta=_veta)


# ---------- Armas ----------
def empunadura(f, largo=0.30, y=-0.07, D=ORO):
    c = f.pieza("cuero", k=0.004, peso=0.8)
    n = 5
    for i in range(n):
        c.toro((0, y - largo / 2 + largo * (i + 0.5) / n, 0), 0.024, 0.021, CUERO if i % 2 else 0x6A4830, "rig", rot=(0.18, 0, 0))
    c.caps((0, y - largo / 2, 0), (0, y + largo / 2, 0), 0.028, 0.028, CUERO, "rig")
    m = f.pieza("metal", k=0.02)
    m.elip((0, y - largo / 2 - 0.035, 0), (0.050, 0.045, 0.050), D, "rig")
    return m


def espada(f, L, ancho=0.105):
    m = empunadura(f)
    m.tubo([(0, 0.085, -0.19), (0, 0.10, 0), (0, 0.085, 0.19)], [0.038, 0.045, 0.038], ORO, "rig")
    m.elip((0, 0.10, -0.20), 0.050, ORO, "rig", sim=False)
    m.elip((0, 0.10, 0.20), 0.050, ORO, "rig")
    g = f.pieza("cristal", k=0.002, peso=0.7)
    g.elip((-0.035, 0.10, 0), (0.022, 0.034, 0.034), 0x7FC8FF, "rig", sim=True)
    h = f.pieza("hoja", k=0.012, peso=1.5)
    a = ancho
    pts = [(-a, 0.0), (-a * 0.86, 0.10), (-a * 0.92, L * 0.62), (-a * 0.80, L * 0.84), (0, L), (a * 0.80, L * 0.84), (a * 0.92, L * 0.62), (a * 0.86, 0.10), (a, 0.0)]
    h.placa((0, 0.12, 0), pts, 0.020, BL, "rig", rot=(0, math.pi / 2, 0), lomo=0.30)
    h.caps((0, 0.16, 0), (0, 0.12 + L * 0.60, 0), 0.030, 0.024, 0xD8DCE4, "rig", k=0.006)
    return f


@figura
def arma_sword():
    return espada(Fig("arma_sword", 1500), 1.14)


@figura
def arma_dagger():
    return espada(Fig("arma_dagger", 1200), 0.56, 0.085)


def mango(f, y0, y1, r=0.048, col=MADERA):
    w = f.pieza("madera", k=0.02, relieve="veta", amp=0.004)
    w.caps((0, y0, 0), (0, y1, 0), r, r * 0.9, col, "rig")
    c = f.pieza("cuero", k=0.004)
    for i in range(5):
        c.toro((0, -0.14 + i * 0.065, 0), r * 0.55, r * 0.62, CUERO if i % 2 else 0x6A4830, "rig", rot=(0.15, 0, 0))
    m = f.pieza("metal", k=0.012)
    m.elip((0, y0, 0), r * 1.35, ORO, "rig")
    return m


def martillo(f, alto, W, H):
    m = mango(f, -0.14, alto + H * 0.55)
    m.toro((0, alto - H * 0.60, 0), 0.052, 0.026, ORO, "rig")
    m.elip((0, alto + H * 0.62, 0), 0.06, ORO, "rig")
    m.toro((-W * 0.23, alto, 0), H * 0.47, 0.028, ORO, "rig", rot=(0, 0, math.pi / 2), sim=True)
    h = f.pieza("hoja", k=0.02, peso=1.3)
    h.caja((0, alto, 0), (W * 0.62, H * 0.86, H * 0.86), BL, "rig", rd=0.05)
    h.cil((-W * 0.40, alto, 0), H * 0.52, W * 0.24, BL, "rig", rot=(0, 0, math.pi / 2), rd=0.045, sim=True)
    g = f.pieza("cristal", k=0.002)
    for s in (0, math.pi):
        g.elip((0, alto, math.cos(s) * H * 0.42), (0.055, 0.055, 0.03), 0xFFD86A, "rig")
    return f


@figura
def arma_hammer():
    return martillo(Fig("arma_hammer", 1500), 1.10, 0.56, 0.36)


@figura
def arma_hammer2h():
    return martillo(Fig("arma_hammer2h", 1700), 1.45, 0.80, 0.46)


@figura
def arma_mace():
    f = Fig("arma_mace", 1500)
    m = mango(f, -0.14, 1.0)
    m.toro((0, 0.90, 0), 0.06, 0.030, ORO, "rig")
    h = f.pieza("hoja", k=0.03, peso=1.4)
    h.elip((0, 1.10, 0), 0.18, BL, "rig")
    for i in range(6):
        a = i * math.pi / 3
        h.placa((math.sin(a) * 0.17, 1.10, math.cos(a) * 0.17), curva([(-0.05, -0.20), (0.10, 0), (-0.05, 0.20)], 4), 0.045, 0xE8ECF2, "rig", rot=(0, a - math.pi / 2, 0), k=0.012)
    h.caps((0, 1.26, 0), (0, 1.42, 0), 0.055, 0.010, BL, "rig")
    return f


@figura
def arma_spear():
    f = Fig("arma_spear", 1500)
    m = mango(f, -0.40, 1.86, 0.038)
    m.toro((0, 1.80, 0), 0.040, 0.026, ORO, "rig")
    m.cil((0, 1.88, 0), 0.055, 0.14, ORO, "rig", r2=0.035, rd=0.015)
    h = f.pieza("hoja", k=0.012, peso=1.6)
    h.placa((0, 1.92, 0), curva([(0.03, 0), (0.12, 0.12), (0.075, 0.30), (0, 0.50), (-0.075, 0.30), (-0.12, 0.12), (-0.03, 0)], 3), 0.022, BL, "rig", rot=(0, math.pi / 2, 0), lomo=0.30)
    p = f.pieza("lana", k=0.02, relieve="pelaje", amp=0.008, e=1.6)
    for a in (0.3, 2.4, 4.5):
        p.caps((math.sin(a) * 0.04, 1.77, math.cos(a) * 0.04), (math.sin(a) * 0.09, 1.56, math.cos(a) * 0.09), 0.035, 0.014, 0xD84A3A, "rig")
    return f


@figura
def arma_club():
    f = Fig("arma_club", 1300)
    w = f.pieza("madera", k=0.05, relieve="corteza", amp=0.010, e=1.6)
    w.tubo([(0, -0.14, 0), (0, 0.40, 0), (0.02, 0.80, 0), (0.02, 1.08, 0)], [0.06, 0.085, 0.15, 0.17], 0x6E4A2C, "rig")
    w.elip((0.12, 0.72, 0.06), 0.07, 0x5E3E24, "rig")
    h = f.pieza("hueso", k=0.004)
    for i, (a, y) in enumerate(((0.3, 1.05), (1.7, 0.92), (2.9, 1.08), (4.3, 0.95), (5.4, 1.10))):
        s, c = math.sin(a), math.cos(a)
        h.caps((0.02 + s * 0.14, y, c * 0.14), (0.02 + s * 0.25, y + 0.03, c * 0.25), 0.036, 0.008, MARFIL, "rig")
    return f


@figura
def arma_bow():
    f = Fig("arma_bow", 1600)
    # Plano xy girado: la cuerda queda hacia el cuerpo
    h = f.pieza("hoja", k=0.02, peso=1.3)
    pts = [(0, 0, 0.0), (0, 0.24, -0.02), (0, 0.50, -0.14), (0, 0.68, -0.28), (0, 0.78, -0.24)]
    for s in (1, -1):
        h.tubo([(x, y * s, z) for x, y, z in pts], [0.046, 0.044, 0.036, 0.026, 0.014], BL, "rig")
    o = f.pieza("metal", k=0.01)
    for s in (1, -1):
        o.toro((0, 0.20 * s, -0.015), 0.040, 0.018, ORO, "rig")
        o.toro((0, 0.60 * s, -0.215), 0.026, 0.014, ORO, "rig", rot=(-0.65 * s, 0, 0))
        o.placa((0, 0.36 * s, -0.02), curva([(-0.05, -0.12 * s), (0.10, 0.10 * s), (-0.02, 0.09 * s)], 4), 0.022, ORO, "rig", rot=(0, -math.pi / 2, 0))
    c = f.pieza("cuero", k=0.004)
    for i in range(5):
        c.toro((0, -0.11 + i * 0.055, 0), 0.030, 0.026, CUERO if i % 2 else 0x6A4830, "rig")
    k = f.pieza("hueso", k=0.004, paso=0.007)
    k.caps((0, -0.76, -0.25), (0, 0.76, -0.25), 0.010, 0.010, 0xFFF8E8, "rig")
    return f


@figura
def arma_crossbow():
    f = Fig("arma_crossbow", 1700)
    w = f.pieza("madera", k=0.03, relieve="veta", amp=0.004)
    w.caja((0, 0.36, 0), (0.11, 0.92, 0.12), MADERA, "rig", rd=0.045)
    w.caja((0, -0.12, -0.05), (0.10, 0.26, 0.20), MADERA, "rig", rd=0.045)
    h = f.pieza("hoja", k=0.02, peso=1.2)
    h.tubo([(0, 0.76, 0.03), (-0.20, 0.74, 0.03), (-0.38, 0.62, 0.03), (-0.46, 0.50, 0.03)], [0.045, 0.042, 0.032, 0.018], BL, "rig", sim=True)
    m = f.pieza("metal", k=0.012)
    m.caja((0, 0.74, 0.02), (0.15, 0.13, 0.17), ORO, "rig", rd=0.03)
    m.toro((0, 0.90, 0.03), 0.07, 0.018, HIERRO, "rig", rot=(math.pi / 2, 0, 0))
    m.tubo([(0, 0.18, -0.07), (0, 0.14, -0.15), (0, 0.04, -0.13)], [0.014, 0.014, 0.012], HIERRO, "rig")
    k = f.pieza("hueso", k=0.004)
    k.tubo([(-0.455, 0.51, 0.03), (0, 0.34, 0.075), (0.455, 0.51, 0.03)], [0.0085, 0.0085, 0.0085], 0xFFF8E8, "rig")
    k.caps((0, 0.34, 0.085), (0, 0.92, 0.085), 0.013, 0.013, 0xE8D8B8, "rig")
    return f


@figura
def arma_staff():
    f = Fig("arma_staff", 1700)
    w = f.pieza("madera", k=0.03, relieve="veta", amp=0.006)
    w.tubo([(0, -0.80, 0), (0.012, -0.1, 0), (-0.012, 0.7, 0), (0, 1.38, 0)], [0.045, 0.050, 0.046, 0.055], MADERA, "rig")
    m = f.pieza("metal", k=0.015)
    m.elip((0, -0.80, 0), 0.058, ORO, "rig")
    m.toro((0, 1.32, 0), 0.058, 0.026, ORO, "rig")
    for i in range(3):
        a = i * 2 * math.pi / 3
        s, c = math.sin(a), math.cos(a)
        m.tubo([(s * 0.04, 1.34, c * 0.04), (s * 0.22, 1.54, c * 0.22), (s * 0.19, 1.76, c * 0.19), (s * 0.08, 1.92, c * 0.08)], [0.034, 0.030, 0.024, 0.008], ORO, "rig")
    h = f.pieza("hoja", k=0.004)
    h.gema((0, 1.70, 0), (0.145, 0.25), BL, "rig", rot=(0, 0.3, 0))
    return f


@figura
def arma_wand():
    f = Fig("arma_wand", 1500)
    m = f.pieza("metal", k=0.015)
    m.caps((0, -0.34, 0), (0, 0.46, 0), 0.032, 0.026, HIERRO, "rig")
    m.elip((0, -0.35, 0), 0.05, ORO, "rig")
    m.toro((0, 0.14, 0), 0.036, 0.018, ORO, "rig")
    m.toro((0, 0.42, 0), 0.036, 0.020, ORO, "rig")
    h = f.pieza("hoja", k=0.008, peso=1.4)
    h.toro((0, 0.60, 0), 0.115, 0.034, BL, "rig", rot=(math.pi / 2, 0, 0))
    for i in range(8):
        a = i * math.pi / 4
        h.caja((math.sin(a) * 0.165, 0.60 + math.cos(a) * 0.165, 0), (0.055, 0.06, 0.055), BL, "rig", rot=(0, 0, -a), rd=0.014)
    g = f.pieza("luz", k=0.004)
    g.elip((0, 0.60, 0), 0.066, 0x9FE8FF, "rig")
    return f


@figura
def arma_launcher():
    f = Fig("arma_launcher", 1600)
    m = f.pieza("metal", k=0.012)
    m.cil((0, 0.34, 0), 0.085, 0.84, HIERRO, "rig", r2=0.105, rd=0.02)
    m.toro((0, 0.02, 0), 0.090, 0.024, ORO, "rig")
    m.toro((0, 0.40, 0), 0.100, 0.022, ORO, "rig")
    m.toro((0, 0.75, 0), 0.110, 0.034, ORO, "rig")
    m.caja((0, 0.10, -0.12), (0.07, 0.12, 0.14), CUERO, "rig", rd=0.03)
    h = f.pieza("hoja", k=0.01)
    h.elip((0, 0.88, 0), (0.165, 0.18, 0.165), BL, "rig")
    c = f.pieza("cuero", k=0.01)
    c.cil((0, 1.07, 0), 0.05, 0.08, 0x9A6A3C, "rig", rd=0.015)
    return f


@figura
def arma_bell():
    f = Fig("arma_bell", 1500)
    w = f.pieza("madera", k=0.02, relieve="veta", amp=0.004)
    w.caps((0, -0.28, 0), (0, 0.16, 0), 0.040, 0.034, MADERA, "rig")
    m = f.pieza("metal", k=0.01)
    m.elip((0, -0.29, 0), 0.052, ORO, "rig")
    m.toro((0, 0.16, 0), 0.036, 0.018, ORO, "rig")
    m.elip((0, 0.21, 0), 0.055, 0x8A6A3A, "rig")
    h = f.pieza("hoja", k=0.05, peso=1.4)
    h.elip((0, 0.42, 0), (0.125, 0.12, 0.125), BL, "rig")
    h.cil((0, 0.31, 0), 0.20, 0.20, BL, "rig", r2=0.12, rd=0.02)
    h.toro((0, 0.215, 0), 0.195, 0.024, BL, "rig", k=0.02)
    h.toro((0, 0.565, 0), 0.036, 0.014, BL, "rig", rot=(math.pi / 2, 0, 0), k=0.01)
    return f


@figura
def arma_scepter():
    f = Fig("arma_scepter", 1700)
    c = f.pieza("hueso", k=0.02)
    c.caps((0, -0.60, 0), (0, 0.72, 0), 0.036, 0.040, 0xFBF6EA, "rig")
    m = f.pieza("metal", k=0.012)
    m.elip((0, -0.62, 0), 0.052, ORO, "rig")
    for y in (-0.18, 0.18, 0.70):
        m.toro((0, y, 0), 0.040, 0.020, ORO, "rig")
    m.tubo([(0, 0.72, 0), (-0.17, 0.86, 0), (-0.27, 1.06, 0)], [0.030, 0.028, 0.008], ORO, "rig", sim=True)
    e = [(math.sin(i * math.pi / 5) * (0.25 if i % 2 == 0 else 0.12), math.cos(i * math.pi / 5) * (0.25 if i % 2 == 0 else 0.12)) for i in range(10)]
    h = f.pieza("hoja", k=0.01, peso=1.3)
    h.placa((0, 1.02, 0), curva(e, 2), 0.05, BL, "rig", lomo=0.55)
    return f


@figura
def arma_book():
    f = Fig("arma_book", 1500)
    h = f.pieza("hoja", k=0.01)
    h.caja((-0.115, 0.0, 0), (0.235, 0.034, 0.34), BL, "rig", rot=(0, 0, -0.16), rd=0.014, sim=True)
    h.caps((0, -0.018, -0.16), (0, -0.018, 0.16), 0.026, 0.026, BL, "rig")
    p = f.pieza("hueso", k=0.01)
    p.elip((-0.105, 0.040, 0), (0.105, 0.036, 0.19), 0xFBF4E2, "rig", rot=(0, 0, -0.08), sim=True)
    p.caja((-0.105, 0.035, 0), (0.20, 0.040, 0.30), 0xFBF4E2, "rig", rot=(0, 0, -0.10), rd=0.014, sim=True)
    m = f.pieza("metal", k=0.006)
    for z in (-0.155, 0.155):
        m.elip((-0.225, 0.034, z), (0.026, 0.026, 0.026), ORO, "rig", sim=True)
    r = f.pieza("luz", k=0.002)
    r.toro((0.105, 0.075, 0), 0.055, 0.007, 0x9FC8FF, "rig")
    r.elip((-0.105, 0.078, 0), (0.05, 0.006, 0.008), 0x9FC8FF, "rig")
    r.elip((-0.105, 0.078, 0.05), (0.05, 0.006, 0.008), 0x9FC8FF, "rig")
    r.elip((-0.105, 0.078, -0.05), (0.05, 0.006, 0.008), 0x9FC8FF, "rig")
    return f


# ---------- Transporte y plazas ----------
@figura
def obj_vagoneta():
    f = Fig("obj_vagoneta", 5200)
    w = f.pieza("madera", k=0.03, relieve="tablas", amp=0.012)
    w.caja((0, 0.98, 0), (1.72, 0.84, 1.14), 0x8A5E36, "rig", rd=0.10, afina=-0.16)
    w.caja((0, 1.32, 0), (1.52, 0.80, 0.92), 0x5E3E24, "rig", rd=0.08, resta=True, k=0.02)
    m = f.pieza("metal", k=0.02)
    for z in (-0.62, 0.62):
        m.caps((-0.96, 1.42, z), (0.96, 1.42, z), 0.055, 0.055, HIERRO, "rig")
    for x in (-0.96, 0.96):
        m.caps((x, 1.42, -0.62), (x, 1.42, 0.62), 0.055, 0.055, HIERRO, "rig")
    for x in (-0.42, 0.42):
        m.tubo([(x, 1.42, 0.655), (x * 0.95, 0.60, 0.585), (x * 0.95, 0.54, 0), (x * 0.95, 0.60, -0.585), (x, 1.42, -0.655)], [0.045] * 5, 0x7A828E, "rig", k=0.01)
        for y in (0.75, 1.0, 1.25):
            z = 0.61 + (y - 0.6) * 0.09
            m.elip((x, y, z + 0.03), 0.032, ORO, "rig", k=0.004)
    r = f.pieza("metal", k=0.01)
    for x in (-0.56, 0.56):
        for z in (-0.56, 0.56):
            r.toro((x, 0.29, z), 0.215, 0.065, 0x5A6068, "rig", rot=(math.pi / 2, 0, 0))
            r.elip((x, 0.29, z * 1.08), (0.075, 0.075, 0.07), 0xB07A3A, "rig")
            for i in range(3):
                a = i * math.pi / 3
                r.caps((x + math.cos(a) * 0.2, 0.29 + math.sin(a) * 0.2, z), (x - math.cos(a) * 0.2, 0.29 - math.sin(a) * 0.2, z), 0.026, 0.026, 0x5A6068, "rig")
    p = f.pieza("piedra", k=0.02, relieve="piedra", amp=0.020, e=1.4)
    for x, y, z, a in ((-0.45, 1.30, 0.12, 0.28), (0.02, 1.36, -0.12, 0.32), (0.45, 1.30, 0.10, 0.28), (0.12, 1.28, 0.28, 0.20), (-0.20, 1.26, -0.28, 0.22)):
        p.elip((x, y, z), (a, a * 0.8, a), 0x8A7466, "rig")
    c = f.pieza("cristal", k=0.004)
    for x, y, z, rx, rz, col in ((-0.35, 1.58, 0.05, 0.3, 0.35, 0x7FD0FF), (0.08, 1.70, -0.08, 0, -0.1, 0xC895FF), (0.42, 1.56, 0.16, 0.2, -0.5, 0x7FD0FF), (-0.08, 1.55, 0.26, 0.6, 0.1, 0xFFB86A)):
        c.gema((x, y, z), (0.095, 0.24), col, "rig", rot=(rx, 0.4, rz))
    return f


@figura
def obj_portal():
    f = Fig("obj_portal", 6400)
    b = f.pieza("piedra", k=0.02, relieve="suave", amp=0.012)
    b.cil((0, 0.09, 0), 2.05, 0.20, 0xD8D2C6, "rig", rd=0.05)
    b.cil((0, 0.25, 0), 1.60, 0.18, 0xE8E2D6, "rig", rd=0.05)
    p = f.pieza("piedra", k=0.012, relieve="suave", amp=0.014, e=1.4)
    n = 14
    for i in range(n):
        a = i / n * 2 * math.pi + math.pi / n
        s, c = math.sin(a), math.cos(a)
        g = 1.12 if i % 2 else 1.0
        p.caja((s * 1.62, 1.95 + c * 1.62, 0), (0.66, 0.50 * g, 0.58 * g), 0xF0EBDF if i % 2 else 0xDAD3C4, "rig", rot=(0, 0, -a), rd=0.075, k=0.01)
    p.caja((-1.62, 0.55, 0), (0.62, 0.62, 0.84), 0xDAD3C4, "rig", rd=0.10, sim=True)
    m = f.pieza("metal", k=0.02)
    m.placa((0, 3.80, 0.02), curva([(0, 0.34), (0.26, 0), (0, -0.30), (-0.26, 0)], 3), 0.30, ORO, "rig", lomo=0.25)
    m.toro((-1.62, 0.88, 0), 0.34, 0.05, ORO, "rig", sim=True)
    r = f.pieza("velo", k=0.004)
    r.gema((0, 3.80, 0.26), (0.10, 0.17), BL, "rig")
    r.gema((0, 3.80, -0.22), (0.10, 0.17), BL, "rig")
    for i in range(1, n, 2):
        a = i / n * 2 * math.pi + math.pi / n
        if abs(a - math.pi) < 0.5:
            continue
        s, c = math.sin(a), math.cos(a)
        for z in (0.325, -0.325):
            r.elip((s * 1.62, 1.95 + c * 1.62, z), (0.075, 0.13, 0.025), BL, "rig", rot=(0, 0, -a))
    v = f.pieza("tela", k=0.04, relieve="hojas", amp=0.03)
    for x, y, q in ((-1.95, 0.34, 0.16), (-1.72, 0.92, 0.12), (1.90, 0.30, 0.18), (1.50, 0.22, 0.13), (-1.40, 3.20, 0.12), (-1.18, 3.42, 0.10)):
        v.elip((x, y, 0.26 if y < 2 else 0.05), (q * 1.4, q, q), 0x6FA84A, "rig")
    return f


@figura
def obj_fuente():
    f = Fig("obj_fuente", 7000)
    p = f.pieza("piedra", k=0.03, relieve="suave", amp=0.010)
    p.cil((0, 0.35, 0), 2.20, 0.70, 0xEDE7DA, "rig", r2=2.05, rd=0.08)
    p.cil((0, 0.72, 0), 1.80, 0.62, 0xD8D0C0, "rig", rd=0.10, resta=True, k=0.03)
    p.toro((0, 0.70, 0), 2.0, 0.13, 0xFBF6EA, "rig")
    p.cil((0, 1.05, 0), 0.40, 1.10, 0xEDE7DA, "rig", r2=0.26, rd=0.06)
    p.cil((0, 1.66, 0), 0.30, 0.34, 0xFBF6EA, "rig", r2=1.02, rd=0.06)
    p.cil((0, 1.86, 0), 0.82, 0.24, 0xD8D0C0, "rig", rd=0.08, resta=True, k=0.03)
    p.cil((0, 2.08, 0), 0.22, 0.62, 0xEDE7DA, "rig", r2=0.15, rd=0.05)
    for i in range(8):
        a = i * math.pi / 4
        p.caja((math.sin(a) * 2.10, 0.34, math.cos(a) * 2.10), (0.42, 0.74, 0.22), 0xFBF6EA, "rig", rot=(0, a, 0), rd=0.06, k=0.02)
        p.toro((math.sin(a + 0.39) * 2.12, 0.34, math.cos(a + 0.39) * 2.12), 0.16, 0.04, ORO, "rig", rot=(math.pi / 2 * math.cos(a + 0.39), 0, -math.pi / 2 * math.sin(a + 0.39)), k=0.01)
    a = f.pieza("agua", k=0.03, relieve="suave", amp=0.012)
    a.cil((0, 0.60, 0), 1.86, 0.10, 0x5AB4E8, "rig", rd=0.03)
    a.cil((0, 1.80, 0), 0.86, 0.08, 0x6AC0F0, "rig", rd=0.03)
    for i in range(6):
        b = i * math.pi / 3 + 0.4
        s, c = math.sin(b), math.cos(b)
        a.tubo([(s * 0.94, 1.86, c * 0.94), (s * 1.14, 1.72, c * 1.14), (s * 1.25, 1.26, c * 1.25), (s * 1.29, 0.62, c * 1.29)], [0.05, 0.065, 0.055, 0.085], 0xBFE8FF, "rig")
        a.elip((s * 1.30, 0.63, c * 1.30), (0.20, 0.06, 0.20), 0xE4F6FF, "rig")
    m = f.pieza("metal", k=0.02)
    e = [(math.sin(i * math.pi / 5) * (0.46 if i % 2 == 0 else 0.23), math.cos(i * math.pi / 5) * (0.46 if i % 2 == 0 else 0.23)) for i in range(10)]
    m.placa((0, 2.82, 0), curva(e, 3), 0.12, 0xF0C050, "rig", lomo=0.5)
    m.elip((0, 2.40, 0), 0.13, ORO, "rig")
    m.toro((0, 1.86, 0), 0.98, 0.045, ORO, "rig")
    return f


@figura
def obj_santuario():
    f = Fig("obj_santuario", 3200)
    p = f.pieza("piedra", k=0.02, relieve="piedra", amp=0.026, e=0.9)
    p.cil((0, 0.20, 0), 1.00, 0.42, 0x9A948A, "rig", r2=0.88, rd=0.07)
    p.cil((0, 0.62, 0), 0.72, 0.50, 0xAAA498, "rig", r2=0.60, rd=0.07)
    m = f.pieza("tela", k=0.05, relieve="hojas", amp=0.022)
    for a, y, r in ((0.4, 0.40, 0.20), (2.2, 0.38, 0.24), (3.9, 0.80, 0.18), (5.2, 0.36, 0.17), (1.3, 0.84, 0.13)):
        q = 0.84 if y < 0.6 else 0.56
        m.elip((math.sin(a) * q, y, math.cos(a) * q), (r, 0.06, r), 0x6FA84A, "rig")
    c = f.pieza("piedra", k=0.02)
    for i in range(4):
        a = i * math.pi / 2 + 0.4
        s, k = math.sin(a), math.cos(a)
        c.tubo([(s * 0.52, 0.84, k * 0.52), (s * 0.60, 1.08, k * 0.60), (s * 0.44, 1.34, k * 0.44)], [0.10, 0.075, 0.015], 0xB8B2A6, "rig")
    l = f.pieza("luz", k=0.004)
    l.toro((0, 0.86, 0), 0.42, 0.028, 0x7DFFC0, "rig")
    return f


@figura
def obj_letrero():
    f = Fig("obj_letrero", 1700)
    w = f.pieza("madera", k=0.02, relieve="veta", amp=0.010)
    w.tubo([(0, 0, 0), (0.02, 1.2, 0), (0, 2.26, 0)], [0.12, 0.095, 0.085], 0x6E4A2C, "rig")
    w.elip((0, 2.28, 0), (0.11, 0.07, 0.11), 0x5E3E24, "rig")
    t = f.pieza("madera", k=0.012, relieve="suave", amp=0.008)
    t.placa((0, 1.90, 0.09), [(-0.66, -0.19), (-0.62, 0.20), (0.60, 0.22), (0.82, 0.01), (0.62, -0.20)], 0.085, 0xB88A54, "rig")
    c = f.pieza("cuero", k=0.004)
    for x in (-0.40, 0, 0.36):
        c.caps((x - 0.10, 1.94 + 0.02 * math.sin(x * 9), 0.142), (x + 0.10, 1.94, 0.142), 0.016, 0.016, 0x5E3A20, "rig")
        c.caps((x - 0.08, 1.85, 0.142), (x + 0.06, 1.85, 0.142), 0.014, 0.014, 0x5E3A20, "rig")
    m = f.pieza("metal", k=0.006)
    for y in (1.80, 2.0):
        m.elip((0.0, y, 0.145), 0.026, HIERRO, "rig")
    p = f.pieza("piedra", k=0.03, relieve="piedra", amp=0.012, e=1.6)
    for a, r in ((0.3, 0.13), (1.8, 0.10), (3.2, 0.14), (4.7, 0.11)):
        p.elip((math.sin(a) * 0.18, 0.05, math.cos(a) * 0.18), (r, r * 0.7, r), 0x9A948A, "rig")
    return f


@figura
def obj_yunque():
    """Yunque sobre un tocón, con una barra al rojo encima."""
    f = Fig("obj_yunque", 3000)
    t = f.pieza("madera", k=0.03, relieve="corteza", amp=0.016)
    t.cil((0, 0.24, 0), 0.32, 0.48, 0x7A5636, "rig", r2=0.28, rd=0.04)
    a = f.pieza("metal", k=0.025, relieve="suave", amp=0.004)
    a.caja((0, 0.52, 0), (0.46, 0.09, 0.30), 0x4A4E56, "rig", rd=0.03)
    a.caja((0, 0.63, 0), (0.26, 0.18, 0.18), 0x4A4E56, "rig", rd=0.05, k=0.06)
    a.caja((0.02, 0.765, 0), (0.56, 0.13, 0.25), 0x646A74, "rig", rd=0.025, k=0.04)
    a.caps((-0.24, 0.775, 0), (-0.52, 0.80, 0), 0.075, 0.018, 0x646A74, "rig", k=0.04)
    f.pieza("luz", k=0.01).caja((0.06, 0.850, 0.0), (0.40, 0.035, 0.060), 0xFF7A2A, "rig", rd=0.012, rot=(0, 0.25, 0))
    return f


# ---------- Lo que usan los aldeanos en su oficio (los de mano se toman por el origen y crecen hacia +Y) ----------
@figura
def obj_mortero():
    """Mortero de piedra sobre un tocón, con hierbas."""
    f = Fig("obj_mortero", 3000)
    f.pieza("madera", k=0.03, relieve="corteza", amp=0.016).cil((0, 0.33, 0), 0.27, 0.66, 0x7A5636, "rig", r2=0.24, rd=0.04)
    m = f.pieza("piedra", k=0.02, relieve="suave", amp=0.005)
    m.cil((0, 0.70, 0), 0.10, 0.08, 0xA8A298, "rig", rd=0.02)
    m.elip((0, 0.84, 0), (0.17, 0.15, 0.17), 0xB4AEA4, "rig")
    m.elip((0, 0.97, 0), (0.15, 0.16, 0.15), 0x8E887E, "rig", resta=True, k=0.01)
    h = f.pieza("tela", k=0.012)
    h.elip((0, 0.865, 0), (0.115, 0.03, 0.115), 0x6AA848, "rig")
    for i in range(7):
        a = i / 7 * 6.283
        h.elip((math.sin(a) * 0.20 - 0.02, 0.675, math.cos(a) * 0.20), (0.055, 0.012, 0.024), 0x7FBE5A if i % 2 else 0x4F8A34, "rig", rot=(0, a, 0.15))
    return f


@figura
def obj_maja():
    f = Fig("obj_maja", 500)
    f.pieza("piedra", k=0.03).caps((0, -0.24, 0), (0, 0.10, 0), 0.048, 0.028, 0xC4BEB2, "rig")
    return f


@figura
def obj_moneda():
    f = Fig("obj_moneda", 400)
    m = f.pieza("metal", k=0.004)
    m.cil((0, 0, 0), 0.070, 0.022, 0xF0C040, "rig", rot=(math.pi / 2, 0, 0), rd=0.006)
    m.toro((0, 0, 0), 0.062, 0.012, 0xFFDC70, "rig", rot=(math.pi / 2, 0, 0))
    return f


@figura
def obj_pluma():
    f = Fig("obj_pluma", 500)
    p = f.pieza("tela", k=0.012)
    p.elip((0, 0.20, -0.02), (0.045, 0.17, 0.012), 0xF4F0E6, "rig", rot=(-0.12, 0, 0))
    p.caps((0, -0.10, 0), (0, 0.34, -0.04), 0.009, 0.006, 0xC8B890, "rig", k=0.004)
    return f


@figura
def obj_libro():
    """Libro de cuentas abierto: el lector lo sostiene por el lomo, las hojas miran a +Y."""
    f = Fig("obj_libro", 1100)
    c = f.pieza("cuero", k=0.01)
    c.caja((-0.125, 0.0, 0), (0.255, 0.030, 0.34), 0x7A3A2A, "rig", rot=(0, 0, -0.14), rd=0.012, sim=True)
    p = f.pieza("hueso", k=0.01)
    p.caja((-0.115, 0.034, 0), (0.215, 0.044, 0.30), 0xFBF4E2, "rig", rot=(0, 0, -0.10), rd=0.016, sim=True)
    t = f.pieza("piel", k=0.001)
    for i in range(4):
        t.caja((-0.115, 0.066 + 0.004, -0.09 + i * 0.055), (0.14 - 0.03 * (i % 2), 0.008, 0.010), 0x6A5644, "rig", rot=(0, 0, -0.10), rd=0.003, sim=True)
    return f


@figura
def obj_catalejo():
    """Catalejo: el ojo va en el origen y apunta hacia +Y."""
    f = Fig("obj_catalejo", 1000)
    m = f.pieza("metal", k=0.006)
    m.cil((0, 0.09, 0), 0.036, 0.20, 0xD8A840, "rig", rd=0.008)
    m.cil((0, 0.42, 0), 0.058, 0.24, 0xD8A840, "rig", rd=0.008)
    m.toro((0, 0.54, 0), 0.056, 0.013, 0xF6D878, "rig")
    f.pieza("cuero", k=0.006).cil((0, 0.26, 0), 0.047, 0.20, 0x6B3A22, "rig", rd=0.008)
    f.pieza("cristal", k=0.001).elip((0, 0.535, 0), (0.048, 0.012, 0.048), 0x9FD8FF, "rig")
    return f


@figura
def obj_escoba():
    f = Fig("obj_escoba", 1600)
    f.pieza("madera", k=0.01).caps((0, -0.95, 0), (0, 0.62, 0), 0.028, 0.024, 0x9A7448, "rig")
    p = f.pieza("pelo", k=0.03, relieve="pelaje", amp=0.012, e=1.6)
    p.cil((0, -1.16, 0), 0.17, 0.36, 0xD8B45A, "rig", r2=0.065, rd=0.03)
    f.pieza("cuero", k=0.01).toro((0, -0.99, 0), 0.066, 0.018, 0xB8442E, "rig")
    return f


@figura
def obj_atril():
    """Atril de subastador con su taco para el mazo (lo que dice queda mirando a +Z)."""
    f = Fig("obj_atril", 2600)
    w = f.pieza("madera", k=0.015, relieve="tablas", amp=0.008)
    w.caja((0, 0.06, 0), (0.66, 0.12, 0.46), 0x6E4A2C, "rig", rd=0.03)
    w.caja((0, 0.52, 0), (0.48, 0.86, 0.30), 0x8A5E36, "rig", rd=0.03)
    w.caja((0, 0.98, 0), (0.70, 0.07, 0.46), 0xA87848, "rig", rd=0.025)
    f.pieza("madera", k=0.01).cil((0.20, 1.035, -0.06), 0.095, 0.05, 0x5A3A22, "rig", rd=0.012)
    m = f.pieza("metal", k=0.006)
    m.toro((0, 0.60, 0.155), 0.11, 0.020, 0xE0B040, "rig", rot=(math.pi / 2, 0, 0))
    m.elip((0, 0.60, 0.155), (0.055, 0.055, 0.022), 0xF6D878, "rig")
    f.pieza("hueso", k=0.004).caja((-0.15, 1.025, -0.02), (0.26, 0.018, 0.30), 0xFBF4E2, "rig", rd=0.006)
    return f


@figura
def obj_mazo():
    f = Fig("obj_mazo", 800)
    w = f.pieza("madera", k=0.01)
    w.caps((0, -0.08, 0), (0, 0.24, 0), 0.022, 0.018, 0x9A6A3C, "rig")
    w.cil((0, 0.28, 0), 0.062, 0.20, 0x6E4424, "rig", rot=(math.pi / 2, 0, 0), rd=0.012)
    m = f.pieza("metal", k=0.004)
    for z in (-0.06, 0.06):
        m.toro((0, 0.28, z), 0.062, 0.010, 0xE0B040, "rig", rot=(math.pi / 2, 0, 0))
    return f


@figura
def obj_caja():
    """Caja de mercancía abierta, con telas y frascos."""
    f = Fig("obj_caja", 3000)
    w = f.pieza("madera", k=0.010, relieve="tablas", amp=0.010)
    for z in (-0.26, 0.26):
        w.caja((0, 0.26, z), (0.74, 0.50, 0.05), 0x9A6E40, "rig", rd=0.015)
    for x in (-0.36, 0.36):
        w.caja((x, 0.26, 0), (0.05, 0.50, 0.52), 0x8A5E36, "rig", rd=0.015)
    w.caja((0, 0.05, 0), (0.72, 0.06, 0.52), 0x8A5E36, "rig", rd=0.015)
    t = f.pieza("tela", k=0.03, relieve="pliegues", amp=0.010)
    t.caja((-0.16, 0.46, 0.05), (0.34, 0.12, 0.38), 0xB84A5A, "rig", rd=0.05)
    t.caja((0.18, 0.44, -0.10), (0.30, 0.12, 0.24), 0x4A7AB8, "rig", rd=0.05)
    g = f.pieza("cristal", k=0.004)
    g.elip((0.18, 0.53, 0.11), (0.065, 0.075, 0.065), 0x8AE0A0, "rig")
    g.elip((0.05, 0.54, -0.12), (0.055, 0.065, 0.055), 0xF0A0D0, "rig")
    c = f.pieza("madera", k=0.006)
    c.cil((0.18, 0.62, 0.11), 0.024, 0.05, 0xC8A070, "rig", rd=0.006)
    c.cil((0.05, 0.62, -0.12), 0.020, 0.05, 0xC8A070, "rig", rd=0.006)
    return f


@figura
def obj_joya():
    f = Fig("obj_joya", 500)
    f.pieza("cristal", k=0.001).gema((0, 0.10, 0), (0.085, 0.13), 0x5AC8F0, "rig")
    f.pieza("metal", k=0.004).toro((0, 0.02, 0), 0.045, 0.014, 0xF0C040, "rig")
    return f


@figura
def obj_puesto():
    f = Fig("obj_puesto", 7000)
    w = f.pieza("madera", k=0.012, relieve="tablas", amp=0.012)
    w.caja((0, 0.48, 1.30), (2.90, 0.90, 1.00), 0x8A5E36, "rig", rd=0.05)
    w.caja((0, 0.98, 1.30), (3.16, 0.12, 1.26), 0xA87848, "rig", rd=0.04)
    q = f.pieza("madera", k=0.02)
    for x in (-1.62, 1.62):
        q.caps((x, 0, 1.85), (x, 2.75, 1.85), 0.085, 0.075, 0x6E4A2C, "rig")
        q.caps((x, 0, -0.35), (x, 3.12, -0.35), 0.085, 0.075, 0x6E4A2C, "rig")
    # Toldo de franjas con ondas
    t = f.pieza("tela", k=0.02)
    n = 9
    for i in range(n):
        x = (i - (n - 1) / 2) * 0.42
        c = 0xD8433A if i % 2 == 0 else 0xFFF4E0
        t.caja((x, 2.96, 0.72), (0.43, 0.09, 2.86), c, "rig", rot=(0.155, 0, 0), rd=0.04, k=0.008)
        t.elip((x, 2.68, 2.13), (0.215, 0.24, 0.045), c, "rig", k=0.008)
    b = f.pieza("cuero", k=0.02)
    for x, c in ((-1.15, 0xC2413A), (-0.80, 0x3D6FC2), (-0.45, 0xD9B56A)):
        b.elip((x, 1.17, 1.30), (0.125, 0.15, 0.125), c, "rig")
        b.caps((x, 1.28, 1.30), (x, 1.38, 1.30), 0.048, 0.055, c, "rig")
        b.elip((x, 1.43, 1.30), 0.055, 0xB08A5A, "rig", k=0.004)
    r = f.pieza("piel", k=0.006)
    k = f.pieza("madera", k=0.01)
    for x, c in ((0.35, 0xE8543A), (1.05, 0xF0A83A)):
        k.caja((x, 1.13, 1.36), (0.60, 0.20, 0.52), 0x9A6E40, "rig", rd=0.03)
        for i in range(9):
            r.elip((x + (i % 3 - 1) * 0.17, 1.27 + 0.03 * (i % 2), 1.36 + (i // 3 - 1) * 0.15), 0.095, c, "rig")
    s = f.pieza("lana", k=0.05, relieve="suave", amp=0.010)
    for x, z, c in ((-1.95, 1.25, 0xC8A878), (1.98, 1.35, 0xB89868)):
        s.elip((x, 0.30, z), (0.30, 0.34, 0.28), c, "rig")
        s.elip((x, 0.62, z), (0.13, 0.09, 0.13), c, "rig")
    return f


@figura
def obj_fogata():
    f = Fig("obj_fogata", 2600)
    w = f.pieza("madera", k=0.012, relieve="corteza", amp=0.012, e=1.3)
    for i in range(5):
        a = i * 2 * math.pi / 5 + 0.3
        s, c = math.sin(a), math.cos(a)
        w.caps((s * 0.66, 0.10, c * 0.66), (-s * 0.06, 0.46, -c * 0.06), 0.105, 0.075, 0x6E4A2C, "rig")
    p = f.pieza("piedra", k=0.02, relieve="piedra", amp=0.018, e=1.3)
    for i in range(10):
        a = i * math.pi / 5
        r = 0.17 + 0.03 * math.sin(i * 2.7)
        p.elip((math.sin(a) * 0.86, 0.08, math.cos(a) * 0.86), (r, r * 0.8, r), 0x8A847A if i % 2 else 0x9C968A, "rig")
    l = f.pieza("luz", k=0.03, relieve="magma", amp=0.02)
    l.elip((0, 0.06, 0), (0.46, 0.09, 0.46), 0xFF7A2A, "rig")
    return f


# ---------- Edificios ----------
def casa(n, w, d, h, piedra=False, tris=6500):
    f = Fig(n, tris)
    m = f.pieza("muro", k=0.03, relieve="suave", amp=0.012, e=0.5)
    m.caja((0, h / 2, 0), (w, h, d), BL, "rig", rd=0.10)
    z = f.pieza("piedra", k=0.02, relieve="piedra", amp=0.035, e=0.75)
    z.caja((0, 0.22, 0), (w + 0.26, 0.62, d + 0.26), 0xA49C8E, "rig", rd=0.10)
    r = f.pieza("tejado", k=0.02, relieve="tejas", amp=0.055, peso=2.2, paso=0.045)
    H = 2.6
    r.caja((0, h + H / 2 - 0.12, 0), (w * 1.24, H, d * 1.26), BL, "rig", rd=0.06, afina=0.94)
    t = f.pieza("madera", k=0.015, relieve="veta", amp=0.008, paso=0.05)
    M = 0x6E4A2C
    zf = d / 2
    for s in (-1, 1):
        for zz in (zf, -zf):
            t.caja((s * w / 2, h / 2 + 0.2, zz), (0.28, h - 0.4, 0.28), M, "rig", rd=0.05)
        t.caja((s * w * 0.62, h - 0.10, 0), (0.16, 0.18, d * 1.20), M, "rig", rd=0.04)
    for zz in (zf, -zf):
        t.caja((0, h - 0.10, zz * 1.18), (w * 1.18, 0.18, 0.16), M, "rig", rd=0.04)
        t.caja((0, h - 0.42, zz), (w, 0.20, 0.20), M, "rig", rd=0.04)
    # Puerta con arco, marco y escalón
    p = f.pieza("madera", k=0.01, relieve="veta", amp=0.010)
    p.caja((0, 1.02, zf + 0.03), (1.02, 1.60, 0.14), 0x8A5A30, "rig", rd=0.03)
    p.cil((0, 1.80, zf + 0.03), 0.51, 0.14, 0x8A5A30, "rig", rot=(math.pi / 2, 0, 0), rd=0.03)
    a = f.pieza("piedra", k=0.012)
    for i in range(9):
        b = (i - 4) * 0.36
        a.caja((math.sin(b) * 0.64, 1.80 + math.cos(b) * 0.64, zf + 0.07), (0.25, 0.22, 0.24), 0xC8C0B0 if i % 2 else 0xB4AC9C, "rig", rot=(0, 0, -b), rd=0.04)
    for s in (-1, 1):
        for j in range(4):
            a.caja((s * 0.64, 0.34 + j * 0.38, zf + 0.07), (0.22, 0.36, 0.24), 0xB4AC9C if j % 2 else 0xC8C0B0, "rig", rd=0.04)
    a.caja((0, 0.09, zf + 0.42), (1.50, 0.20, 0.62), 0xB4AC9C, "rig", rd=0.05)
    o = f.pieza("metal", k=0.01)
    o.elip((0.34, 1.05, zf + 0.14), 0.055, ORO, "rig")
    for y in (0.70, 1.55):
        o.caps((-0.46, y, zf + 0.105), (0.10, y, zf + 0.105), 0.032, 0.018, 0x5A6068, "rig")
    # Ventanas con marco, cruz, postigos y jardinera
    v = f.pieza("ventana", k=0.002)
    fl = f.pieza("tela", k=0.03, relieve="hojas", amp=0.018, e=1.3)
    pt = f.pieza("piel", k=0.004)
    yv = h * 0.60
    sitios = [(w * 0.32, zf, 0.0), (-w * 0.32, zf, 0.0), (w / 2, 0, math.pi / 2), (-w / 2, 0, -math.pi / 2), (0, -zf, math.pi)]
    for i, (x, zz, g) in enumerate(sitios):
        c, s = math.cos(g), math.sin(g)
        q = lambda u, y, e: (x + u * c + e * s, yv + y, zz - u * s + e * c)
        v.caja(q(0, 0, 0.02), (0.56, 0.68, 0.10), 0xFFC56B, "rig", rot=(0, g, 0), rd=0.02)
        for u in (-0.32, 0.32):
            t.caja(q(u, 0, 0.06), (0.11, 0.86, 0.15), M, "rig", rot=(0, g, 0), rd=0.03)
        for y in (-0.38, 0.38):
            t.caja(q(0, y, 0.06), (0.78, 0.11, 0.17), M, "rig", rot=(0, g, 0), rd=0.03)
        t.caja(q(0, 0, 0.07), (0.05, 0.70, 0.07), M, "rig", rot=(0, g, 0), rd=0.02)
        t.caja(q(0, 0, 0.07), (0.56, 0.05, 0.07), M, "rig", rot=(0, g, 0), rd=0.02)
        if i < 2:
            for u in (-0.55, 0.55):
                if abs(x + u) < w / 2 - 0.2 and abs(x + u) > 0.85:
                    t.caja(q(u, 0, 0.06), (0.30, 0.80, 0.08), 0x4A8A6A, "rig", rot=(0, g, 0), rd=0.03)
            t.caja(q(0, -0.56, 0.17), (0.84, 0.20, 0.26), 0x9A6A3C, "rig", rot=(0, g, 0), rd=0.04)
            for j in range(5):
                fl.elip(q((j - 2) * 0.16, -0.42, 0.17), (0.12, 0.10, 0.12), 0x5E9A3E, "rig")
                pt.elip(q((j - 2) * 0.17, -0.33 + 0.03 * (j % 2), 0.23), 0.052, (0xFF6A7A, 0xFFE07A, 0xFFFFFF)[(j + i) % 3], "rig")
    # Chimenea
    k = f.pieza("piedra", k=0.02, relieve="piedra", amp=0.022, e=1.1)
    k.caja((w * 0.26, h + 1.45, -d * 0.14), (0.60, 1.90, 0.60), 0xA49C8E, "rig", rd=0.06)
    k.caja((w * 0.26, h + 2.40, -d * 0.14), (0.78, 0.20, 0.78), 0x8E867A, "rig", rd=0.06)
    k.caja((w * 0.26, h + 2.45, -d * 0.14), (0.36, 0.40, 0.36), 0x3A3430, "rig", rd=0.04, resta=True)
    l = f.pieza("metal", k=0.008)
    l.tubo([(0.86, 2.20, zf + 0.10), (0.90, 2.34, zf + 0.30), (0.90, 2.22, zf + 0.34)], [0.022, 0.022, 0.018], 0x5A6068, "rig")
    l.caja((0.90, 2.20, zf + 0.34), (0.17, 0.05, 0.17), 0x5A6068, "rig", rd=0.015)
    l.caja((0.90, 1.94, zf + 0.34), (0.17, 0.05, 0.17), 0x5A6068, "rig", rd=0.015)
    v.caja((0.90, 2.07, zf + 0.34), (0.12, 0.22, 0.12), 0xFFC56B, "rig", rd=0.03)
    return f


@figura
def obj_casa():
    return casa("obj_casa", 5.0, 4.5, 3.0)


@figura
def obj_casa_ciudad():
    return casa("obj_casa_ciudad", 5.0, 4.5, 4.0, tris=7000)


@figura
def obj_molino():
    f = Fig("obj_molino", 7500)
    m = f.pieza("muro", k=0.03, relieve="bloques", amp=0.018, paso=0.05, peso=1.7)
    m.cil((0, 3.0, 0), 1.66, 6.1, BL, "rig", r2=1.12, rd=0.06)
    r = f.pieza("tejado", k=0.05, relieve="tejas_redondas", amp=0.05, paso=0.036, peso=1.7)
    r.cil((0, 6.86, 0), 1.52, 1.80, BL, "rig", r2=0.10, rd=0.05)
    t = f.pieza("madera", k=0.015, relieve="veta", amp=0.008)
    t.toro((0, 6.04, 0), 1.26, 0.13, 0x6E4A2C, "rig")
    t.toro((0, 3.2, 0), 1.42, 0.09, 0x6E4A2C, "rig")
    t.cil((0, 5.6, 1.02), 0.17, 0.72, 0x6E4A2C, "rig", rot=(math.pi / 2, 0, 0), rd=0.04)
    t.caja((0, 0.98, 1.56), (0.98, 1.70, 0.18), 0x8A5A30, "rig", rd=0.04, rot=(-0.09, 0, 0))
    t.cil((0, 1.82, 1.49), 0.49, 0.18, 0x8A5A30, "rig", rot=(math.pi / 2 - 0.09, 0, 0), rd=0.04)
    a = f.pieza("piedra", k=0.012)
    for i in range(9):
        b = (i - 4) * 0.37
        a.caja((math.sin(b) * 0.62, 1.82 + math.cos(b) * 0.62, 1.53), (0.25, 0.22, 0.26), 0xC8C0B0 if i % 2 else 0xB4AC9C, "rig", rot=(0, 0, -b), rd=0.04)
    z = f.pieza("piedra", k=0.02, relieve="piedra", amp=0.035, e=0.8)
    z.cil((0, 0.20, 0), 1.86, 0.56, 0xA49C8E, "rig", r2=1.76, rd=0.10)
    v = f.pieza("ventana", k=0.002)
    for g, y in ((0, 3.95), (1.7, 2.3), (-1.7, 4.3), (math.pi, 3.0)):
        R = 1.66 - 0.54 * y / 6.1
        s, c = math.sin(g), math.cos(g)
        v.elip((s * R, y, c * R), (0.27, 0.36, 0.10), 0xFFC56B, "rig", rot=(0, g, 0))
        t.toro((s * (R + 0.03), y, c * (R + 0.03)), 0.33, 0.07, 0x6E4A2C, "rig", rot=(math.pi / 2 * c, 0, -math.pi / 2 * s) if abs(c) > 0.9 else (0, 0, math.pi / 2))
    o = f.pieza("metal", k=0.01)
    o.elip((0, 7.84, 0), 0.13, ORO, "rig")
    o.caps((0, 7.8, 0), (0, 8.20, 0), 0.03, 0.012, ORO, "rig")
    o.elip((0.32, 1.02, 1.67), 0.055, ORO, "rig")
    return f


@figura
def obj_aspas():
    f = Fig("obj_aspas", 3600)
    w = f.pieza("madera", k=0.012, relieve="veta", amp=0.006, paso=0.026)
    t = f.pieza("tela", k=0.02, paso=0.018)
    for i in range(4):
        a = i * math.pi / 2
        s, c = math.sin(a), math.cos(a)
        g = lambda u, v, z: (u * c + v * s, -u * s + v * c, z)
        w.caps(g(0, 0, 0), g(0, 3.45, 0), 0.075, 0.05, 0x7A5432, "rig")
        w.caps(g(0.72, 0.85, 0.0), g(0.72, 3.40, 0.0), 0.035, 0.035, 0x7A5432, "rig")
        for j in range(6):
            w.caps(g(-0.06, 0.85 + j * 0.51, 0), g(0.72, 0.85 + j * 0.51, 0), 0.032, 0.032, 0x7A5432, "rig")
        t.caja(g(0.36, 2.12, -0.045), (0.66, 2.50, 0.035), 0xFFF6E2 if i % 2 else 0xF2C8A8, "rig", rot=(0, 0, -a), rd=0.014)
    m = f.pieza("metal", k=0.02)
    m.elip((0, 0, 0.06), (0.24, 0.24, 0.16), ORO, "rig")
    m.toro((0, 0, 0.02), 0.25, 0.05, 0x8A6A3A, "rig", rot=(math.pi / 2, 0, 0))
    return f


@figura
def obj_columna():
    f = Fig("obj_columna", 1500)
    c = f.pieza("muro", k=0.03, relieve="suave", amp=0.012)
    c.cil((0, 3.0, 0), 0.56, 5.2, BL, "rig", r2=0.47, rd=0.04)
    for i in range(12):
        a = i * math.pi / 6
        c.caps((math.sin(a) * 0.59, 0.62, math.cos(a) * 0.59), (math.sin(a) * 0.50, 5.35, math.cos(a) * 0.50), 0.055, 0.045, 0xD8D8D8, "rig", resta=True, k=0.02)
    c.caja((0, 0.15, 0), (1.62, 0.30, 1.62), BL, "rig", rd=0.06, k=0.01)
    c.toro((0, 0.40, 0), 0.58, 0.13, BL, "rig")
    c.toro((0, 5.42, 0), 0.50, 0.09, BL, "rig")
    c.cil((0, 5.60, 0), 0.50, 0.30, BL, "rig", r2=0.74, rd=0.04)
    c.caja((0, 5.86, 0), (1.60, 0.28, 1.60), BL, "rig", rd=0.06, k=0.01)
    return f


@figura
def obj_geiser():
    f = Fig("obj_geiser", 2600)
    p = f.pieza("piedra", k=0.10, relieve="piedra", amp=0.05, e=0.7)
    p.toro((0, 0.16, 0), 1.02, 0.36, 0x5A5048, "rig")
    for i in range(9):
        a = i * 0.7 + 0.2
        r = 0.24 + 0.08 * math.sin(i * 2.3)
        p.elip((math.sin(a) * 1.12, 0.36, math.cos(a) * 1.12), (r, r * 1.1, r), 0x6A6058 if i % 2 else 0x4E463E, "rig")
    l = f.pieza("luz", k=0.03, relieve="magma", amp=0.03)
    l.cil((0, 0.06, 0), 0.80, 0.14, 0xFF8A3A, "rig", rd=0.04)
    return f


# ---------- Botín, inventos e invocaciones ----------
@figura
def obj_cofre():
    f = Fig("obj_cofre", 1500)
    w = f.pieza("madera", k=0.006, relieve="veta", amp=0.004)
    w.caja((0, 0.15, 0), (0.50, 0.28, 0.36), 0x9A6638, "rig", rd=0.03)
    t = f.pieza("hoja", k=0.01)
    t.cil((0, 0.30, 0), 0.185, 0.52, BL, "rig", rot=(0, 0, math.pi / 2), rd=0.02)
    t.caja((0, 0.10, 0), (0.70, 0.36, 0.50), BL, "rig", resta=True, k=0.004, rd=0.01)
    m = f.pieza("metal", k=0.006)
    for x in (-0.20, 0.20):
        m.cil((x, 0.30, 0), 0.200, 0.055, ORO, "rig", rot=(0, 0, math.pi / 2), rd=0.012)
        m.caja((x, 0.16, 0), (0.055, 0.30, 0.385), ORO, "rig", rd=0.012)
    m.caja((0, 0.29, 0), (0.545, 0.04, 0.40), ORO, "rig", rd=0.012)
    m.elip((0, 0.27, 0.20), (0.055, 0.065, 0.03), ORO, "rig")
    k = f.pieza("ojo", k=0.002)
    k.elip((0, 0.275, 0.228), (0.014, 0.020, 0.010), NEGRO, "rig")
    return f


@figura
def obj_totem():
    f = Fig("obj_totem", 2600)
    m = f.pieza("metal", k=0.015)
    C = 0xC27A42
    m.cil((0, 0.12, 0), 0.40, 0.24, 0x7A828E, "rig", r2=0.32, rd=0.05)
    m.cil((0, 0.58, 0), 0.25, 0.72, C, "rig", r2=0.21, rd=0.05)
    m.cil((0, 1.05, 0), 0.20, 0.24, C, "rig", r2=0.31, rd=0.04)
    for y in (0.26, 0.92, 1.17):
        m.toro((0, y, 0), 0.25 if y < 1 else 0.30, 0.038, ORO, "rig")
    for i in range(3):
        a = i * 2 * math.pi / 3
        s, c = math.sin(a), math.cos(a)
        m.tubo([(s * 0.28, 1.18, c * 0.28), (s * 0.40, 1.42, c * 0.40), (s * 0.25, 1.70, c * 0.25)], [0.045, 0.040, 0.012], ORO, "rig")
        m.toro((s * 0.24, 0.58, c * 0.24), 0.095, 0.030, 0x7A828E, "rig", rot=(math.pi / 2 * c, 0, -math.pi / 2 * s), k=0.01)
    l = f.pieza("luz", k=0.01)
    for i in range(3):
        a = i * 2 * math.pi / 3
        l.elip((math.sin(a) * 0.235, 0.58, math.cos(a) * 0.235), 0.058, 0x9FD8FF, "rig")
    return f


@figura
def mecha():
    f = Fig("mecha", 8600)
    f.hueso("cuerpo", "rig", (0, 1.4, 0))
    f.hueso("head", "cuerpo", (0, 3.15, 0))
    f.hueso("lArm", "rig", (-1.05, 2.8, 0), sim=True)
    f.hueso("lLeg", "rig", (-0.45, 1.3, 0), sim=True)
    A, B, O = 0xA8B0BC, 0xC27A42, 0xE8B84A
    m = f.pieza("metal", k=0.04)
    m.caja((0, 2.25, 0), (1.66, 1.62, 1.20), A, "cuerpo", rd=0.34, afina=-0.10)
    m.cil((0, 1.42, 0), 0.52, 0.34, 0x6A727E, "cuerpo", r2=0.60, rd=0.08)
    m.elip((-1.08, 2.86, 0), (0.40, 0.36, 0.42), B, "lArm", sim=True)
    m.caps((-1.10, 2.60, 0), (-1.10, 2.10, 0), 0.17, 0.15, 0x6A727E, "lArm", sim=True)
    m.cil((-1.10, 1.76, 0.02), 0.32, 0.66, B, "lArm", r2=0.24, rd=0.08, sim=True)
    for i in range(3):
        a = i * 2 * math.pi / 3
        s, c = math.sin(a), math.cos(a)
        m.tubo([(-1.10 + s * 0.18, 1.46, c * 0.18), (-1.10 + s * 0.27, 1.26, c * 0.27), (-1.10 + s * 0.13, 1.08, c * 0.13)], [0.095, 0.085, 0.045], 0x6A727E, "lArm", sim=True, k=0.02)
    m.caps((-0.45, 1.26, 0), (-0.45, 0.80, 0), 0.20, 0.18, 0x6A727E, "lLeg", sim=True)
    m.cil((-0.45, 0.52, 0.02), 0.33, 0.62, A, "lLeg", r2=0.25, rd=0.08, sim=True)
    m.caja((-0.45, 0.13, 0.10), (0.66, 0.26, 0.96), B, "lLeg", rd=0.11, sim=True)
    h = f.pieza("metal", k=0.05)
    h.caja((0, 3.48, 0.02), (1.00, 0.76, 0.88), B, "head", rd=0.30)
    h.cil((0, 3.10, 0), 0.30, 0.24, 0x6A727E, "head", rd=0.05)
    h.elip((-0.52, 3.50, 0), (0.12, 0.18, 0.18), A, "head", sim=True)
    o = f.pieza("metal", k=0.012)
    o.toro((0, 2.42, 0.56), 0.46, 0.065, O, "cuerpo", rot=(math.pi / 2, 0, 0))
    o.toro((-1.10, 2.06, 0.02), 0.25, 0.045, O, "lArm", sim=True)
    o.toro((-1.10, 1.46, 0.02), 0.31, 0.050, O, "lArm", sim=True)
    o.toro((-0.45, 0.82, 0.02), 0.25, 0.045, O, "lLeg", sim=True)
    o.caps((-0.52, 3.60, -0.05), (-0.66, 4.02, -0.12), 0.040, 0.020, O, "head", sim=True)
    for x in (-0.62, 0.62):
        for y in (1.72, 2.85):
            o.elip((x, y, 0.56), 0.055, O, "cuerpo")
    o.cil((-0.34, 2.75, -0.68), 0.13, 0.95, 0x6A727E, "cuerpo", rd=0.04, sim=True)
    d = f.pieza("ojo", k=0.01)
    d.caja((0, 3.52, 0.43), (0.76, 0.30, 0.10), 0x1C1A22, "head", rd=0.05)
    l = f.pieza("luz", k=0.004)
    l.elip((-0.19, 3.53, 0.485), (0.12, 0.085, 0.03), 0xFFB04A, "head", sim=True)
    l.elip((-0.67, 4.05, -0.13), 0.065, 0xFFB04A, "head", sim=True)
    g = f.pieza("gel", k=0.01)
    g.elip((0, 2.42, 0.54), (0.43, 0.43, 0.20), 0x9FD8FF, "cuerpo")
    return f


@figura
def obj_pollo():
    f = Fig("obj_pollo", 2600)
    p = f.pieza("lana", k=0.10, relieve="hojas", amp=0.016, e=1.2)
    p.elip((0, 0.72, -0.02), (0.34, 0.34, 0.42), 0xFFFBF2, "rig")
    p.caps((0, 0.88, 0.20), (0, 1.26, 0.30), 0.22, 0.19, 0xFFFBF2, "rig")
    for i in range(3):
        p.caps((0, 0.86, -0.34), ((i - 1) * 0.12, 1.12 - abs(i - 1) * 0.08, -0.56), 0.10, 0.05, 0xFFFBF2, "rig", k=0.04)
    p.elip((-0.32, 0.74, -0.02), (0.08, 0.20, 0.28), 0xF2EADA, "rig", sim=True, k=0.03)
    c = f.pieza("cuerno", k=0.02)
    c.caps((0, 1.27, 0.44), (0, 1.24, 0.62), 0.075, 0.018, 0xF2B13A, "rig")
    c.caps((-0.14, 0.46, 0), (-0.14, 0.06, 0.02), 0.038, 0.034, 0xF2B13A, "rig", sim=True)
    for i in range(3):
        c.caps((-0.14, 0.05, 0.02), (-0.14 + (i - 1) * 0.09, 0.025, 0.18), 0.032, 0.014, 0xF2B13A, "rig", sim=True)
    r = f.pieza("piel", k=0.02)
    for z, y, q in ((0.36, 1.46, 0.06), (0.28, 1.50, 0.07), (0.19, 1.47, 0.06)):
        r.elip((0, y, z), (0.035, q * 1.2, q), 0xE0402E, "rig")
    r.elip((0, 1.12, 0.49), (0.035, 0.07, 0.04), 0xE0402E, "rig")
    f.ojos(0.115, 1.32, 0.445, 0.042, h="rig")
    return f


@figura
def obj_halcon():
    f = Fig("obj_halcon", 3000)
    f.hueso("alaL", "rig", (-0.10, 0.06, 0.02), sim=True)
    C, B = 0x9A6838, 0xF6EEDC
    p = f.pieza("lana", k=0.05, relieve="hojas", amp=0.008, e=2.2)
    p.elip((0, 0.0, 0.0), (0.13, 0.12, 0.30), C, "rig")
    p.elip((0, -0.04, 0.08), (0.10, 0.09, 0.20), B, "rig")
    p.elip((0, 0.07, 0.34), (0.105, 0.105, 0.115), B, "rig")
    for i in range(5):
        a = (i - 2) * 0.20
        p.caps((0, 0, -0.24), (math.sin(a) * 0.36, 0, -0.24 - math.cos(a) * 0.36), 0.05, 0.035, C if i % 2 else 0x7A5028, "rig", k=0.015)
    w = f.pieza("lana", k=0.012)
    ala_plumas(f, w, -0.10, 0.06, 0.02, 0.80, 0.62, C, 0x6A4422, n=6, filas=2)
    c = f.pieza("cuerno", k=0.01)
    c.tubo([(0, 0.07, 0.43), (0, 0.06, 0.51), (0, 0.0, 0.53)], [0.045, 0.030, 0.006], 0xF2B13A, "rig")
    c.caps((-0.06, -0.09, -0.02), (-0.06, -0.17, 0.02), 0.024, 0.018, 0xF2B13A, "rig", sim=True)
    f.ojos(0.065, 0.11, 0.405, 0.022, h="rig")
    return f
