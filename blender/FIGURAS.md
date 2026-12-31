# Figuras esculpidas (monstruos, mascotas, NPC, armas y objetos)

Son 101 figuras que reemplazan a los modelos hechos con cajas. Se esculpen con scripts dentro de Blender 4.5
y el juego las carga desde `juego/assets/models/figuras/`.

| Archivo | Qué hace |
| --- | --- |
| `scripts/esculpir.py` | Herramientas: volúmenes fundidos, relieves, pintura por vértice, sombra propia, huesos y pesos |
| `scripts/criaturas.py` | Monstruos, jefes y mascotas |
| `scripts/cuerpo.py` | Cuerpo humano base, hombre y mujer: la ropa son sus mismas formas infladas (`proyectos/cuerpo.blend`) |
| `scripts/gente.py` | Los 20 NPC, vestidos sobre ese cuerpo |
| `scripts/objetos.py` | 15 armas, casas, portales, molino, cofre, inventos… |
| `scripts/exporta_figuras.py` | Escribe el GLB (niveles cerca y lejos) y los datos de huesos |
| `scripts/junta_datos.py` | Une `datos_figuras/*.json` en `juego/src/figuras_datos.js` |

## Rehacer figuras

```sh
sh blender/scripts/todo.sh objetos obj_molino     # solo una
sh blender/scripts/todo.sh criaturas              # todas las del módulo (4 procesos a la vez)
```

Para retocar a mano: `blender --background --python blender/scripts/exporta_figuras.py -- gente --solo-blend`
guarda `proyectos/gente.blend`. Lo que se cambie ahí no vuelve al juego solo: hay que llevarlo al script.

## En el juego

`juego/src/figuras.js`: `V.Figuras.build(id)` da un modelo con esqueleto, `solid(id)` un objeto rígido e
`instanced(id, …)` muchas copias. Si falta una figura, o se abre con `?clasico`, se usa el modelo anterior de cajas.
Los tipos de material `hoja`, `muro`, `tejado`, `ventana`, `velo` y `agua` toman su color del juego.

Para revisarlas: `test/muestra.html?limpio` y en la consola `await desfile('monstruos' | 'mascotas' | 'gente' | 'heroes', desde, cuántos)`.
`await medir('media', 10, true)` (`test/medir.js`) da el tiempo de GPU por cuadro.

## Movimiento, tela, humo y enfoque

- `src/captura.js` lleva capturas de movimiento reales a héroes y figuras de pie. Los datos (`captura_datos.js`) salen de
  `tools/captura.js <carpeta con 02_01.bvh … 02_09.bvh>`, sujeto 02 de la CMU Motion Capture Database (uso libre).
- `src/tela.js`: capas, banderas, faldas y túnicas. El hueso `falda` de una figura se cambia al cargar por 8 tiras simuladas.
- `src/humo.js`: chimeneas, fogatas, géiseres y golpes. En Baja son bocanadas simples.
- `src/cine.js`: desenfoque de fondo, solo en Alta y Ultra, más fuerte al hablar con un aldeano.

En `test/muestra.html`: `await tira('lagarto', 'corte', 7)` enseña un movimiento por cuadros y
`await marcha(['npc_sanadora', 'gnomo:arcoiris'], 5)` hace correr a los modelos para ver la tela.
