/**
 * Shared types used by the UI thread and the Web Worker.
 * Everything here must be structured-clone friendly (plain objects, arrays, typed arrays).
 */

/** A cell coordinate on the grid. */
export interface Point {
  readonly row: number;
  readonly col: number;
}

/** The four allowed moves (4-connectivity, cost 1 each). */
export type Move = 'up' | 'down' | 'left' | 'right';

export type AlgorithmId = 'astar' | 'bfs' | 'dijkstra';

/** UI labels (Spanish) for each algorithm. */
export const ALGORITHM_LABELS: Record<AlgorithmId, string> = {
  astar: 'A*',
  bfs: 'BFS',
  dijkstra: 'Dijkstra',
};

/**
 * Immutable picture of the board sent to the worker.
 * `walls` is a row-major array: walls[row * cols + col] === 1 means obstacle.
 */
export interface GridSnapshot {
  rows: number;
  cols: number;
  walls: Uint8Array;
  start: Point;
  goal: Point;
}

/** Common output of every search algorithm, so they can be compared 1:1. */
export interface SearchResult {
  algorithm: AlgorithmId;
  /** True when a path from start to goal exists. */
  found: boolean;
  /** Cells from start to goal (both included). Empty when not found. */
  path: Point[];
  /** Moves applied from start to reach the goal. */
  moves: Move[];
  /** Cells in the order they were expanded (taken out of the frontier). */
  expandedOrder: Point[];
  expandedCount: number;
  /** Path cost (number of moves, because each move costs 1). */
  cost: number;
  /** Search time in milliseconds, measured inside the worker. */
  timeMs: number;
}

/** Messages UI → Worker. */
export type WorkerRequest =
  | { id: number; kind: 'run'; algorithm: AlgorithmId; grid: GridSnapshot }
  | { id: number; kind: 'compare'; grid: GridSnapshot };

/** Messages Worker → UI. */
export type WorkerResponse =
  | { id: number; kind: 'run'; result: SearchResult }
  | { id: number; kind: 'compare'; results: SearchResult[] }
  | { id: number; kind: 'error'; message: string };
