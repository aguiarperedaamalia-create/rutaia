import type { GridSnapshot, Point } from './types';

export const DEFAULT_COLS = 30;
export const DEFAULT_ROWS = 20;
export const GRID_LIMITS = { minCols: 10, maxCols: 60, minRows: 8, maxRows: 40 } as const;

export const samePoint = (a: Point, b: Point): boolean => a.row === b.row && a.col === b.col;

/**
 * Editable board model (UI thread). Walls are a flat Uint8Array for speed
 * and so the snapshot can be copied cheaply to the worker.
 */
export class Grid {
  rows: number;
  cols: number;
  walls: Uint8Array;
  start: Point | null = null;
  goal: Point | null = null;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.walls = new Uint8Array(rows * cols);
    this.resetEndpoints();
  }

  index(p: Point): number {
    return p.row * this.cols + p.col;
  }

  inBounds(p: Point): boolean {
    return p.row >= 0 && p.row < this.rows && p.col >= 0 && p.col < this.cols;
  }

  isWall(p: Point): boolean {
    return this.inBounds(p) && this.walls[this.index(p)] === 1;
  }

  isStart(p: Point): boolean {
    return this.start !== null && samePoint(this.start, p);
  }

  isGoal(p: Point): boolean {
    return this.goal !== null && samePoint(this.goal, p);
  }

  /** Sets or clears an obstacle. Start and goal cells are protected. Returns true if changed. */
  setWall(p: Point, wall: boolean): boolean {
    if (!this.inBounds(p)) return false;
    if (wall && (this.isStart(p) || this.isGoal(p))) return false;
    const i = this.index(p);
    const value = wall ? 1 : 0;
    if (this.walls[i] === value) return false;
    this.walls[i] = value;
    return true;
  }

  /** Places the start (removing a wall if needed). Cannot overlap the goal. */
  setStart(p: Point): boolean {
    if (!this.inBounds(p) || this.isGoal(p) || this.isStart(p)) return false;
    this.walls[this.index(p)] = 0;
    this.start = { row: p.row, col: p.col };
    return true;
  }

  setGoal(p: Point): boolean {
    if (!this.inBounds(p) || this.isStart(p) || this.isGoal(p)) return false;
    this.walls[this.index(p)] = 0;
    this.goal = { row: p.row, col: p.col };
    return true;
  }

  removeStart(): void {
    this.start = null;
  }

  removeGoal(): void {
    this.goal = null;
  }

  clearWalls(): void {
    this.walls.fill(0);
  }

  /** Start on the left, goal on the right, both in the middle row. */
  resetEndpoints(): void {
    const mid = Math.floor(this.rows / 2);
    this.start = null;
    this.goal = null;
    this.setStart({ row: mid, col: Math.min(2, this.cols - 1) });
    this.setGoal({ row: mid, col: Math.max(this.cols - 3, 0) });
  }

  resize(cols: number, rows: number): void {
    this.cols = cols;
    this.rows = rows;
    this.walls = new Uint8Array(rows * cols);
    this.resetEndpoints();
  }

  /** Independent copy for the worker. Throws if start or goal is missing. */
  toSnapshot(): GridSnapshot {
    if (!this.start || !this.goal) {
      throw new Error('El tablero necesita un inicio y un fin.');
    }
    return {
      rows: this.rows,
      cols: this.cols,
      walls: this.walls.slice(),
      start: { ...this.start },
      goal: { ...this.goal },
    };
  }
}
