/**
 * Binary min-heap (priority queue) stored in an array.
 *
 * For index i: parent = (i - 1) >> 1, children = 2i + 1 and 2i + 2.
 * push and pop are O(log n); peek is O(1).
 * The order is defined by a comparator: a negative result means `a` has higher priority.
 */
export class MinHeap<T> {
  private readonly items: T[] = [];
  private readonly compare: (a: T, b: T) => number;

  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }

  get size(): number {
    return this.items.length;
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }

  peek(): T | undefined {
    return this.items[0];
  }

  push(item: T): void {
    this.items.push(item);
    this.siftUp(this.items.length - 1);
  }

  /** Removes and returns the element with the highest priority (smallest value). */
  pop(): T | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop() as T;
    if (this.items.length > 0) {
      this.items[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  /** Moves the element at `index` up until its parent is not greater. */
  private siftUp(index: number): void {
    const item = this.items[index];
    let i = index;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.compare(item, this.items[parent]) >= 0) break;
      this.items[i] = this.items[parent]; // shift parent down ("hole" technique)
      i = parent;
    }
    this.items[i] = item;
  }

  /** Moves the element at `index` down until both children are not smaller. */
  private siftDown(index: number): void {
    const n = this.items.length;
    const item = this.items[index];
    let i = index;
    for (;;) {
      const left = 2 * i + 1;
      if (left >= n) break;
      const right = left + 1;
      const smallest =
        right < n && this.compare(this.items[right], this.items[left]) < 0 ? right : left;
      if (this.compare(this.items[smallest], item) >= 0) break;
      this.items[i] = this.items[smallest];
      i = smallest;
    }
    this.items[i] = item;
  }
}
