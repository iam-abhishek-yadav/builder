"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { selectClass } from "@/components/dsa/player";
import {
  blockCatalog,
  clampInt,
  LIMITS,
  newBlock,
  type AwaitTarget,
  type Block,
  type BlockType,
} from "@/lib/internals/event-loop/blocks";
import { cn } from "@/lib/utils";

/**
 * A nested list editor for event-loop programs: add, edit, reorder and remove blocks. `await`
 * is offered only directly inside an async function, the one place it is valid.
 */
export function BlockEditor({ blocks, onChange, total }: { blocks: Block[]; onChange: (b: Block[]) => void; total: number }) {
  return (
    <div className="space-y-3 p-3">
      <BlockList blocks={blocks} onChange={onChange} depth={0} allowAwait={false} canAdd={total < LIMITS.blocks} />
      <p className="px-1 text-xs text-muted-foreground">
        {total}/{LIMITS.blocks} blocks. Changes replay from the start.
      </p>
    </div>
  );
}

type ListProps = { blocks: Block[]; onChange: (b: Block[]) => void; depth: number; allowAwait: boolean; canAdd: boolean };

function BlockList({ blocks, onChange, depth, allowAwait, canAdd }: ListProps) {
  const set = (i: number, b: Block) => onChange(blocks.map((x, k) => (k === i ? b : x)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...blocks];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {blocks.length === 0 ? <p className="px-1 text-xs text-muted-foreground italic">Empty</p> : null}
      {blocks.map((b, i) => (
        <BlockRow
          key={b.id}
          block={b}
          depth={depth}
          canAdd={canAdd}
          onChange={(nb) => set(i, nb)}
          onRemove={() => onChange(blocks.filter((_, k) => k !== i))}
          onUp={i > 0 ? () => move(i, -1) : undefined}
          onDown={i < blocks.length - 1 ? () => move(i, 1) : undefined}
        />
      ))}
      <AddMenu depth={depth} allowAwait={allowAwait} disabled={!canAdd} onAdd={(t) => onChange([...blocks, newBlock(t)])} />
    </div>
  );
}

function AddMenu({ depth, allowAwait, disabled, onAdd }: { depth: number; allowAwait: boolean; disabled: boolean; onAdd: (t: BlockType) => void }) {
  const id = useId();
  const canNest = depth < LIMITS.depth - 1;
  const groups = [...new Set(blockCatalog.map((c) => c.group))];
  return (
    <div className="flex items-center gap-1.5">
      <Plus className="size-3.5 text-muted-foreground" aria-hidden />
      <label htmlFor={id} className="sr-only">
        Add a block
      </label>
      <select
        id={id}
        value=""
        disabled={disabled}
        onChange={(e) => e.target.value && onAdd(e.target.value as BlockType)}
        className={cn(selectClass, "h-7 text-xs")}
      >
        <option value="">{disabled ? "Block limit reached" : "Add block…"}</option>
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {blockCatalog
              .filter((c) => c.group === g && (canNest || !c.container) && (c.type !== "await" || allowAwait))
              .map((c) => (
                <option key={c.type} value={c.type}>
                  {c.label}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

const typeStyle: Record<BlockType, string> = {
  log: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  call: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  busy: "bg-red-500/10 text-red-700 dark:text-red-300",
  timeout: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  fetch: "bg-sky-500/15 text-sky-800 dark:text-sky-300",
  click: "bg-violet-500/15 text-violet-800 dark:text-violet-300",
  promise: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  newPromise: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  microtask: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  async: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  await: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  raf: "bg-rose-500/15 text-rose-800 dark:text-rose-300",
};

function BlockRow({
  block: b,
  depth,
  canAdd,
  onChange,
  onRemove,
  onUp,
  onDown,
}: {
  block: Block;
  depth: number;
  canAdd: boolean;
  onChange: (b: Block) => void;
  onRemove: () => void;
  onUp?: () => void;
  onDown?: () => void;
}) {
  const label = blockCatalog.find((c) => c.type === b.type)?.label ?? b.type;
  const nested = (title: string, list: Block[], put: (l: Block[]) => void, allowAwait = false, onDrop?: () => void) => (
    <div className="mt-2 ml-1 border-l-2 pl-3">
      <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {title}
        {onDrop ? (
          <button type="button" onClick={onDrop} className="rounded p-0.5 hover:bg-muted hover:text-foreground" aria-label={`Remove ${title}`}>
            <X className="size-3" />
          </button>
        ) : null}
      </p>
      <BlockList blocks={list} onChange={put} depth={depth + 1} allowAwait={allowAwait} canAdd={canAdd} />
    </div>
  );

  const thenLists = (h: Block[][], put: (h: Block[][]) => void) => (
    <>
      {h.map((list, i) =>
        nested(
          i === 0 ? ".then callback" : `.then #${i + 1}`,
          list,
          (l) => put(h.map((x, k) => (k === i ? l : x))),
          false,
          () => put(h.filter((_, k) => k !== i)),
        ),
      )}
      {h.length < LIMITS.handlers && depth < LIMITS.depth - 1 ? (
        <button type="button" onClick={() => put([...h, []])} className="mt-2 ml-1 text-xs text-muted-foreground hover:text-foreground">
          + chain another .then
        </button>
      ) : null}
    </>
  );

  return (
    <div className="rounded-lg border bg-background p-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("rounded px-1.5 py-0.5 font-mono text-[11px] whitespace-nowrap", typeStyle[b.type])}>{label}</span>
        <Fields block={b} onChange={onChange} />
        <span className="ml-auto flex items-center">
          <Button variant="ghost" size="icon-xs" onClick={onUp} disabled={!onUp} aria-label={`Move ${label} up`}>
            <ArrowUp />
          </Button>
          <Button variant="ghost" size="icon-xs" onClick={onDown} disabled={!onDown} aria-label={`Move ${label} down`}>
            <ArrowDown />
          </Button>
          <Button variant="ghost" size="icon-xs" onClick={onRemove} aria-label={`Remove ${label}`}>
            <X />
          </Button>
        </span>
      </div>
      {b.type === "timeout" || b.type === "microtask" || b.type === "raf" || b.type === "click"
        ? nested("callback", b.body, (body) => onChange({ ...b, body }))
        : null}
      {b.type === "call" ? nested("function body", b.body, (body) => onChange({ ...b, body })) : null}
      {b.type === "async" ? nested("async body", b.body, (body) => onChange({ ...b, body }), true) : null}
      {b.type === "newPromise" ? nested("executor (runs now)", b.executor, (executor) => onChange({ ...b, executor })) : null}
      {b.type === "promise" || b.type === "newPromise" || b.type === "fetch" ? thenLists(b.handlers, (handlers) => onChange({ ...b, handlers })) : null}
    </div>
  );
}

const inputClass =
  "h-7 rounded-md border border-input bg-transparent px-2 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

function Fields({ block: b, onChange }: { block: Block; onChange: (b: Block) => void }) {
  switch (b.type) {
    case "log":
      return <Text label="Message" value={b.text} onChange={(text) => onChange({ ...b, text })} />;
    case "timeout":
      return <Num label="Delay" unit="ms" value={b.delay} max={LIMITS.delay} onChange={(delay) => onChange({ ...b, delay })} />;
    case "fetch":
      return (
        <>
          <Text label="URL" value={b.url} onChange={(url) => onChange({ ...b, url })} />
          <Num label="Responds after" unit="ms" min={1} value={b.latency} max={LIMITS.delay} onChange={(latency) => onChange({ ...b, latency })} />
        </>
      );
    case "click":
      return <Num label="User clicks at" unit="ms" value={b.at} max={LIMITS.delay} onChange={(at) => onChange({ ...b, at })} />;
    case "busy":
      return <Num label="Blocks for" unit="ms" min={1} value={b.ms} max={LIMITS.busy} onChange={(ms) => onChange({ ...b, ms })} />;
    case "call":
    case "async":
      return <Text label="Name" value={b.name} onChange={(name) => onChange({ ...b, name: name.replace(/[^\w$]/g, "") })} />;
    case "await":
      return (
        <>
          <Choice
            label="Await"
            value={b.on}
            options={[
              ["value", "a resolved value"],
              ["timeout", "sleep(ms)"],
              ["fetch", "fetch()"],
            ]}
            onChange={(on) => onChange({ ...b, on })}
          />
          {b.on !== "value" ? <Num label="Takes" unit="ms" min={1} value={b.ms} max={LIMITS.delay} onChange={(ms) => onChange({ ...b, ms })} /> : null}
        </>
      );
    default:
      return null;
  }
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <input
      aria-label={label}
      value={value}
      maxLength={LIMITS.text}
      onChange={(e) => onChange(e.target.value)}
      className={cn(inputClass, "w-28 min-w-0")}
    />
  );
}

function Num({
  label,
  unit,
  value,
  min = 0,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min?: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center gap-1 text-xs text-muted-foreground">
      <span className="sr-only">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(clampInt(Number(e.target.value), min, max))}
        className={cn(inputClass, "w-20")}
      />
      {unit}
    </label>
  );
}

function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: AwaitTarget;
  options: [AwaitTarget, string][];
  onChange: (v: AwaitTarget) => void;
}) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as AwaitTarget)} className={cn(selectClass, "h-7 text-xs")}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}
