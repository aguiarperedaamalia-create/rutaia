import './style.css';
import { DEFAULT_COLS, DEFAULT_ROWS, GRID_LIMITS, Grid } from './grid';
import { GridRenderer } from './renderer';
import { GridInput, type Tool } from './input';
import { SearchAnimator } from './animator';
import { PathfindingClient } from './workerClient';
import { loadExample } from './examples';
import { ALGORITHM_LABELS, type AlgorithmId, type SearchResult } from './types';

// ---------- DOM helpers ----------
function byId<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`No se encontró el elemento #${id} en la página.`);
  return element as T;
}

const ui = {
  canvas: byId<HTMLCanvasElement>('board'),
  canvasWrap: byId<HTMLDivElement>('canvas-wrap'),
  algorithm: byId<HTMLSelectElement>('algorithm'),
  speed: byId<HTMLInputElement>('speed'),
  calculate: byId<HTMLButtonElement>('btn-calculate'),
  compare: byId<HTMLButtonElement>('btn-compare'),
  clear: byId<HTMLButtonElement>('btn-clear'),
  example: byId<HTMLButtonElement>('btn-example'),
  cols: byId<HTMLInputElement>('cols'),
  rows: byId<HTMLInputElement>('rows'),
  applySize: byId<HTMLButtonElement>('btn-size'),
  theme: byId<HTMLButtonElement>('theme-toggle'),
  status: byId<HTMLDivElement>('status'),
  announcer: byId<HTMLDivElement>('announcer'),
  compareBody: byId<HTMLTableSectionElement>('compare-body'),
  compareNote: byId<HTMLParagraphElement>('compare-note'),
  stats: {
    algorithm: byId('stat-algorithm'),
    expanded: byId('stat-expanded'),
    length: byId('stat-length'),
    cost: byId('stat-cost'),
    time: byId('stat-time'),
  },
};

type StatusKind = 'info' | 'success' | 'error';

function showStatus(message: string, kind: StatusKind = 'info'): void {
  ui.status.textContent = message;
  ui.status.dataset.kind = kind;
}

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Ha ocurrido un error inesperado.';

// ---------- Core objects ----------
const grid = new Grid(DEFAULT_COLS, DEFAULT_ROWS);
const renderer = new GridRenderer(ui.canvas, grid);
const animator = new SearchAnimator();

let client: PathfindingClient | null = null;
try {
  client = new PathfindingClient();
} catch (error) {
  showStatus(`No se pudo iniciar el cálculo en segundo plano: ${errorMessage(error)}`, 'error');
}

let busy = false;
/** Incremented on every board change; stale worker answers are ignored. */
let boardVersion = 0;
let resultsVisible = false;

new GridInput({
  canvas: ui.canvas,
  grid,
  renderer,
  getTool,
  onChange: handleBoardEdit,
  announce: (message) => {
    ui.announcer.textContent = message;
  },
});

function getTool(): Tool {
  const checked = document.querySelector<HTMLInputElement>('input[name="tool"]:checked');
  return (checked?.value as Tool | undefined) ?? 'wall';
}

function selectedAlgorithm(): AlgorithmId {
  const value = ui.algorithm.value;
  return value === 'bfs' || value === 'dijkstra' ? value : 'astar';
}

// ---------- Board changes ----------
function handleBoardEdit(): void {
  boardVersion++;
  if (animator.isRunning) animator.cancel();
  if (renderer.hasOverlays) renderer.clearOverlays();
  else renderer.draw();
  if (resultsVisible) {
    resetStats();
    resultsVisible = false;
  }
}

function resetBoardState(): void {
  boardVersion++;
  animator.cancel();
  renderer.clearOverlays();
  resetStats();
  clearComparison();
  resultsVisible = false;
}

function validateBoard(): string | null {
  if (!grid.start && !grid.goal) {
    return 'Faltan el inicio y el fin. Colócalos con las herramientas «Inicio» y «Fin».';
  }
  if (!grid.start) return 'Falta el punto de inicio. Selecciona la herramienta «Inicio» y haz clic en una celda.';
  if (!grid.goal) return 'Falta el punto final. Selecciona la herramienta «Fin» y haz clic en una celda.';
  return null;
}

function setBusy(value: boolean): void {
  busy = value;
  for (const button of [ui.calculate, ui.compare, ui.applySize]) button.disabled = value;
  ui.algorithm.disabled = value;
  ui.canvas.setAttribute('aria-busy', String(value));
}

// ---------- Stats & comparison rendering ----------
function resetStats(): void {
  for (const element of Object.values(ui.stats)) element.textContent = '—';
}

function renderStats(result: SearchResult): void {
  ui.stats.algorithm.textContent = ALGORITHM_LABELS[result.algorithm];
  ui.stats.expanded.textContent = result.expandedCount.toLocaleString('es');
  ui.stats.length.textContent = result.found
    ? `${result.path.length} celdas (${result.moves.length} movimientos)`
    : 'Sin ruta';
  ui.stats.cost.textContent = result.found ? String(result.cost) : '—';
  ui.stats.time.textContent = `${result.timeMs.toFixed(3)} ms`;
  resultsVisible = true;
}

function clearComparison(): void {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = 5;
  cell.className = 'empty';
  cell.textContent = 'Pulsa «Comparar algoritmos».';
  row.append(cell);
  ui.compareBody.replaceChildren(row);
  ui.compareNote.textContent = '';
}

function renderComparison(results: SearchResult[]): void {
  const found = results.filter((r) => r.found);
  const minExpanded = Math.min(...results.map((r) => r.expandedCount));
  const minTime = Math.min(...results.map((r) => r.timeMs));
  const minCost = found.length ? Math.min(...found.map((r) => r.cost)) : Infinity;

  const rows = results.map((result) => {
    const tr = document.createElement('tr');
    const cells: Array<{ text: string; best?: boolean }> = [
      { text: ALGORITHM_LABELS[result.algorithm] },
      { text: result.expandedCount.toLocaleString('es'), best: result.expandedCount === minExpanded },
      { text: result.found ? String(result.cost) : 'Sin ruta' },
      { text: result.timeMs.toFixed(3), best: result.timeMs === minTime },
      { text: result.found ? (result.cost === minCost ? 'Sí' : 'No') : '—' },
    ];
    cells.forEach(({ text, best }, index) => {
      const cell = document.createElement(index === 0 ? 'th' : 'td');
      if (index === 0) cell.setAttribute('scope', 'row');
      cell.textContent = text;
      if (best) {
        cell.classList.add('best');
        cell.setAttribute('title', 'Mejor valor');
      }
      tr.append(cell);
    });
    return tr;
  });

  ui.compareBody.replaceChildren(...rows);
  ui.compareNote.textContent =
    'En verde, el mejor valor. Tiempo: mediana de 5 ejecuciones dentro del Web Worker (tras un calentamiento).';
}

function comparisonSummary(results: SearchResult[]): string {
  const byId = new Map(results.map((r) => [r.algorithm, r]));
  const astar = byId.get('astar');
  const dijkstraResult = byId.get('dijkstra');
  const bfsResult = byId.get('bfs');
  if (!astar || !dijkstraResult || !bfsResult) return 'Comparación completada.';
  if (!astar.found) {
    return 'Ningún algoritmo encontró ruta: el inicio y el fin están separados por obstáculos.';
  }
  const saving = dijkstraResult.expandedCount > 0
    ? Math.round((1 - astar.expandedCount / dijkstraResult.expandedCount) * 100)
    : 0;
  return (
    `Los tres encontraron un camino de coste ${astar.cost}. ` +
    `A* expandió ${astar.expandedCount} nodos, Dijkstra ${dijkstraResult.expandedCount} y BFS ${bfsResult.expandedCount} ` +
    `(A* expandió un ${saving}% menos que Dijkstra).`
  );
}

// ---------- Actions ----------
async function calculateRoute(): Promise<void> {
  if (busy) return;
  const problem = validateBoard();
  if (problem) {
    showStatus(problem, 'error');
    return;
  }
  if (!client) {
    showStatus('El Web Worker no está disponible en este navegador.', 'error');
    return;
  }

  const algorithm = selectedAlgorithm();
  const label = ALGORITHM_LABELS[algorithm];
  const version = boardVersion;
  animator.cancel();
  renderer.clearOverlays();
  setBusy(true);
  showStatus(`Calculando ruta con ${label}…`);

  try {
    const result = await client.run(algorithm, grid.toSnapshot());
    if (version !== boardVersion) return; // board changed while computing
    renderStats(result);
    showStatus(`Animando la búsqueda de ${label}…`);
    const completed = await animator.play(result, renderer, Number(ui.speed.value));
    if (!completed) {
      showStatus('Animación interrumpida porque el tablero cambió.');
      return;
    }
    if (result.found) {
      showStatus(
        `Ruta encontrada con ${label}: ${result.cost} movimientos, ${result.expandedCount} nodos expandidos.`,
        'success',
      );
    } else {
      showStatus(
        'No existe ninguna ruta: los obstáculos separan por completo el inicio del fin.',
        'error',
      );
    }
  } catch (error) {
    showStatus(errorMessage(error), 'error');
  } finally {
    setBusy(false);
  }
}

async function compareAlgorithms(): Promise<void> {
  if (busy) return;
  const problem = validateBoard();
  if (problem) {
    showStatus(problem, 'error');
    return;
  }
  if (!client) {
    showStatus('El Web Worker no está disponible en este navegador.', 'error');
    return;
  }

  const version = boardVersion;
  animator.cancel();
  renderer.clearOverlays();
  setBusy(true);
  showStatus('Ejecutando A*, Dijkstra y BFS…');

  try {
    const results = await client.compare(grid.toSnapshot());
    if (version !== boardVersion) return;
    renderComparison(results);
    // Show on the board the algorithm selected in the dropdown.
    const selected = results.find((r) => r.algorithm === selectedAlgorithm()) ?? results[0];
    if (selected) {
      renderer.showResult(selected);
      renderStats(selected);
    }
    const anyFound = results.some((r) => r.found);
    showStatus(comparisonSummary(results), anyFound ? 'success' : 'error');
  } catch (error) {
    showStatus(errorMessage(error), 'error');
  } finally {
    setBusy(false);
  }
}

function clearBoard(): void {
  grid.clearWalls();
  grid.resetEndpoints();
  resetBoardState();
  showStatus('Tablero limpio. Dibuja obstáculos y calcula una ruta.');
}

function loadExampleMap(): void {
  loadExample(grid);
  resetBoardState();
  showStatus('Mapa de ejemplo cargado. Pulsa «Calcular ruta» o «Comparar algoritmos».');
}

function applySize(): void {
  const cols = Number(ui.cols.value);
  const rows = Number(ui.rows.value);
  const { minCols, maxCols, minRows, maxRows } = GRID_LIMITS;
  if (!Number.isInteger(cols) || cols < minCols || cols > maxCols) {
    showStatus(`Las columnas deben ser un número entero entre ${minCols} y ${maxCols}.`, 'error');
    ui.cols.focus();
    return;
  }
  if (!Number.isInteger(rows) || rows < minRows || rows > maxRows) {
    showStatus(`Las filas deben ser un número entero entre ${minRows} y ${maxRows}.`, 'error');
    ui.rows.focus();
    return;
  }
  grid.resize(cols, rows);
  resetBoardState();
  renderer.resize();
  showStatus(`Cuadrícula de ${cols}×${rows} lista.`);
}

// ---------- Theme ----------
const THEME_KEY = 'rutaoptima-theme';
type Theme = 'light' | 'dark';

function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  const isDark = theme === 'dark';
  ui.theme.setAttribute('aria-pressed', String(isDark));
  ui.theme.setAttribute('aria-label', isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
  ui.theme.textContent = isDark ? '☀️ Modo claro' : '🌙 Modo oscuro';
  renderer.refreshTheme();
}

ui.theme.addEventListener('click', () => {
  const next: Theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Storage may be blocked (private mode); the theme still applies for this visit.
  }
});

// ---------- Wiring ----------
ui.calculate.addEventListener('click', () => void calculateRoute());
ui.compare.addEventListener('click', () => void compareAlgorithms());
ui.clear.addEventListener('click', clearBoard);
ui.example.addEventListener('click', loadExampleMap);
ui.applySize.addEventListener('click', applySize);

new ResizeObserver(() => renderer.resize()).observe(ui.canvasWrap);
window.addEventListener('resize', () => renderer.resize());

// ---------- Start ----------
loadExample(grid);
applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
renderer.resize();
if (client) showStatus('Mapa de ejemplo cargado. Dibuja, mueve el inicio/fin o pulsa «Calcular ruta».');
