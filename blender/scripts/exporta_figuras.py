"""Esculpe las figuras y las deja en el juego.

blender --background --python blender/scripts/exporta_figuras.py -- <modulo> [nombres…] [--blend | --solo-blend]

<modulo>: criaturas, gente u objetos. Escribe juego/assets/models/figuras/<nombre>.glb y
blender/datos_figuras/<nombre>.json (huesos y medidas; después correr junta_datos.py). Con --blend guarda además
blender/proyectos/<modulo>.blend con las figuras de ese lote para retocarlas a mano.
"""
import importlib
import json
import os
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
RAIZ = os.path.dirname(os.path.dirname(AQUI))
import bpy  # noqa: E402
import esculpir as E  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1:]
mod = importlib.import_module(args[0])
nombres = [a for a in args[1:] if not a.startswith("--")] or list(mod.FIGS)
solo = "--solo-blend" in args  # solo el .blend, sin tocar el juego
blend = solo or "--blend" in args
sal = os.path.join(RAIZ, "juego", "assets", "models", "figuras")
datos = os.path.join(RAIZ, "blender", "datos_figuras")
os.makedirs(sal, exist_ok=True)
os.makedirs(datos, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
for i, n in enumerate(nombres):
    t = time.time()
    try:
        f = mod.FIGS[n]()
        niv = E.construye(f)
        if solo:
            E.al_blend(f, niv[0], (i % 8 * 3.0, i // 8 * -3.5, 0))
            print(f"OK {n}: {sum(len(p['tri']) for p in niv[0])} tri (solo .blend), {time.time() - t:.1f}s", flush=True)
            continue
        kb = E.escribe_glb(f, niv, os.path.join(sal, n + ".glb")) // 1024
        alto = max(float(p["co"][:, 1].max()) for p in niv[0])
        d = {"h": [[h[0], h[1], [round(v, 4) for v in h[2]]] for h in f.huesos], "alto": round(alto, 3), **f.extra}
        with open(os.path.join(datos, n + ".json"), "w", encoding="utf-8") as o:
            json.dump(d, o, separators=(",", ":"))
        if blend:
            E.al_blend(f, niv[0], (i % 8 * 3.0, i // 8 * -3.5, 0))
        print(f"OK {n}: {sum(len(p['tri']) for p in niv[0])}+{sum(len(p['tri']) for p in niv[1])} tri, {kb} KB, {time.time() - t:.1f}s", flush=True)
    except Exception as e:
        import traceback
        traceback.print_exc()
        print("ERR", n, e, flush=True)
if blend:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RAIZ, "blender", "proyectos", args[0] + ".blend"), compress=True)
