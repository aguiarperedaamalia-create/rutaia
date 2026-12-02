import type { Grid } from './grid';
import type { Point, SearchResult } from './types';

/** Colours read from CSS variables, so the canvas follows the light/dark theme. */
interface Palette {
  empty: string;
  line: string;
  wall: string;
  start: string;
  goal: string;
  visited: string;
  path: string;
  markerText: string;
  cursor: string;
}

const MIN_CELL = 10;
const MAX_CELL = 40;

function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string): string =>
    styles.getPropertyValue(name).trim() || fallback;
  return {
    empty: v('--cell-empty', '#ffffff'),
    line: v('--cell-line', '#d5d9e3'),
    wall: v('--cell-wall', '#2b3040'),
    start: v('--cell-start', '#12805c'),
    goal: v('--cell-goal', '#c0392b'),
    visited: v('--cell-visited', '#a9c8ff'),
    path: v('--cell-path', '#f2b705'),
    markerText: v('--marker-text', '#ffffff'),
    cursor: v('--focus', '#1f5fd1'),
  };
}

/**
 * Draws the board on a Canvas 2D. Supports full redraws and single-cell updates
 * (used by the animation so each frame only touches the new cells).
 */
export class GridRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly grid: Grid;
  private cellSize = 20;
  private palette: Palette;
  private readonly visited = new Set<number>();
  private readonly path = new Set<number>();
  private cursor: Point | null = null;

  constructor(canvas: HTMLCanvasElement, grid: Grid) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Tu navegador no soporta Canvas 2D.');
    this.canvas = canvas;
    this.ctx = ctx;
    this.grid = grid;
    this.palette = readPalette();
  }

  get hasOverlays(): boolean {
    return this.visited.size > 0 || this.path.size > 0;
  }

  /** Fits the canvas to its container and handles high-DPI screens. */
  resize(): void {
    const { rows, cols } = this.grid;
    const container = this.canvas.parentElement;
    const availableWidth = (container?.clientWidth ?? 600) - 2;
    const availableHeight = Math.max(240, window.innerHeight * 0.72);
    const size = Math.floor(Math.min(availableWidth / cols, availableHeight / rows));
    this.cellSize = Math.max(MIN_CELL, Math.min(MAX_CELL, size));

    const cssWidth = cols * this.cellSize + 1;
    const cssHeight = rows * this.cellSize + 1;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.canvas.width = Math.round(cssWidth * dpr);
    this.canvas.height = Math.round(cssHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.draw();
  }

  refreshTheme(): void {
    this.palette = readPalette();
    this.draw();
  }

  clearOverlays(redraw = true): void {
    this.visited.clear();
    this.path.clear();
    if (redraw) this.draw();
  }

  markVisited(p: Point): void {
    this.visited.add(p.row * this.grid.cols + p.col);
    this.drawCell(p.row, p.col);
  }

  markPath(p: Point): void {
    this.path.add(p.row * this.grid.cols + p.col);
    this.drawCell(p.row, p.col);
  }

  /** Shows a full result at once (no animation). */
  showResult(result: SearchResult): void {
    this.clearOverlays(false);
    for (const p of result.expandedOrder) this.visited.add(p.row * this.grid.cols + p.col);
    for (const p of result.path) this.path.add(p.row * this.grid.cols + p.col);
    this.draw();
  }

  /** Keyboard cursor (null hides it). */
  setCursor(p: Point | null): void {
    const previous = this.cursor;
    this.cursor = p;
    if (previous && this.grid.inBounds(previous)) this.drawCell(previous.row, previous.col);
    if (p) this.drawCell(p.row, p.col);
  }

  draw(): void {
    for (let row = 0; row < this.grid.rows; row++) {
      for (let col = 0; col < this.grid.cols; col++) this.drawCell(row, col);
    }
  }

  drawCell(row: number, col: number): void {
    const { ctx, palette } = this;
    const s = this.cellSize;
    const x = col * s;
    const y = row * s;
    const i = row * this.grid.cols + col;
    const p = { row, col };

    // Grid line as background, cell fill inset by one pixel.
    ctx.fillStyle = palette.line;
    ctx.fillRect(x, y, s + 1, s + 1);

    let fill = palette.empty;
    if (this.grid.walls[i] === 1) fill = palette.wall;
    else if (this.path.has(i)) fill = palette.path;
    else if (this.visited.has(i)) fill = palette.visited;
    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, s - 1, s - 1);

    if (this.grid.isStart(p)) this.drawMarker(x, y, palette.start, 'I');
    else if (this.grid.isGoal(p)) this.drawMarker(x, y, palette.goal, 'F');

    if (this.cursor && this.cursor.row === row && this.cursor.col === col) {
      ctx.strokeStyle = palette.cursor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, s - 3, s - 3);
    }
  }

  /** Converts a mouse/pointer position into a cell, or null if outside the board. */
  cellAt(clientX: number, clientY: number): Point | null {
    const rect = this.canvas.getBoundingClientRect();
    const cssWidth = this.grid.cols * this.cellSize + 1;
    const scale = rect.width / cssWidth || 1; // handles CSS scaling
    const col = Math.floor((clientX - rect.left) / scale / this.cellSize);
    const row = Math.floor((clientY - rect.top) / scale / this.cellSize);
    const p = { row, col };
    return this.grid.inBounds(p) ? p : null;
  }

  private drawMarker(x: number, y: number, color: string, label: string): void {
    const { ctx } = this;
    const s = this.cellSize;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + s / 2 + 0.5, y + s / 2 + 0.5, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = this.palette.markerText;
    ctx.font = `700 ${Math.max(8, Math.floor(s * 0.5))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + s / 2 + 0.5, y + s / 2 + 1);
  }
}
