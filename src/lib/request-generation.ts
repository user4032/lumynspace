/** A reset supersedes in-flight pagination; stale results cannot release its lock. */
export class RequestGeneration {
  private generation = 0
  private busy = false
  begin(reset = false): number | null {
    if (this.busy && !reset) return null
    this.busy = true
    return ++this.generation
  }
  current(token: number) { return token === this.generation }
  finish(token: number) { if (this.current(token)) this.busy = false }
  invalidate(pause = false) { this.generation++; this.busy = pause }
}
