import type { GridSnapshot, Move, Point, SearchResult } from '../types';
import { makeResult, neighbors, reconstructPath, toKey, validateGrid } from './common';

interface QueueItem {
  key: string;
  row: number;
  col: number;
}

/**
 * Breadth-first search. With equal step costs it is optimal in number of moves.
 * Uses a FIFO queue (array + head index, so dequeue is O(1) without shift()).
 * A cell is marked as discovered when it is enqueued, so it is enqueued only once.
 */
export function bfs(grid: GridSnapshot): SearchResult {
  validateGrid(grid);
  const startTime = performance.now();
  const { start, goal } = grid;
  const startKey = toKey(start.row, start.col);
  const goalKey = toKey(goal.row, goal.col);

  const parent = new Map<string, string | null>([[startKey, null]]);
  const moveOf = new Map<string, Move | null>([[startKey, null]]);
  const expandedOrder: Point[] = [];

  const queue: QueueItem[] = [{ key: startKey, row: start.row, col: start.col }];
  let head = 0;

  while (head < queue.length) {
    const current = queue[head++];
    expandedOrder.push({ row: current.row, col: current.col });

    if (current.key === goalKey) {
      const { path, moves } = reconstructPath(goalKey, parent, moveOf);
      return makeResult('bfs', expandedOrder, startTime, { path, moves, cost: moves.length });
    }

    for (const next of neighbors(grid, current.row, current.col)) {
      const nextKey = toKey(next.row, next.col);
      if (parent.has(nextKey)) continue; // already discovered
      parent.set(nextKey, current.key);
      moveOf.set(nextKey, next.move);
      queue.push({ key: nextKey, row: next.row, col: next.col });
    }
  }

  return makeResult('bfs', expandedOrder, startTime, null);
}
