import type { GridRenderer } from './renderer';
import type { SearchResult } from './types';

/** Expanded cells drawn per frame for speeds 1..10. */
const SPEED_STEPS = [1, 2, 3, 4, 6, 9, 14, 22, 40, 80];

/**
 * Animates a SearchResult with requestAnimationFrame:
 * first the expanded nodes (in order), then the final path.
 * The promise resolves true when finished or false when cancelled.
 */
export class SearchAnimator {
  private frameId: number | null = null;
  private resolveCurrent: ((completed: boolean) => void) | null = null;

  get isRunning(): boolean {
    return this.resolveCurrent !== null;
  }

  play(result: SearchResult, renderer: GridRenderer, speed: number): Promise<boolean> {
    this.cancel();
    renderer.clearOverlays();

    // Respect users who ask the system for less motion.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      renderer.showResult(result);
      return Promise.resolve(true);
    }

    const level = Math.min(10, Math.max(1, Math.round(speed) || 5));
    const visitedPerFrame = SPEED_STEPS[level - 1];
    const pathPerFrame = Math.max(1, Math.floor(visitedPerFrame / 8));
    const { expandedOrder, path } = result;
    let visitedIndex = 0;
    let pathIndex = 0;

    return new Promise<boolean>((resolve) => {
      this.resolveCurrent = resolve;
      const step = (): void => {
        if (visitedIndex < expandedOrder.length) {
          const end = Math.min(visitedIndex + visitedPerFrame, expandedOrder.length);
          for (; visitedIndex < end; visitedIndex++) renderer.markVisited(expandedOrder[visitedIndex]);
        } else if (pathIndex < path.length) {
          const end = Math.min(pathIndex + pathPerFrame, path.length);
          for (; pathIndex < end; pathIndex++) renderer.markPath(path[pathIndex]);
        } else {
          this.finish(true);
          return;
        }
        this.frameId = requestAnimationFrame(step);
      };
      this.frameId = requestAnimationFrame(step);
    });
  }

  cancel(): void {
    if (this.frameId !== null) cancelAnimationFrame(this.frameId);
    this.finish(false);
  }

  private finish(completed: boolean): void {
    const resolve = this.resolveCurrent;
    this.resolveCurrent = null;
    this.frameId = null;
    resolve?.(completed);
  }
}
