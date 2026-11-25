/** A balanced candidate can have a syntax error; repair it before any speech or ink is exposed. */
export class MalformedTeachingAction {
  constructor(readonly raw: string, readonly issue: string) {}
}

/** Complete-object framing. Token boundaries can occur inside strings, escapes and diagrams. */
export class TeachingActionFramer {
  private input = '';
  private offset = 0;
  private found = false;
  private objectStart = -1;
  private depth = 0;
  private quoted = false;
  private escaped = false;
  private ended = false;
  private arrayStart = -1;
  private arrayEnd = -1;
  push(delta: string): unknown[] {
    this.input += delta;
    if (this.input.length > 2_000_000) throw new Error('Teaching stream is too large');
    const actions: unknown[] = [];
    if (!this.found) {
      const match = /(?<!\\)"actions"\s*:\s*\[/.exec(this.input);
      if (!match) return actions;
      this.offset = match.index + match[0].length;
      this.arrayStart = this.offset - 1;
      this.found = true;
    }
    for (; this.offset < this.input.length && !this.ended; this.offset++) {
      const char = this.input[this.offset];
      if (this.objectStart < 0) {
        if (/\s|,/.test(char)) continue;
        if (char === ']') { this.ended = true; this.arrayEnd = this.offset; break; }
        if (char !== '{') throw new Error('Expected a complete teaching action');
        this.objectStart = this.offset;
        this.depth = 1;
        this.quoted = false;
        continue;
      }
      if (this.quoted) {
        if (this.escaped) this.escaped = false;
        else if (char === '\\') this.escaped = true;
        else if (char === '"') this.quoted = false;
      } else {
        if (char === '"') this.quoted = true;
        else if (char === '{' || char === '[') this.depth++;
        else if (char === '}' || char === ']') this.depth--;
        if (this.depth === 0) {
          const raw = this.input.slice(this.objectStart, this.offset + 1);
          try {actions.push(JSON.parse(raw));} catch (error) {actions.push(new MalformedTeachingAction(raw,error instanceof Error?error.message:'Invalid action JSON'));}
          this.objectStart = -1;
        }
      }
    }
    return actions;
  }
  finish() {
    if (!this.found || !this.ended || this.objectStart >= 0) throw new Error('The teaching stream ended before its actions were complete');
    return this.input;
  }
  /** Retain envelope metadata, replacing the raw candidates with validated actions. */
  documentWithActions(actions: unknown[]) {
    this.finish();
    return this.input.slice(0,this.arrayStart)+JSON.stringify(actions)+this.input.slice(this.arrayEnd+1);
  }
}

/** SSE parser shared by compatible provider transports. Handles CRLF and multiline data. */
export async function* readServerEvents(body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<{event: string; data: string}> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const parse = (raw: string) => ({
    event: raw.split('\n').find(line => line.startsWith('event:'))?.slice(6).trim() || 'message',
    data: raw.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n'),
  });
  const abort = () => { void reader.cancel().catch(() => undefined); };
  signal?.addEventListener('abort', abort, {once: true});
  try {
    while (true) {
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      const {value, done} = await reader.read();
      if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
      buffer += decoder.decode(value, {stream: !done}).replace(/\r/g, '');
      if (buffer.length > 2_000_000) throw new Error('Stream frame is too large');
      let boundary: number;
      while ((boundary = buffer.indexOf('\n\n')) >= 0) {
        const item = parse(buffer.slice(0, boundary)); buffer = buffer.slice(boundary + 2);
        if (item.data) yield item;
      }
      if (done) { if (buffer.trim()) { const item = parse(buffer); if (item.data) yield item; } break; }
    }
  } finally {
    signal?.removeEventListener('abort', abort);
    // Cancellation closes this reader immediately. A proxy's underlying cleanup
    // promise can outlive the turn; it must not hold a checked handoff open.
    void reader.cancel().catch(() => undefined);reader.releaseLock();
  }
}

/** Only played words belong in interruption context. This estimate never includes queued speech. */
export function deliveredSpeech(text: string, fraction: number) {
  const words = text.trim().split(/\s+/);
  return words.slice(0, Math.floor(words.length * Math.max(0, Math.min(1, fraction)))).join(' ');
}
