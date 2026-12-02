# RutaOptima

Planificador de rutas sobre una cuadrícula que usa **A\*** (heurística Manhattan) para encontrar el camino más corto evitando obstáculos, y lo compara con **BFS** y **Dijkstra**.

- Vite + TypeScript, DOM puro (sin frameworks de UI)
- Canvas 2D para el tablero
- Web Worker para los algoritmos (la interfaz nunca se bloquea)
- Modo claro/oscuro con variables CSS, diseño responsive y accesibilidad básica
- Sin backend ni dependencias de ejecución

## Requisitos

Node.js 20.19+ o 22.12+.

## Uso

```bash
npm install
npm run dev       # servidor de desarrollo
npm run build     # comprobación de tipos + build de producción en dist/
npm run preview   # sirve el build
```

## Cómo se usa la app

| Acción | Cómo |
|---|---|
| Pintar obstáculos | Herramienta «Obstáculo», clic y arrastre |
| Borrar | Herramienta «Borrar» o clic derecho |
| Mover inicio / fin | Arrastrar la celda **I** o **F** |
| Colocar inicio / fin | Herramientas «Inicio» / «Fin» |
| Teclado | Tab al tablero, flechas para moverse, Espacio/Enter para aplicar |
| Calcular | Selector de algoritmo + «Calcular ruta» |
| Comparar | «Comparar algoritmos» (tabla con nodos, coste y tiempo) |

## Estructura

```
src/
├── main.ts                    # Arranque y conexión de la UI
├── types.ts                   # Tipos compartidos UI ↔ Worker
├── grid.ts                    # Modelo del tablero (Uint8Array de muros)
├── renderer.ts                # Dibujo en Canvas 2D (tema, HiDPI, celdas)
├── input.ts                   # Pointer Events + teclado + Bresenham
├── animator.ts                # Animación con requestAnimationFrame
├── examples.ts                # Mapa de ejemplo escalable
├── workerClient.ts            # Cliente del Worker basado en Promesas
├── worker/pathfinding.worker.ts
└── algorithms/
    ├── minHeap.ts             # Cola de prioridad (montículo binario)
    ├── common.ts              # Vecinos, Manhattan, reconstrucción, validación
    ├── astar.ts               # A*
    ├── dijkstra.ts            # Dijkstra
    ├── bfs.ts                 # BFS
    └── index.ts               # Registro común de algoritmos
```

## Notas del algoritmo

- Estado: celda `(fila, columna)`, clave `"fila,columna"` en `Map`/`Set`.
- Acciones: arriba, derecha, abajo, izquierda; coste 1.
- A*: `f = g + h`, con `h = |Δfila| + |Δcolumna|` (admisible y consistente).
- Desempate: menor `f`, luego menor `h`, luego orden de inserción.
- El montículo no tiene *decrease-key*: se insertan duplicados y los obsoletos se descartan al salir (*lazy deletion*).
- El tiempo que se muestra es la mediana de 5 ejecuciones dentro del Worker, después de una de calentamiento.
