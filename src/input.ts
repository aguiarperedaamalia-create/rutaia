import type { Grid } from './grid';
import type { GridRenderer } from './renderer';
import type { Point } from './types';

export type Tool = 'wall' | 'erase' | 'start' | 'goal';
type DragMode = 'none' | 'paint' | 'erase' | 'move-start' | 'move-goal';

export interface GridInputOptions {
  canvas: HTMLCanvasElement;
  grid: Grid;
  renderer: GridRenderer;
  getTool: () => Tool;
  /** Called after any change to the board. */
  onChange: () => void;
  /** Text for screen readers (aria-live region). */
  announce: (message: string) => void;
}

/**
 * Mouse/touch (Pointer Events) and keyboard editing of the board.
 * - Click and drag paints or erases obstacles (the first cell decides which).
 * - Dragging the start or goal moves it.
 * - Right click always erases.
 * - Keyboard: arrows move a cursor, Space/Enter apply the selected tool.
 */
export class GridInput {
  private readonly opts: GridInputOptions;
  private mode: DragMode = 'none';
  private last: Point | null = null;
  private cursor: Point = { row: 0, col: 0 };

  constructor(options: GridInputOptions) {
    this.opts = options;
    const { canvas } = options;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('keydown', this.onKeyDown);
    canvas.addEventListener('blur', () => options.renderer.setCursor(null));
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0 && e.button !== 2) return;
    const cell = this.opts.renderer.cellAt(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault();
    this.opts.canvas.setPointerCapture(e.pointerId);
    this.mode = this.resolveMode(cell, e.button === 2);
    this.last = cell;
    this.apply(cell);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.mode === 'none' || !this.last) return;
    const cell = this.opts.renderer.cellAt(e.clientX, e.clientY);
    if (!cell || (cell.row === this.last.row && cell.col === this.last.col)) return;

    if (this.mode === 'paint' || this.mode === 'erase') {
      // Fill the gap between pointer events so fast strokes stay continuous.
      for (const p of lineBetween(this.last, cell)) this.apply(p);
    } else {
      this.apply(cell);
    }
    this.last = cell;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.mode === 'none') return;
    this.mode = 'none';
    this.last = null;
    if (this.opts.canvas.hasPointerCapture(e.pointerId)) {
      this.opts.canvas.releasePointerCapture(e.pointerId);
    }
  };

  private resolveMode(cell: Point, secondaryButton: boolean): DragMode {
    const { grid } = this.opts;
    const tool = this.opts.getTool();
    if (secondaryButton) return 'erase';
    if (tool !== 'erase') {
      if (grid.isStart(cell)) return 'move-start';
      if (grid.isGoal(cell)) return 'move-goal';
    }
    switch (tool) {
      case 'wall':
        return grid.isWall(cell) ? 'erase' : 'paint';
      case 'erase':
        return 'erase';
      case 'start':
        return 'move-start';
      case 'goal':
        return 'move-goal';
    }
  }

  private apply(cell: Point): void {
    const { grid } = this.opts;
    let changed = false;
    switch (this.mode) {
      case 'paint':
        changed = grid.setWall(cell, true);
        break;
      case 'erase':
        if (grid.isStart(cell)) {
          grid.removeStart();
          changed = true;
        } else if (grid.isGoal(cell)) {
          grid.removeGoal();
          changed = true;
        } else {
          changed = grid.setWall(cell, false);
        }
        break;
      case 'move-start':
        changed = grid.setStart(cell);
        break;
      case 'move-goal':
        changed = grid.setGoal(cell);
        break;
      case 'none':
        break;
    }
    if (changed) this.opts.onChange();
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const { grid, renderer } = this.opts;
    const delta: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    // Keep the cursor inside the board after a resize.
    this.cursor = {
      row: Math.min(this.cursor.row, grid.rows - 1),
      col: Math.min(this.cursor.col, grid.cols - 1),
    };

    if (e.key in delta) {
      e.preventDefault();
      const [dr, dc] = delta[e.key];
      this.cursor = {
        row: Math.min(grid.rows - 1, Math.max(0, this.cursor.row + dr)),
        col: Math.min(grid.cols - 1, Math.max(0, this.cursor.col + dc)),
      };
      renderer.setCursor(this.cursor);
      this.opts.announce(this.describe(this.cursor));
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const tool = this.opts.getTool();
      this.mode =
        tool === 'wall'
          ? grid.isWall(this.cursor)
            ? 'erase'
            : 'paint'
          : tool === 'erase'
            ? 'erase'
            : tool === 'start'
              ? 'move-start'
              : 'move-goal';
      this.apply(this.cursor);
      this.mode = 'none';
      renderer.setCursor(this.cursor);
      this.opts.announce(this.describe(this.cursor));
    }
  };

  private describe(p: Point): string {
    const { grid } = this.opts;
    const state = grid.isStart(p)
      ? 'inicio'
      : grid.isGoal(p)
        ? 'fin'
        : grid.isWall(p)
          ? 'obstáculo'
          : 'libre';
    return `Fila ${p.row + 1}, columna ${p.col + 1}: ${state}`;
  }
}

/** Bresenham line between two cells (both included). */
export function lineBetween(a: Point, b: Point): Point[] {
  const points: Point[] = [];
  let x0 = a.col;
  let y0 = a.row;
  const x1 = b.col;
  const y1 = b.row;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    points.push({ row: y0, col: x0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
  return points;
}
