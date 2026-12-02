import type { GridSnapshot, Move, Point, SearchResult } from '../types';
import { MinHeap } from './minHeap';
import { STEP_COST, makeResult, neighbors, reconstructPath, toKey, validateGrid } from './common';

interface QueueNode {
  key: string;
  row: number;
  col: number;
  g: number;
  order: number;
}

/**
 * Dijkstra: uniform-cost search ordered only by g (equivalent to A* with h = 0).
 * Optimal for non-negative costs, but it expands in "rings" around the start
 * because it has no information about where the goal is.
 */
export function dijkstra(grid: GridSnapshot): SearchResult {
  validateGrid(grid);
  const startTime = performance.now();
  const { start, goal } = grid;
  const startKey = toKey(start.row, start.col);
  const goalKey = toKey(goal.row, goal.col);

  const g = new Map<string, number>([[startKey, 0]]);
  const parent = new Map<string, string | null>([[startKey, null]]);
  const moveOf = new Map<string, Move | null>([[startKey, null]]);
  const closed = new Set<string>();
  const expandedOrder: Point[] = [];

  let order = 0;
  const queue = new MinHeap<QueueNode>((a, b) => a.g - b.g || a.order - b.order);
  queue.push({ key: startKey, row: start.row, col: start.col, g: 0, order: order++ });

  while (!queue.isEmpty()) {
    const current = queue.pop() as QueueNode;
    if (closed.has(current.key)) continue;

    closed.add(current.key);
    expandedOrder.push({ row: current.row, col: current.col });

    if (current.key === goalKey) {
      const { path, moves } = reconstructPath(goalKey, parent, moveOf);
      return makeResult('dijkstra', expandedOrder, startTime, { path, moves, cost: current.g });
    }

    for (const next of neighbors(grid, current.row, current.col)) {
      const nextKey = toKey(next.row, next.col);
      if (closed.has(nextKey)) continue;
      const tentativeG = current.g + STEP_COST;
      if (tentativeG < (g.get(nextKey) ?? Infinity)) {
        g.set(nextKey, tentativeG);
        parent.set(nextKey, current.key);
        moveOf.set(nextKey, next.move);
        queue.push({ key: nextKey, row: next.row, col: next.col, g: tentativeG, order: order++ });
      }
    }
  }

  return makeResult('dijkstra', expandedOrder, startTime, null);
}
