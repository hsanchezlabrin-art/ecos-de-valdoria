"""Monstruos y mascotas de Ecos de Valdoria, esculpidos por volúmenes (ver esculpir.py).

L = lado de x negativa (izquierda en pantalla vista de frente), R = el otro. Con sim=True se escribe
solo el lado L. Los nombres de los huesos los usa juego/src/models.js.
"""
import math

import numpy as np
from esculpir import Fig, curva, rgb, tono, sm, fbm

NEGRO = 0x17120E
MARFIL = 0xEFE6CC
FIGS = {}


def figura(fn):
    def arma():
        return rostro(fn())
    arma.__name__ = fn.__name__
    FIGS[fn.__name__] = arma
    return arma


# ---------- Lo que da vida a la cara (lo mueve V.Vida en el juego) ----------
# Color y tipo del párpado; el lugar sale de los ojos que hizo f.ojos()
PARPADO = {
    "hongo": (0xD9C7A4, "piel"), "cangrejo": (0xC2562F, "escama"), "duende": (0x76A63E, "piel"), "avispa": (0xDDAA2C, "escama"),
    "slime": (0xCC6A1E, "piel"), "lagarto_fuego": (0xBE5430, "escama"), "salamandra": (0x4A4440, "gelpiel"), "elemental": (0xF2C24E, "piel"),
    "grifo": (0xE2D4B8, "piel"), "muneco_nieve": (0xD4E2F0, "nieve"), "pinguino": (0xDED6C4, "piel"), "yeti": (0x7C94AC, "piel"),
    "luciernaga": (0x5E533E, "escama"), "glotona": (0xC03C78, "gelpiel"), "escarabajo": (0x7A5634, "metal"), "cactus": (0x529A3E, "piel"),
    "espiritu_prisma": (0xF08AC8, "piel"), "perro_pet": (0xBE8850, "pelo"), "perro_mount": (0x747984, "pelo"), "perro_glider": (0xA0ACBC, "pelo"),
    "buho_pet": (0x8A6E52, "pelo"), "buho_mount": (0xB08C56, "pelo"), "buho_glider": (0xBE9A4E, "pelo"),
}
# Hueco de la boca: centro (y, z), medio ancho, medio alto y hueso
LABIO = {
    "hongo": (0.215, 0.262, 0.036, 0.032, "rig"), "cangrejo": (0.362, 0.385, 0.070, 0.045, "rig"), "duende": (1.750, 0.362, 0.100, 0.055, "head"),
    "avispa": (0.464, 0.590, 0.036, 0.030, "head"), "slime": (0.303, 0.476, 0.072, 0.058, "head"), "murcielago": (0.552, 0.318, 0.052, 0.040, "head"),
    "murcielago_luna": (0.552, 0.318, 0.052, 0.040, "head"), "salamandra": (0.582, 1.000, 0.120, 0.052, "head"), "elemental": (0.812, 0.266, 0.055, 0.046, "head"),
    "muneco_nieve": (1.690, 0.312, 0.060, 0.044, "head"), "yeti": (1.182, 0.832, 0.105, 0.062, "head"), "reina_escarcha": (1.945, 0.262, 0.050, 0.040, "head"),
    "rana": (0.428, 0.362, 0.200, 0.072, "head"), "luciernaga": (0.914, 0.503, 0.036, 0.030, "head"), "escarabajo": (0.402, 0.574, 0.042, 0.032, "head"),
    "momia": (1.900, 0.300, 0.072, 0.062, "head"), "cactus": (0.702, 0.322, 0.060, 0.046, "head"), "esfinge": (1.417, 0.778, 0.060, 0.044, "head"),
    "espiritu_prisma": (0.863, 0.334, 0.046, 0.036, "head"), "gargola": (1.140, 0.960, 0.090, 0.052, "head"), "rey_tronco": (1.490, 0.448, 0.180, 0.100, "head"),
    "perro_pet": (1.062, 0.985, 0.062, 0.042, "head"), "perro_mount": (1.062, 0.985, 0.062, 0.042, "head"), "perro_glider": (1.062, 0.985, 0.062, 0.042, "head"),
}


def rostro(f):
    hay = {h[0] for h in f.huesos}
    if f.nombre in PARPADO and "parpL" not in hay:
        x, y, z, r, h, alto, blanco = f.ojo
        col, tipo = PARPADO[f.nombre]
        k = (1.70, 1.36 * alto * 1.14, 1.34, 0.40) if blanco else (1.34, alto * 1.24, 1.26, 0.20)
        f.parpados(x, y, z - r * k[3], (r * k[0], r * k[1], r * k[2]), col, tipo, h)
    if f.nombre in LABIO:
        y, z, w, a, h = LABIO[f.nombre]
        f.hueso("labio", h, (0, y, z))
        f.pieza("piel", k=0.001, peso=1.2).elip((0, y, z), (w, a, 0.030), 0x4A1418, "labio")
    return f


# ---------- Bases ----------
def cuadrupedo(f, y=0.62, x=0.24, zd=0.42, zt=-0.42, cab=(0, 1.02, 0.66), cola=(0, 0.95, -0.62), ncola=3, pasocola=(0, -0.03, -0.26), rod=0.5):
    f.hueso("lomo", "rig", (0, 0.88, 0))
    f.hueso("head", "lomo", cab)
    f.hueso("boca", "head", (cab[0], cab[1] - 0.12, cab[2] + 0.12))
    for n, z in (("D", zd), ("T", zt)):
        f.hueso(f"pata{n}L", "rig", (-x, y, z), sim=True)
        f.hueso(f"rod{n}L", f"pata{n}L", (-x, y * (1 - rod), z), sim=True)
    pa = "lomo"
    for i in range(ncola):
        pa = f.hueso(f"cola{i}", pa, tuple(cola[j] + pasocola[j] * i for j in range(3)))


def patas4(p, col, pie, y=0.62, x=0.24, zd=0.42, zt=-0.42, r=(0.17, 0.11, 0.13), rod=0.5, dedos=3, garra=None, muslo=1.15):
    """Patas con muslo, rodilla y pie con dedos."""
    ym = y * (1 - rod)
    for n, z, g in (("D", zd, 1.0), ("T", zt, muslo)):
        atras = -0.05 if n == "T" else 0.02
        p.caps((-x, y + 0.02, z), (-x, ym, z + atras), r[0] * g, r[1], col, f"pata{n}L", sim=True)
        p.caps((-x, ym, z + atras), (-x, 0.10, z), r[1], r[1] * 0.92, col, f"rod{n}L", sim=True, col2=None)
        p.elip((-x, 0.085, z + 0.045), (r[2], 0.09, r[2] * 1.2), pie, f"rod{n}L", sim=True, k=0.03)
        for i in range(dedos):
            dx = (i - (dedos - 1) / 2) * r[2] * 0.72
            p.elip((-x + dx, 0.06, z + 0.045 + r[2] * 1.0), (r[2] * 0.36, 0.06, r[2] * 0.42), pie, f"rod{n}L", sim=True, k=0.02)
            if garra:
                garra.caps((-x + dx, 0.07, z + 0.05 + r[2] * 1.3), (-x + dx, 0.025, z + 0.05 + r[2] * 1.72), 0.024, 0.006, MARFIL, f"rod{n}L", sim=True, k=0.001)


def humanoide(f, hip=0.95, xh=0.2, hom=(0.52, 1.86), cab=2.15, codo=0.42, rod=0.5, zc=0.0):
    f.hueso("pecho", "rig", (0, hip + 0.35, 0))
    f.hueso("head", "pecho", (0, cab, zc))
    f.hueso("lArm", "pecho", (-hom[0], hom[1], 0), sim=True)
    f.hueso("lAnte", "lArm", (-hom[0], hom[1] - codo, 0), sim=True)
    f.hueso("lLeg", "rig", (-xh, hip, 0), sim=True)
    f.hueso("lPie", "lLeg", (-xh, hip * (1 - rod), 0), sim=True)


def mano(p, x, y, col, r=0.13, h="lAnte", dedos=3, k=0.03):
    """Manopla gordita con dedos y pulgar, cerrada para sujetar el arma."""
    p.elip((x, y, 0.02), (r * 0.95, r, r * 1.05), col, h, sim=True, k=k)
    for i in range(dedos):
        z = (i - (dedos - 1) / 2) * r * 0.62
        p.caps((x - r * 0.55, y - r * 0.55, 0.03 + z), (x + r * 0.35, y - r * 0.95, 0.03 + z), r * 0.34, r * 0.3, col, h, sim=True, k=0.012)
    p.caps((x + r * 0.45, y + r * 0.1, r * 0.8), (x + r * 0.15, y - r * 0.6, r * 1.3), r * 0.32, r * 0.27, col, h, sim=True, k=0.02)


def boca(p, c, w, h, hueso="head", col=0x5A2020, rot=(0, 0, 0)):
    p.elip(c, (w, h, 0.05), col, hueso, rot=rot, k=0.001)


def ala_plumas(f, p, x, y, z, largo, h, col, punta, n=6, hueso="alaL", filas=2):
    """Ala de plumas por capas, abierta hacia afuera (lado L)."""
    for fila in range(filas):
        m = n - fila
        for i in range(m):
            t = i / max(1, m - 1)
            L = largo * (1 - 0.34 * t) * (1 - 0.34 * fila)
            a = 0.12 + t * 1.05
            bx, bz = x - 0.10 - t * largo * 0.40, z + 0.05 * fila - t * 0.05
            ex, ez = bx - math.cos(a) * L * 0.62, bz - math.sin(a) * L * 0.72
            p.elip(((bx + ex) / 2, y + 0.035 * fila + 0.05 * math.sin(t * 3), (bz + ez) / 2), (math.hypot(ex - bx, ez - bz) / 2 + 0.07, 0.028, 0.095 * h), col if fila else punta, hueso, rot=(0, -math.atan2(ez - bz, ex - bx), 0), sim=True, k=0.012)
    p.tubo([(x, y + 0.02, z + 0.08), (x - largo * 0.42, y + 0.07, z + 0.12), (x - largo * 0.8, y + 0.03, z + 0.0)], [0.085 * h, 0.07 * h, 0.035 * h], col, hueso, sim=True, k=0.05)


def ala_membrana(f, x, y, z, w, prof, col, hueso_col, h="alaL", dedos=3, tipo="piel", grueso=0.03):
    """Ala de murciélago o dragón: membrana festoneada con dedos de hueso (acostada, lado L)."""
    pts = [(0, prof * 0.42), (-w * 0.45, prof * 0.62), (-w, prof * 0.35)]
    for i in range(dedos):
        t0, t1 = i / dedos, (i + 1) / dedos
        xa, xb = -w * (1 - t0 * 0.92), -w * (1 - t1 * 0.92)
        pts += [((xa * 0.72 + xb * 0.28), -prof * (0.06 + 0.32 * t0)), (xb, -prof * (0.42 + 0.22 * t1))]
    pts.append((0, -prof * 0.35))
    m = f.pieza(tipo, k=0.02, peso=0.8)
    m.placa((x, y, z), pts, grueso, col, h, rot=(-math.pi / 2, 0, 0), sim=True, curva_z=-0.10 / max(w, 0.3))
    o = f.pieza("cuero", k=0.03)
    # placa acostada: (px, py) → (x+px, z−py)... rot −90° en x lleva y local a −z
    o.tubo([(x, y + 0.02, z - prof * 0.42 * -1), (x - w * 0.45, y + 0.05, z + prof * 0.62), (x - w, y + 0.0, z + prof * 0.35)], [0.042, 0.036, 0.02], hueso_col, h, sim=True)
    for i in range(dedos):
        t1 = (i + 1) / dedos
        o.caps((x - w * 0.45, y + 0.05, z + prof * 0.60), (x - w * (1 - t1 * 0.92), y - 0.02, z - prof * (0.40 + 0.22 * t1)), 0.024, 0.010, hueso_col, h, sim=True)
    o.caps((x - w * 0.45, y + 0.05, z + prof * 0.62), (x - w * 0.47, y + 0.12, z + prof * 0.62 + 0.11), 0.03, 0.008, MARFIL, h, sim=True, k=0.005)


# ---------- Praderas ----------
@figura
def hongo():
    f = Fig("hongo", 4200)
    f.hueso("head", "rig", (0, 0.52, 0))
    f.hueso("brazoL", "rig", (-0.24, 0.40, 0.04), sim=True)
    t = f.pieza("piel", k=0.08, relieve="suave", amp=0.006)
    t.caps((0, 0.17, 0), (0, 0.52, 0), 0.27, 0.20, 0xF0E6D0, "rig")
    t.elip((-0.13, 0.05, 0.05), (0.11, 0.07, 0.15), 0xD9C7A4, "rig", sim=True, k=0.03)
    t.caps((-0.24, 0.40, 0.04), (-0.36, 0.26, 0.12), 0.055, 0.07, 0xF0E6D0, "brazoL", sim=True, k=0.04)
    t.elip((0, 0.27, 0.27), (0.035, 0.028, 0.03), 0xE4B9A0, "rig", k=0.01)
    t.toro((0, 0.53, 0), 0.23, 0.05, 0xE2D3B2, "rig", k=0.04)
    c = f.pieza("cuero", k=0.05, relieve="suave", amp=0.010)
    c.elip((0, 0.62, 0), (0.62, 0.50, 0.62), 0xD84A3A, "head", col2=0xE8674C, eje=(0, 0.5))
    c.elip((0, 0.36, 0), (0.80, 0.24, 0.80), 0xF3DDBE, "head", resta=True, k=0.06)
    c.elip((0.03, 1.08, -0.02), (0.16, 0.10, 0.16), 0xD84A3A, "head", k=0.14)
    lam = f.pieza("piel", k=0.01)
    for i in range(18):
        a = i / 18 * 2 * math.pi
        lam.caps((math.sin(a) * 0.2, 0.60, math.cos(a) * 0.2), (math.sin(a) * 0.52, 0.605, math.cos(a) * 0.52), 0.022, 0.018, 0xEBCFA6, "head")
    m = f.pieza("piel", k=0.02)
    for a, y, r in ((0.45, 0.90, 0.105), (-0.55, 0.84, 0.085), (0.0, 0.76, 0.07), (1.5, 0.86, 0.11), (2.5, 0.92, 0.10), (3.5, 0.82, 0.12), (4.7, 0.90, 0.09), (5.4, 1.02, 0.06), (2.0, 0.74, 0.06)):
        rr = 0.62 * math.sqrt(max(0, 1 - ((y - 0.62) / 0.5) ** 2))
        n = np.array([math.sin(a) * rr / 0.38, (y - 0.62) / 0.25, math.cos(a) * rr / 0.38])
        n /= np.linalg.norm(n)
        m.elip((math.sin(a) * rr, y, math.cos(a) * rr), (r, 0.032, r), 0xFFF8EA, "head", rot=(math.atan2(n[2], n[1]), 0, -math.asin(n[0])))
    f.ojos(0.095, 0.38, 0.225, 0.042, h="rig")
    b = f.pieza("piel", k=0.001)
    b.elip((-0.165, 0.30, 0.205), (0.04, 0.025, 0.02), 0xF0A08C, "rig", sim=True)
    return f


@figura
def oveja():
    f = Fig("oveja", 5600)
    cuadrupedo(f, y=0.50, x=0.25, zd=0.36, zt=-0.36, cab=(0, 1.02, 0.60), ncola=1, cola=(0, 0.92, -0.66))
    f.hueso("orejaL", "head", (-0.21, 1.10, 0.68), sim=True)
    w = f.pieza("lana", k=0.10, relieve="lana", amp=0.075)
    w.caja((0, 0.90, -0.03), (0.92, 0.80, 1.22), 0xF6F2E8, "lomo", rd=0.30)
    w.elip((0, 0.93, -0.70), 0.15, 0xF6F2E8, "cola0", k=0.05)
    w.elip((0, 0.98, 0.48), (0.34, 0.33, 0.22), 0xF6F2E8, "lomo", k=0.12)
    g = f.pieza("lana", k=0.06, relieve="lana", amp=0.06)  # copete aparte: así la cabeza baja sin estirar la lana
    g.elip((0, 1.22, 0.63), (0.23, 0.14, 0.19), 0xFFFBF2, "head")
    n = f.pieza("piel", k=0.06)  # cuello, asoma al pastar
    n.caps((0, 0.92, 0.42), (0, 1.00, 0.72), 0.19, 0.16, 0x3F3833, "lomo", k=0.10)
    n.elip((0, 1.00, 0.74), 0.15, 0x3F3833, "head", k=0.10)
    c = f.pieza("piel", k=0.06)
    c.caja((0, 1.02, 0.76), (0.40, 0.42, 0.36), 0x3F3833, "head", rd=0.14)
    c.caja((0, 0.93, 0.93), (0.29, 0.23, 0.18), 0x544A43, "head", rd=0.08)
    c.placa((-0.31, 1.09, 0.70), curva([(0.10, 0.03), (-0.04, 0.09), (-0.17, 0.02), (-0.08, -0.06), (0.08, -0.05)], 5), 0.05, 0x3F3833, "orejaL", rot=(0.2, 0.3, 0.35), sim=True, k=0.02)
    for n, z in (("D", 0.36), ("T", -0.36)):
        c.caps((-0.25, 0.52, z), (-0.25, 0.12, z), 0.105, 0.085, 0x3F3833, f"pata{n}L", sim=True)
        c.caja((-0.25, 0.07, z + 0.015), (0.20, 0.14, 0.23), 0x241F1C, f"rod{n}L", rd=0.05, sim=True, k=0.02)
    f.ojos(0.125, 1.08, 0.925, 0.05, blanco=0xFFFFFF)
    h = f.pieza("piel", k=0.004)
    h.elip((-0.05, 0.96, 1.02), (0.018, 0.026, 0.014), 0x1E1916, "head", sim=True)
    h.caps((-0.06, 0.872, 1.018), (0.06, 0.872, 1.018), 0.010, 0.010, 0x1E1916, "boca")
    q = f.pieza("piel", k=0.03)  # quijada: baja al masticar y balar
    q.elip((0, 0.835, 0.935), (0.118, 0.040, 0.085), 0x544A43, "boca")
    f.parpados(0.125, 1.08, 0.905, (0.084, 0.096, 0.066), 0x5C5048)
    return f


@figura
def cangrejo():
    f = Fig("cangrejo", 5200)
    f.hueso("head", "rig", (0, 0.40, 0.1))
    f.hueso("pinzaL", "head", (-0.42, 0.38, 0.22), sim=True)
    f.hueso("dedoL", "pinzaL", (-0.64, 0.48, 0.52), sim=True)
    f.hueso("patasL", "rig", (-0.36, 0.32, -0.02), sim=True)
    C, D, L = 0xD8643A, 0xA9421F, 0xF3B27C
    c = f.pieza("escama", k=0.07, relieve="suave", amp=0.012)
    c.elip((0, 0.40, 0), (0.52, 0.25, 0.38), C, "rig", col2=0xEE8450, eje=(-0.02, 0.22))
    c.elip((0, 0.27, 0.02), (0.40, 0.14, 0.31), L, "rig")
    for x, z, r in ((-0.22, -0.08, 0.075), (0.2, -0.12, 0.085), (0.0, 0.02, 0.07), (0.0, -0.22, 0.06), (-0.34, 0.06, 0.05), (0.35, 0.05, 0.05)):
        c.elip((x, 0.59 - abs(x) * 0.2, z), (r, 0.05, r), 0xF39A62, "rig", k=0.03)
    for i in range(3):
        z = -0.20 + i * 0.17
        e = 1 - abs(i - 1) * 0.12
        c.tubo([(-0.38, 0.33, z * 0.8), (-0.62 * e, 0.46, z * 1.25), (-0.72 * e, 0.05, z * 1.6)], [0.065, 0.055, 0.016], [C, D], "patasL", sim=True, k=0.03)
    p = f.pieza("escama", k=0.05, relieve="suave", amp=0.010)
    p.tubo([(-0.42, 0.38, 0.22), (-0.60, 0.40, 0.34), (-0.60, 0.46, 0.46)], [0.09, 0.08, 0.10], C, "pinzaL", sim=True)
    p.elip((-0.60, 0.50, 0.58), (0.17, 0.15, 0.20), C, "pinzaL", sim=True, col2=0xEE8450, eje=(0, 0.14))
    p.tubo([(-0.68, 0.49, 0.68), (-0.70, 0.50, 0.84), (-0.60, 0.51, 0.94)], [0.10, 0.075, 0.02], [C, L], "pinzaL", sim=True, k=0.04)
    q = f.pieza("escama", k=0.03)
    q.tubo([(-0.52, 0.53, 0.62), (-0.44, 0.55, 0.78), (-0.50, 0.55, 0.90)], [0.075, 0.055, 0.015], [C, L], "dedoL", sim=True)
    e = f.pieza("escama", k=0.03)
    e.caps((-0.14, 0.52, 0.24), (-0.15, 0.74, 0.29), 0.04, 0.032, C, "head", sim=True)
    f.ojos(0.15, 0.80, 0.33, 0.062, blanco=0xFFFFFF)
    b = f.pieza("piel", k=0.01)
    b.tubo([(-0.11, 0.385, 0.375), (0, 0.355, 0.395), (0.11, 0.385, 0.375)], [0.013, 0.016, 0.013], 0x5A1E10, "rig")
    return f


# ---------- Bosque ----------
@figura
def lobo_madera():
    f = Fig("lobo_madera", 6400)
    cuadrupedo(f, y=0.66, x=0.21, zd=0.40, zt=-0.44, cab=(0, 1.10, 0.62), cola=(0, 0.98, -0.62), pasocola=(0, 0.07, -0.20))
    f.hueso("orejaL", "head", (-0.15, 1.34, 0.62), sim=True)
    M, O, C = 0x8A6A46, 0x5D4329, 0xB28C5E
    b = f.pieza("madera", k=0.10, relieve="corteza", amp=0.026)
    b.elip((0, 0.92, 0.28), (0.31, 0.34, 0.38), M, "lomo")
    b.elip((0, 0.90, -0.28), (0.26, 0.28, 0.42), M, "lomo")
    b.caps((0, 1.00, 0.42), (0, 1.14, 0.62), 0.23, 0.21, M, "head", k=0.12)
    b.caja((0, 1.15, 0.72), (0.42, 0.38, 0.38), M, "head", rd=0.15)
    b.caps((0, 1.08, 0.86), (0, 1.03, 1.13), 0.125, 0.085, C, "head", k=0.05)
    patas4(b, M, O, y=0.68, x=0.21, zd=0.40, zt=-0.44, r=(0.15, 0.085, 0.11), garra=None)
    b.tubo([(0, 0.98, -0.60), (0, 1.05, -0.82), (0, 1.15, -1.02), (0, 1.28, -1.14)], [0.09, 0.12, 0.10, 0.03], [M, M, C], ["cola0", "cola1", "cola2"])
    b.placa((-0.16, 1.40, 0.64), [(-0.09, -0.12), (-0.03, 0.17), (0.09, -0.12)], 0.07, O, "orejaL", rot=(-0.15, 0.25, 0.18), sim=True, k=0.03)
    j = f.pieza("madera", k=0.04, relieve="corteza", amp=0.012)
    j.caps((0, 0.985, 0.86), (0, 0.955, 1.06), 0.085, 0.055, O, "boca")
    h = f.pieza("lana", k=0.02, relieve="hojas", amp=0.035)
    h.tubo([(0, 1.38, 0.52), (0, 1.30, 0.30), (0, 1.22, 0.05), (0, 1.18, -0.22)], [0.10, 0.15, 0.13, 0.07], [0x5F9A3A, 0x4F8430, 0x44752A], ["head", "lomo", "lomo"], k=0.05)
    h.elip((0, 1.30, -1.16), 0.075, 0x5F9A3A, "cola2")
    r = f.pieza("madera", k=0.02, relieve="corteza", amp=0.006)
    r.tubo([(-0.11, 1.32, 0.60), (-0.20, 1.50, 0.54), (-0.17, 1.62, 0.50)], [0.032, 0.024, 0.010], O, "head", sim=True)
    r.caps((-0.18, 1.46, 0.55), (-0.29, 1.54, 0.56), 0.018, 0.008, O, "head", sim=True)
    n = f.pieza("ojo", k=0.01)
    n.elip((0, 1.075, 1.20), (0.052, 0.042, 0.035), NEGRO, "head")
    d = f.pieza("hueso", k=0.001)
    for x in (-0.055, 0.055):
        d.caps((x, 1.00, 1.11), (x, 0.93, 1.12), 0.018, 0.004, MARFIL, "head")
    f.ojos(0.115, 1.20, 0.885, 0.042, iris=0xF2C14A)
    f.parpados(0.115, 1.20, 0.876, (0.056, 0.066, 0.052), 0x74583A, "madera")
    return f


@figura
def duende():
    f = Fig("duende", 6400)
    humanoide(f, hip=0.72, xh=0.18, hom=(0.40, 1.42), cab=1.62, codo=0.40)
    f.hueso("orejaL", "head", (-0.40, 1.98, 0), sim=True)
    f.hueso("gorro0", "head", (0, 2.30, -0.05))
    f.hueso("gorro1", "gorro0", (0, 2.66, -0.20))
    P, V, B, R = 0x8AC04A, 0x3F7A3A, 0x5A3D22, 0xD84A3A
    c = f.pieza("piel", k=0.06)
    c.caja((0, 1.95, 0.02), (0.78, 0.66, 0.66), P, "head", rd=0.28)
    c.elip((0, 1.76, 0.06), (0.36, 0.20, 0.32), P, "head")
    c.elip((0, 1.90, 0.40), (0.085, 0.075, 0.13), tono(P, 0.86), "head", k=0.04)
    c.placa((-0.62, 2.00, -0.02), curva([(0.24, -0.07), (0.20, 0.10), (-0.06, 0.12), (-0.36, 0.10), (-0.08, -0.05)], 6), 0.06, P, "orejaL", rot=(0, 0.35, 0.10), sim=True, k=0.04)
    c.elip((-0.24, 1.84, 0.29), (0.09, 0.065, 0.05), 0xA8D060, "head", sim=True, k=0.05)
    c.caps((-0.40, 1.42, 0), (-0.44, 1.02, 0), 0.10, 0.075, P, "lArm", sim=True)
    c.caps((-0.44, 1.02, 0), (-0.42, 0.68, 0.03), 0.075, 0.07, P, "lAnte", sim=True)
    mano(c, -0.42, 0.62, P, 0.10)
    c.caps((0, 1.45, 0), (0, 1.70, 0.02), 0.12, 0.13, P, "head")
    t = f.pieza("tela", k=0.05, relieve="pliegues", amp=0.016)
    t.caja((0, 1.18, 0), (0.62, 0.62, 0.46), V, "pecho", rd=0.18, afina=0.22)
    t.cil((0, 0.86, 0), 0.40, 0.30, V, "rig", r2=0.29, rd=0.05, k=0.06)
    t.caps((-0.36, 1.42, 0), (-0.42, 1.18, 0), 0.135, 0.12, V, "lArm", sim=True, k=0.04)
    for i in range(9):
        a = i / 9 * 2 * math.pi
        t.elip((math.sin(a) * 0.36, 0.72, math.cos(a) * 0.36), (0.10, 0.13, 0.05), tono(V, 0.8), "rig", rot=(0, a, 0), k=0.02)
    q = f.pieza("cuero", k=0.03)
    q.toro((0, 1.00, 0), 0.325, 0.045, B, "rig")
    for s in ("l",):
        q.caps((-0.18, 0.72, 0), (-0.18, 0.40, 0), 0.115, 0.10, B, "lLeg", sim=True)
        q.caps((-0.18, 0.40, 0), (-0.18, 0.14, 0), 0.105, 0.11, B, "lPie", sim=True)
        q.tubo([(-0.18, 0.09, 0.02), (-0.19, 0.08, 0.22), (-0.20, 0.17, 0.35)], [0.115, 0.095, 0.035], 0x7A5230, "lPie", sim=True)
        q.toro((-0.18, 0.24, 0), 0.10, 0.032, 0x7A5230, "lPie", sim=True)
    h = f.pieza("metal", k=0.005)
    h.caja((0, 1.00, 0.36), (0.13, 0.11, 0.05), 0xE0B040, "rig", rd=0.02)
    g = f.pieza("tela", k=0.07, relieve="pliegues", amp=0.012)
    g.toro((0, 2.18, 0), 0.355, 0.075, tono(R, 0.82), "head")
    g.tubo([(0, 2.22, 0), (0, 2.46, -0.06), (0.05, 2.70, -0.20), (0.12, 2.74, -0.44)], [0.34, 0.23, 0.13, 0.045], R, ["head", "gorro0", "gorro1"])
    s = f.pieza("metal", k=0.01)
    s.elip((0.13, 2.72, -0.50), 0.065, 0xE0B040, "gorro1")
    f.ojos(0.165, 2.02, 0.325, 0.062, blanco=0xFFFFFF, iris=0xF2B03A)
    b = f.pieza("hueso", k=0.004)
    b.caps((-0.075, 1.735, 0.355), (-0.075, 1.68, 0.36), 0.022, 0.008, 0xFFFDF0, "head")
    b.caps((0.10, 1.74, 0.35), (0.10, 1.70, 0.355), 0.018, 0.007, 0xFFFDF0, "head")
    m = f.pieza("piel", k=0.02)
    m.tubo([(-0.17, 1.775, 0.335), (0, 1.735, 0.375), (0.18, 1.795, 0.325)], [0.012, 0.016, 0.012], 0x33501C, "head")
    m.tubo([(-0.26, 2.17, 0.30), (-0.09, 2.115, 0.345)], [0.03, 0.022], 0x2F4A1A, "head", sim=True)
    return f


@figura
def avispa():
    f = Fig("avispa", 5600)
    f.hueso("head", "rig", (0, 0.56, 0.28))
    f.hueso("cola0", "rig", (0, 0.52, -0.10))
    f.hueso("alaL", "rig", (-0.13, 0.76, 0.10), sim=True)
    f.hueso("patasL", "rig", (-0.10, 0.36, 0.10), sim=True)
    A, N = 0xF2C13A, 0x2A2119
    c = f.pieza("pelo", k=0.07, relieve="pelaje", amp=0.016, e=1.3)
    c.elip((0, 0.56, 0.10), (0.24, 0.24, 0.22), A, "rig")
    c.elip((0, 0.62, 0.26), (0.17, 0.12, 0.09), 0xFFE08A, "rig", k=0.05)
    a = f.pieza("escama", k=0.02)
    cols = [A, N, A, N, A, N]
    for i, (z, r) in enumerate(((-0.10, 0.17), (-0.21, 0.225), (-0.33, 0.24), (-0.45, 0.215), (-0.555, 0.165), (-0.64, 0.105))):
        a.elip((0, 0.52 - i * i * 0.007, z), (r, r * 0.98, 0.095), cols[i], "cola0")
    a.caps((0, 0.33, -0.66), (0, 0.24, -0.86), 0.05, 0.006, N, "cola0", k=0.03)
    h = f.pieza("escama", k=0.04)
    h.elip((0, 0.58, 0.42), (0.23, 0.215, 0.18), A, "head")
    h.elip((0, 0.47, 0.50), (0.12, 0.07, 0.09), 0xFFE08A, "head")
    h.tubo([(-0.08, 0.76, 0.46), (-0.13, 0.94, 0.54), (-0.15, 0.98, 0.67)], [0.022, 0.018, 0.016], N, "head", sim=True, k=0.02)
    h.elip((-0.15, 0.98, 0.69), 0.036, N, "head", sim=True, k=0.02)
    for i in range(3):
        z = 0.20 - i * 0.12
        h.tubo([(-0.10, 0.36, z), (-0.24, 0.26, z), (-0.20, 0.12, z - 0.04)], [0.03, 0.024, 0.014], N, "patasL", sim=True)
    f.ojos(0.135, 0.62, 0.535, 0.078, alto=1.3)
    w = f.pieza("ala", k=0.01, peso=0.7)
    w.placa((-0.13, 0.78, 0.10), curva([(0, 0.02), (-0.32, 0.20), (-0.66, 0.12), (-0.58, -0.10), (-0.22, -0.12)], 7), 0.022, 0xEAF4FF, "alaL", rot=(-math.pi / 2, 0, 0), sim=True)
    w.placa((-0.12, 0.76, -0.02), curva([(0, 0.02), (-0.24, 0.02), (-0.44, -0.10), (-0.34, -0.22), (-0.10, -0.12)], 7), 0.020, 0xD8E8FA, "alaL", rot=(-math.pi / 2, 0, 0), sim=True)
    v = f.pieza("cuero", k=0.01, peso=0.6)
    v.tubo([(-0.13, 0.785, 0.12), (-0.42, 0.79, 0.23), (-0.72, 0.785, 0.20)], [0.018, 0.013, 0.006], N, "alaL", sim=True)
    v.caps((-0.16, 0.785, 0.10), (-0.66, 0.785, 0.10), 0.010, 0.004, N, "alaL", sim=True)
    b = f.pieza("piel", k=0.005)
    b.tubo([(-0.05, 0.475, 0.592), (0, 0.46, 0.600), (0.05, 0.475, 0.592)], [0.009, 0.011, 0.009], 0x5A2A10, "head")
    return f


@figura
def rey_tronco():
    f = Fig("rey_tronco", 12500)
    humanoide(f, hip=0.72, xh=0.27, hom=(0.64, 1.66), cab=1.70, codo=0.52)
    f.hueso("copa", "head", (0, 2.16, 0))
    M, O, C, V = 0x6B4A2E, 0x4A3020, 0x8E6841, 0x4F7A34
    t = f.pieza("madera", k=0.13, relieve="corteza", amp=0.050, e=0.75)
    t.cil((0, 1.30, 0), 0.54, 1.40, M, "pecho", r2=0.42, rd=0.12)
    t.elip((0, 1.72, 0.02), (0.47, 0.40, 0.45), M, "head")
    t.tubo([(-0.52, 1.68, 0), (-0.78, 1.52, 0.03), (-0.84, 1.16, 0.06)], [0.17, 0.15, 0.125], M, "lArm", sim=True)
    t.caps((-0.84, 1.16, 0.06), (-0.84, 0.72, 0.14), 0.13, 0.18, M, "lAnte", sim=True)
    for i in range(4):
        a = -0.9 + i * 0.6
        t.tubo([(-0.84 + math.sin(a) * 0.08, 0.66, 0.14), (-0.84 + math.sin(a) * 0.20, 0.48, 0.16 + math.cos(a) * 0.12), (-0.84 + math.sin(a) * 0.17, 0.33, 0.20 + math.cos(a) * 0.14)], [0.075, 0.055, 0.02], O, "lAnte", sim=True, k=0.05)
    t.caps((-0.27, 0.74, 0), (-0.29, 0.40, 0), 0.23, 0.18, M, "lLeg", sim=True)
    t.caps((-0.29, 0.40, 0), (-0.30, 0.14, 0.02), 0.18, 0.21, O, "lPie", sim=True)
    for i in range(5):
        a = -1.5 + i * 0.85
        t.tubo([(-0.30, 0.12, 0.02), (-0.30 + math.sin(a) * 0.26, 0.08, 0.02 + math.cos(a) * 0.28), (-0.30 + math.sin(a) * 0.40, 0.02, 0.02 + math.cos(a) * 0.42)], [0.11, 0.075, 0.02], O, "lPie", sim=True, k=0.06)
    # Cejas, nariz y barba de raíces
    t.tubo([(-0.34, 1.98, 0.34), (-0.13, 1.90, 0.47)], [0.085, 0.065], C, "head", sim=True, k=0.04)
    t.caps((0, 1.84, 0.44), (0, 1.66, 0.58), 0.07, 0.095, C, "head", k=0.05)
    for x, y0, L in ((-0.24, 1.44, 0.34), (-0.13, 1.40, 0.50), (0, 1.38, 0.60), (0.13, 1.40, 0.48), (0.24, 1.44, 0.36)):
        t.tubo([(x, y0, 0.42), (x * 1.1, y0 - L * 0.5, 0.52), (x * 0.8, y0 - L, 0.44)], [0.075, 0.055, 0.018], C, "head", k=0.05)
    t.tubo([(-0.30, 2.05, 0.0), (-0.52, 2.36, -0.05), (-0.60, 2.70, 0.02)], [0.10, 0.075, 0.04], O, "copa", sim=True, k=0.06)
    b = f.pieza("piel", k=0.02)
    b.elip((0, 1.50, 0.44), (0.20, 0.07, 0.05), 0x2A170D, "head")
    h = f.pieza("lana", k=0.10, relieve="hojas", amp=0.085, e=0.62)
    for x, y, z, r, c in ((0, 2.55, -0.05, 0.50, V), (-0.46, 2.42, 0.02, 0.35, 0x5E8E3C), (0.46, 2.44, -0.02, 0.36, 0x44702C), (0.02, 2.38, 0.36, 0.28, 0x6A9C42), (0, 2.36, -0.42, 0.33, 0x3E6828), (-0.20, 2.88, -0.06, 0.30, 0x78AA4A), (0.26, 2.84, 0.0, 0.27, 0x5E8E3C)):
        h.elip((x, y, z), (r, r * 0.82, r), c, "copa")
    h.elip((-0.62, 1.88, 0.0), (0.27, 0.16, 0.25), 0x5E8E3C, "lArm", sim=True, k=0.03)
    mu = f.pieza("lana", k=0.05, relieve="lana", amp=0.03, e=1.6)
    mu.elip((0.34, 1.12, 0.36), (0.16, 0.20, 0.10), 0x7FA83E, "pecho")
    mu.elip((-0.42, 0.92, 0.24), (0.13, 0.15, 0.10), 0x7FA83E, "pecho")
    s = f.pieza("piel", k=0.01)
    for x, y, z, r in ((0.50, 1.34, 0.18, 0.12), (0.54, 1.18, 0.14, 0.09), (-0.48, 1.22, 0.26, 0.10)):
        s.elip((x, y, z), (r, 0.03, r), 0xE8A04A, "pecho", rot=(0.2, 0, 0.1))
        s.elip((x, y - 0.03, z), (r * 0.85, 0.025, r * 0.85), 0xF4E2B8, "pecho", rot=(0.2, 0, 0.1))
    k = f.pieza("metal", k=0.01)
    k.toro((0, 2.12, 0.02), 0.41, 0.055, 0xE0B040, "head")
    for i in range(7):
        a = i / 7 * 2 * math.pi
        k.caps((math.sin(a) * 0.41, 2.14, 0.02 + math.cos(a) * 0.41), (math.sin(a) * 0.45, 2.36, 0.02 + math.cos(a) * 0.45), 0.06, 0.015, 0xE0B040, "head", k=0.03)
        k.elip((math.sin(a) * 0.455, 2.39, 0.02 + math.cos(a) * 0.455), 0.035, 0xF6D878, "head")
    e = f.pieza("luz", k=0.001)
    e.elip((-0.175, 1.82, 0.425), (0.068, 0.082, 0.04), 0xB6FF5A, "head", sim=True)
    f.parpados(0.175, 1.82, 0.425, (0.080, 0.095, 0.054), 0x5E4028, "madera")
    return f


# ---------- Minas ----------
def _murcielago(f, C, G, cristales=False, luna=False):
    f.hueso("head", "rig", (0, 0.62, 0.04))
    f.hueso("orejaL", "head", (-0.14, 0.86, 0), sim=True)
    f.hueso("alaL", "rig", (-0.20, 0.62, -0.02), sim=True)
    c = f.pieza("pelo", k=0.08, relieve="pelaje", amp=0.024, e=1.15)
    c.elip((0, 0.56, 0), (0.29, 0.31, 0.26), C, "rig")
    c.elip((0, 0.48, 0.14), (0.19, 0.20, 0.15), tono(C, 1.25), "rig", k=0.05)
    c.elip((0, 0.70, 0.08), (0.25, 0.21, 0.22), C, "head")
    c.elip((0, 0.60, 0.27), (0.09, 0.065, 0.07), tono(C, 1.25), "head", k=0.04)
    o = f.pieza("piel", k=0.03)
    o.placa((-0.17, 0.98, 0.02), curva([(0.09, -0.14), (0.05, 0.10), (-0.08, 0.26), (-0.13, 0.04), (-0.07, -0.15)], 6), 0.07, C, "orejaL", rot=(-0.1, 0.25, 0.22), sim=True)
    i = f.pieza("piel", k=0.02)
    i.placa((-0.17, 0.97, 0.055), curva([(0.055, -0.10), (0.03, 0.07), (-0.065, 0.18), (-0.085, 0.02), (-0.045, -0.11)], 6), 0.03, 0xE0A0B8, "orejaL", rot=(-0.1, 0.25, 0.22), sim=True)
    ala_membrana(f, -0.18, 0.62, -0.02, 0.98, 0.56, tono(G, 0.62) if not luna else 0x6A6AA0, tono(C, 0.72), dedos=3)
    p = f.pieza("cuero", k=0.02)
    for x in (-0.12, 0.12):
        p.caps((x, 0.28, 0.02), (x, 0.16, 0.05), 0.035, 0.03, tono(C, 0.7), "rig")
        for d in (-0.035, 0, 0.035):
            p.caps((x + d, 0.15, 0.06), (x + d * 1.3, 0.10, 0.11), 0.018, 0.006, NEGRO, "rig")
    n = f.pieza("ojo", k=0.01)
    n.elip((0, 0.635, 0.345), (0.035, 0.026, 0.022), NEGRO, "head")
    d = f.pieza("hueso", k=0.001)
    d.caps((-0.045, 0.565, 0.325), (-0.045, 0.50, 0.335), 0.017, 0.004, 0xFFFDF0, "head", sim=True)
    if cristales:
        g = f.pieza("cristal", k=0.001)
        for x, y, z, r, a, rx, rz in ((0, 0.92, -0.10, 0.065, 0.20, -0.4, 0), (-0.13, 0.80, -0.18, 0.05, 0.16, -0.8, 0.4), (0.13, 0.80, -0.18, 0.05, 0.16, -0.8, -0.4), (0, 0.66, -0.26, 0.055, 0.17, -1.2, 0)):
            g.gema((x, y, z), (r, a), G, "rig", rot=(rx, 0, rz))
    if luna:
        g = f.pieza("luz", k=0.01)
        g.placa((0, 0.86, 0.24), curva([(0.0, 0.07), (-0.065, 0.0), (0.0, -0.07), (-0.028, 0.0)], 6), 0.025, 0xFFF4C8, "head", rot=(-0.35, 0, 0))
    e = f.pieza("ojo", k=0.001, peso=2)
    e.elip((-0.11, 0.73, 0.262), (0.065, 0.075, 0.045), 0xFFFFFF, "head", sim=True)
    e.elip((-0.105, 0.73, 0.288), (0.05, 0.06, 0.036), G if not luna else 0xF2C14A, "head", sim=True)
    e.elip((-0.10, 0.73, 0.305), (0.028, 0.040, 0.028), NEGRO, "head", sim=True)
    f.parpados(0.108, 0.73, 0.268, (0.078, 0.088, 0.072), tono(C, 0.86), "pelo")
    return f


@figura
def murcielago():
    return _murcielago(Fig("murcielago", 5600), 0x5A6A8A, 0x9FD8FF, cristales=True)


@figura
def murcielago_luna():
    return _murcielago(Fig("murcielago_luna", 5600), 0x4A4A6A, 0xEEF0FF, luna=True)


@figura
def slime():
    f = Fig("slime", 4200)
    f.hueso("head", "rig", (0, 0.40, 0))
    f.hueso("punta", "head", (0, 0.72, 0))
    g = f.pieza("gel", k=0.16, relieve="suave", amp=0.012)
    g.elip((0, 0.36, 0), (0.50, 0.42, 0.48), 0xE07A28, "head", col2=0xFFA850, eje=(-0.2, 0.35))
    g.elip((0, 0.12, 0), (0.60, 0.14, 0.58), 0xB8581A, "rig")
    g.caps((0, 0.70, 0), (0.05, 0.94, -0.03), 0.17, 0.03, 0xFFA850, "punta", k=0.14)
    for a, r in ((0.5, 0.17), (2.0, 0.14), (3.4, 0.18), (4.8, 0.15)):
        g.elip((math.sin(a) * 0.52, 0.08, math.cos(a) * 0.50), (r, 0.09, r), 0xB8581A, "rig", k=0.10)
    n = f.pieza("metal", k=0.05, relieve="piedra", amp=0.02, e=2.4)
    n.elip((0.05, 0.30, -0.06), (0.17, 0.15, 0.16), 0xB8662C, "head")
    n.elip((-0.20, 0.20, -0.10), 0.06, 0xD8843A, "head")
    n.elip((0.22, 0.48, -0.08), 0.05, 0xD8843A, "head")
    f.ojos(0.155, 0.44, 0.44, 0.066)
    b = f.pieza("piel", k=0.01)
    b.tubo([(-0.075, 0.325, 0.475), (0, 0.295, 0.488), (0.075, 0.325, 0.475)], [0.014, 0.019, 0.014], 0x5A2A10, "head")
    b.elip((-0.25, 0.34, 0.415), (0.05, 0.03, 0.02), 0xFF8A6A, "head", rot=(0, -0.5, 0), sim=True)
    return f


def golem(f, P, O, G, relieve="piedra", amp=0.034, tipo="piedra", e=1.0, vetas=True, musgo=None):
    """Gólem ancho de hombros, manos enormes y cabeza hundida."""
    humanoide(f, hip=0.72, xh=0.27, hom=(0.70, 1.72), cab=1.88, codo=0.50)
    t = f.pieza(tipo, k=0.035, relieve=relieve, amp=amp, e=e)
    t.caja((0, 1.48, 0), (1.12, 0.78, 0.72), P, "pecho", rd=0.20, afina=-0.16)
    t.caja((0, 0.98, 0), (0.72, 0.42, 0.52), O, "rig", rd=0.14)
    t.caja((0, 2.08, 0.10), (0.56, 0.46, 0.50), P, "head", rd=0.13)
    t.caja((0, 2.20, 0.30), (0.54, 0.13, 0.16), O, "head", rd=0.05)
    t.caja((0, 1.93, 0.30), (0.40, 0.14, 0.16), O, "boca" if False else "head", rd=0.05)
    t.elip((-0.72, 1.76, 0), (0.29, 0.27, 0.29), O, "lArm", sim=True)
    t.caja((-0.78, 1.42, 0), (0.29, 0.42, 0.30), P, "lArm", rd=0.10, sim=True)
    t.caja((-0.80, 0.98, 0.03), (0.42, 0.52, 0.42), P, "lAnte", rd=0.13, sim=True, afina=-0.12)
    t.caja((-0.80, 0.66, 0.05), (0.46, 0.28, 0.46), O, "lAnte", rd=0.11, sim=True)
    for i in range(3):
        t.caja((-0.88 + i * 0.0, 0.52, -0.10 + i * 0.15), (0.24, 0.17, 0.13), O, "lAnte", rd=0.05, sim=True, k=0.015)
    t.caja((-0.27, 0.58, 0), (0.33, 0.38, 0.35), P, "lLeg", rd=0.11, sim=True)
    t.caja((-0.28, 0.20, 0.04), (0.42, 0.38, 0.48), O, "lPie", rd=0.12, sim=True, afina=0.14)
    if musgo:
        m = f.pieza("lana", k=0.05, relieve="lana", amp=0.032, e=1.7)
        m.elip((-0.70, 1.98, 0.0), (0.24, 0.09, 0.24), musgo, "lArm")
        m.elip((0.20, 1.88, -0.12), (0.30, 0.08, 0.24), musgo, "pecho")
        m.elip((0.06, 2.32, 0.04), (0.23, 0.07, 0.20), musgo, "head")
        m.elip((0.82, 1.20, 0.16), (0.14, 0.11, 0.09), musgo, "rAnte")
    g = f.pieza("luz", k=0.01)
    g.caja((-0.13, 2.09, 0.355), (0.13, 0.085, 0.05), G, "head", rd=0.024, sim=True)
    f.parpados(0.13, 2.09, 0.358, (0.098, 0.068, 0.046), tono(O, 0.92), tipo)
    if vetas:
        g.gema((0, 1.52, 0.36), (0.13, 0.17), G, "pecho", rot=(0, 0, 0), lados=6)
    return t


@figura
def golem_piedra():
    f = Fig("golem_piedra", 7400)
    golem(f, 0x8A8478, 0x6E675E, 0x9FD8FF, musgo=0x7FA83E)
    return f


@figura
def golem_magma():
    f = Fig("golem_magma", 8400)
    golem(f, 0x41302A, 0x2C1F1A, 0xFF7A2A, relieve="magma", amp=0.05)
    # Lava que se ve entre las placas
    g = f.pieza("luz", k=0.05, relieve="suave", amp=0.01)
    L, L2 = 0xFF6A1E, 0xFFB040
    g.caja((0, 1.48, 0), (1.055, 0.72, 0.665), L, "pecho", rd=0.18, afina=-0.16)
    g.caja((-0.80, 0.98, 0.03), (0.365, 0.46, 0.365), L, "lAnte", rd=0.12, sim=True, afina=-0.12)
    g.caja((-0.27, 0.58, 0), (0.275, 0.34, 0.295), L2, "lLeg", rd=0.10, sim=True)
    g.elip((-0.72, 1.76, 0), (0.262, 0.242, 0.262), L, "lArm", sim=True)
    c = f.pieza("piedra", k=0.02, relieve="magma", amp=0.02, e=1.6)
    for x, y, z, r, a, rz in ((-0.26, 2.02, -0.16, 0.12, 0.30, 0.35), (0.26, 2.02, -0.16, 0.12, 0.30, -0.35), (0, 2.08, -0.24, 0.13, 0.36, 0)):
        c.gema((x, y, z), (r, a), 0x3A2A24, "pecho", rot=(-0.35, 0, rz))
    return f


@figura
def golem_cristal():
    f = Fig("golem_cristal", 7400)
    golem(f, 0xA884F0, 0x7A5AC8, 0xF2DCFF, relieve="piedra", amp=0.030, tipo="cristal", e=0.8)
    c = f.pieza("cristal", k=0.001)
    for x, y, z, r, a, rx, rz, h in ((-0.72, 2.12, -0.04, 0.12, 0.34, -0.1, 0.35, "lArm"), (-0.90, 1.98, 0.02, 0.09, 0.24, 0, 0.8, "lArm"), (0.72, 2.12, -0.04, 0.12, 0.34, -0.1, -0.35, "rArm"), (0.90, 1.98, 0.02, 0.09, 0.24, 0, -0.8, "rArm"), (0, 2.00, -0.34, 0.13, 0.40, -0.7, 0, "pecho"), (0.26, 1.82, -0.38, 0.10, 0.30, -0.9, -0.3, "pecho"), (-0.26, 1.82, -0.38, 0.10, 0.30, -0.9, 0.3, "pecho"), (0, 2.42, 0.05, 0.09, 0.26, 0, 0, "head"), (-0.16, 2.36, 0.03, 0.07, 0.19, 0, 0.35, "head"), (0.16, 2.36, 0.03, 0.07, 0.19, 0, -0.35, "head")):
        c.gema((x, y, z), (r, a), 0xE4C8FF if a > 0.28 else 0xFF9AD5, h, rot=(rx, 0, rz))
    return f


@figura
def coloso():
    f = Fig("coloso", 12500)
    golem(f, 0xC9B4FA, 0x7A62D0, 0xFF9AD5, relieve="piedra", amp=0.034, tipo="cristal", e=0.7)
    c = f.pieza("cristal", k=0.001)
    AR = [0xFF9AB8, 0xFFC890, 0xFFF0A0, 0xA8F0B8, 0x9AD8FF, 0xC8A8FF]
    for i in range(6):
        t = i / 5 * 2 - 1
        c.gema((t * 0.62, 2.10 + 0.34 * (1 - t * t), -0.34), (0.12, 0.48 - 0.12 * abs(t)), AR[i], "pecho", rot=(-0.35, 0, -t * 0.75))
    for s, h in ((-1, "lArm"), (1, "rArm")):
        for i in range(3):
            c.gema((s * (0.68 + i * 0.14), 2.10 - i * 0.12, 0.02), (0.11, 0.32 - i * 0.05), AR[(i * 2 + (s > 0)) % 6], h, rot=(0, 0, -s * (0.25 + i * 0.4)))
    for i in range(5):
        t = i / 4 * 2 - 1
        c.gema((t * 0.23, 2.42 + 0.05 * (1 - abs(t)), 0.12), (0.06, 0.24 - 0.07 * abs(t)), AR[i], "head", rot=(0.1, 0, -t * 0.4))
    m = f.pieza("metal", k=0.02)
    m.toro((0, 1.20, 0), 0.40, 0.07, 0xF0C860, "pecho")
    m.toro((-0.80, 1.20, 0.03), 0.23, 0.045, 0xF0C860, "lAnte", sim=True)
    m.toro((-0.27, 0.40, 0.02), 0.21, 0.045, 0xF0C860, "lPie", sim=True)
    return f


@figura
def mega_automata():
    f = Fig("mega_automata", 12500)
    humanoide(f, hip=0.80, xh=0.28, hom=(0.68, 1.72), cab=1.94, codo=0.50)
    f.hueso("engranaje", "pecho", (0, 1.46, 0.40))
    f.hueso("antena", "head", (0, 2.40, 0))
    f.hueso("llave", "pecho", (0, 1.50, -0.40))
    A, B, D, O = 0xA8AEB8, 0xC07A44, 0x565A62, 0xE0B040
    m = f.pieza("metal", k=0.02)
    m.caja((0, 1.46, 0), (1.02, 0.86, 0.74), B, "pecho", rd=0.16, afina=-0.10)
    m.caja((0, 0.96, 0), (0.62, 0.26, 0.50), D, "rig", rd=0.08)
    m.caja((0, 2.14, 0.02), (0.74, 0.54, 0.62), A, "head", rd=0.16)
    m.caja((0, 1.92, 0.10), (0.56, 0.16, 0.52), D, "head", rd=0.05)
    m.cil((0, 1.90, 0), 0.20, 0.14, D, "head")
    m.cil((-0.42, 2.14, 0.02), 0.13, 0.12, B, "head", rot=(0, 0, math.pi / 2), sim=True)
    m.elip((-0.68, 1.74, 0), (0.27, 0.27, 0.27), A, "lArm", sim=True)
    m.cil((-0.72, 1.40, 0), 0.115, 0.42, D, "lArm", sim=True)
    m.cil((-0.74, 0.96, 0.02), 0.23, 0.46, B, "lAnte", r2=0.17, rd=0.05, sim=True)
    m.elip((-0.73, 1.22, 0), 0.155, A, "lAnte", sim=True)
    m.cil((-0.28, 0.62, 0), 0.13, 0.36, D, "lLeg", sim=True)
    m.elip((-0.28, 0.42, 0), 0.165, A, "lPie", sim=True)
    m.caja((-0.28, 0.17, 0.06), (0.40, 0.34, 0.54), B, "lPie", rd=0.10, sim=True, afina=0.18)
    r = f.pieza("metal", k=0.008)
    for y in (0.78, 1.12):
        r.toro((-0.74, y, 0.02), 0.205 if y < 1 else 0.185, 0.035, A, "lAnte", sim=True)
    for i in range(3):
        a = i / 3 * 2 * math.pi + 0.5
        r.tubo([(-0.74 + math.sin(a) * 0.12, 0.74, 0.02 + math.cos(a) * 0.12), (-0.74 + math.sin(a) * 0.20, 0.60, 0.02 + math.cos(a) * 0.20), (-0.74 + math.sin(a) * 0.09, 0.47, 0.02 + math.cos(a) * 0.09)], [0.055, 0.05, 0.035], D, "lAnte", sim=True, k=0.02)
    for sx in (-1, 1):
        for y in (1.16, 1.76):
            for z in (0.30, -0.30):
                r.elip((sx * (0.45 if y < 1.5 else 0.48), y, z * 1.08), 0.034, O, "pecho")
    for i in range(5):
        r.elip((-0.24 + i * 0.12, 2.37, 0.24), 0.022, O, "head")
    for i in range(4):
        r.toro((0, 0.86 + i * 0.045, 0), 0.24, 0.022, A, "rig")
    r.toro((0, 1.46, 0.36), 0.27, 0.045, A, "pecho", rot=(math.pi / 2, 0, 0))
    g = f.pieza("metal", k=0.006)
    g.cil((0, 1.46, 0.41), 0.17, 0.07, O, "engranaje", rot=(math.pi / 2, 0, 0))
    for i in range(8):
        a = i / 8 * 2 * math.pi
        g.caja((math.sin(a) * 0.19, 1.46 + math.cos(a) * 0.19, 0.41), (0.075, 0.09, 0.065), O, "engranaje", rot=(0, 0, -a), rd=0.015)
    # Llave de cuerda en la espalda
    k = f.pieza("metal", k=0.02)
    k.cil((0, 1.50, -0.46), 0.05, 0.20, O, "llave", rot=(math.pi / 2, 0, 0))
    k.toro((-0.14, 1.50, -0.60), 0.105, 0.035, O, "llave", rot=(math.pi / 2, 0, 0))
    k.toro((0.14, 1.50, -0.60), 0.105, 0.035, O, "llave", rot=(math.pi / 2, 0, 0))
    k.caps((0, 2.40, 0), (0, 2.66, 0), 0.028, 0.02, D, "antena")
    e = f.pieza("luz", k=0.003)
    e.caja((-0.165, 2.16, 0.335), (0.19, 0.15, 0.05), 0xFF6A48, "head", rd=0.06, sim=True)
    e.elip((0, 2.72, 0), 0.085, 0xFF6A48, "antena")
    f.parpados(0.165, 2.16, 0.335, (0.122, 0.100, 0.046), D, "metal")
    e.elip((0, 1.46, 0.44), (0.07, 0.07, 0.035), 0xFFC060, "engranaje")
    d = f.pieza("piedra", k=0.004)
    for i in range(5):
        d.caja((-0.16 + i * 0.08, 1.925, 0.365), (0.032, 0.11, 0.03), 0x22242A, "head", rd=0.012)
    c = f.pieza("metal", k=0.02)
    c.tubo([(-0.30, 1.86, -0.28), (-0.32, 2.12, -0.34)], [0.085, 0.10], D, "pecho", sim=True)
    c.toro((-0.32, 2.15, -0.345), 0.085, 0.032, O, "pecho", sim=True)
    return f


# ---------- Valle volcánico ----------
@figura
def lagarto_fuego():
    f = Fig("lagarto_fuego", 6400)
    cuadrupedo(f, y=0.42, x=0.32, zd=0.40, zt=-0.36, cab=(0, 0.72, 0.62), cola=(0, 0.56, -0.58), ncola=4, pasocola=(0, -0.05, -0.27), rod=0.45)
    C, V, O = 0xD8643A, 0xF4C07A, 0x8E3418
    c = f.pieza("escama", k=0.10, relieve="suave", amp=0.012)
    c.elip((0, 0.56, 0.10), (0.33, 0.27, 0.42), C, "lomo")
    c.elip((0, 0.54, -0.32), (0.27, 0.23, 0.36), C, "lomo")
    c.elip((0, 0.43, -0.05), (0.27, 0.19, 0.58), V, "lomo", k=0.05)
    c.caps((0, 0.62, 0.42), (0, 0.76, 0.62), 0.22, 0.20, C, "head")
    c.caja((0, 0.82, 0.74), (0.52, 0.34, 0.46), C, "head", rd=0.16)
    c.caja((0, 0.76, 1.00), (0.38, 0.20, 0.34), C, "head", rd=0.10, k=0.08)
    c.tubo([(0, 0.56, -0.58), (0, 0.50, -0.86), (0, 0.44, -1.14), (0, 0.42, -1.40), (0, 0.50, -1.60)], [0.19, 0.145, 0.10, 0.07, 0.03], [C, C, O, O], ["cola0", "cola1", "cola2", "cola3"])
    patas4(c, C, O, y=0.44, x=0.33, zd=0.40, zt=-0.36, r=(0.15, 0.09, 0.115), rod=0.45)
    j = f.pieza("escama", k=0.04)
    j.caja((0, 0.655, 0.93), (0.36, 0.10, 0.42), V, "boca", rd=0.05)
    p = f.pieza("cuero", k=0.02)
    for i, (y, z, h, b) in enumerate(((1.03, 0.66, 0.15, "head"), (0.94, 0.44, 0.20, "lomo"), (0.86, 0.20, 0.23, "lomo"), (0.83, -0.04, 0.22, "lomo"), (0.78, -0.28, 0.19, "lomo"), (0.72, -0.52, 0.16, "cola0"), (0.62, -0.78, 0.13, "cola1"), (0.53, -1.04, 0.10, "cola2"))):
        p.placa((0, y, z), [(-0.10, -0.08), (0.0, h), (0.10, -0.08)], 0.055, 0xF2A03A, b, rot=(0, math.pi / 2, 0), col2=0xFFDE7A, eje=(0, h))
    e = f.pieza("luz", k=0.05)
    e.tubo([(0, 0.50, -1.58), (0.02, 0.66, -1.66), (0, 0.86, -1.62)], [0.10, 0.085, 0.01], 0xFF9A2A, "cola3")
    e.tubo([(0.05, 0.52, -1.62), (0.12, 0.66, -1.68)], [0.06, 0.008], 0xFFC84A, "cola3")
    e.tubo([(-0.05, 0.52, -1.58), (-0.12, 0.70, -1.58)], [0.06, 0.008], 0xFFC84A, "cola3")
    n = f.pieza("ojo", k=0.005)
    n.elip((-0.07, 0.83, 1.165), (0.02, 0.015, 0.012), NEGRO, "head", sim=True)
    f.ojos(0.195, 0.93, 0.90, 0.062, iris=0xFFD24A)
    s = f.pieza("piel", k=0.02)
    s.tubo([(-0.20, 0.72, 1.02), (0, 0.70, 1.175), (0.20, 0.72, 1.02)], [0.011, 0.011, 0.011], O, "head")
    return f


@figura
def salamandra():
    f = Fig("salamandra", 6000)
    cuadrupedo(f, y=0.40, x=0.32, zd=0.42, zt=-0.38, cab=(0, 0.60, 0.62), cola=(0, 0.50, -0.60), ncola=4, pasocola=(0, -0.05, -0.26), rod=0.45)
    f.hueso("branL", "head", (-0.26, 0.74, 0.60), sim=True)
    N, A = 0x34302E, 0xFF9A3A
    c = f.pieza("gelpiel", k=0.11)
    c.caja((0, 0.50, 0.0), (0.58, 0.42, 1.10), N, "lomo", rd=0.20)
    c.caja((0, 0.66, 0.76), (0.66, 0.42, 0.52), N, "head", rd=0.20)
    c.elip((0, 0.40, 0.10), (0.24, 0.15, 0.55), 0x6A5A50, "lomo", k=0.04)
    c.tubo([(0, 0.50, -0.56), (0, 0.46, -0.84), (0, 0.42, -1.10), (0, 0.42, -1.36), (0, 0.48, -1.54)], [0.18, 0.145, 0.11, 0.07, 0.03], N, ["cola0", "cola1", "cola2", "cola3"])
    patas4(c, N, A, y=0.42, x=0.34, zd=0.42, zt=-0.38, r=(0.14, 0.09, 0.115), rod=0.45)
    m = f.pieza("gelpiel", k=0.02)
    for x, y, z, r, b in ((-0.17, 0.70, 0.18, 0.11, "lomo"), (0.18, 0.69, 0.02, 0.095, "lomo"), (-0.10, 0.70, -0.22, 0.10, "lomo"), (0.16, 0.68, -0.40, 0.08, "lomo"), (0.02, 0.61, -0.72, 0.08, "cola0"), (0, 0.53, -1.00, 0.065, "cola1"), (0.13, 0.86, 0.68, 0.075, "head"), (-0.16, 0.855, 0.74, 0.06, "head")):
        m.elip((x, y, z), (r, 0.03, r * 1.15), 0xFF8A3D, b)
    e = f.pieza("luz", k=0.03)
    for i in range(3):
        a = 0.35 + i * 0.55
        e.tubo([(-0.28, 0.72 + i * 0.03, 0.58 - i * 0.04), (-0.44 - i * 0.02, 0.76 + a * 0.12, 0.50 - i * 0.05), (-0.50 + i * 0.04, 0.88 + a * 0.22, 0.42 - i * 0.05)], [0.045, 0.038, 0.008], 0xFFA23A, "branL", sim=True)
    f.ojos(0.20, 0.78, 0.95, 0.066, iris=0xFFC24A)
    s = f.pieza("piel", k=0.01)
    s.tubo([(-0.20, 0.615, 0.965), (0, 0.57, 1.025), (0.20, 0.615, 0.965)], [0.012, 0.014, 0.012], 0x140E0C, "head")
    return f


def dragon(f, C, V, O, M, cabezas=1, alas=True, ojos=0xFFD24A, ancho=1.0, cuernos=MARFIL):
    """Dragón rechoncho y simpático. Con cabezas=3 es la hidra."""
    cuadrupedo(f, y=0.56, x=0.32, zd=0.36, zt=-0.36, cab=(0, 1.42, 0.62), cola=(0, 0.62, -0.60), ncola=4, pasocola=(0, -0.08, -0.32), rod=0.48)
    f.hueso("cuello", "lomo", (0, 1.02, 0.34))
    if alas:
        f.hueso("alaL", "lomo", (-0.24, 1.18, -0.02), sim=True)
    c = f.pieza("escama", k=0.12, relieve="suave", amp=0.012)
    c.elip((0, 0.80, 0.02), (0.44 * ancho, 0.42, 0.54), C, "lomo")
    c.elip((0, 0.70, 0.22), (0.35 * ancho, 0.38, 0.40), V, "lomo", k=0.05)
    c.tubo([(0, 0.68, -0.42), (0, 0.56, -0.78), (0, 0.46, -1.12), (0, 0.42, -1.44), (0, 0.54, -1.72)], [0.28, 0.20, 0.14, 0.09, 0.045], C, ["cola0", "cola1", "cola2", "cola3"])
    patas4(c, C, O, y=0.58, x=0.33, zd=0.36, zt=-0.36, r=(0.19, 0.125, 0.15), rod=0.48, garra=(g := f.pieza("hueso", k=0.001)), muslo=1.25)
    lomo = f.pieza("cuero", k=0.02)
    for y, z, h, b in ((1.22, 0.12, 0.20, "lomo"), (1.20, -0.12, 0.23, "lomo"), (1.08, -0.36, 0.21, "lomo"), (0.86, -0.62, 0.18, "cola0"), (0.72, -0.88, 0.15, "cola1"), (0.58, -1.16, 0.12, "cola2")):
        lomo.placa((0, y, z), [(-0.12, -0.12), (-0.04, h), (0.12, -0.12)], 0.06, O, b, rot=(0, math.pi / 2, 0))
    lomo.placa((0, 0.56, -1.80), [(0, 0.10), (-0.17, -0.02), (0, -0.20), (0.17, -0.02)], 0.06, O, "cola3", rot=(math.pi / 2, 0, 0), k=0.02)
    cs = [(0, 0, 0, 1.0, "head", "cuello", "boca")]
    if cabezas == 3:
        for s, n in ((-1, "L"), (1, "R")):
            f.hueso(f"cuello{n}", "lomo", (s * 0.24, 0.98, 0.26))
            f.hueso(f"cab{n}", f"cuello{n}", (s * 0.62, 1.30, 0.56))
            cs.append((s * 0.62, -0.10, -0.04, 0.84, f"cab{n}", f"cuello{n}", f"cab{n}"))
    j = f.pieza("escama", k=0.03)
    cu = f.pieza("hueso", k=0.01)
    n = f.pieza("ojo", k=0.004)
    d = f.pieza("hueso", k=0.001)
    for x, y, z, e, H, K, B in cs:
        T = lambda a, b, q: (x + a * e, 1.46 + y + (b - 1.46) * e, 0.66 + z + (q - 0.66) * e)
        c.tubo([(x * 0.35, 0.98, 0.26), (x * 0.8, 1.18 + y * 0.5, 0.42), T(0, 1.40, 0.58)], [0.25 * (1 if not x else 0.8), 0.19 * e, 0.18 * e], C, K)
        c.caja(T(0, 1.50, 0.70), (0.50 * e, 0.42 * e, 0.46 * e), C, H, rd=0.17 * e)
        c.caja(T(0, 1.42, 0.98), (0.38 * e, 0.22 * e, 0.38 * e), C, H, rd=0.10 * e, k=0.09)
        for s in (-1, 1):
            c.elip(T(s * 0.10, 1.52, 1.10), 0.062 * e, C, H, k=0.03)
            c.elip(T(s * 0.17, 1.68, 0.80), (0.10 * e, 0.055 * e, 0.12 * e), O, H, k=0.03)
            cu.tubo([T(s * 0.15, 1.66, 0.58), T(s * 0.23, 1.86, 0.46), T(s * 0.21, 2.04, 0.42)], [0.065 * e, 0.045 * e, 0.010], cuernos, H)
            cu.caps(T(s * 0.25, 1.46, 0.58), T(s * 0.38, 1.50, 0.42), 0.045 * e, 0.008, cuernos, H)
            n.elip(T(s * 0.085, 1.545, 1.157), (0.022 * e, 0.016 * e, 0.012), NEGRO, H)
            d.caps(T(s * 0.125, 1.36, 1.10), T(s * 0.125, 1.27, 1.12), 0.024 * e, 0.005, 0xFFFDF0, H)
            # ojos
            oj = n
            oj.elip(T(s * 0.185, 1.575, 0.875), (0.075 * e, 0.085 * e, 0.06 * e), 0xFFFFFF, H)
            oj.elip(T(s * 0.187, 1.573, 0.905), (0.055 * e, 0.068 * e, 0.045 * e), ojos, H)
            oj.elip(T(s * 0.183, 1.572, 0.930), (0.026 * e, 0.054 * e, 0.030 * e), NEGRO, H)
            oj.elip(T(s * 0.183 + 0.018, 1.605, 0.955), 0.015 * e, 0xFFFFFF, H)
        j.caja(T(0, 1.285, 0.92), (0.34 * e, 0.10 * e, 0.42 * e), V, B, rd=0.05 * e)
        # Por dentro: paladar oscuro y lengua, para cuando abre la boca
        bo = f.pieza("piel", k=0.004)
        bo.caja(T(0, 1.335, 0.90), (0.30 * e, 0.05 * e, 0.36 * e), 0x5A1A20, H, rd=0.02 * e)
        bo.caja(T(0, 1.325, 0.89), (0.27 * e, 0.05 * e, 0.34 * e), 0x5A1A20, B, rd=0.02 * e)
        bo.elip(T(0, 1.345, 0.94), (0.075 * e, 0.022 * e, 0.15 * e), 0xE8707A, B)
        if not x:
            f.parpados(0.186, 1.575, 0.888, (0.090, 0.100, 0.088), tono(C, 0.88), "escama")
        elif x < 0:  # cabezas de los lados de la hidra: un par de párpados cada una
            for n2, s in (("a", -1), ("b", 1)):
                q = T(s * 0.186, 1.575, 0.888)
                f.hueso(f"parp{n2}L", H, (q[0], q[1] + 0.10 * e, q[2]), sim=True)
                f.pieza("escama", k=0.001, peso=1.4).elip(q, (0.090 * e, 0.100 * e, 0.088 * e), tono(C, 0.88), f"parp{n2}L", sim=True)
    if alas:
        ala_membrana(f, -0.22, 1.18, -0.05, 1.45, 0.72, M, C, dedos=3)
    f.tris = int(f.tris)
    return f


@figura
def ignis():
    f = dragon(Fig("ignis", 14500), 0xC8402A, 0xF2B45A, 0x7E2214, 0xF08A3A)
    e = f.pieza("luz", k=0.04)
    e.tubo([(0, 0.56, -1.84), (0.02, 0.74, -1.96), (0, 0.98, -1.94)], [0.11, 0.09, 0.01], 0xFFA02A, "cola3")
    e.tubo([(0.06, 0.58, -1.88), (0.15, 0.76, -2.0)], [0.06, 0.008], 0xFFD24A, "cola3")
    # Gorro de dormir: es el Dragón Dormilón
    g = f.pieza("tela", k=0.06, relieve="pliegues", amp=0.008)
    f.hueso("gorro0", "head", (0.05, 1.86, 0.62))
    g.tubo([(0.0, 1.72, 0.66), (0.04, 1.88, 0.60), (0.18, 1.98, 0.48), (0.36, 1.86, 0.42)], [0.17, 0.135, 0.09, 0.05], [0x4A5AA8, 0x5A6AC0, 0x4A5AA8], ["head", "gorro0", "gorro0"])
    p = f.pieza("lana", k=0.03, relieve="lana", amp=0.018, e=2.4)
    p.toro((0, 1.71, 0.67), 0.165, 0.045, 0xF6F2E8, "head")
    p.elip((0.41, 1.80, 0.42), 0.075, 0xF6F2E8, "gorro0")
    return f


@figura
def hidra():
    return dragon(Fig("hidra", 14500), 0x3F7A5A, 0xC8D890, 0x23503A, 0x7FBE7A, cabezas=3, alas=False, ojos=0xF2D24A, ancho=1.12, cuernos=0xD8C8A0)


@figura
def dragoncito():
    f = dragon(Fig("dragoncito", 7600), 0x7FD0FF, 0xFBE4F4, 0xC08AF0, 0xFFC4E4, ojos=0x9A6AF0, cuernos=0xFFE9A8)
    c = f.pieza("cristal", k=0.001)
    for x, y, z, r, a, rz in ((0, 1.86, 0.62, 0.06, 0.17, 0), (-0.09, 1.80, 0.62, 0.045, 0.12, 0.4), (0.09, 1.80, 0.62, 0.045, 0.12, -0.4)):
        c.gema((x, y, z), (r, a), 0xFFB0E0, "head", rot=(-0.3, 0, rz))
    return f


# ---------- Islas flotantes ----------
def caballero(f, A, S, G, D, plumas=None, ojos_col=0x9FD8FF, cuernos=False, nube=False):
    humanoide(f, hip=0.78, xh=0.21, hom=(0.52, 1.60), cab=1.82, codo=0.42)
    m = f.pieza("metal", k=0.025)
    m.caja((0, 1.40, 0), (0.78, 0.62, 0.52), A, "pecho", rd=0.18, afina=-0.14)
    m.elip((0, 1.50, 0.17), (0.31, 0.24, 0.16), A, "pecho", k=0.05)
    m.caja((0, 2.05, 0.02), (0.60, 0.62, 0.60), A, "head", rd=0.24)
    m.caja((0, 1.86, 0.14), (0.46, 0.24, 0.42), A, "head", rd=0.10, k=0.03)
    m.caps((0, 2.06, 0.29), (0, 1.86, 0.40), 0.05, 0.07, A, "head", k=0.04)
    m.elip((-0.54, 1.66, 0), (0.24, 0.20, 0.25), A, "lArm", sim=True)
    m.elip((-0.56, 1.54, 0), (0.20, 0.13, 0.22), S, "lArm", sim=True)
    m.caps((-0.54, 1.42, 0), (-0.54, 1.22, 0), 0.115, 0.11, S, "lArm", sim=True)
    m.cil((-0.54, 0.98, 0.0), 0.12, 0.34, A, "lAnte", r2=0.165, rd=0.04, sim=True)
    mano(m, -0.54, 0.76, S, 0.125)
    for i in range(4):
        a = (i - 1.5) * 0.62
        for s in (0, math.pi):
            m.caja((math.sin(a + s) * 0.33, 0.93, math.cos(a + s) * 0.24), (0.21, 0.32, 0.05), A if i % 2 else S, "rig", rot=(0.14 if not s else -0.14, a if not s else a, 0), rd=0.02, k=0.01)
    m.caps((-0.21, 0.78, 0), (-0.21, 0.48, 0), 0.145, 0.12, S, "lLeg", sim=True)
    m.elip((-0.21, 0.44, 0.05), (0.13, 0.12, 0.13), A, "lPie", sim=True)
    m.cil((-0.21, 0.26, 0), 0.155, 0.32, A, "lPie", r2=0.12, rd=0.04, sim=True)
    m.caja((-0.21, 0.09, 0.07), (0.26, 0.18, 0.42), A, "lPie", rd=0.08, sim=True, k=0.03)
    o = f.pieza("metal", k=0.012)
    o.toro((0, 1.10, 0), 0.31, 0.05, D, "rig")
    o.toro((0, 1.75, 0.02), 0.24, 0.045, D, "pecho")
    o.toro((-0.54, 1.15, 0), 0.145, 0.028, D, "lAnte", sim=True)
    o.toro((-0.21, 0.42, 0), 0.125, 0.026, D, "lPie", sim=True)
    o.tubo([(0, 2.37, 0.02), (0, 2.30, 0.24), (0, 2.08, 0.335)], [0.035, 0.035, 0.03], D, "head")
    o.placa((0, 1.46, 0.325), [(0, 0.13), (0.05, 0.04), (0.12, 0), (0.05, -0.04), (0, -0.13), (-0.05, -0.04), (-0.12, 0), (-0.05, 0.04)], 0.035, D, "pecho")
    n = f.pieza("piedra", k=0.002)
    n.caja((0, 2.09, 0.292), (0.44, 0.10, 0.06), 0x14121C, "head", rd=0.03)
    for i in range(3):
        n.caja((0, 1.90 - i * 0.055, 0.352), (0.18 - i * 0.03, 0.018, 0.04), 0x14121C, "head", rd=0.006)
    e = f.pieza("luz", k=0.002)
    e.elip((-0.115, 2.09, 0.318), (0.052, 0.032, 0.02), ojos_col, "head", sim=True)
    f.parpados(0.115, 2.09, 0.318, (0.062, 0.042, 0.030), 0x14121C, "piedra")
    if plumas:
        f.hueso("pluma", "head", (0, 2.36, -0.10))
        p = f.pieza("lana", k=0.05, relieve="pelaje", amp=0.022, e=1.2)
        p.tubo([(0, 2.38, 0.06), (0, 2.58, -0.10), (0, 2.52, -0.36), (0, 2.26, -0.50)], [0.06, 0.12, 0.13, 0.04], plumas, ["head", "pluma", "pluma"])
    if cuernos:
        h = f.pieza("cuerno", k=0.02)
        h.tubo([(-0.27, 2.20, 0), (-0.45, 2.30, 0.02), (-0.50, 2.54, 0.06)], [0.075, 0.06, 0.010], 0x8A7AB0, "head", sim=True)
        h.caps((-0.62, 1.78, 0), (-0.76, 2.00, 0), 0.06, 0.008, 0x8A7AB0, "lArm", sim=True)
    if nube:
        w = f.pieza("lana", k=0.06, relieve="lana", amp=0.025, e=1.6)
        for x, z, r in ((-0.30, 0.12, 0.10), (-0.33, -0.08, 0.11), (-0.12, -0.14, 0.10), (-0.10, 0.20, 0.09), (-0.21, 0.24, 0.08)):
            w.elip((x, 0.05, z), (r, r * 0.65, r), 0xFFFFFF, "lPie", sim=True)
        w.tubo([(-0.24, 1.80, 0.10), (0, 1.76, 0.24), (0.24, 1.80, 0.10)], [0.085, 0.10, 0.085], 0xFFFFFF, "pecho")
    f.extra["capa"] = [0.62, 1.05, 1.78, -0.30]
    f.extra["mano"] = [0, -0.42, 0.04]
    return f


@figura
def caballero_nube():
    return caballero(Fig("caballero_nube", 7600), 0xEEF4FF, 0x9FB8D8, 0x9FD8FF, 0xF0C860, plumas=0x9FD8FF, nube=True)


@figura
def caballero_sombra():
    return caballero(Fig("caballero_sombra", 7600), 0x463C66, 0x2A2440, 0xB98CFF, 0x8A6AD8, plumas=0x7A4AC8, ojos_col=0xD0A0FF, cuernos=True)


@figura
def elemental():
    f = Fig("elemental", 4600)
    f.hueso("head", "rig", (0, 0.90, 0))
    for i in range(4):
        f.hueso(f"sat{i}", "rig", (0, 0.90, 0))
    e = lambda R, r: [(math.sin(i * math.pi / 5) * (R if i % 2 == 0 else r), math.cos(i * math.pi / 5) * (R if i % 2 == 0 else r)) for i in range(10)]
    s = f.pieza("brillante", k=0.05, relieve="suave", amp=0.008)
    s.placa((0, 0.90, 0), curva(e(0.60, 0.34), 3), 0.14, 0xFFD86A, "head", lomo=0.62, col2=0xFFF0B0, eje=(-0.4, 0.5))
    m = f.pieza("luz", k=0.01)
    for i in range(4):
        a = i * math.pi / 2
        m.placa((math.sin(a) * 0.80, 0.90 + 0.10 * (-1) ** i, math.cos(a) * 0.80), e(0.13, 0.06), 0.05, 0xFFE68A if i % 2 else 0xFFF6D0, f"sat{i}", rot=(0, a, 0), lomo=0.4)
    f.ojos(0.13, 0.95, 0.225, 0.058)
    b = f.pieza("piel", k=0.01)
    b.tubo([(-0.06, 0.835, 0.268), (0, 0.805, 0.278), (0.06, 0.835, 0.268)], [0.012, 0.018, 0.012], 0x8A4A1A, "head")
    b.elip((-0.215, 0.845, 0.215), (0.05, 0.03, 0.02), 0xFFA07A, "head", sim=True)
    return f


@figura
def grifo():
    f = Fig("grifo", 8200)
    cuadrupedo(f, y=0.66, x=0.23, zd=0.40, zt=-0.42, cab=(0, 1.30, 0.58), cola=(0, 0.95, -0.62), pasocola=(0, -0.06, -0.22))
    f.hueso("alaL", "lomo", (-0.22, 1.14, 0.10), sim=True)
    f.hueso("orejaL", "head", (-0.12, 1.58, 0.54), sim=True)
    C, B, O = 0xC9A46A, 0xFFF6E0, 0x8E6638
    c = f.pieza("pelo", k=0.11, relieve="pelaje", amp=0.018)
    c.elip((0, 0.92, 0.20), (0.32, 0.33, 0.38), C, "lomo")
    c.elip((0, 0.90, -0.26), (0.27, 0.27, 0.40), C, "lomo")
    c.caps((-0.23, 0.70, -0.42), (-0.23, 0.36, -0.48), 0.19, 0.10, C, "pataTL", sim=True)
    c.caps((-0.23, 0.36, -0.48), (-0.23, 0.10, -0.42), 0.095, 0.095, C, "rodTL", sim=True)
    c.elip((-0.23, 0.08, -0.36), (0.12, 0.08, 0.15), O, "rodTL", sim=True, k=0.03)
    c.caps((-0.23, 0.70, 0.40), (-0.23, 0.38, 0.42), 0.16, 0.10, C, "pataDL", sim=True)
    c.tubo([(0, 0.95, -0.60), (0, 0.86, -0.84), (0, 0.80, -1.04), (0, 0.92, -1.22)], [0.07, 0.055, 0.05, 0.05], C, ["cola0", "cola1", "cola2"])
    c.elip((0, 0.98, -1.28), (0.10, 0.12, 0.13), O, "cola2", k=0.04)
    p = f.pieza("lana", k=0.09, relieve="hojas", amp=0.030, e=1.25)
    p.tubo([(0, 0.98, 0.36), (0, 1.18, 0.50), (0, 1.36, 0.60)], [0.30, 0.24, 0.23], [B, B], ["lomo", "head"])
    p.elip((0, 1.40, 0.64), (0.25, 0.25, 0.25), 0xFFFDF4, "head")
    p.placa((-0.13, 1.66, 0.54), curva([(0.07, -0.09), (0.0, 0.16), (-0.07, -0.08)], 5), 0.05, O, "orejaL", rot=(-0.3, 0.3, 0.22), sim=True, k=0.03)
    g = f.pieza("cuerno", k=0.03)
    g.tubo([(0, 1.40, 0.86), (0, 1.38, 1.04), (0, 1.27, 1.12)], [0.115, 0.075, 0.016], 0xF2B13A, "head")
    g.elip((0, 1.29, 0.92), (0.07, 0.035, 0.11), 0xD8902A, "boca")
    g.caps((-0.23, 0.38, 0.42), (-0.23, 0.10, 0.42), 0.055, 0.05, 0xF2B13A, "rodDL", sim=True)
    for i in range(3):
        g.tubo([(-0.23, 0.08, 0.42), (-0.23 + (i - 1) * 0.09, 0.07, 0.56), (-0.23 + (i - 1) * 0.11, 0.02, 0.64)], [0.05, 0.04, 0.010], 0xF2B13A, "rodDL", sim=True)
    a = f.pieza("lana", k=0.02)
    ala_plumas(f, a, -0.22, 1.14, 0.12, 1.15, 1.0, C, B, n=7, filas=3)
    f.ojos(0.135, 1.46, 0.83, 0.055, iris=0xF2A02A)
    return f


@figura
def guardian():
    f = Fig("guardian", 14000)
    A, S, O = 0xFBF4DE, 0xE8D49A, 0xF0C04A
    caballero(f, A, S, 0xFFF0A0, O, ojos_col=0xFFF0A0)
    f.hueso("alaL", "pecho", (-0.22, 1.56, -0.28), sim=True)
    w = f.pieza("lana", k=0.015)
    # Alas abiertas hacia arriba y atrás: tres filas de plumas
    for fila, (n, L, col) in enumerate(((8, 1.25, 0xFFFFFF), (7, 0.85, 0xFFF4D0), (5, 0.50, 0xFFE9A0))):
        for i in range(n):
            t = i / (n - 1)
            a = 1.15 - t * 1.75
            bx, by = -0.30 - t * 0.10, 1.58 + 0.10 * (1 - t)
            l = L * (1 - 0.42 * t)
            cx, cy = bx - math.cos(a) * l * 0.5, by + math.sin(a) * l * 0.5
            w.elip((cx, cy, -0.36 + fila * 0.035 - 0.05 * t), (l * 0.54, 0.15, 0.024), col, "alaL", rot=(0, 0.12, -a), sim=True)
    w.elip((-0.32, 1.62, -0.30), (0.16, 0.18, 0.08), 0xFFE9A0, "alaL", sim=True, k=0.05)
    h = f.pieza("luz", k=0.01)
    f.hueso("halo", "head", (0, 2.66, -0.04))
    h.toro((0, 2.66, -0.04), 0.34, 0.035, 0xFFE08A, "halo")
    for i in range(8):
        a = i / 8 * 2 * math.pi
        h.caps((math.sin(a) * 0.38, 2.66, -0.04 + math.cos(a) * 0.38), (math.sin(a) * 0.50, 2.66, -0.04 + math.cos(a) * 0.50), 0.03, 0.006, 0xFFE08A, "halo")
    g = f.pieza("cristal", k=0.001)
    g.gema((0, 1.46, 0.36), (0.065, 0.085), 0x7FD0FF, "pecho")
    g.gema((0, 2.28, 0.31), (0.045, 0.06), 0x7FD0FF, "head")
    t = f.pieza("tela", k=0.03, relieve="pliegues", amp=0.012)
    t.caja((0, 0.72, 0.27), (0.30, 0.66, 0.045), 0xFFFFFF, "rig", rd=0.02, afina=-0.2)
    f.extra["capa"] = [0.62, 1.20, 1.78, -0.32]
    return f


# ---------- Tundra ----------
@figura
def muneco_nieve():
    f = Fig("muneco_nieve", 6400)
    humanoide(f, hip=0.55, xh=0.22, hom=(0.42, 1.34), cab=1.66, codo=0.36)
    B, S = 0xF6FAFF, 0xDCE8F4
    n = f.pieza("nieve", k=0.07, relieve="suave", amp=0.028, e=1.3)
    n.elip((0, 0.62, 0), (0.56, 0.52, 0.54), B, "rig", col2=0xFFFFFF, eje=(-0.4, 0.3))
    n.elip((0, 1.26, 0), (0.42, 0.38, 0.41), B, "pecho")
    n.elip((0, 1.86, 0), (0.35, 0.33, 0.34), B, "head")
    n.elip((-0.24, 0.09, 0.16), (0.20, 0.12, 0.25), S, "lPie", sim=True)
    n.elip((0, 0.10, 0), (0.52, 0.10, 0.50), S, "rig")
    r = f.pieza("madera", k=0.02, relieve="corteza", amp=0.007)
    r.caps((-0.38, 1.34, 0), (-0.62, 1.06, 0.05), 0.045, 0.036, 0x6B4A2E, "lArm", sim=True)
    r.caps((-0.62, 1.06, 0.05), (-0.60, 0.70, 0.18), 0.036, 0.034, 0x6B4A2E, "lAnte", sim=True)
    for i in range(3):
        r.caps((-0.60, 0.72, 0.18), (-0.60 + (i - 1) * 0.10, 0.54, 0.24 - abs(i - 1) * 0.03), 0.026, 0.012, 0x6B4A2E, "lAnte", sim=True)
    z = f.pieza("piel", k=0.02)
    z.tubo([(0, 1.84, 0.30), (0.01, 1.83, 0.50), (0.0, 1.80, 0.64)], [0.062, 0.042, 0.010], [0xF08A3A, 0xE0702A], "head")
    c = f.pieza("piedra", k=0.004, relieve="piedra", amp=0.006, e=5)
    for y in (1.08, 1.26, 1.44):
        c.elip((0, y, 0.405 - abs(y - 1.26) * 0.28), (0.045, 0.045, 0.03), 0x2A2C34, "pecho")
    for i in range(5):
        a = (i - 2) * 0.26
        c.elip((math.sin(a) * 0.25, 1.705 + 0.035 * (abs(i - 2)) ** 1.2 * -1 + 0.03, 0.315 - abs(a) * 0.07), 0.026, 0x2A2C34, "head")
    b = f.pieza("tela", k=0.04, relieve="pliegues", amp=0.012)
    f.hueso("bufanda", "pecho", (-0.18, 1.55, 0.28))
    b.toro((0, 1.575, 0), 0.265, 0.085, 0xD84A3A, "pecho")
    b.tubo([(-0.16, 1.54, 0.27), (-0.22, 1.32, 0.40), (-0.24, 1.06, 0.42)], [0.075, 0.08, 0.085], [0xD84A3A, 0xF4F0E6], "bufanda")
    h = f.pieza("tela", k=0.015)
    h.cil((0, 2.12, -0.02), 0.41, 0.055, 0x2A2C34, "head", rot=(-0.08, 0, 0.05))
    h.cil((0.01, 2.34, -0.04), 0.255, 0.42, 0x2A2C34, "head", r2=0.275, rot=(-0.08, 0, 0.05), rd=0.03)
    h.toro((0.0, 2.19, -0.025), 0.255, 0.04, 0xD84A3A, "head", rot=(-0.08, 0, 0.05))
    m = f.pieza("lana", k=0.02, relieve="hojas", amp=0.01, e=3)
    m.elip((0.22, 2.24, 0.16), (0.07, 0.035, 0.05), 0x4F8A3A, "head", rot=(0, 0, 0.4))
    m.elip((0.25, 2.20, 0.14), 0.026, 0xE03A3A, "head")
    f.ojos(0.125, 1.95, 0.295, 0.045)
    q = f.pieza("cuero", k=0.01)
    q.tubo([(-0.22, 2.055, 0.275), (-0.07, 2.005, 0.325)], [0.024, 0.018], 0x4A3020, "head", sim=True)
    return f


@figura
def pinguino():
    f = Fig("pinguino", 5800)
    humanoide(f, hip=0.40, xh=0.20, hom=(0.44, 1.24), cab=1.42, codo=0.34)
    f.hueso("cola0", "rig", (0, 0.40, -0.40))
    N, B, A = 0x2F3550, 0xFBF7EE, 0xF2A03A
    c = f.pieza("pelo", k=0.09, relieve="pelaje", amp=0.007, e=1.6)
    c.elip((0, 0.82, 0), (0.50, 0.66, 0.46), N, "rig")
    c.elip((0, 0.74, 0.13), (0.40, 0.56, 0.38), B, "rig", k=0.03)
    c.elip((0, 1.52, 0.02), (0.41, 0.38, 0.38), N, "head", k=0.14)
    c.elip((-0.145, 1.50, 0.16), (0.19, 0.22, 0.24), B, "head", k=0.03, sim=True)
    c.elip((0, 1.42, 0.17), (0.24, 0.16, 0.22), B, "head", k=0.03)
    c.caps((0, 0.36, -0.36), (0, 0.24, -0.56), 0.12, 0.04, N, "cola0")
    for i, (x, z) in enumerate(((0, -0.02), (0.05, -0.10), (-0.05, -0.12))):
        c.tubo([(x, 1.86, z + 0.02), (x * 1.8, 2.02, z - 0.04)], [0.05, 0.010], N, "head", k=0.03)
    c.tubo([(-0.42, 1.24, 0), (-0.60, 0.96, 0.02), (-0.66, 0.70, 0.05)], [0.095, 0.10, 0.045], N, ["lArm", "lAnte"], sim=True, k=0.05)
    p = f.pieza("cuerno", k=0.04)
    p.elip((0, 1.47, 0.42), (0.115, 0.055, 0.15), A, "head")
    f.hueso("boca", "head", (0, 1.43, 0.30))
    p.elip((0, 1.415, 0.40), (0.085, 0.03, 0.11), 0xD8802A, "boca", k=0.01)
    for i in range(3):
        p.caps((-0.20, 0.09, 0.06), (-0.20 + (i - 1) * 0.11, 0.045, 0.32), 0.085, 0.045, A, "lPie", sim=True)
    m = f.pieza("metal", k=0.01)
    m.caja((-0.20, 0.0, 0.14), (0.04, 0.05, 0.56), 0xCFD8E4, "lPie", rd=0.015, sim=True)
    b = f.pieza("tela", k=0.04, relieve="pliegues", amp=0.012)
    f.hueso("bufanda", "rig", (0.20, 1.18, 0.34))
    b.toro((0, 1.22, 0.03), 0.38, 0.075, 0x4A8AD8, "rig")
    b.tubo([(0.20, 1.18, 0.38), (0.27, 0.98, 0.46), (0.29, 0.78, 0.44)], [0.07, 0.075, 0.08], [0x4A8AD8, 0xFBF7EE], "bufanda")
    f.ojos(0.155, 1.58, 0.365, 0.052)
    r = f.pieza("piel", k=0.004)
    r.elip((-0.25, 1.46, 0.325), (0.055, 0.03, 0.02), 0xF6A8A0, "head", rot=(0, -0.6, 0), sim=True)
    return f


@figura
def yeti():
    f = Fig("yeti", 8200)
    cuadrupedo(f, y=0.62, x=0.36, zd=0.34, zt=-0.32, cab=(0, 1.16, 0.44), ncola=1, cola=(0, 0.7, -0.56))
    B, S, Z = 0xF6F8FC, 0xC9D8E8, 0x8FA8C0
    c = f.pieza("pelo", k=0.13, relieve="pelaje", amp=0.045, e=0.72)
    c.caja((0, 1.02, -0.02), (1.02, 0.82, 0.92), B, "lomo", rd=0.34)
    c.caja((0, 1.40, 0.44), (0.72, 0.62, 0.54), B, "head", rd=0.24)
    c.caps((-0.44, 1.14, 0.30), (-0.50, 0.62, 0.40), 0.27, 0.20, B, "pataDL", sim=True)
    c.caps((-0.50, 0.62, 0.40), (-0.50, 0.26, 0.46), 0.21, 0.22, S, "rodDL", sim=True)
    c.caps((-0.34, 0.62, -0.32), (-0.35, 0.34, -0.32), 0.23, 0.19, B, "pataTL", sim=True)
    c.caps((-0.35, 0.34, -0.32), (-0.35, 0.16, -0.30), 0.19, 0.19, S, "rodTL", sim=True)
    c.elip((0, 0.92, -0.52), 0.13, B, "cola0")
    p = f.pieza("piel", k=0.05)
    p.caja((0, 1.36, 0.66), (0.50, 0.40, 0.20), Z, "head", rd=0.10)
    p.elip((0, 1.25, 0.74), (0.19, 0.11, 0.11), tono(Z, 1.25), "head")
    p.elip((0, 1.335, 0.80), (0.07, 0.045, 0.05), 0x54697E, "head", k=0.03)
    p.elip((-0.39, 1.44, 0.46), (0.07, 0.11, 0.09), Z, "head", sim=True, k=0.02)
    for i in range(4):
        x = -0.50 + (i - 1.5) * 0.10
        p.elip((x, 0.09, 0.62), (0.062, 0.09, 0.10), Z, "rodDL", sim=True, k=0.02)
    p.elip((-0.50, 0.12, 0.50), (0.21, 0.12, 0.18), Z, "rodDL", sim=True)
    p.elip((-0.35, 0.08, -0.20), (0.20, 0.09, 0.24), Z, "rodTL", sim=True)
    h = f.pieza("cuerno", k=0.015)
    h.tubo([(-0.24, 1.64, 0.42), (-0.42, 1.74, 0.42), (-0.46, 1.92, 0.46)], [0.075, 0.06, 0.012], 0x6E86A0, "head", sim=True)
    d = f.pieza("hueso", k=0.001)
    d.caps((-0.085, 1.185, 0.825), (-0.09, 1.28, 0.84), 0.028, 0.006, 0xFFFDF0, "head", sim=True)
    s = f.pieza("piel", k=0.01)
    s.tubo([(-0.14, 1.20, 0.815), (0, 1.185, 0.852), (0.14, 1.20, 0.815)], [0.013, 0.015, 0.013], 0x34465A, "head")
    s.tubo([(-0.22, 1.545, 0.745), (-0.06, 1.485, 0.775)], [0.035, 0.028], 0xE8EEF6, "head", sim=True)
    f.ojos(0.125, 1.42, 0.765, 0.045, iris=0x5AC0F0)
    return f


def dama(f, piel, pelo, vest, vest2, D, tris=None, ojos_col=0x3A7AC0, corona=None):
    """Reina de vestido largo."""
    humanoide(f, hip=0.80, xh=0.14, hom=(0.36, 1.62), cab=1.82, codo=0.38)
    f.hueso("falda", "rig", (0, 0.95, 0))
    v = f.pieza("tela", k=0.06, relieve="pliegues", amp=0.022)
    v.cil((0, 0.52, 0), 0.60, 1.04, vest2, "falda", r2=0.25, rd=0.05, col2=vest, eje=(-0.45, 0.3))
    v.elip((0, 0.06, 0), (0.64, 0.07, 0.64), vest2, "falda")
    v.caja((0, 1.32, 0), (0.50, 0.62, 0.38), vest, "pecho", rd=0.16, afina=-0.12)
    v.elip((0, 1.47, 0.10), (0.225, 0.13, 0.14), vest, "pecho", k=0.05)
    v.caps((-0.35, 1.62, 0), (-0.42, 1.28, 0), 0.115, 0.085, vest, "lArm", sim=True)
    v.cil((-0.43, 1.10, 0.02), 0.17, 0.34, vest2, "lAnte", r2=0.085, rd=0.02, sim=True)
    p = f.pieza("piel", k=0.05)
    p.caja((0, 2.08, 0.02), (0.56, 0.58, 0.52), piel, "head", rd=0.24)
    p.elip((0, 1.93, 0.08), (0.20, 0.13, 0.20), piel, "head")
    p.caps((0, 1.62, 0), (0, 1.86, 0), 0.085, 0.085, piel, "head")
    p.elip((0, 2.02, 0.285), (0.030, 0.028, 0.035), tono(piel, 0.93), "head", k=0.03)
    p.caps((-0.43, 1.24, 0), (-0.43, 0.92, 0.03), 0.06, 0.055, piel, "lAnte", sim=True)
    mano(p, -0.43, 0.86, piel, 0.085)
    f.extra["mano"] = [0, -0.40, 0.03]
    h = f.pieza("pelo", k=0.06, relieve="pelaje", amp=0.012, e=0.9)
    h.caja((0, 2.17, -0.07), (0.66, 0.56, 0.56), pelo, "head", rd=0.24)
    h.caja((0, 2.00, 0.27), (0.46, 0.52, 0.34), pelo, "head", rd=0.16, resta=True, k=0.05)
    h.tubo([(0, 2.10, -0.24), (0, 1.70, -0.33), (0, 1.20, -0.36), (0, 0.86, -0.38)], [0.27, 0.25, 0.20, 0.06], pelo, ["head", "pecho", "pecho"])
    h.tubo([(-0.28, 2.18, 0.12), (-0.31, 1.88, 0.14), (-0.28, 1.56, 0.17)], [0.085, 0.07, 0.03], pelo, ["head", "head"], sim=True)
    for x in (-0.15, 0, 0.15):
        h.caps((x * 0.7, 2.40, 0.14), (x * 1.3, 2.23, 0.275), 0.10, 0.045, pelo, "head")
    e = f.pieza("ojo", k=0.001, peso=2.4)
    e.elip((-0.125, 2.075, 0.262), (0.06, 0.085, 0.035), 0xFFFFFF, "head", sim=True)
    e.elip((-0.120, 2.07, 0.279), (0.046, 0.070, 0.028), ojos_col, "head", sim=True)
    e.elip((-0.118, 2.07, 0.294), (0.026, 0.044, 0.020), NEGRO, "head", sim=True)
    for s in (-1, 1):
        e.elip((s * 0.118 + 0.016, 2.105, 0.307), 0.015, 0xFFFFFF, "head")
    b = f.pieza("piel", k=0.006)
    b.tubo([(-0.045, 1.955, 0.272), (0, 1.943, 0.279), (0.045, 1.955, 0.272)], [0.010, 0.014, 0.010], 0xC0607A, "head")
    b.tubo([(-0.175, 2.195, 0.262), (-0.08, 2.205, 0.285)], [0.012, 0.014], tono(pelo, 0.7), "head", sim=True)
    b.elip((-0.185, 1.985, 0.238), (0.042, 0.024, 0.02), 0xF0A8B8, "head", sim=True)
    f.parpados(0.124, 2.075, 0.262, (0.072, 0.097, 0.066), tono(piel, 0.90))
    o = f.pieza("metal", k=0.01)
    o.toro((0, 1.05, 0), 0.245, 0.032, D, "pecho")
    o.toro((0, 1.625, 0.01), 0.17, 0.028, D, "pecho")
    return f


@figura
def reina_escarcha():
    f = dama(Fig("reina_escarcha", 14000), 0xDFF4FF, 0xF4FAFF, 0x8FD0FF, 0xDDF4FF, 0xD8ECFA, ojos_col=0x3A9AE0)
    c = f.pieza("cristal", k=0.001)
    for i in range(7):
        t = i / 6 * 2 - 1
        c.gema((t * 0.30, 2.48 + 0.14 * (1 - t * t), 0.10 - 0.12 * t * t), (0.055, 0.30 - 0.14 * abs(t)), 0xBFEAFF if i % 2 else 0xE8FAFF, "head", rot=(0.05, 0, -t * 0.45))
    for i in range(9):
        a = i / 9 * 2 * math.pi
        c.gema((math.sin(a) * 0.58, 0.14, math.cos(a) * 0.58), (0.075, 0.24), 0xBFEAFF, "falda", rot=(math.cos(a) * 0.45, 0, -math.sin(a) * 0.45))
    for s, h in ((-1, "lArm"), (1, "rArm")):
        for i in range(3):
            c.gema((s * (0.38 + i * 0.09), 1.80 - i * 0.05, -0.02), (0.055, 0.21 - i * 0.03), 0xBFEAFF, h, rot=(0, 0, -s * (0.3 + 0.4 * i)))
    c.gema((0, 1.50, 0.24), (0.05, 0.07), 0x5AB8FF, "pecho")
    w = f.pieza("lana", k=0.05, relieve="lana", amp=0.022, e=1.8)
    w.tubo([(-0.30, 1.70, -0.10), (0, 1.74, -0.22), (0.30, 1.70, -0.10)], [0.10, 0.12, 0.10], 0xFFFFFF, "pecho")
    f.extra["capa"] = [0.66, 1.45, 1.70, -0.30]
    return f


# ---------- Pantano ----------
@figura
def rana():
    f = Fig("rana", 5800)
    f.hueso("head", "rig", (0, 0.42, 0.05))
    f.hueso("papada", "head", (0, 0.34, 0.36))
    f.hueso("ancaL", "rig", (-0.34, 0.24, -0.14), sim=True)
    V, B, O = 0x5AB04A, 0xE8F0B0, 0x3C8034
    c = f.pieza("gelpiel", k=0.10)
    c.caja((0, 0.44, 0), (0.84, 0.58, 0.72), V, "head", rd=0.26)
    c.elip((0, 0.30, 0.13), (0.36, 0.25, 0.30), B, "head", k=0.04)
    c.elip((0, 0.28, 0.32), (0.26, 0.15, 0.14), B, "papada", k=0.06)
    c.elip((-0.23, 0.74, 0.16), (0.16, 0.17, 0.16), V, "head", sim=True, k=0.06)
    c.elip((-0.42, 0.22, -0.14), (0.17, 0.21, 0.27), V, "ancaL", sim=True, k=0.05)
    for i in range(3):
        a = -0.45 + i * 0.45
        c.caps((-0.46, 0.055, 0.02), (-0.46 + math.sin(a) * 0.20 - 0.02, 0.035, 0.05 + math.cos(a) * 0.24), 0.05, 0.028, O, "ancaL", sim=True, k=0.03)
        c.elip((-0.46 + math.sin(a) * 0.20 - 0.02, 0.035, 0.05 + math.cos(a) * 0.25), 0.042, O, "ancaL", sim=True, k=0.02)
        c.caps((-0.25, 0.06, 0.34), (-0.25 + math.sin(a) * 0.12, 0.035, 0.36 + math.cos(a) * 0.14), 0.045, 0.026, O, "rig", sim=True, k=0.03)
    c.caps((-0.27, 0.26, 0.28), (-0.25, 0.07, 0.34), 0.085, 0.065, V, "rig", sim=True, k=0.05)
    m = f.pieza("gelpiel", k=0.02)
    for x, y, z, r in ((-0.20, 0.71, -0.14, 0.085), (0.16, 0.72, -0.20, 0.10), (0.32, 0.62, -0.02, 0.07), (-0.34, 0.60, -0.10, 0.06), (0.02, 0.73, 0.02, 0.055), (-0.02, 0.62, -0.33, 0.08)):
        m.elip((x, y, z), (r, 0.035, r), O, "head", rot=(z * -0.6, 0, -x * 0.7))
    e = f.pieza("ojo", k=0.001, peso=2)
    e.elip((-0.23, 0.78, 0.245), (0.105, 0.115, 0.085), 0xF6E25A, "head", sim=True)
    e.elip((-0.225, 0.78, 0.295), (0.068, 0.045, 0.045), NEGRO, "head", sim=True)
    for s in (-1, 1):
        e.elip((s * 0.225 + 0.03, 0.81, 0.33), 0.018, 0xFFFFFF, "head")
    b = f.pieza("piel", k=0.01)
    b.tubo([(-0.33, 0.50, 0.275), (-0.17, 0.445, 0.372), (0, 0.43, 0.392), (0.17, 0.445, 0.372), (0.33, 0.50, 0.275)], [0.012, 0.014, 0.015, 0.014, 0.012], 0x23501E, "head")
    b.elip((-0.05, 0.56, 0.372), 0.013, 0x23501E, "head", sim=True)
    f.parpados(0.23, 0.78, 0.245, (0.118, 0.128, 0.110), 0x4C983E, "gelpiel")
    return f


@figura
def luciernaga():
    f = Fig("luciernaga", 5400)
    f.hueso("head", "rig", (0, 1.00, 0.24))
    f.hueso("cola0", "rig", (0, 0.92, -0.06))
    f.hueso("alaL", "rig", (-0.12, 1.12, 0.04), sim=True)
    f.hueso("elitroL", "rig", (-0.10, 1.14, 0.12), sim=True)
    f.hueso("patasL", "rig", (-0.10, 0.76, 0.10), sim=True)
    N, R = 0x3A3428, 0xC8523A
    c = f.pieza("escama", k=0.05)
    c.elip((0, 0.95, 0.06), (0.22, 0.21, 0.22), N, "rig")
    c.elip((0, 1.05, 0.14), (0.21, 0.14, 0.15), R, "rig", k=0.03)
    c.elip((0, 1.00, 0.34), (0.20, 0.19, 0.17), N, "head")
    c.elip((0, 0.92, 0.43), (0.11, 0.075, 0.08), 0x7A6A48, "head")
    c.tubo([(-0.07, 1.16, 0.36), (-0.14, 1.32, 0.42), (-0.22, 1.36, 0.52)], [0.022, 0.018, 0.022], N, "head", sim=True, k=0.02)
    for i in range(3):
        c.tubo([(-0.12, 0.80, 0.16 - i * 0.12), (-0.26, 0.72, 0.18 - i * 0.13), (-0.22, 0.58, 0.16 - i * 0.14)], [0.028, 0.022, 0.014], N, "patasL", sim=True)
    c.placa((-0.20, 1.17, -0.06), curva([(0.09, 0.18), (-0.10, 0.17), (-0.17, -0.10), (-0.06, -0.34), (0.08, -0.22)], 6), 0.045, N, "elitroL", rot=(-math.pi / 2 - 0.45, 0, 0.55), sim=True, k=0.01, curva_z=-0.9)
    l = f.pieza("luz", k=0.03)
    for z, r in ((-0.14, 0.195), (-0.27, 0.215), (-0.40, 0.19), (-0.51, 0.125)):
        l.elip((0, 0.88 + z * 0.10, z), (r, r, 0.10), 0xE4FF7A, "cola0")
    w = f.pieza("ala", k=0.01, peso=0.7)
    w.placa((-0.12, 1.12, 0.02), curva([(0, 0.02), (-0.30, 0.14), (-0.62, 0.02), (-0.52, -0.18), (-0.18, -0.14)], 7), 0.022, 0xF4FFD8, "alaL", rot=(-math.pi / 2, 0, 0), sim=True)
    f.ojos(0.115, 1.04, 0.465, 0.072, blanco=0xFFFFFF)
    b = f.pieza("piel", k=0.004)
    b.tubo([(-0.045, 0.925, 0.508), (0, 0.912, 0.515), (0.045, 0.925, 0.508)], [0.009, 0.011, 0.009], 0x2A1E10, "head")
    f.extra["forma"] = "bug"
    return f


@figura
def glotona():
    f = Fig("glotona", 6800)
    f.hueso("tallo", "rig", (0, 0.22, 0))
    f.hueso("head", "tallo", (0, 0.62, 0.02))
    f.hueso("boca", "head", (0, 0.70, 0.06))
    f.hueso("hojaL", "rig", (-0.12, 0.14, 0), sim=True)
    R, V, O = 0xD84A8A, 0x4F8A34, 0x3A6A26
    t = f.pieza("madera", k=0.05, relieve="corteza", amp=0.008)
    t.tubo([(0, 0.06, -0.02), (0, 0.26, -0.10), (0, 0.46, -0.08), (0, 0.62, 0.0)], [0.14, 0.085, 0.075, 0.10], V, ["rig", "tallo", "tallo"])
    for i in range(6):
        a = i / 6 * 2 * math.pi + 0.3
        t.tubo([(0, 0.07, 0), (math.sin(a) * 0.22, 0.06, math.cos(a) * 0.22), (math.sin(a) * 0.36, 0.02, math.cos(a) * 0.36)], [0.09, 0.05, 0.012], O, "rig")
    h = f.pieza("tela", k=0.015)
    for s, rz in ((0.0, 0.42),):
        h.placa((-0.34, 0.26, 0.05), curva([(0.24, -0.02), (0.06, 0.13), (-0.24, 0.08), (-0.40, -0.04), (-0.16, -0.14), (0.08, -0.13)], 6), 0.03, 0x66A83E, "hojaL", rot=(-1.1, 0.0, -0.35), sim=True, curva_z=-0.5)
        h.placa((-0.26, 0.20, -0.20), curva([(0.20, 0), (0.02, 0.11), (-0.28, 0.02), (0.0, -0.11)], 6), 0.03, V, "hojaL", rot=(-1.2, 0.7, -0.3), sim=True, curva_z=-0.5)
    c = f.pieza("gelpiel", k=0.05)
    c.elip((0, 0.92, 0.04), (0.42, 0.36, 0.44), R, "head")
    c.elip((0, 0.74, 0.34), (0.38, 0.11, 0.36), 0x5A1030, "head", resta=True, k=0.04)
    c.toro((0, 0.80, 0.09), 0.375, 0.055, 0xF0A0C8, "head", rot=(0.10, 0, 0), k=0.03)
    j = f.pieza("gelpiel", k=0.05)
    j.elip((0, 0.68, 0.06), (0.38, 0.19, 0.41), R, "boca", col2=0xF0A0C8, eje=(-0.05, 0.12))
    j.elip((0, 0.84, 0.08), (0.33, 0.17, 0.36), 0x5A1030, "boca", resta=True, k=0.03)
    i = f.pieza("piel", k=0.02)
    i.elip((0, 0.72, 0.12), (0.28, 0.08, 0.30), 0x7A1840, "boca")
    i.tubo([(0, 0.76, 0.10), (0.02, 0.79, 0.34), (0.06, 0.70, 0.54)], [0.09, 0.085, 0.05], 0xF07A9A, "boca")
    d = f.pieza("hueso", k=0.002)
    for k in range(7):
        a = (k - 3) * 0.42
        d.caps((math.sin(a) * 0.355, 0.80 - math.cos(a) * 0.03, 0.09 + math.cos(a) * 0.36), (math.sin(a) * 0.345, 0.70 - math.cos(a) * 0.03, 0.09 + math.cos(a) * 0.355), 0.036, 0.006, 0xFFFDF0, "head")
        if k % 2:
            d.caps((math.sin(a) * 0.33, 0.70, 0.07 + math.cos(a) * 0.36), (math.sin(a) * 0.33, 0.80, 0.07 + math.cos(a) * 0.36), 0.032, 0.006, 0xFFFDF0, "boca")
    m = f.pieza("gelpiel", k=0.02)
    for x, y, z, r in ((-0.20, 1.20, 0.06, 0.075), (0.16, 1.24, -0.02, 0.09), (0.0, 1.22, 0.22, 0.05), (0.33, 1.08, -0.10, 0.07), (-0.34, 1.05, -0.12, 0.08), (0.02, 1.15, -0.28, 0.09)):
        m.elip((x, y, z), (r, 0.03, r), 0xFFE0F0, "head", rot=(z * 1.6, 0, -x * 1.7))
    p = f.pieza("tela", k=0.01)
    for k in range(5):
        a = k / 5 * 2 * math.pi
        p.elip((math.sin(a) * 0.12, 1.30, -0.04 + math.cos(a) * 0.12), (0.10, 0.025, 0.06), 0xFFD24A, "head", rot=(0, a + math.pi / 2, 0.3))
    p.elip((0, 1.32, -0.04), 0.055, 0xF08A3A, "head")
    f.ojos(0.165, 1.03, 0.405, 0.060, blanco=0xFFFFFF)
    return f


# ---------- Desierto ----------
@figura
def escarabajo():
    f = Fig("escarabajo", 6000)
    f.hueso("head", "rig", (0, 0.50, 0.34))
    f.hueso("alaL", "rig", (-0.12, 0.70, 0.10), sim=True)
    f.hueso("elitroL", "rig", (-0.06, 0.74, 0.18), sim=True)
    f.hueso("patasL", "rig", (-0.24, 0.36, 0.0), sim=True)
    O, B, N = 0xE0B040, 0x5A3D22, 0x3A2616
    c = f.pieza("metal", k=0.05)
    c.elip((0, 0.46, -0.10), (0.33, 0.22, 0.42), B, "rig")
    c.elip((0, 0.54, 0.22), (0.31, 0.22, 0.18), O, "rig", k=0.02)
    c.elip((0, 0.48, 0.44), (0.20, 0.16, 0.16), B, "head")
    e = f.pieza("metal", k=0.02)
    e.elip((-0.165, 0.60, -0.14), (0.235, 0.24, 0.42), O, "elitroL", rot=(0, 0, 0.18), sim=True, col2=0xFFE08A, eje=(0, 0.22))
    for i in range(3):
        e.tubo([(-0.10 - i * 0.09, 0.815 - i * 0.045, 0.10), (-0.11 - i * 0.10, 0.83 - i * 0.05, -0.16), (-0.08 - i * 0.07, 0.68 - i * 0.03, -0.44)], [0.014, 0.018, 0.012], 0xB88420, "elitroL", sim=True, k=0.02)
    h = f.pieza("cuerno", k=0.03)
    h.tubo([(0, 0.58, 0.52), (0, 0.76, 0.66), (0, 0.98, 0.66)], [0.065, 0.05, 0.035], N, "head")
    h.caps((0, 0.96, 0.66), (-0.13, 1.08, 0.70), 0.034, 0.012, N, "head", sim=True)
    for i in range(3):
        z = 0.22 - i * 0.22
        h.tubo([(-0.24, 0.38, z), (-0.46, 0.44, z * 1.3), (-0.50, 0.20, z * 1.5), (-0.52, 0.12, z * 1.5 + 0.07)], [0.05, 0.042, 0.03, 0.014], N, "patasL", sim=True)
    w = f.pieza("ala", k=0.01, peso=0.7)
    w.placa((-0.10, 0.66, 0.06), curva([(0, 0.02), (-0.34, 0.12), (-0.70, -0.04), (-0.58, -0.24), (-0.20, -0.18)], 7), 0.022, 0xFFF0C8, "alaL", rot=(-math.pi / 2, 0, 0), sim=True)
    f.ojos(0.135, 0.53, 0.555, 0.062, blanco=0xFFFFFF)
    b = f.pieza("piel", k=0.004)
    b.tubo([(-0.05, 0.415, 0.578), (0, 0.40, 0.588), (0.05, 0.415, 0.578)], [0.010, 0.012, 0.010], 0x1E120A, "head")
    return f


@figura
def momia():
    f = Fig("momia", 7000)
    humanoide(f, hip=0.80, xh=0.19, hom=(0.44, 1.62), cab=1.80, codo=0.42)
    f.hueso("venda0", "head", (0.26, 2.02, -0.18))
    f.hueso("venda1", "lAnte" , (-0.46, 0.84, -0.04))
    V, S = 0xE8DCC0, 0xCDBE9A
    c = f.pieza("tela", k=0.05, relieve="vendas", amp=0.022)
    c.caja((0, 1.36, 0), (0.70, 0.72, 0.44), V, "pecho", rd=0.19, afina=-0.12)
    c.caja((0, 0.94, 0), (0.52, 0.30, 0.38), V, "rig", rd=0.13)
    c.caja((0, 2.06, 0.02), (0.66, 0.66, 0.60), V, "head", rd=0.26)
    b = f.pieza("tela", k=0.05, relieve="vendas", amp=0.022)  # brazos aparte: al alzarlos no estiran la cadera
    b.caps((-0.44, 1.62, 0), (-0.47, 1.22, 0), 0.125, 0.105, V, "lArm", sim=True)
    b.caps((-0.47, 1.22, 0), (-0.46, 0.88, 0.03), 0.105, 0.10, V, "lAnte", sim=True)
    mano(b, -0.46, 0.80, V, 0.115)
    c.caps((-0.19, 0.82, 0), (-0.19, 0.42, 0), 0.15, 0.125, V, "lLeg", sim=True)
    c.caps((-0.19, 0.42, 0), (-0.19, 0.14, 0), 0.125, 0.125, V, "lPie", sim=True)
    c.elip((-0.19, 0.09, 0.08), (0.14, 0.09, 0.22), S, "lPie", sim=True)
    o = f.pieza("piedra", k=0.01)
    o.caja((0, 2.08, 0.295), (0.48, 0.17, 0.06), 0x2A2018, "head", rd=0.05, rot=(0, 0, 0.05))
    s = f.pieza("tela", k=0.012)
    s.tubo([(0.26, 2.04, -0.20), (0.36, 1.80, -0.34), (0.34, 1.52, -0.40)], [0.045, 0.04, 0.03], S, "venda0")
    s.tubo([(-0.52, 0.90, -0.04), (-0.60, 0.68, -0.08), (-0.56, 0.48, -0.06)], [0.035, 0.032, 0.022], S, "venda1")
    s.tubo([(0.14, 0.92, 0.20), (0.18, 0.72, 0.28), (0.15, 0.54, 0.27)], [0.04, 0.036, 0.024], S, "rig")
    e = f.pieza("luz", k=0.002)
    e.elip((-0.115, 2.085, 0.325), (0.058, 0.05, 0.022), 0x8FF0C0, "head", sim=True)
    f.parpados(0.115, 2.085, 0.325, (0.070, 0.061, 0.034), tono(V, 0.88), "tela")
    m = f.pieza("metal", k=0.012)
    m.toro((0, 1.68, 0.02), 0.27, 0.05, 0xE0B040, "pecho")
    g = f.pieza("cristal", k=0.001)
    g.gema((0, 1.60, 0.27), (0.065, 0.08), 0x3AA0C8, "pecho")
    q = f.pieza("piel", k=0.004)
    q.elip((0, 1.90, 0.305), (0.045, 0.032, 0.02), 0x5A4630, "head")
    return f


@figura
def cactus():
    f = Fig("cactus", 6000)
    f.hueso("head", "rig", (0, 0.55, 0))
    f.hueso("brazoL", "rig", (-0.28, 0.52, 0), sim=True)

    def costillas(co, no, C):
        a = np.arctan2(co[:, 0], co[:, 2])
        return C * (0.86 + 0.18 * np.cos(a * 12))[:, None]
    V, L = 0x5FB048, 0x86CC5C
    c = f.pieza("piel", k=0.05, pinta=costillas)
    c.elip((0, 0.52, 0), (0.34, 0.50, 0.32), V, "rig", col2=L, eje=(0, 0.45))
    c.elip((0, 0.88, 0), (0.29, 0.29, 0.28), V, "head", col2=L, eje=(0, 0.28))
    for i in range(12):
        a = i / 12 * 2 * math.pi
        x, z = math.sin(a), math.cos(a)
        c.tubo([(x * 0.27, 0.16, z * 0.25), (x * 0.335, 0.50, z * 0.315), (x * 0.285, 0.86, z * 0.275), (x * 0.10, 1.13, z * 0.10)], [0.03, 0.04, 0.036, 0.02], V, ["rig", "rig", "head"], k=0.045)
    c.tubo([(-0.26, 0.50, 0), (-0.50, 0.50, 0.02), (-0.54, 0.80, 0.02)], [0.095, 0.10, 0.085], [V, L], "brazoL", sim=True)
    c.elip((-0.15, 0.06, 0.06), (0.12, 0.08, 0.16), 0x4A8E38, "rig", sim=True, k=0.03)
    s = f.pieza("hueso", k=0.001, peso=0.6)
    for i in range(12):
        a = (i + 0.5) / 12 * 2 * math.pi
        for j, y in enumerate((0.30, 0.55, 0.80, 1.02)):
            if math.cos(a) > 0.55 and y > 0.5:
                continue
            r = {0.30: 0.325, 0.55: 0.350, 0.80: 0.315, 1.02: 0.215}[y]
            x, z = math.sin(a), math.cos(a)
            s.caps((x * r, y, z * r * 0.95), (x * (r + 0.07), y + 0.025, z * (r + 0.07) * 0.95), 0.012, 0.003, 0xFFF6D8, "head" if y > 0.7 else "rig")
    p = f.pieza("tela", k=0.01)
    for fila, (n, r, col) in enumerate(((7, 0.15, 0xF05A9A), (5, 0.09, 0xFF9AC8))):
        for i in range(n):
            a = i / n * 2 * math.pi + fila * 0.4
            p.elip((0.06 + math.sin(a) * r, 1.19 + fila * 0.04, math.cos(a) * r), (0.095 - fila * 0.02, 0.024, 0.055), col, "head", rot=(0, a + math.pi / 2, 0.45 + fila * 0.3))
    p.elip((0.06, 1.22, 0), 0.05, 0xFFD24A, "head")
    f.ojos(0.115, 0.84, 0.285, 0.050)
    b = f.pieza("piel", k=0.006)
    b.tubo([(-0.06, 0.725, 0.330), (0, 0.70, 0.342), (0.06, 0.725, 0.330)], [0.011, 0.015, 0.011], 0x23501E, "head")
    b.elip((-0.19, 0.755, 0.285), (0.045, 0.028, 0.02), 0xF6A08A, "head", rot=(0, -0.5, 0), sim=True)
    return f


@figura
def esfinge():
    f = Fig("esfinge", 14500)
    cuadrupedo(f, y=0.62, x=0.27, zd=0.42, zt=-0.42, cab=(0, 1.34, 0.50), cola=(0, 0.92, -0.62), pasocola=(0, -0.02, -0.24))
    f.hueso("alaL", "lomo", (-0.26, 1.16, 0.02), sim=True)
    A, O, Z, P = 0xDDB868, 0xF0C850, 0x3A6AD8, 0xE8B878
    c = f.pieza("arena", k=0.11, relieve="suave", amp=0.012, e=1.4)
    c.elip((0, 0.92, 0.20), (0.36, 0.36, 0.42), A, "lomo")
    c.elip((0, 0.88, -0.28), (0.32, 0.30, 0.42), A, "lomo")
    patas4(c, A, tono(A, 0.9), y=0.66, x=0.27, zd=0.42, zt=-0.42, r=(0.18, 0.125, 0.16), dedos=4, muslo=1.3)
    c.tubo([(0, 0.92, -0.60), (0, 0.88, -0.86), (0, 0.92, -1.10), (0, 1.08, -1.28)], [0.075, 0.06, 0.055, 0.055], A, ["cola0", "cola1", "cola2"])
    p = f.pieza("piel", k=0.05)
    p.caps((0, 1.12, 0.40), (0, 1.40, 0.52), 0.15, 0.14, P, "head")
    p.caja((0, 1.58, 0.56), (0.50, 0.54, 0.46), P, "head", rd=0.20)
    p.elip((0, 1.54, 0.80), (0.04, 0.055, 0.05), tono(P, 0.94), "head", k=0.04)
    # Tocado a rayas
    def rayas(co, no, C):
        t = (np.sin(co[:, 1] * 34) > 0)[:, None]
        return np.where(t, rgb(O), rgb(Z)) * np.clip(C.mean(1, keepdims=True) / 0.55, 0.8, 1.05)
    t = f.pieza("tela", k=0.05, pinta=rayas, peso=3.2)
    t.elip((0, 1.72, 0.48), (0.37, 0.27, 0.33), Z, "head")
    t.caja((-0.35, 1.45, 0.44), (0.17, 0.62, 0.32), Z, "head", rot=(0, 0, -0.22), rd=0.07, sim=True)
    t.caja((-0.24, 1.14, 0.62), (0.17, 0.34, 0.08), Z, "head", rot=(0.12, 0, 0.05), rd=0.035, sim=True, k=0.04)
    t.tubo([(0, 1.62, 0.26), (0, 1.30, 0.16)], [0.24, 0.13], Z, "head")
    t.caja((0, 1.55, 0.72), (0.47, 0.44, 0.36), Z, "head", rd=0.16, resta=True, k=0.02)
    m = f.pieza("metal", k=0.02)
    m.tubo([(-0.31, 1.76, 0.62), (0, 1.80, 0.785), (0.31, 1.76, 0.62)], [0.035, 0.045, 0.035], O, "head")
    m.tubo([(0, 1.80, 0.79), (0, 1.94, 0.88), (0, 2.02, 0.82)], [0.045, 0.05, 0.03], O, "head")
    m.caps((0, 1.28, 0.74), (0, 1.02, 0.80), 0.055, 0.04, Z, "head")
    for i, r in enumerate((0.31, 0.37)):
        m.toro((0, 1.14 - i * 0.07, 0.40), r, 0.042, O if i else Z, "lomo", rot=(0.55, 0, 0))
    for n, z in (("D", 0.42), ("T", -0.42)):
        m.toro((-0.27, 0.24, z - 0.01), 0.125, 0.032, O, f"rod{n}L", sim=True)
    m.elip((0, 1.14, -1.32), (0.09, 0.12, 0.10), Z, "cola2")
    a = f.pieza("lana", k=0.02)
    ala_plumas(f, a, -0.26, 1.18, 0.06, 1.35, 1.15, O, 0x4AB0C8, n=8, filas=3)
    e = f.pieza("ojo", k=0.001, peso=2)
    e.elip((-0.125, 1.61, 0.775), (0.066, 0.055, 0.035), 0xFFFFFF, "head", sim=True)
    e.elip((-0.12, 1.61, 0.795), (0.040, 0.050, 0.028), 0x2A9AC0, "head", sim=True)
    e.elip((-0.12, 1.61, 0.808), (0.022, 0.032, 0.020), NEGRO, "head", sim=True)
    k = f.pieza("piel", k=0.005)
    k.tubo([(-0.21, 1.625, 0.765), (-0.12, 1.675, 0.798), (-0.05, 1.605, 0.798)], [0.014, 0.016, 0.012], 0x1A2A4A, "head", sim=True)
    k.caps((-0.20, 1.62, 0.765), (-0.27, 1.60, 0.71), 0.014, 0.008, 0x1A2A4A, "head", sim=True)
    f.parpados(0.125, 1.61, 0.775, (0.076, 0.066, 0.058), tono(P, 0.90))
    k.tubo([(-0.065, 1.425, 0.782), (0, 1.415, 0.795), (0.065, 1.425, 0.782)], [0.012, 0.018, 0.012], 0xA84A3A, "head")
    return f


# ---------- Cañón prismático y eclipse ----------
@figura
def espiritu_prisma():
    f = Fig("espiritu_prisma", 4800)
    f.hueso("head", "rig", (0, 0.92, 0))
    f.hueso("cola0", "rig", (0, 0.60, 0))
    for i in range(4):
        f.hueso(f"sat{i}", "rig", (0, 0.90, 0))
    g = f.pieza("gel", k=0.09)
    g.elip((0, 0.96, 0), (0.37, 0.38, 0.34), 0xFF9AD5, "head", col2=0xFFE0F4, eje=(-0.3, 0.35))
    g.tubo([(0, 0.76, 0), (0.05, 0.50, -0.05), (-0.03, 0.26, -0.02), (0.05, 0.08, 0.02)], [0.30, 0.20, 0.10, 0.02], [0xE890F0, 0xB89AFF, 0x9AD0FF], ["rig", "cola0", "cola0"])
    g.tubo([(-0.30, 0.86, 0.06), (-0.46, 0.78, 0.14), (-0.50, 0.90, 0.22)], [0.09, 0.07, 0.03], 0xFFB0E0, "head", sim=True)
    for x, h in ((0, 0.30), (-0.17, 0.20), (0.17, 0.20)):
        g.caps((x, 1.24, -0.02), (x * 1.5, 1.24 + h, -0.05), 0.085, 0.012, 0xFFE0F4, "head", k=0.07)
    n = f.pieza("cristal", k=0.001)
    n.gema((0, 0.86, -0.02), (0.12, 0.17), 0xFFF0A0, "head")
    AR = [0xFF9AB8, 0xFFE08A, 0x9AF0C0, 0x9AC8FF]
    for i in range(4):
        a = i * math.pi / 2
        n.gema((math.sin(a) * 0.72, 0.90 + 0.12 * (-1) ** i, math.cos(a) * 0.72), (0.075, 0.15), AR[i], f"sat{i}", rot=(0.2, 0, 0.2))
    f.ojos(0.13, 0.99, 0.31, 0.060)
    b = f.pieza("piel", k=0.004)
    b.tubo([(-0.045, 0.88, 0.342), (0, 0.862, 0.350), (0.045, 0.88, 0.342)], [0.010, 0.014, 0.010], 0x8A2A6A, "head")
    return f


@figura
def gargola():
    f = Fig("gargola", 8200)
    cuadrupedo(f, y=0.62, x=0.27, zd=0.40, zt=-0.40, cab=(0, 1.22, 0.56), cola=(0, 0.84, -0.58), ncola=4, pasocola=(0, -0.06, -0.22))
    f.hueso("alaL", "lomo", (-0.24, 1.14, 0.0), sim=True)
    f.hueso("orejaL", "head", (-0.24, 1.42, 0.56), sim=True)
    G, O = 0x74748A, 0x54546A
    c = f.pieza("piedra", k=0.07, relieve="piedra", amp=0.014, e=1.7)
    c.caja((0, 0.94, 0.16), (0.72, 0.62, 0.62), G, "lomo", rd=0.24)
    c.caja((0, 0.86, -0.28), (0.56, 0.48, 0.54), G, "lomo", rd=0.20)
    c.elip((0, 0.90, 0.40), (0.26, 0.24, 0.16), 0x9090A6, "lomo", k=0.04)
    c.caps((0, 1.06, 0.36), (0, 1.24, 0.54), 0.21, 0.19, G, "head")
    c.caja((0, 1.30, 0.66), (0.54, 0.44, 0.44), G, "head", rd=0.16)
    c.caja((0, 1.20, 0.88), (0.34, 0.22, 0.20), 0x9090A6, "head", rd=0.08)
    c.tubo([(-0.26, 1.44, 0.82), (-0.06, 1.38, 0.90)], [0.05, 0.045], O, "head", sim=True, k=0.03)
    c.placa((-0.33, 1.42, 0.58), curva([(0.10, -0.07), (0.05, 0.08), (-0.18, 0.15), (-0.05, -0.08)], 5), 0.06, G, "orejaL", rot=(0, 0.4, 0.1), sim=True, k=0.03)
    patas4(c, G, O, y=0.64, x=0.28, zd=0.40, zt=-0.40, r=(0.17, 0.12, 0.14), garra=f.pieza("cuerno", k=0.001))
    c.tubo([(0, 0.84, -0.54), (0, 0.76, -0.78), (0, 0.72, -1.00), (0, 0.80, -1.20), (0, 0.98, -1.30)], [0.10, 0.075, 0.06, 0.05, 0.035], G, ["cola0", "cola1", "cola2", "cola3"])
    c.gema((0, 1.08, -1.34), (0.09, 0.16), O, "cola3", rot=(-0.4, 0, 0), k=0.02)
    h = f.pieza("cuerno", k=0.02)
    h.tubo([(-0.17, 1.48, 0.60), (-0.31, 1.68, 0.52), (-0.24, 1.88, 0.52)], [0.075, 0.055, 0.010], 0xC8C0D8, "head", sim=True)
    d = f.pieza("hueso", k=0.001)
    d.caps((-0.09, 1.13, 0.965), (-0.095, 1.24, 0.985), 0.026, 0.005, 0xFFFDF0, "head", sim=True)
    ala_membrana(f, -0.24, 1.14, -0.04, 1.25, 0.66, 0x5A5080, O, dedos=3, tipo="piel", grueso=0.04)
    e = f.pieza("luz", k=0.002)
    e.elip((-0.135, 1.355, 0.875), (0.056, 0.042, 0.025), 0xC8B0FF, "head", rot=(0, 0, -0.2), sim=True)
    f.parpados(0.135, 1.355, 0.878, (0.080, 0.070, 0.050), O, "piedra")
    e.placa((0, 1.45, 0.865), curva([(0.0, 0.055), (-0.05, 0.0), (0.0, -0.055), (-0.02, 0.0)], 6), 0.025, 0xE8E0FF, "head", rot=(-0.3, 0, 0))
    return f


@figura
def rey_eclipse():
    f = Fig("rey_eclipse", 14500)
    O = 0xFFD36B
    caballero(f, 0x352C58, 0x1F1A30, 0xFFE08A, O, ojos_col=0xFFE08A)
    c = f.pieza("metal", k=0.012)
    c.toro((0, 2.36, 0.0), 0.29, 0.045, O, "head")
    for i in range(8):
        a = i / 8 * 2 * math.pi
        L = 0.36 if i % 2 == 0 else 0.22
        c.caps((math.sin(a) * 0.29, 2.38, math.cos(a) * 0.29), (math.sin(a) * 0.36, 2.38 + L, math.cos(a) * 0.36), 0.05, 0.010, O, "head", k=0.03)
    # Disco del eclipse a la espalda
    f.hueso("halo", "pecho", (0, 1.98, -0.46))
    n = f.pieza("piedra", k=0.01)
    n.cil((0, 1.98, -0.46), 0.56, 0.05, 0x120E20, "halo", rot=(math.pi / 2, 0, 0))
    h = f.pieza("luz", k=0.02)
    h.toro((0, 1.98, -0.46), 0.58, 0.040, 0xFFE08A, "halo", rot=(math.pi / 2, 0, 0))
    for i in range(16):
        a = i / 16 * 2 * math.pi
        L = 0.30 if i % 2 == 0 else 0.16
        h.caps((math.sin(a) * 0.62, 1.98 + math.cos(a) * 0.62, -0.46), (math.sin(a) * (0.62 + L), 1.98 + math.cos(a) * (0.62 + L), -0.46), 0.045, 0.005, 0xFFC860, "halo")
    p = f.pieza("metal", k=0.02)
    for i in range(3):
        p.caps((-0.52 - i * 0.09, 1.80 - i * 0.03, 0), (-0.60 - i * 0.16, 2.06 - i * 0.09, 0), 0.06, 0.008, O, "lArm", sim=True)
    g = f.pieza("cristal", k=0.001)
    g.gema((0, 1.46, 0.36), (0.075, 0.10), 0xB98CFF, "pecho")
    g.gema((0, 2.40, 0.325), (0.05, 0.075), 0xB98CFF, "head")
    w = f.pieza("lana", k=0.05, relieve="pelaje", amp=0.025, e=1.2)
    w.tubo([(-0.40, 1.80, -0.10), (0, 1.80, -0.26), (0.40, 1.80, -0.10)], [0.12, 0.14, 0.12], 0xE8E0F4, "pecho")
    t = f.pieza("tela", k=0.03, relieve="pliegues", amp=0.012)
    t.caja((0, 0.70, 0.27), (0.32, 0.70, 0.045), 0x8A55C8, "rig", rd=0.02, afina=-0.2)
    f.extra["capa"] = [0.70, 1.30, 1.78, -0.36]
    return f


# ---------- Mascotas y monturas ----------
def silla(f, y, z=-0.05, col=0x7A2630, rx=0.30):
    s = f.pieza("cuero", k=0.03)
    s.elip((0, y, z), (rx, 0.07, 0.30), col, "lomo")
    s.elip((0, y + 0.07, z - 0.25), (rx * 0.8, 0.11, 0.06), col, "lomo", k=0.05)
    s.elip((0, y + 0.06, z + 0.25), (rx * 0.42, 0.09, 0.06), col, "lomo", k=0.05)
    m = f.pieza("metal", k=0.01)
    for sx in (-1, 1):
        m.elip((sx * rx * 0.86, y - 0.02, z), (0.04, 0.05, 0.05), 0xE0B040, "lomo")


def _perro(f, C, B, O, mont=False, alas=None):
    cuadrupedo(f, y=0.56, x=0.22, zd=0.36, zt=-0.38, cab=(0, 1.08, 0.52), cola=(0, 0.98, -0.52), ncola=3, pasocola=(0, 0.10, -0.12))
    f.hueso("orejaL", "head", (-0.20, 1.44, 0.56), sim=True)
    c = f.pieza("pelo", k=0.11, relieve="pelaje", amp=0.018)
    c.caja((0, 0.80, 0.0), (0.62, 0.54, 0.96), C, "lomo", rd=0.24)
    c.elip((0, 0.78, 0.34), (0.27, 0.27, 0.22), B, "lomo", k=0.05)
    c.caps((0, 0.96, 0.36), (0, 1.12, 0.52), 0.22, 0.21, C, "head")
    c.caja((0, 1.24, 0.62), (0.60, 0.50, 0.48), C, "head", rd=0.21)
    c.elip((0, 1.12, 0.86), (0.17, 0.125, 0.17), B, "head", k=0.05)
    c.elip((0, 1.36, 0.82), (0.055, 0.14, 0.05), B, "head", k=0.03)
    patas4(c, C, B, y=0.58, x=0.22, zd=0.36, zt=-0.38, r=(0.15, 0.10, 0.125))
    c.tubo([(0, 0.96, -0.50), (0, 1.08, -0.66), (0, 1.24, -0.72), (0, 1.36, -0.62)], [0.10, 0.12, 0.12, 0.05], [C, C, B], ["cola0", "cola1", "cola2"])
    o = f.pieza("pelo", k=0.03, relieve="pelaje", amp=0.008, e=1.4)
    if mont:
        o.placa((-0.20, 1.55, 0.58), [(-0.10, -0.12), (-0.04, 0.17), (0.09, -0.12)], 0.08, O, "orejaL", rot=(-0.1, 0.2, 0.15), sim=True)
        c.tubo([(0, 1.44, 0.44), (0, 1.26, 0.22), (0, 1.12, 0.02)], [0.14, 0.17, 0.10], O, ["head", "lomo"], k=0.08)
    else:
        o.placa((-0.31, 1.30, 0.60), curva([(0.10, 0.13), (-0.05, 0.15), (-0.13, -0.05), (-0.05, -0.20), (0.05, -0.08)], 6), 0.07, O, "orejaL", rot=(0, 0.55, 0.08), sim=True)
    n = f.pieza("ojo", k=0.01)
    n.elip((0, 1.18, 1.005), (0.06, 0.045, 0.035), NEGRO, "head")
    l = f.pieza("piel", k=0.01)
    l.tubo([(-0.075, 1.075, 0.985), (0, 1.095, 1.015), (0.075, 1.075, 0.985)], [0.010, 0.010, 0.010], 0x3A2418, "head")
    l.elip((0.03, 1.035, 0.985), (0.045, 0.055, 0.022), 0xF07A8A, "boca")
    f.ojos(0.145, 1.29, 0.845, 0.055)
    r = f.pieza("cuero", k=0.01)
    r.toro((0, 1.02, 0.44), 0.225, 0.035, 0xD84A3A, "head", rot=(0.75, 0, 0))
    m = f.pieza("metal", k=0.005)
    m.elip((0, 0.85, 0.62), (0.055, 0.06, 0.025), 0xE0B040, "head")
    if mont:
        silla(f, 1.10)
    if alas:
        f.hueso("alaL", "lomo", (-0.26, 1.02, 0.06), sim=True)
        a = f.pieza("lana", k=0.02)
        ala_plumas(f, a, -0.26, 1.02, 0.08, 1.45, 1.15, alas[0], alas[1], n=8, filas=3)
    f.extra["silla"] = 1.18
    return f


@figura
def perro_pet():
    return _perro(Fig("perro_pet", 5200), 0xD9A066, 0xFFF0D8, 0x9A6236)


@figura
def perro_mount():
    return _perro(Fig("perro_mount", 6800), 0x8A8F9A, 0xE8ECF2, 0x5C616C, mont=True)


@figura
def perro_glider():
    return _perro(Fig("perro_glider", 8200), 0xB9C4D2, 0xFFFFFF, 0x8A9AB4, mont=True, alas=(0xE8F0FF, 0xBFD4F4))


def _dragon(n, tris, C, V, O, M, mont):
    f = dragon(Fig(n, tris), C, V, O, M)
    if mont:
        silla(f, 1.22, z=-0.10, rx=0.26)
    f.extra["silla"] = 1.28
    return f


@figura
def dragon_pet():
    return _dragon("dragon_pet", 6000, 0x5AB06A, 0xF0F0B0, 0x2F7A44, 0xB6E08A, False)


@figura
def dragon_mount():
    return _dragon("dragon_mount", 7800, 0x3F8A4A, 0xE4E09A, 0x245A2E, 0xA0D078, True)


@figura
def dragon_glider():
    return _dragon("dragon_glider", 8600, 0x4A9AD0, 0xE8F6E0, 0x2A6AA0, 0xB6E08A, True)


def _buho(f, C, B, O, mont=False, abierto=False):
    """Búho redondo de dos patas. Montura: silla sobre el lomo."""
    f.hueso("lomo", "rig", (0, 0.62, 0))
    f.hueso("head", "lomo", (0, 1.02, 0.30))
    f.hueso("boca", "head", (0, 1.18, 0.62))
    f.hueso("pataDL", "rig", (-0.20, 0.36, 0.04), sim=True)
    f.hueso("rodDL", "pataDL", (-0.20, 0.20, 0.04), sim=True)
    f.hueso("cola0", "lomo", (0, 0.66, -0.50))
    f.hueso("alaL", "lomo", (-0.38, 0.98, 0.04), sim=True)
    f.hueso("orejaL", "head", (-0.24, 1.62, 0.34), sim=True)
    c = f.pieza("pelo", k=0.12, relieve="hojas", amp=0.022, e=1.35)
    c.elip((0, 0.74, -0.06), (0.44, 0.44, 0.54), C, "lomo")
    c.elip((0, 0.70, 0.22), (0.34, 0.36, 0.30), B, "lomo", k=0.05)
    c.caja((0, 1.28, 0.34), (0.80, 0.62, 0.62), C, "head", rd=0.28)
    c.placa((-0.27, 1.62, 0.40), curva([(0.12, -0.10), (0.02, 0.07), (-0.16, 0.20), (-0.09, -0.08)], 5), 0.09, O, "orejaL", rot=(-0.2, 0.2, 0.05), sim=True, k=0.05)
    c.caps((-0.20, 0.42, 0.04), (-0.20, 0.24, 0.05), 0.15, 0.09, C, "pataDL", sim=True)
    d = f.pieza("pelo", k=0.03, relieve="pelaje", amp=0.010, e=1.8)
    d.elip((-0.165, 1.30, 0.60), (0.20, 0.22, 0.085), B, "head", sim=True)
    q = f.pieza("cuerno", k=0.02)
    q.tubo([(0, 1.27, 0.68), (0, 1.22, 0.78), (0, 1.13, 0.78)], [0.065, 0.05, 0.010], 0xF2B13A, "boca")
    for i in range(3):
        q.tubo([(-0.20, 0.10, 0.06), (-0.20 + (i - 1) * 0.10, 0.06, 0.20), (-0.20 + (i - 1) * 0.12, 0.015, 0.28)], [0.05, 0.042, 0.010], 0xF2B13A, "rodDL", sim=True)
    q.caps((-0.20, 0.22, 0.05), (-0.20, 0.09, 0.06), 0.055, 0.05, 0xF2B13A, "rodDL", sim=True)
    t = f.pieza("tela", k=0.015)
    for i in range(5):
        a = (i - 2) * 0.30
        t.elip((math.sin(a) * 0.22, 0.60 - abs(a) * 0.05, -0.68), (0.085, 0.025, 0.24), O if i % 2 else C, "cola0", rot=(0.35, a, 0))
    a = f.pieza("lana", k=0.02)
    if abierto:
        ala_plumas(f, a, -0.36, 1.00, 0.06, 1.45, 1.2, C, B, n=8, filas=3)
    else:
        for i in range(5):
            u = i / 4
            a.elip((-0.45 - 0.02 * i, 0.86 - 0.10 * i, 0.12 - 0.13 * i), (0.045, 0.27 - 0.02 * i, 0.13), O if i % 2 else tono(C, 0.85), "alaL", rot=(0.55 + 0.1 * i, 0, -0.10), sim=True)
    f.ojos(0.165, 1.31, 0.635, 0.100, blanco=None, iris=0xF6C23A, alto=1.05)
    if mont:
        silla(f, 1.14, z=-0.24, rx=0.27)
    f.extra["silla"] = 1.20
    return f


@figura
def buho_pet():
    return _buho(Fig("buho_pet", 5400), 0xA08060, 0xF2E4C8, 0x6E5238)


@figura
def buho_mount():
    return _buho(Fig("buho_mount", 7000), 0xC9A46A, 0xFFF4DC, 0x8E6638, mont=True)


@figura
def buho_glider():
    return _buho(Fig("buho_glider", 8200), 0xD9B25F, 0xFFF4DC, 0x9A6A34, mont=True, abierto=True)
