import type { GridSnapshot, Move, Point, SearchResult } from '../types';
import { MinHeap } from './minHeap';
import {
  STEP_COST,
  makeResult,
  manhattan,
  neighbors,
  reconstructPath,
  toKey,
  validateGrid,
} from './common';

/** Entry in the open list (frontier). */
interface OpenNode {
  key: string;
  row: number;
  col: number;
  g: number; // real cost from the start
  h: number; // heuristic estimate to the goal
  f: number; // g + h
  order: number; // insertion counter, makes ties deterministic (FIFO)
}

/**
 * A* search with the Manhattan heuristic.
 *
 * - open:   min-heap ordered by f, then by h (prefers nodes closer to the goal), then FIFO.
 * - g:      Map<key, best known cost>.
 * - parent: Map<key, parent key> to rebuild the path.
 * - moveOf: Map<key, move used to reach it>.
 * - closed: Set of expanded keys. With a consistent heuristic, a node is optimal
 *           the first time it is expanded, so it never needs to be reopened.
 *
 * The heap has no decrease-key: when a better g is found we push a new entry
 * and discard the stale one when it is popped (lazy deletion).
 */
export function aStar(grid: GridSnapshot): SearchResult {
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
  const open = new MinHeap<OpenNode>(
    (a, b) => a.f - b.f || a.h - b.h || a.order - b.order,
  );
  const h0 = manhattan(start, goal);
  open.push({ key: startKey, row: start.row, col: start.col, g: 0, h: h0, f: h0, order: order++ });

  while (!open.isEmpty()) {
    const current = open.pop() as OpenNode;
    if (closed.has(current.key)) continue; // stale entry (lazy deletion)

    closed.add(current.key);
    expandedOrder.push({ row: current.row, col: current.col });

    // Goal test on expansion (not on generation) keeps A* optimal.
    if (current.key === goalKey) {
      const { path, moves } = reconstructPath(goalKey, parent, moveOf);
      return makeResult('astar', expandedOrder, startTime, { path, moves, cost: current.g });
    }

    for (const next of neighbors(grid, current.row, current.col)) {
      const nextKey = toKey(next.row, next.col);
      if (closed.has(nextKey)) continue;

      const tentativeG = current.g + STEP_COST;
      if (tentativeG < (g.get(nextKey) ?? Infinity)) {
        g.set(nextKey, tentativeG);
        parent.set(nextKey, current.key);
        moveOf.set(nextKey, next.move);
        const h = manhattan(next, goal);
        open.push({
          key: nextKey,
          row: next.row,
          col: next.col,
          g: tentativeG,
          h,
          f: tentativeG + h,
          order: order++,
        });
      }
    }
  }

  return makeResult('astar', expandedOrder, startTime, null);
}
