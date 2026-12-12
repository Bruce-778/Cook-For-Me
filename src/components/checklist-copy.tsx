"use client";

import { ChevronDown, Copy } from "lucide-react";
import { useId, useRef, useState } from "react";
import { announce } from "./feedback";

type Props = {
  heading: string;
  items: string[];
  label: string;
  disabled?: boolean;
};

export function ChecklistCopy({ heading, items, label, disabled }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const text = [heading, ...items].join("\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      announce("已复制 " + items.length + " 项食材");
    } catch {
      setOpen(true);
      announce("未能自动复制，请手动复制清单");
      requestAnimationFrame(() => field.current?.select());
    }
  }

  return (
    <>
      <div className="inline-flex min-h-11 rounded-2xl border bg-white text-sm font-bold">
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-l-2xl px-3 hover:text-primary disabled:opacity-50"
          onClick={copy}
          disabled={disabled}
        >
          <Copy className="size-4" />
          {label}
        </button>
        <button
          type="button"
          className="flex min-w-11 items-center justify-center gap-1 rounded-r-2xl border-l px-2 text-muted-foreground hover:text-primary"
          aria-controls={id}
          aria-expanded={open}
          aria-label={open ? "收起清单文本" : "预览清单文本"}
          onClick={() => setOpen(!open)}
        >
          {open ? "收起" : "预览"}
          <ChevronDown className={open ? "size-4 rotate-180" : "size-4"} />
        </button>
      </div>
      <div id={id} hidden={!open} className="order-last min-w-0 basis-full">
        {open && (
          <label className="block text-sm text-muted-foreground">
            只列未勾选的食材，点按文本可全选
            <textarea
              ref={field}
              readOnly
              value={text}
              rows={Math.min(9, items.length + 2)}
              className="mt-2 block w-full resize-y rounded-xl border bg-background p-3 text-base leading-relaxed text-foreground"
              onFocus={(event) => event.currentTarget.select()}
              onClick={(event) => event.currentTarget.select()}
            />
          </label>
        )}
      </div>
    </>
  );
}
