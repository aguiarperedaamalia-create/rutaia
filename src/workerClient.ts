import type {
  AlgorithmId,
  GridSnapshot,
  SearchResult,
  WorkerRequest,
  WorkerResponse,
} from './types';

interface Pending {
  resolve: (response: WorkerResponse) => void;
  reject: (error: Error) => void;
  timer: number;
}

const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Promise-based wrapper around the pathfinding worker.
 * Each request carries an id so responses can be matched even if several are in flight.
 */
export class PathfindingClient {
  private readonly worker: Worker;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;

  constructor() {
    if (typeof Worker === 'undefined') {
      throw new Error('Tu navegador no soporta Web Workers.');
    }
    // Vite detects this exact pattern and bundles the worker file.
    this.worker = new Worker(new URL('./worker/pathfinding.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => this.handle(event.data);
    this.worker.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      this.failAll(new Error(`Error interno del Worker: ${event.message || 'desconocido'}`));
    };
    this.worker.onmessageerror = () => {
      this.failAll(new Error('El Worker devolvió un mensaje que no se pudo leer.'));
    };
  }

  async run(algorithm: AlgorithmId, grid: GridSnapshot): Promise<SearchResult> {
    const response = await this.send({ id: this.nextId++, kind: 'run', algorithm, grid });
    if (response.kind !== 'run') throw new Error('Respuesta inesperada del Worker.');
    return response.result;
  }

  async compare(grid: GridSnapshot): Promise<SearchResult[]> {
    const response = await this.send({ id: this.nextId++, kind: 'compare', grid });
    if (response.kind !== 'compare') throw new Error('Respuesta inesperada del Worker.');
    return response.results;
  }

  dispose(): void {
    this.worker.terminate();
    this.failAll(new Error('El Worker se ha detenido.'));
  }

  private send(request: WorkerRequest): Promise<WorkerResponse> {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(request.id);
        reject(new Error('El cálculo tardó demasiado y se canceló.'));
      }, REQUEST_TIMEOUT_MS);
      this.pending.set(request.id, { resolve, reject, timer });
      this.worker.postMessage(request);
    });
  }

  private handle(response: WorkerResponse): void {
    const pending = this.pending.get(response.id);
    if (!pending) return; // late answer for a request that already timed out
    this.pending.delete(response.id);
    window.clearTimeout(pending.timer);
    if (response.kind === 'error') pending.reject(new Error(response.message));
    else pending.resolve(response);
  }

  private failAll(error: Error): void {
    for (const pending of this.pending.values()) {
      window.clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }
}
