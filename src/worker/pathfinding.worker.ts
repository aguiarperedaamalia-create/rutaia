/**
 * Web Worker: runs the search algorithms off the UI thread.
 * Protocol: receives WorkerRequest, answers WorkerResponse with the same id.
 */
import { ALGORITHMS } from '../algorithms';
import type {
  AlgorithmId,
  GridSnapshot,
  SearchResult,
  WorkerRequest,
  WorkerResponse,
} from '../types';

/** Minimal typed view of the worker global scope (avoids mixing DOM and WebWorker libs). */
interface WorkerScope {
  postMessage(message: WorkerResponse): void;
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
}

const scope = self as unknown as WorkerScope;

/** Timed runs per algorithm; the reported time is the median. */
const MEASURED_RUNS = 5;
const COMPARE_ORDER: AlgorithmId[] = ['astar', 'dijkstra', 'bfs'];

/**
 * Runs an algorithm once to warm up the JIT and then MEASURED_RUNS times.
 * The median removes outliers (GC pauses, first-call compilation).
 */
function runMeasured(algorithm: AlgorithmId, grid: GridSnapshot): SearchResult {
  const search = ALGORITHMS[algorithm];
  if (typeof search !== 'function') {
    throw new Error(`Algoritmo desconocido: ${String(algorithm)}`);
  }
  search(grid); // warm-up
  const times: number[] = [];
  let result = search(grid);
  times.push(result.timeMs);
  for (let i = 1; i < MEASURED_RUNS; i++) {
    result = search(grid);
    times.push(result.timeMs);
  }
  times.sort((a, b) => a - b);
  return { ...result, timeMs: times[Math.floor(times.length / 2)] };
}

scope.onmessage = (event) => {
  const request = event.data;
  try {
    switch (request.kind) {
      case 'run':
        scope.postMessage({
          id: request.id,
          kind: 'run',
          result: runMeasured(request.algorithm, request.grid),
        });
        break;
      case 'compare':
        scope.postMessage({
          id: request.id,
          kind: 'compare',
          results: COMPARE_ORDER.map((algorithm) => runMeasured(algorithm, request.grid)),
        });
        break;
      default:
        throw new Error('Mensaje no reconocido por el Worker.');
    }
  } catch (error) {
    scope.postMessage({
      id: (request as { id?: number } | undefined)?.id ?? -1,
      kind: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
