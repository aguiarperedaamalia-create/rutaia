import type { Grid } from './grid';

/**
 * Example map that scales with the board size:
 * three vertical walls with alternating gaps (top / bottom / top) force a zig-zag,
 * plus two horizontal stubs. It always has a solution, and shows well how A*
 * focuses on the goal while Dijkstra/BFS spread in every direction.
 */
export function loadExample(grid: Grid): void {
  const { rows, cols } = grid;
  grid.clearWalls();

  const midRow = Math.floor(rows / 2);
  grid.removeStart();
  grid.removeGoal();
  grid.setStart({ row: midRow, col: 1 });
  grid.setGoal({ row: midRow, col: cols - 2 });

  const q1 = Math.floor(cols * 0.25);
  const q2 = Math.floor(cols * 0.5);
  const q3 = Math.floor(cols * 0.75);
  const topGap = 1;
  const bottomGap = rows - 2;

  for (let row = 0; row < rows; row++) {
    if (row !== topGap) grid.setWall({ row, col: q1 }, true);
    if (row !== bottomGap) grid.setWall({ row, col: q2 }, true);
    if (row !== topGap) grid.setWall({ row, col: q3 }, true);
  }

  const upperStub = Math.floor(rows * 0.3);
  for (let col = q1 + 2; col <= q2 - 2; col++) grid.setWall({ row: upperStub, col }, true);

  const lowerStub = Math.floor(rows * 0.7);
  for (let col = q2 + 2; col <= q3 - 2; col++) grid.setWall({ row: lowerStub, col }, true);
}
