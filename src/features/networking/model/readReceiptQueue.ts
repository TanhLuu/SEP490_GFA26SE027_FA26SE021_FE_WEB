/** One conversation's receipts. Failed requests are eligible again on the next refresh. */
export class ReadReceiptQueue {
  private readonly controller = new AbortController();
  private readonly pending = new Set<string>();
  private readonly acknowledged = new Set<string>();
  private readonly waiting: string[] = [];
  private active = 0;

  constructor(private readonly send: (id: string, signal: AbortSignal) => Promise<unknown>) {}

  add(ids: readonly string[]) {
    if (this.controller.signal.aborted) return;
    for (const id of ids) {
      if (this.pending.has(id) || this.acknowledged.has(id)) continue;
      this.pending.add(id);
      this.waiting.push(id);
    }
    this.drain();
  }

  clearAcknowledged() {
    this.acknowledged.clear();
  }

  dispose() {
    this.controller.abort();
    this.waiting.length = 0;
    this.pending.clear();
    this.acknowledged.clear();
  }

  private drain() {
    while (this.active < 3 && this.waiting.length && !this.controller.signal.aborted) {
      const id = this.waiting.shift();
      if (id === undefined) break;
      this.active++;
      void Promise.resolve()
        .then(() => {
          if (!this.controller.signal.aborted) return this.send(id, this.controller.signal);
        })
        .then(() => {
          if (!this.controller.signal.aborted) {
            const oldest = this.acknowledged.values().next().value;
            if (this.acknowledged.size >= 1024 && oldest !== undefined)
              this.acknowledged.delete(oldest);
            this.acknowledged.add(id);
          }
        })
        .catch(() => {
          /* A subsequent server refresh may retry this receipt. */
        })
        .finally(() => {
          this.pending.delete(id);
          this.active--;
          this.drain();
        });
    }
  }
}
