"""Personajes no jugadores (NPC) de Ecos de Valdoria: una base común y adornos según su oficio.
El nombre de la figura es npc_<id>, con el id de NPCS en juego/src/data.js."""
import math

from criaturas import NEGRO, humanoide, mano
from esculpir import Fig, curva, tono

FIGS = {}
ORO = 0xE8B84A


def figura(fn):
    FIGS[fn.__name__] = fn
    return fn


def persona(n, piel, ropa, piernas, pelo, tunica=False, largo=False, barba=False, mujer=False, capa=False, D=ORO, iris=0x4A7A9A, falda2=None, casco=False, tris=7600):
    f = Fig(n, tris)
    hom = 0.37 if mujer else 0.43
    humanoide(f, hip=0.78, xh=0.15, hom=(hom, 1.58), cab=1.80, codo=0.36)
    ropa2 = falda2 or tono(ropa, 0.72)
    t = f.pieza("tela", k=0.06, relieve="pliegues", amp=0.016)
    ancho = 0.52 if mujer else 0.62
    t.caja((0, 1.30, 0), (ancho, 0.62, 0.42), ropa, "pecho", rd=0.17, afina=-0.10)
    if mujer:
        t.elip((0, 1.44, 0.10), (0.225, 0.125, 0.14), ropa, "pecho", k=0.05)
    elif barba:
        t.elip((0, 1.16, 0.10), (0.27, 0.22, 0.20), ropa, "pecho")
    t.elip((-hom, 1.58, 0), (0.135, 0.13, 0.14), ropa, "lArm", sim=True)
    t.caps((-hom, 1.56, 0), (-hom - 0.03, 1.25, 0), 0.115, 0.095, ropa, "lArm", sim=True)
    if tunica:
        f.hueso("falda", "rig", (0, 0.95, 0))
        t.cil((0, 0.50, 0), 0.46, 0.98, ropa2, "falda", r2=0.26, rd=0.05, col2=ropa, eje=(-0.42, 0.25))
        t.elip((0, 0.06, 0), (0.49, 0.06, 0.49), ropa2, "falda")
        t.cil((-hom - 0.03, 1.09, 0.02), 0.165, 0.32, ropa2, "lAnte", r2=0.095, rd=0.02, sim=True)
        z = f.pieza("cuero", k=0.03)
        z.elip((-0.14, 0.055, 0.40), (0.10, 0.065, 0.16), piernas, "falda", sim=True)
    else:
        t.caps((-hom - 0.03, 1.24, 0), (-hom - 0.03, 1.02, 0.02), 0.092, 0.075, ropa, "lAnte", sim=True)
        t.cil((0, 0.92, 0), 0.33, 0.24, ropa, "rig", r2=0.27, rd=0.04)
        t.caps((-0.15, 0.78, 0), (-0.15, 0.42, 0), 0.135, 0.11, piernas, "lLeg", sim=True)
        t.caps((-0.15, 0.40, 0), (-0.15, 0.24, 0), 0.105, 0.10, piernas, "lPie", sim=True)
        z = f.pieza("cuero", k=0.03)
        z.cil((-0.15, 0.24, 0), 0.115, 0.26, 0x5A3A24, "lPie", r2=0.135, rd=0.03, sim=True)
        z.elip((-0.15, 0.085, 0.07), (0.13, 0.085, 0.20), 0x5A3A24, "lPie", sim=True)
        z.toro((-0.15, 0.37, 0), 0.125, 0.028, 0x7A5234, "lPie", sim=True)
    c = f.pieza("cuero", k=0.015)
    c.toro((0, 1.03, 0), 0.265 if not barba or mujer else 0.30, 0.045, 0x5A3A24, "pecho")
    p = f.pieza("piel", k=0.05)
    p.caja((0, 2.06, 0.02), (0.58, 0.58, 0.54), piel, "head", rd=0.25)
    p.elip((0, 1.91, 0.08), (0.21, 0.13, 0.20), piel, "head")
    p.caps((0, 1.58, 0), (0, 1.84, 0), 0.10, 0.10, piel, "head")
    p.elip((0, 2.00, 0.295), (0.034, 0.030, 0.038) if mujer else (0.046, 0.040, 0.050), tono(piel, 0.93), "head", k=0.03)
    p.elip((-0.295, 2.04, 0.02), (0.04, 0.07, 0.055), piel, "head", sim=True, k=0.02)
    p.caps((-hom - 0.03, 1.10, 0), (-hom - 0.03, 0.92, 0.03), 0.062, 0.058, piel, "lAnte", sim=True)
    mano(p, -hom - 0.03, 0.85, piel, 0.092)
    f.extra["mano"] = [0, -0.38, 0.03]
    # Cara
    e = f.pieza("ojo", k=0.001, peso=2.4)
    e.elip((-0.125, 2.055, 0.272), (0.058, 0.080 if mujer else 0.072, 0.035), 0xFFFFFF, "head", sim=True)
    e.elip((-0.120, 2.05, 0.289), (0.044, 0.064 if mujer else 0.056, 0.028), iris, "head", sim=True)
    e.elip((-0.118, 2.05, 0.304), (0.025, 0.040, 0.020), NEGRO, "head", sim=True)
    for s in (-1, 1):
        e.elip((s * 0.118 + 0.016, 2.083, 0.317), 0.014, 0xFFFFFF, "head")
    b = f.pieza("piel", k=0.006)
    if not barba:
        b.tubo([(-0.055, 1.935, 0.280), (0, 1.918, 0.289), (0.055, 1.935, 0.280)], [0.010, 0.014, 0.010], 0xB0545E if mujer else 0x8A4A3A, "head")
    b.elip((-0.190, 1.970, 0.246), (0.042, 0.024, 0.02), 0xF0A090, "head", sim=True)
    h = f.pieza("pelo", k=0.05, relieve="pelaje", amp=0.012, e=0.95)
    g = 0.018 if mujer else 0.028
    h.tubo([(-0.190, 2.150, 0.268), (-0.075, 2.165, 0.300)], [g * 0.8, g], tono(pelo, 0.75), "head", sim=True, k=0.005)
    if not casco:
        h.caja((0, 2.17, -0.07), (0.67, 0.52, 0.55), pelo, "head", rd=0.24)
        h.caja((0, 1.97, 0.27), (0.48, 0.50, 0.36), pelo, "head", rd=0.16, resta=True, k=0.05)
        for x in (-0.16, 0, 0.16):
            h.caps((x * 0.8, 2.40, 0.12), (x * 1.35 + 0.03, 2.235, 0.285), 0.10, 0.045, pelo, "head")
        h.caps((-0.29, 2.18, 0.10), (-0.30, 2.03, 0.13), 0.065, 0.03, pelo, "head", sim=True)
    if largo:
        f.hueso("pelo0", "head", (0, 1.90, -0.24))
        f.hueso("pelo1", "pelo0", (0, 1.50, -0.31))
        h.tubo([(0, 2.08, -0.20), (0, 1.72, -0.30), (0, 1.34, -0.33), (0, 1.08, -0.33)], [0.26, 0.23, 0.17, 0.05], pelo, ["pelo0", "pelo0", "pelo1"])
        h.tubo([(-0.29, 2.14, 0.10), (-0.32, 1.84, 0.13), (-0.27, 1.58, 0.19)], [0.075, 0.065, 0.03], pelo, ["head", "head"], sim=True)
    if barba:
        w = f.pieza("pelo", k=0.05, relieve="pelaje", amp=0.014)
        w.tubo([(-0.27, 2.02, 0.10), (-0.21, 1.87, 0.22), (0, 1.80, 0.27)], [0.05, 0.085, 0.11], pelo, "head", sim=True)
        w.tubo([(0, 1.84, 0.25), (0, 1.64, 0.29), (0, 1.46, 0.27)], [0.14, 0.11, 0.03], pelo, "head")
        w.tubo([(0, 1.945, 0.325), (-0.10, 1.935, 0.310), (-0.19, 1.965, 0.255)], [0.034, 0.036, 0.012], tono(pelo, 1.12), "head", sim=True)
    if capa:
        f.extra["capa"] = [0.62, 1.10, 1.66, -0.27]
    o = f.pieza("metal", k=0.01)
    o.caja((0, 1.03, 0.285 if not barba else 0.325), (0.12, 0.10, 0.04), D, "pecho", rd=0.02)
    return f, o, h


# ---------- Adornos ----------
def bolso(f, x=0.30, y=0.92, col=0x8A5A34):
    b = f.pieza("cuero", k=0.02)
    b.caja((x, y, 0.16), (0.20, 0.20, 0.13), col, "rig", rd=0.05)
    b.caja((x, y + 0.05, 0.20), (0.215, 0.11, 0.10), tono(col, 0.75), "rig", rd=0.03, k=0.005)
    b.elip((x, y, 0.255), 0.022, ORO, "rig", k=0.001)


def mochila(f, col=0x8A5A34, manta=0xD84A3A):
    b = f.pieza("cuero", k=0.02)
    b.caja((0, 1.32, -0.36), (0.46, 0.54, 0.28), col, "pecho", rd=0.09)
    b.caja((0, 1.50, -0.38), (0.49, 0.22, 0.32), tono(col, 0.78), "pecho", rd=0.07, k=0.006)
    b.caja((-0.27, 1.20, -0.36), (0.10, 0.22, 0.17), tono(col, 0.85), "pecho", rd=0.04, sim=True)
    b.tubo([(-0.19, 1.60, -0.22), (-0.20, 1.64, 0.05), (-0.20, 1.40, 0.235), (-0.20, 1.12, 0.21)], [0.032] * 4, tono(col, 0.7), "pecho", sim=True)
    m = f.pieza("tela", k=0.01)
    m.cil((0, 1.68, -0.36), 0.11, 0.62, manta, "pecho", rot=(0, 0, math.pi / 2), rd=0.05)
    m.toro((-0.18, 1.68, -0.36), 0.108, 0.02, 0x5A3A24, "pecho", rot=(0, 0, math.pi / 2), sim=True)


def delantal(f, col, cx=0.0):
    a = f.pieza("cuero", k=0.02, relieve="suave", amp=0.006)
    a.caja((0, 1.30, 0.205 + cx), (0.38, 0.44, 0.06), col, "pecho", rd=0.028, rot=(-0.04, 0, 0))
    a.caja((0, 0.86, 0.27 + cx), (0.48, 0.42, 0.06), col, "rig", rd=0.028, rot=(-0.12, 0, 0))
    a.caja((0, 0.86, 0.305 + cx), (0.24, 0.15, 0.04), tono(col, 0.78), "rig", rd=0.018, rot=(-0.12, 0, 0), k=0.005)
    a.caps((-0.17, 1.50, 0.19 + cx), (-0.13, 1.66, 0.02), 0.026, 0.026, tono(col, 0.75), "pecho", sim=True, k=0.005)


def gafas(f, y=2.27, z=0.285, cristal=0x7FC8E8):
    g = f.pieza("metal", k=0.008)
    g.toro((-0.125, y, z), 0.085, 0.026, 0xC08A3A, "head", rot=(math.pi / 2 - 0.25, 0, 0), sim=True)
    g.caps((-0.04, y, z + 0.01), (0.04, y, z + 0.01), 0.02, 0.02, 0xC08A3A, "head")
    v = f.pieza("cristal", k=0.002)
    v.elip((-0.125, y, z), (0.075, 0.075, 0.028), cristal, "head", rot=(-0.25, 0, 0), sim=True)
    c = f.pieza("cuero", k=0.01)
    c.toro((0, y, -0.03), 0.325, 0.030, 0x4A3020, "head")


def ala_sombrero(f, col, cinta, r=0.52, copa=(0.30, 0.24), alto=0.28, tipo="tela", y=2.36):
    s = f.pieza(tipo, k=0.04, relieve="suave", amp=0.008)
    s.elip((0, y, -0.02), (r, 0.035, r), col, "head", rot=(-0.08, 0, 0))
    s.cil((0, y + alto / 2, -0.04), copa[0], alto, col, "head", r2=copa[1], rd=0.06, rot=(-0.08, 0, 0))
    c = f.pieza("tela", k=0.01)
    c.toro((0, y + 0.055, -0.03), copa[0] + 0.005, 0.034, cinta, "head", rot=(-0.08, 0, 0))


def turbante(f, col, D, gema, pluma=None):
    t = f.pieza("tela", k=0.025, relieve="suave", amp=0.006)
    for i, (y, R, r, a) in enumerate(((2.26, 0.27, 0.10, 0.16), (2.35, 0.24, 0.105, -0.18), (2.44, 0.18, 0.10, 0.12))):
        t.toro((0, y, -0.03), R, r, col if i % 2 == 0 else tono(col, 0.9), "head", rot=(-0.12, 0, a))
    t.elip((0, 2.46, -0.03), (0.17, 0.12, 0.17), col, "head")
    m = f.pieza("metal", k=0.01)
    m.elip((0, 2.33, 0.315), (0.065, 0.075, 0.035), D, "head", rot=(-0.2, 0, 0))
    g = f.pieza("cristal", k=0.002)
    g.elip((0, 2.33, 0.345), (0.040, 0.050, 0.028), gema, "head", rot=(-0.2, 0, 0))
    if pluma:
        f.hueso("pluma", "head", (0, 2.40, 0.30))
        p = f.pieza("lana", k=0.03, relieve="hojas", amp=0.01, e=1.6)
        p.tubo([(0, 2.38, 0.31), (0.02, 2.60, 0.27), (0.05, 2.74, 0.14)], [0.025, 0.06, 0.02], pluma, "pluma")


def capucha(f, col, borde, piel=False):
    c = f.pieza("lana" if piel else "tela", k=0.05, relieve="lana" if piel else "suave", amp=0.018 if piel else 0.008, e=1.7)
    c.caja((0, 2.13, -0.08), (0.76, 0.76, 0.62), col, "head", rd=0.29)
    c.caja((0, 2.02, 0.26), (0.55, 0.62, 0.42), col, "head", rd=0.22, resta=True, k=0.04)
    c.elip((0, 1.66, 0.0), (0.34, 0.13, 0.28), col, "pecho")
    b = f.pieza("lana", k=0.03, relieve="lana", amp=0.014, e=2.2)
    pts = curva([(0.30, -0.24), (0.31, 0.12), (0.16, 0.33), (-0.16, 0.33), (-0.31, 0.12), (-0.30, -0.24)], 3)
    pts = pts[: len(pts) - 2]
    for a, q in zip(pts[:-1], pts[1:]):
        b.caps((a[0], 2.04 + a[1], 0.215), (q[0], 2.04 + q[1], 0.215), 0.05, 0.05, borde, "head")


def gorro_piel(f, col, piel_col):
    g = f.pieza("tela", k=0.04, relieve="suave", amp=0.006)
    g.elip((0, 2.38, -0.04), (0.31, 0.20, 0.30), col, "head")
    w = f.pieza("lana", k=0.05, relieve="lana", amp=0.018, e=1.9)
    w.toro((0, 2.30, -0.03), 0.30, 0.095, piel_col, "head", rot=(-0.10, 0, 0))
    w.tubo([(-0.31, 2.24, -0.02), (-0.33, 2.06, 0.00), (-0.31, 1.92, 0.04)], [0.085, 0.085, 0.05], piel_col, "head", sim=True)
    return w


def bufanda(f, col):
    f.hueso("bufanda", "pecho", (0.13, 1.62, 0.22))
    s = f.pieza("tela", k=0.03, relieve="suave", amp=0.008)
    s.toro((0, 1.68, 0.02), 0.205, 0.075, col, "pecho", rot=(0.10, 0, 0))
    s.tubo([(0.13, 1.63, 0.22), (0.16, 1.44, 0.29), (0.17, 1.26, 0.27)], [0.065, 0.07, 0.065], col, "bufanda")
    s.caps((0.12, 1.24, 0.27), (0.22, 1.24, 0.27), 0.045, 0.045, tono(col, 1.35), "bufanda", k=0.01)


def cuello_piel(f, col, r=0.09):
    w = f.pieza("lana", k=0.05, relieve="lana", amp=0.018, e=1.9)
    w.toro((0, 1.60, 0.0), 0.27, r, col, "pecho", rot=(0.12, 0, 0))
    return w


def medalla(f, gema, D=ORO, y=1.36):
    m = f.pieza("metal", k=0.008)
    m.tubo([(-0.15, 1.60, 0.17), (0, y + 0.03, 0.262), (0.15, 1.60, 0.17)], [0.013, 0.013, 0.013], D, "pecho")
    m.elip((0, y, 0.262), (0.07, 0.07, 0.03), D, "pecho")
    g = f.pieza("cristal", k=0.002)
    g.elip((0, y, 0.285), (0.042, 0.042, 0.024), gema, "pecho")


def hombreras(f, A, D, hom=0.43):
    m = f.pieza("metal", k=0.02)
    m.elip((-hom - 0.02, 1.62, 0), (0.20, 0.16, 0.21), A, "lArm", sim=True)
    m.elip((-hom - 0.05, 1.53, 0), (0.17, 0.11, 0.18), tono(A, 0.85), "lArm", sim=True)
    m.caja((0, 1.36, 0.02), (0.60, 0.46, 0.46), A, "pecho", rd=0.16, afina=-0.10)
    m.elip((0, 1.45, 0.17), (0.25, 0.18, 0.12), A, "pecho", k=0.05)
    m.cil((-hom - 0.03, 1.04, 0.01), 0.095, 0.20, A, "lAnte", r2=0.12, rd=0.03, sim=True)
    o = f.pieza("metal", k=0.01)
    o.toro((-hom - 0.03, 1.12, 0.01), 0.118, 0.022, D, "lAnte", sim=True)
    o.toro((0, 1.60, 0.0), 0.20, 0.035, D, "pecho")
    return m


def corona_flores(f, cols, hoja=0x5A9A4A):
    c = f.pieza("piel", k=0.008)
    for i in range(12):
        a = i / 12 * 2 * math.pi
        x, z = math.sin(a) * 0.335, math.cos(a) * 0.30 - 0.03
        y = 2.31 + 0.03 * math.cos(a)
        c.elip((x, y, z), (0.055, 0.045, 0.055), hoja if i % 2 else cols[i // 2 % len(cols)], "head")
        if not i % 2:
            c.elip((x * 1.12, y + 0.012, z * 1.12), 0.024, 0xFFE08A, "head", k=0.001)




# ---------- Aldea de los Bloques ----------
@figura
def npc_mercader():
    f, o, h = persona("npc_mercader", 0xD9A77E, 0x7A549A, 0x3A2E40, 0xBFB8AB, tunica=True, falda2=0x5A3C74, iris=0x7A5A2A)
    b = f.pieza("tela", k=0.04, relieve="suave", amp=0.008)
    b.elip((0.05, 2.40, -0.02), (0.40, 0.13, 0.36), 0xE0A83A, "head", rot=(0, 0, -0.14))
    b.toro((0, 2.32, -0.02), 0.29, 0.045, 0x8A5A2A, "head")
    b.elip((0.06, 2.54, -0.03), 0.04, 0xE0A83A, "head", k=0.02)
    mochila(f, 0x9A6A3C, 0x4A9A8A)
    bolso(f, 0.29, 0.86)
    w = f.pieza("pelo", k=0.03, relieve="pelaje", amp=0.010)
    w.tubo([(0, 1.955, 0.325), (-0.10, 1.945, 0.310), (-0.20, 1.995, 0.262)], [0.032, 0.036, 0.010], 0xBFB8AB, "head", sim=True)
    return f


@figura
def npc_sanadora():
    f, o, h = persona("npc_sanadora", 0xE8C4A2, 0xF2ECDA, 0xCFC6B2, 0xC9A46A, tunica=True, largo=True, mujer=True, falda2=0x8AC8A0, iris=0x3A9A6A)
    corona_flores(f, [0xFF9AB0, 0xFFFFFF, 0xFFC86A])
    medalla(f, 0x7FE0A0)
    return f


@figura
def npc_capitana():
    f, o, h = persona("npc_capitana", 0xC99A74, 0x34557D, 0x3B3127, 0x5A3018, largo=True, mujer=True, capa=True, iris=0x3A7AC0)
    m = hombreras(f, 0xB4BCC8, ORO, 0.37)
    m.toro((0, 2.26, -0.02), 0.325, 0.045, 0xB4BCC8, "head", rot=(-0.10, 0, 0))
    m.placa((0, 2.33, 0.285), [(-0.10, -0.06), (0, 0.13), (0.10, -0.06)], 0.04, ORO, "head", rot=(-0.15, 0, 0))
    f.hueso("pluma", "head", (-0.30, 2.30, -0.05))
    p = f.pieza("lana", k=0.03, relieve="hojas", amp=0.012, e=1.4)
    p.tubo([(-0.32, 2.28, 0.0), (-0.37, 2.48, -0.12), (-0.34, 2.54, -0.34)], [0.03, 0.075, 0.02], 0x4A8AD8, "pluma")
    return f


@figura
def npc_maestro():
    f, o, h = persona("npc_maestro", 0xD6A882, 0x8A2C38, 0x2A1F1A, 0xE6E0D6, tunica=True, barba=True, capa=True, falda2=0x5E1C26)
    f.hueso("gorro0", "head", (0, 2.52, -0.06))
    f.hueso("gorro1", "gorro0", (0, 2.74, -0.14))
    s = f.pieza("tela", k=0.05, relieve="suave", amp=0.010)
    s.elip((0, 2.33, -0.02), (0.56, 0.035, 0.54), 0x8A2C38, "head", rot=(-0.08, 0, 0))
    s.tubo([(0, 2.36, -0.03), (0, 2.58, -0.07), (0.02, 2.78, -0.15), (0.06, 2.88, -0.32)], [0.30, 0.20, 0.11, 0.03], 0x8A2C38, ["head", "gorro0", "gorro1"])
    m = f.pieza("metal", k=0.01)
    m.toro((0, 2.41, -0.03), 0.293, 0.032, ORO, "head", rot=(-0.08, 0, 0))
    m.elip((0.06, 2.88, -0.34), 0.05, ORO, "gorro1")
    medalla(f, 0xFFD36B, y=1.20)
    return f


@figura
def npc_subasta_aldea():
    f, o, h = persona("npc_subasta_aldea", 0xE6BF9A, 0xE0B04A, 0x5A3D22, 0xB0522A, tunica=True, largo=True, mujer=True, falda2=0x2E8A7A, iris=0x3A8A5A)
    ala_sombrero(f, 0x2E8A7A, ORO, r=0.44, copa=(0.28, 0.24), alto=0.22)
    bolso(f, 0.28, 0.88)
    c = f.pieza("tela", k=0.02)
    c.elip((-0.075, 1.60, 0.235), (0.085, 0.055, 0.035), 0xD84A5A, "pecho", rot=(0, 0, 0.25), sim=True)
    c.elip((0, 1.60, 0.25), 0.035, 0xD84A5A, "pecho")
    return f


# ---------- Ciudadela ----------
@figura
def npc_maestra():
    f, o, h = persona("npc_maestra", 0xE8C4A2, 0x34557D, 0x2A2C55, 0xE6E0D6, tunica=True, largo=True, mujer=True, capa=True, falda2=0x24345E, iris=0x6A5AC8)
    m = f.pieza("metal", k=0.012)
    m.toro((0, 2.28, -0.02), 0.325, 0.028, ORO, "head", rot=(-0.14, 0, 0))
    for i in range(5):
        a = (i - 2) * 0.32
        m.caps((math.sin(a) * 0.32, 2.31, math.cos(a) * 0.30), (math.sin(a) * 0.35, 2.43 + 0.09 * math.cos(a * 1.6), math.cos(a) * 0.32), 0.026, 0.008, ORO, "head")
    g = f.pieza("cristal", k=0.002)
    g.elip((0, 2.33, 0.315), (0.035, 0.045, 0.025), 0x9FB8FF, "head")
    medalla(f, 0x9FB8FF)
    return f


@figura
def npc_corvin():
    f, o, h = persona("npc_corvin", 0xD9A77E, 0x2F5A8A, 0x2A2C55, 0x3A2A1C, tunica=True, barba=True, falda2=0x1F3C60)
    ala_sombrero(f, 0x26324E, 0xD84A3A, r=0.42, copa=(0.265, 0.285), alto=0.36)
    bolso(f, 0.31, 0.86)
    medalla(f, 0x74AAFF, y=1.20)
    return f


@figura
def npc_herrero():
    f, o, h = persona("npc_herrero", 0xC99A74, 0x7A7068, 0x3A3734, 0x2A1C12, barba=True)
    delantal(f, 0x6B4326, 0.07)
    gafas(f, 2.30, 0.29)
    g = f.pieza("cuero", k=0.03)
    g.cil((-0.46, 1.02, 0.01), 0.10, 0.20, 0x5A3420, "lAnte", r2=0.13, rd=0.03, sim=True)
    a = f.pieza("cristal", k=0.01)
    for i, c in enumerate((0xFF8A8A, 0xFFC86A, 0x8AE08A, 0x7FB6FF, 0xC895FF)):
        a.gema(((i - 2) * 0.075, 1.38 - abs(i - 2) * 0.02, 0.315), (0.030, 0.055), c, "pecho")
    return f


@figura
def npc_sanador():
    f, o, h = persona("npc_sanador", 0xE8C4A2, 0xF2ECDA, 0xCFC6B2, 0x8A6A46, tunica=True, falda2=0xD8C27A)
    e = f.pieza("tela", k=0.01)
    for s in (-1, 1):
        e.caja((s * 0.13, 1.28, 0.215), (0.10, 0.62, 0.04), 0x4A8AC8, "pecho", rd=0.015, rot=(-0.02, 0, s * 0.05))
        e.caja((s * 0.115, 0.74, 0.335), (0.10, 0.50, 0.04), 0x4A8AC8, "falda", rd=0.015, rot=(-0.20, 0, 0))
    b = f.pieza("tela", k=0.03, relieve="suave", amp=0.006)
    b.cil((0, 2.42, -0.04), 0.285, 0.20, 0xF2ECDA, "head", r2=0.25, rd=0.06)
    b.toro((0, 2.35, -0.04), 0.285, 0.03, 0x4A8AC8, "head", k=0.005)
    medalla(f, 0x7FE0A0, y=1.40)
    return f


@figura
def npc_gremio():
    f, o, h = persona("npc_gremio", 0xC99A74, 0x8A2C38, 0x2A1F1A, 0x5A3A1C, capa=True)
    hombreras(f, 0xD0A050, 0x8A2C38)
    m = f.pieza("metal", k=0.012)
    m.toro((0, 2.31, -0.02), 0.32, 0.045, ORO, "head", rot=(-0.10, 0, 0))
    for i in range(7):
        a = i / 7 * 2 * math.pi
        m.caps((math.sin(a) * 0.32, 2.34, math.cos(a) * 0.32 - 0.02), (math.sin(a) * 0.35, 2.50, math.cos(a) * 0.35 - 0.03), 0.045, 0.018, ORO, "head")
        m.elip((math.sin(a) * 0.35, 2.52, math.cos(a) * 0.35 - 0.03), 0.026, 0xFFE6A0, "head")
    return f


@figura
def npc_establo():
    f, o, h = persona("npc_establo", 0xE6BF9A, 0x5A8A4A, 0x4A3A28, 0xB0522A, largo=True, mujer=True, iris=0x4A7A3A)
    ala_sombrero(f, 0xE8C878, 0xD84A3A, r=0.55, copa=(0.28, 0.22), alto=0.20, tipo="lana")
    delantal(f, 0x9A6A3C)
    p = f.pieza("piel", k=0.004)
    p.elip((0, 0.86, 0.335), (0.045, 0.038, 0.02), 0xF4E6C8, "rig", rot=(-0.12, 0, 0))
    for x, y in ((-0.05, 0.045), (-0.018, 0.065), (0.018, 0.065), (0.05, 0.045)):
        p.elip((x, 0.86 + y, 0.33), 0.016, 0xF4E6C8, "rig")
    return f


@figura
def npc_subasta_ciudadela():
    f, o, h = persona("npc_subasta_ciudadela", 0xD9A77E, 0xE0B04A, 0x3A2E40, 0x2A1C12, tunica=True, barba=True, falda2=0x8A3A6A)
    ala_sombrero(f, 0x8A3A6A, ORO, r=0.40, copa=(0.26, 0.30), alto=0.32)
    f.hueso("pluma", "head", (0.28, 2.42, 0.0))
    p = f.pieza("lana", k=0.03, relieve="hojas", amp=0.010, e=1.5)
    p.tubo([(0.28, 2.42, 0.02), (0.40, 2.62, -0.06), (0.42, 2.70, -0.26)], [0.03, 0.065, 0.02], 0xFFF4DC, "pluma")
    bolso(f, 0.31, 0.86)
    return f


# ---------- Villa Nevada ----------
@figura
def npc_nilo():
    f, o, h = persona("npc_nilo", 0xE8C4A2, 0x3A6AD8, 0x2A2C55, 0xE6E0D6, barba=True, capa=True)
    gorro_piel(f, 0x3A6AD8, 0xF4F0E6)
    cuello_piel(f, 0xF4F0E6)
    bolso(f, 0.31, 0.90)
    return f


@figura
def npc_sanadora_nevada():
    f, o, h = persona("npc_sanadora_nevada", 0xF0D8C0, 0xE4EEFA, 0xCFD8E6, 0xF6F6FF, tunica=True, largo=True, mujer=True, falda2=0x8AB8E0, casco=True, iris=0x4AA0D8)
    h.caps((-0.12, 2.32, 0.16), (-0.22, 2.17, 0.25), 0.09, 0.04, 0xF6F6FF, "head", sim=True)
    capucha(f, 0x9FC4E8, 0xFFFFFF)
    medalla(f, 0x9FE8FF, 0xC8D4E4)
    return f


@figura
def npc_guia_nevada():
    f, o, h = persona("npc_guia_nevada", 0xC99A74, 0x9A6238, 0x3B3127, 0x2A1C12)
    gorro_piel(f, 0x6B4326, 0xD8C0A0)
    bufanda(f, 0xD84A3A)
    mochila(f, 0x6B5A34, 0x3A8A6A)
    c = f.pieza("lana", k=0.04, relieve="lana", amp=0.014, e=2.0)
    c.toro((-0.46, 1.02, 0.01), 0.085, 0.045, 0xD8C0A0, "lAnte", sim=True)
    c.toro((0, 0.82, 0), 0.31, 0.05, 0xD8C0A0, "rig")
    return f


@figura
def npc_subasta_nevada():
    f, o, h = persona("npc_subasta_nevada", 0xF0D8C0, 0xE0B04A, 0x3A2E40, 0xBFB8AB, tunica=True, largo=True, mujer=True, falda2=0xB0403A, iris=0x5A7A9A)
    m = f.pieza("tela", k=0.02)
    m.placa((0, 2.34, 0.10), curva([(-0.36, -0.10), (-0.34, 0.12), (0, 0.36), (0.34, 0.12), (0.36, -0.10)], 5), 0.07, 0xB0403A, "head", rot=(-0.14, 0, 0))
    g = f.pieza("cristal", k=0.002)
    for i in range(5):
        a = (i - 2) * 0.42
        g.elip((math.sin(a) * 0.27, 2.36 + 0.17 * math.cos(a), 0.155), 0.034, 0xFFF0C0 if i % 2 else 0x7FD0FF, "head")
    cuello_piel(f, 0xF4F0E6)
    return f


# ---------- Oasis del Sol ----------
@figura
def npc_safira():
    f, o, h = persona("npc_safira", 0xB07850, 0xD84A3A, 0xF2C13A, 0x2A1A14, tunica=True, largo=True, mujer=True, falda2=0xF2C13A, iris=0x3A8A6A)
    m = f.pieza("metal", k=0.008)
    m.toro((0, 2.26, -0.01), 0.325, 0.022, ORO, "head", rot=(-0.12, 0, 0))
    for x in (-0.20, -0.10, 0, 0.10, 0.20):
        m.elip((x, 2.255 - abs(x) * 0.12, 0.33 - abs(x) * 0.28), 0.026, ORO, "head")
    m.elip((-0.33, 1.94, 0.05), (0.02, 0.055, 0.045), ORO, "head", sim=True)
    v = f.pieza("tela", k=0.03, relieve="suave", amp=0.006)
    v.elip((0, 2.36, -0.14), (0.35, 0.20, 0.28), 0xF2C13A, "head")
    v.tubo([(0, 2.24, -0.34), (0, 1.88, -0.44), (0, 1.52, -0.50)], [0.24, 0.23, 0.15], 0xF2C13A, ["head", "pelo0"])
    medalla(f, 0x5AD0FF)
    return f


@figura
def npc_sanador_oasis():
    f, o, h = persona("npc_sanador_oasis", 0xB07850, 0xF4F0E6, 0xE0D8C6, 0x2A1A14, tunica=True, barba=True, falda2=0xD8CDB0, casco=True)
    turbante(f, 0xF4F0E6, ORO, 0x7FE0A0)
    medalla(f, 0x7FE0A0, y=1.22)
    return f


@figura
def npc_herrera():
    f, o, h = persona("npc_herrera", 0xC99A74, 0x3A8A6A, 0x2A3A34, 0x7DE8C0, largo=True, mujer=True, iris=0x3AB08A)
    delantal(f, 0x5A3A26)
    gafas(f, 2.29, 0.30, 0x8AFFD0)
    g = f.pieza("cuero", k=0.03)
    g.cil((-0.40, 1.02, 0.01), 0.10, 0.20, 0x5A3420, "lAnte", r2=0.13, rd=0.03, sim=True)
    a = f.pieza("luz", k=0.01)
    a.gema((0, 1.38, 0.255), (0.045, 0.085), 0x7DFFC0, "pecho")
    return f


@figura
def npc_subasta_oasis():
    f, o, h = persona("npc_subasta_oasis", 0xB07850, 0xE0B04A, 0x5A3D22, 0x2A1A14, tunica=True, barba=True, falda2=0x2E7A8A, casco=True)
    turbante(f, 0x2E9AA8, ORO, 0xFF6A5A, pluma=0xFFF4DC)
    bolso(f, 0.31, 0.86)
    return f
