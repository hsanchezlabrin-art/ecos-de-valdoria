"""Cuerpo humano base de Ecos de Valdoria (hombre y mujer, estilo infantil: cabeza grande y formas suaves).

La anatomía se describe una sola vez (tórax, cintura, cadera, brazos, manos de cinco dedos, piernas, pies
y cara). La piel usa esas formas tal cual y la ropa usa LAS MISMAS infladas unos milímetros, así cualquier
prenda calza en cualquier persona. gente.py viste con él a todos los aldeanos.

Para ver o retocar el cuerpo solo (con camiseta y short), sin tocar el juego:
  blender --background --python blender/scripts/exporta_figuras.py -- cuerpo --solo-blend
"""
from criaturas import NEGRO, humanoide
from esculpir import Fig, tono


class Medidas:
    def __init__(s, mujer=False, robusto=False):
        s.mujer, s.robusto = mujer, robusto
        s.hom = 0.37 if mujer else 0.43      # medio ancho de hombros
        s.pecho = 0.47 if mujer else 0.56    # ancho del tórax
        s.cint = 0.190 if mujer else (0.265 if robusto else 0.225)
        s.cad = 0.265 if mujer else 0.255
        s.br = 0.86 if mujer else (1.10 if robusto else 1.0)   # grosor de brazos
        s.pi = 0.96 if mujer else 1.0


def esqueleto(f, M):
    """Huesos: los de humanoide() más muñecas y tobillos."""
    humanoide(f, hip=0.78, xh=0.15, hom=(M.hom, 1.58), cab=1.80, codo=0.36)
    f.hueso("lMano", "lAnte", (-M.hom - 0.03, 0.965, 0.02), sim=True)
    f.hueso("lTob", "lPie", (-0.15, 0.135, 0.0), sim=True)


def torso(p, M, col, i=0.0, largo=0.86):
    """i = cuánto se infla (ropa). largo: hasta dónde baja."""
    p.caja((0, 1.43, -0.01), (M.pecho + 2 * i, 0.38 + i, 0.36 + 2 * i), col, "pecho", rd=0.16, afina=0.04)
    p.caps((0, 1.36, 0), (0, 1.12, 0.005), M.pecho * 0.40 + i, M.cint + i, col, "pecho", k=0.08)
    p.caps((-0.07, 1.67, -0.03), (-M.hom + 0.05, 1.60, -0.02), 0.075 + i, 0.085 + i, col, "pecho", sim=True, k=0.06)  # trapecio
    if M.mujer:
        p.elip((0, 1.44, 0.10), (0.215 + i, 0.120 + i, 0.125 + i), col, "pecho", k=0.05)
    else:
        p.elip((-0.115, 1.455, 0.115), (0.135 + i, 0.095 + i, 0.085 + i), col, "pecho", sim=True, k=0.05)
    if M.robusto:
        p.elip((0, 1.14, 0.09), (0.25 + i, 0.21 + i, 0.19 + i), col, "pecho", k=0.07)
    p.elip((0, 0.945, 0), (M.cad + i, 0.155 + i, 0.195 + i), col, "rig", k=0.08)
    if largo < 0.86:
        p.cil((0, (0.98 + largo) / 2, 0), M.cad + 0.03 + i, 0.98 - largo, col, "rig", r2=M.cad + i, rd=0.03, k=0.05)


def brazo(p, M, col, i=0.0, hasta="muneca"):
    x, b = -M.hom, M.br
    p.elip((x + 0.005, 1.575, 0), (0.112 * b + i, 0.115 * b + i, 0.115 * b + i), col, "lArm", sim=True, k=0.06)   # deltoides
    p.caps((x - 0.012, 1.50, 0.008), (x - 0.028, 1.27, 0), 0.088 * b + i, 0.068 * b + i, col, "lArm", sim=True, k=0.04)
    if hasta == "manga":
        return
    p.elip((x - 0.030, 1.225, -0.004), 0.068 * b + i, col, "lAnte", sim=True, k=0.03)                              # codo
    p.caps((x - 0.030, 1.18, 0.004), (x - 0.030, 1.09, 0.012), 0.071 * b + i, 0.066 * b + i, col, "lAnte", sim=True, k=0.03)
    p.caps((x - 0.030, 1.09, 0.012), (x - 0.030, 0.975, 0.02), 0.064 * b + i, 0.048 * b + i, col, "lAnte", sim=True, k=0.03)


def mano(p, M, col):
    """Palma, cuatro dedos de dos falanges y pulgar, a medio cerrar (sirve para sujetar un arma)."""
    x, s = -M.hom - 0.03, 0.92 if M.mujer else 1.04
    c = lambda dx, y, z: (x + dx * s, 0.915 + y * s, 0.022 + z * s)
    p.caps(c(0, 0.055, 0), c(0, 0.0, 0), 0.046 * s, 0.050 * s, col, "lMano", sim=True, k=0.02)
    p.caja(c(-0.004, -0.030, 0.002), (0.066 * s, 0.112 * s, 0.150 * s), col, "lMano", rd=0.032, sim=True, k=0.03)
    for n, (z, l) in enumerate(((0.054, 0.92), (0.018, 1.05), (-0.018, 1.0), (-0.053, 0.80))):
        a, b, d = c(-0.012, -0.072, z), c(-0.006, -0.072 - 0.058 * l, z * 1.04), c(0.048 * l, -0.080 - 0.066 * l, z * 1.02)
        p.caps(a, b, 0.0205 * s, 0.0195 * s, col, "lMano", sim=True, k=0.007)
        p.caps(b, d, 0.0190 * s, 0.0165 * s, col, "lMano", sim=True, k=0.007)
    p.caps(c(0.016, 0.004, 0.060), c(0.026, -0.044, 0.096), 0.027 * s, 0.022 * s, col, "lMano", sim=True, k=0.016)
    p.caps(c(0.026, -0.044, 0.096), c(0.042, -0.092, 0.086), 0.021 * s, 0.018 * s, col, "lMano", sim=True, k=0.008)


def pierna(p, M, col, i=0.0, hasta="tobillo"):
    g = M.pi
    p.caps((-0.148, 0.80, 0), (-0.150, 0.52, 0.008), 0.132 * g + i, 0.096 * g + i, col, "lLeg", sim=True, k=0.05)
    if hasta == "muslo":
        return
    p.elip((-0.150, 0.415, 0.014), (0.088 * g + i, 0.092 * g + i, 0.090 * g + i), col, "lPie", sim=True, k=0.04)  # rodilla
    p.caps((-0.152, 0.335, -0.016), (-0.150, 0.20, -0.004), 0.090 * g + i, 0.064 * g + i, col, "lPie", sim=True, k=0.05)  # gemelo
    p.caps((-0.150, 0.20, -0.004), (-0.150, 0.125, 0.0), 0.062 * g + i, 0.056 * g + i, col, "lPie", sim=True, k=0.03)


def pie(p, M, col):
    p.elip((-0.150, 0.075, -0.035), (0.062, 0.070, 0.070), col, "lTob", sim=True, k=0.04)
    p.caps((-0.150, 0.095, 0.01), (-0.155, 0.052, 0.13), 0.060, 0.046, col, "lTob", sim=True, k=0.04)
    for j, (dx, r) in enumerate(((0.040, 0.030), (0.008, 0.024), (-0.018, 0.022), (-0.041, 0.020), (-0.062, 0.018))):
        p.elip((-0.155 + dx, 0.030 + r * 0.3, 0.185 - 0.010 * j), (r * 0.85, r * 0.8, r * 1.25), col, "lTob", sim=True, k=0.010)


def bota(z, M, col=0x5A3A24, vuelta=0x7A5234, alta=True):
    if alta:
        z.caps((-0.150, 0.33, -0.012), (-0.150, 0.15, 0.0), 0.112, 0.086, col, "lPie", sim=True, k=0.04)
        z.toro((-0.150, 0.360, -0.010), 0.110, 0.030, vuelta, "lPie", sim=True)
    z.elip((-0.150, 0.100, -0.030), (0.092, 0.095, 0.095), col, "lTob", sim=True, k=0.05)
    z.caps((-0.150, 0.120, 0.01), (-0.153, 0.085, 0.135), 0.092, 0.082, col, "lTob", sim=True, k=0.05)
    z.caja((-0.152, 0.020, 0.050), (0.186, 0.044, 0.350), tono(col, 0.55), "lTob", rd=0.020, sim=True, k=0.006)  # suela


def cara(f, M, piel, iris, pelo, barba=False):
    """Cabeza con mandíbula, pómulos, cejas marcadas, párpados, nariz con aletas, labios y orejas."""
    f.hueso("boca", "head", (0, 1.96, 0.05))
    f.hueso("labio", "head", (0, 1.905, 0.408 if barba else 0.272))
    f.hueso("cejas", "head", (0, 2.17, 0.28))
    p = f.pieza("piel", k=0.05, paso=0.0095)
    p.caja((0, 2.075, 0.01), (0.58, 0.55, 0.54), piel, "head", rd=0.25)
    p.elip((0, 1.905, 0.075), (0.185 if M.mujer else 0.215, 0.120, 0.195), piel, "head", k=0.07)            # mandíbula
    p.elip((0, 1.838, 0.205), (0.062, 0.040, 0.045) if M.mujer else (0.085, 0.048, 0.052), piel, "head", k=0.05)  # mentón
    p.elip((-0.165, 1.975, 0.185), (0.082, 0.062, 0.070), piel, "head", sim=True, k=0.05)                    # pómulos
    p.caps((-0.200, 2.165, 0.235), (-0.055, 2.160, 0.272), 0.030, 0.034 if M.mujer else 0.042, piel, "head", sim=True, k=0.04)
    p.elip((-0.128, 2.062, 0.292), (0.070, 0.080, 0.040), piel, "head", sim=True, resta=True, k=0.025)       # cuencas
    p.caps((0, 1.58, -0.01), (0, 1.84, 0.0), 0.098 if M.mujer else 0.115, 0.100 if M.mujer else 0.112, piel, "head", k=0.05)
    n = 0.82 if M.mujer else 1.0
    p.caps((0, 2.095, 0.268), (0, 2.012, 0.300), 0.024 * n, 0.032 * n, piel, "head", k=0.025)                # nariz
    p.elip((0, 1.998, 0.308), (0.036 * n, 0.031 * n, 0.036 * n), tono(piel, 0.95), "head", k=0.016)
    p.elip((-0.030 * n, 1.990, 0.288), (0.020 * n, 0.018 * n, 0.024 * n), tono(piel, 0.93), "head", sim=True, k=0.012)
    p.elip((-0.298, 2.045, 0.005), (0.036, 0.074, 0.056), piel, "head", rot=(0, 0.35, 0.08), sim=True, k=0.018)   # orejas
    p.elip((-0.332, 2.050, 0.022), (0.018, 0.046, 0.031), tono(piel, 0.86), "head", rot=(0, 0.35, 0.08), sim=True, resta=True, k=0.012)
    # Ojos bien metidos en su cuenca, con párpados
    e = f.pieza("ojo", k=0.001, peso=2.4)
    y, a = 2.055, 0.076 if M.mujer else 0.068
    e.elip((-0.125, y, 0.258), (0.060, a, 0.042), 0xFFFFFF, "head", sim=True)
    e.elip((-0.121, y - 0.003, 0.280), (0.043, a * 0.80, 0.030), iris, "head", sim=True)
    e.elip((-0.119, y - 0.003, 0.297), (0.024, a * 0.50, 0.020), NEGRO, "head", sim=True)
    for s in (-1, 1):
        e.elip((s * 0.119 + 0.016, y + 0.030, 0.312), 0.0135, 0xFFFFFF, "head")
    b = f.pieza("piel", k=0.006)
    b.tubo([(-0.190, y + 0.022, 0.258), (-0.128, y + a + 0.012, 0.300), (-0.066, y + 0.030, 0.290)], [0.010, 0.017, 0.010], tono(piel, 0.88), "head", sim=True)
    b.tubo([(-0.182, y - 0.030, 0.262), (-0.126, y - a - 0.004, 0.290), (-0.074, y - 0.034, 0.286)], [0.006, 0.010, 0.006], tono(piel, 0.94), "head", sim=True)
    if M.mujer:  # pestañas
        b.tubo([(-0.202, y + 0.044, 0.262), (-0.130, y + a + 0.020, 0.312), (-0.066, y + 0.036, 0.300)], [0.009, 0.0085, 0.004], 0x3A2820, "head", sim=True)
    if not barba:
        labio = 0xC4666C if M.mujer else tono(piel, 0.72)
        b.tubo([(-0.062, 1.924, 0.262), (0, 1.914, 0.284), (0.062, 1.924, 0.262)], [0.008, 0.013, 0.008], labio, "head")
        b.tubo([(-0.042, 1.905, 0.262), (0, 1.892, 0.278), (0.042, 1.905, 0.262)], [0.006, 0.014, 0.006], tono(labio, 1.14), "head", k=0.004)
    b.elip((-0.186, 1.968, 0.238), (0.044, 0.026, 0.018), 0xF0A090, "head", sim=True)
    h = f.pieza("pelo", k=0.012, relieve="pelaje", amp=0.005, e=1.6)
    g = 0.015 if M.mujer else 0.024
    h.tubo([(-0.200, 2.158, 0.262), (-0.135, 2.182, 0.296), (-0.068, 2.166, 0.308)], [g * 0.6, g, g * 0.8], tono(pelo, 0.75), "cejas", sim=True, k=0.005)
    # Lo que se mueve al hablar y parpadear: hueco de la boca y párpados
    f.pieza("piel", k=0.001, peso=1.2).elip((0, 1.905, 0.408 if barba else 0.272), (0.068, 0.042, 0.028), 0x4A1418, "labio")
    f.parpados(0.124, y, 0.262, (0.071, a + 0.012, 0.072), tono(piel, 0.93))
    return p


# ---------- El cuerpo solo, con ropa deportiva ----------
def _base(n, mujer):
    M = Medidas(mujer)
    f = Fig(n, 12000)
    esqueleto(f, M)
    piel, pelo = (0xE6BF9A, 0x7A4A28) if mujer else (0xD6A882, 0x3A2A1C)
    p = f.pieza("piel", k=0.05, paso=0.011)
    torso(p, M, piel)
    brazo(p, M, piel)
    pierna(p, M, piel)
    pie(p, M, piel)
    mano(f.pieza("piel", k=0.02, paso=0.0065, peso=1.4), M, piel)
    cara(f, M, piel, 0x4A7A9A, pelo)
    r = f.pieza("tela", k=0.05, relieve="pliegues", amp=0.006)
    torso(r, M, 0xF2ECDA, 0.016)
    brazo(r, M, 0xF2ECDA, 0.016, "manga")
    s = f.pieza("tela", k=0.05, relieve="pliegues", amp=0.006)
    s.elip((0, 0.945, 0), (M.cad + 0.026, 0.150, 0.222), 0x3A6AA8, "rig", k=0.08)
    pierna(s, M, 0x3A6AA8, 0.022, "muslo")
    h = f.pieza("pelo", k=0.05, relieve="pelaje", amp=0.012, e=0.95)
    h.caja((0, 2.19, -0.07), (0.66, 0.50, 0.55), pelo, "head", rd=0.24)
    h.caja((0, 1.97, 0.27), (0.48, 0.50, 0.36), pelo, "head", rd=0.16, resta=True, k=0.05)
    return f


FIGS = {
    "base_hombre": lambda: _base("base_hombre", False),
    "base_mujer": lambda: _base("base_mujer", True),
}
