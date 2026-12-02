import type { AlgorithmId, GridSnapshot, Move, Point, SearchResult } from '../types';

/** Cost of every move. With 4-connectivity all moves cost the same. */
export const STEP_COST = 1;

/** Fixed expansion order: up, right, down, left. */
export const DIRECTIONS: ReadonlyArray<{ move: Move; dRow: number; dCol: number }> = [
  { move: 'up', dRow: -1, dCol: 0 },
  { move: 'right', dRow: 0, dCol: 1 },
  { move: 'down', dRow: 1, dCol: 0 },
  { move: 'left', dRow: 0, dCol: -1 },
];

export interface Neighbor {
  row: number;
  col: number;
  move: Move;
}

/** String key of a state, used in the Map/Set structures ("row,col"). */
export const toKey = (row: number, col: number): string => `${row},${col}`;

export function fromKey(key: string): Point {
  const comma = key.indexOf(',');
  return { row: Number(key.slice(0, comma)), col: Number(key.slice(comma + 1)) };
}

export function isWalkable(grid: GridSnapshot, row: number, col: number): boolean {
  return (
    row >= 0 &&
    row < grid.rows &&
    col >= 0 &&
    col < grid.cols &&
    grid.walls[row * grid.cols + col] === 0
  );
}

/** Successor function: free neighbouring cells reachable with one move. */
export function neighbors(grid: GridSnapshot, row: number, col: number): Neighbor[] {
  const result: Neighbor[] = [];
  for (const d of DIRECTIONS) {
    const r = row + d.dRow;
    const c = col + d.dCol;
    if (isWalkable(grid, r, c)) result.push({ row: r, col: c, move: d.move });
  }
  return result;
}

/**
 * Manhattan distance |Δrow| + |Δcol|.
 * Admissible: each move changes row or col by exactly 1 and costs 1, so it never overestimates.
 * Consistent: between neighbours h changes by at most 1 = step cost (h(n) ≤ c(n,n') + h(n')).
 */
export function manhattan(a: Point, b: Point): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

/** Walks the parent map from the goal back to the start, then reverses. */
export function reconstructPath(
  goalKey: string,
  parent: Map<string, string | null>,
  moveOf: Map<string, Move | null>,
): { path: Point[]; moves: Move[] } {
  const path: Point[] = [];
  const moves: Move[] = [];
  let key: string | null = goalKey;
  while (key !== null) {
    path.push(fromKey(key));
    const move = moveOf.get(key);
    if (move) moves.push(move);
    key = parent.get(key) ?? null;
  }
  path.reverse();
  moves.reverse();
  return { path, moves };
}

/** Defensive validation: the worker may receive anything through postMessage. */
export function validateGrid(grid: GridSnapshot): void {
  if (
    !grid ||
    !Number.isInteger(grid.rows) ||
    !Number.isInteger(grid.cols) ||
    grid.rows <= 0 ||
    grid.cols <= 0
  ) {
    throw new Error('Dimensiones del tablero no válidas.');
  }
  if (!(grid.walls instanceof Uint8Array) || grid.walls.length !== grid.rows * grid.cols) {
    throw new Error('El mapa de obstáculos no coincide con el tamaño del tablero.');
  }
  if (!grid.start || !grid.goal) {
    throw new Error('El tablero necesita un inicio y un fin.');
  }
  if (!isWalkable(grid, grid.start.row, grid.start.col)) {
    throw new Error('El inicio está fuera del tablero o sobre un obstáculo.');
  }
  if (!isWalkable(grid, grid.goal.row, grid.goal.col)) {
    throw new Error('El fin está fuera del tablero o sobre un obstáculo.');
  }
}

/** Builds the common result object returned by every algorithm. */
export function makeResult(
  algorithm: AlgorithmId,
  expandedOrder: Point[],
  startTime: number,
  found: { path: Point[]; moves: Move[]; cost: number } | null,
): SearchResult {
  return {
    algorithm,
    found: found !== null,
    path: found?.path ?? [],
    moves: found?.moves ?? [],
    expandedOrder,
    expandedCount: expandedOrder.length,
    cost: found?.cost ?? 0,
    timeMs: performance.now() - startTime,
  };
}
