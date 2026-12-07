import { safeName, usesSleep, type Block } from "./blocks";

/** One line of generated JavaScript. `key` links it to the step that highlights it. */
export type CodeLine = { text: string; key: string | null };

const str = (s: string) => JSON.stringify(s);

/**
 * Turns blocks into readable JavaScript. Keys: a block's id is its main line; `id:h<i>` is the
 * i-th `.then` handler, `id:resolve` the executor's `resolve()`, and `id:call` the call of a
 * declared function.
 */
export function toCode(blocks: Block[]): CodeLine[] {
  const out: CodeLine[] = [];
  if (usesSleep(blocks)) {
    out.push({ text: "const sleep = (ms) => new Promise((r) => setTimeout(r, ms));", key: null });
    out.push({ text: "", key: null });
  }
  emitList(blocks, 0, out);
  return out;
}

function emitList(blocks: Block[], depth: number, out: CodeLine[]) {
  for (const b of blocks) emitBlock(b, depth, out);
}

/** `head(() => {` … body … `}tail`, or a one-liner when the body is empty. */
function callback(out: CodeLine[], depth: number, head: string, tail: string, body: Block[], key: string, open = "() => {") {
  const pad = "  ".repeat(depth);
  if (body.length === 0) {
    out.push({ text: `${pad}${head}${open}}${tail}`, key });
    return;
  }
  out.push({ text: `${pad}${head}${open}`, key });
  emitList(body, depth + 1, out);
  out.push({ text: `${pad}}${tail}`, key: null });
}

function handlers(out: CodeLine[], depth: number, b: Block & { handlers: Block[][] }) {
  b.handlers.forEach((h, i) => {
    const last = i === b.handlers.length - 1;
    callback(out, depth + 1, ".then(", last ? ");" : ")", h, `${b.id}:h${i}`);
  });
}

function emitBlock(b: Block, depth: number, out: CodeLine[]) {
  const pad = "  ".repeat(depth);
  switch (b.type) {
    case "log":
      out.push({ text: `${pad}console.log(${str(b.text)});`, key: b.id });
      return;
    case "timeout":
      callback(out, depth, "setTimeout(", `, ${b.delay});`, b.body, b.id);
      return;
    case "microtask":
      callback(out, depth, "queueMicrotask(", ");", b.body, b.id);
      return;
    case "raf":
      callback(out, depth, "requestAnimationFrame(", ");", b.body, b.id);
      return;
    case "click":
      out.push({ text: `${pad}// the user clicks the button at ${b.at}ms`, key: null });
      callback(out, depth, 'button.addEventListener("click", ', ");", b.body, b.id);
      return;
    case "promise":
      if (b.handlers.length === 0) {
        out.push({ text: `${pad}Promise.resolve();`, key: b.id });
        return;
      }
      out.push({ text: `${pad}Promise.resolve()`, key: b.id });
      handlers(out, depth, b);
      return;
    case "newPromise": {
      const tail = b.handlers.length ? ")" : ");";
      out.push({ text: `${pad}new Promise((resolve) => {`, key: b.id });
      emitList(b.executor, depth + 1, out);
      out.push({ text: `${pad}  resolve();`, key: `${b.id}:resolve` });
      out.push({ text: `${pad}}${tail}`, key: null });
      if (b.handlers.length) handlers(out, depth, b);
      return;
    }
    case "fetch":
      out.push({ text: `${pad}fetch(${str(b.url)}) // responds in ~${b.latency}ms`, key: b.id });
      if (b.handlers.length) handlers(out, depth, b);
      else out[out.length - 1] = { text: `${pad}fetch(${str(b.url)}); // responds in ~${b.latency}ms`, key: b.id };
      return;
    case "busy":
      out.push({ text: `${pad}const end = Date.now() + ${b.ms}; // block the thread`, key: b.id });
      out.push({ text: `${pad}while (Date.now() < end) {}`, key: b.id });
      return;
    case "call":
    case "async": {
      const name = safeName(b.name);
      const kw = b.type === "async" ? "async function" : "function";
      callback(out, depth, `${kw} ${name}`, "", b.body, b.id, "() {");
      out.push({ text: `${pad}${name}();`, key: `${b.id}:call` });
      return;
    }
    case "await": {
      const expr = b.on === "value" ? "null" : b.on === "timeout" ? `sleep(${b.ms})` : `fetch("/api/data") /* ~${b.ms}ms */`;
      out.push({ text: `${pad}await ${expr};`, key: b.id });
      return;
    }
  }
}
