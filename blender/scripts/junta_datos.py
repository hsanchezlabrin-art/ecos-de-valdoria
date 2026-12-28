"""Junta los huesos y medidas de todas las figuras en juego/src/figuras_datos.js. Se corre con
cualquier Python después de exporta_figuras.py."""
import glob
import json
import os

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
d = {}
for r in sorted(glob.glob(os.path.join(R, "blender", "datos_figuras", "*.json"))):
    d[os.path.basename(r)[:-5]] = json.load(open(r, encoding="utf-8"))
with open(os.path.join(R, "juego", "src", "figuras_datos.js"), "w", encoding="utf-8", newline="\n") as o:
    o.write("// Generado por blender/scripts/junta_datos.py: huesos y medidas de cada figura esculpida\nV.FigurasDatos = {\n")
    o.write(",\n".join(f"  {json.dumps(k)}: {json.dumps(v, separators=(',', ':'))}" for k, v in d.items()))
    o.write(",\n};\n")
print(len(d), "figuras")
