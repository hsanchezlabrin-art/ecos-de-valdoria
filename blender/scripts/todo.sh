#!/bin/sh
# Esculpe un módulo completo repartido en 4 procesos: sh blender/scripts/todo.sh criaturas [nombres…]
cd "$(dirname "$0")/../.." || exit 1
B="$LOCALAPPDATA/Programs/Blender-portable/blender-4.5.16-windows-x64/blender.exe"
M=$1; shift
[ $# -gt 0 ] && L="$*" || L=$(grep -A1 "^@figura" blender/scripts/$M.py | grep -o "def [a-z_0-9]*" | cut -c5-)
T=$(mktemp -d)
for k in 0 1 2 3; do
  S=$(echo $L | tr ' ' '\n' | awk "NR%4==$k")
  [ -n "$S" ] && "$B" --background --python blender/scripts/exporta_figuras.py -- $M $S > "$T/$k" 2>&1 &
done
wait
grep -h "^OK\|^ERR\|Error" "$T"/? | sort
rm -r "$T"
python blender/scripts/junta_datos.py
