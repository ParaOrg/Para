/** A binary min-heap of nodes by priority; a node pushed again is simply met again, later. */
export class MinHeap {
  private items: { priority: number; node: number }[] = [];
  get size(): number {
    return this.items.length;
  }
  push(priority: number, node: number): void {
    const items = this.items;
    items.push({ priority, node });
    for (let i = items.length - 1; i > 0;) {
      const parent = (i - 1) >> 1;
      if (items[parent].priority <= items[i].priority) break;
      [items[parent], items[i]] = [items[i], items[parent]];
      i = parent;
    }
  }
  pop(): number {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (last && items.length > 0) {
      items[0] = last;
      for (let i = 0; ;) {
        const [left, right] = [2 * i + 1, 2 * i + 2];
        let least = i;
        if (left < items.length && items[left].priority < items[least].priority) least = left;
        if (right < items.length && items[right].priority < items[least].priority) least = right;
        if (least === i) break;
        [items[least], items[i]] = [items[i], items[least]];
        i = least;
      }
    }
    return top.node;
  }
}
