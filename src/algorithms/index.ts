import type { AlgorithmId, GridSnapshot, SearchResult } from '../types';
import { aStar } from './astar';
import { bfs } from './bfs';
import { dijkstra } from './dijkstra';

/** Common signature: every algorithm receives a snapshot and returns a SearchResult. */
export type SearchAlgorithm = (grid: GridSnapshot) => SearchResult;

export const ALGORITHMS: Record<AlgorithmId, SearchAlgorithm> = {
  astar: aStar,
  bfs,
  dijkstra,
};

export { aStar, bfs, dijkstra };
