"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useSearchParams } from "next/navigation";

/** The search through the lesson content, on every admin page. */
export function SearchBox() {
  const q = useSearchParams().get("q") ?? "";
  return (
    <Form action="/admin/content/search" role="search" className="flex w-full gap-2">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
        <input
          key={q}
          type="search"
          name="q"
          defaultValue={q}
          required
          maxLength={100}
          aria-label="教材をキーワードか記号で検索"
          placeholder="教材をキーワードか記号で検索（例：なにご、language、n5-2-1-2）"
          className="w-full rounded-xl border-2 border-stone-200 bg-white py-2 pr-3 pl-9 text-base font-bold focus:border-kappa focus:outline-none sm:text-sm"
        />
      </div>
      <button type="submit" className="shrink-0 rounded-xl bg-stone-800 px-4 py-2 text-sm font-extrabold text-white hover:bg-stone-700">
        検索
      </button>
    </Form>
  );
}
