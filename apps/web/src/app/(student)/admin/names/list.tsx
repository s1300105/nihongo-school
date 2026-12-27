"use client";

import { ListFilter } from "lucide-react";
import { useState } from "react";
import { Tile } from "@/components/game/ui";
// (types only: the list itself comes from the server, so its sources are not sent as code)
import type { Name, NameGroup } from "@/lib/admin-names";
import { findNames } from "@/lib/find-names";

export function NameList({ groups }: { groups: NameGroup[] }) {
  const [q, setQ] = useState("");
  const found = findNames(groups, q);
  return (
    <div className="space-y-6">
      <div className="relative max-w-md">
        <ListFilter className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          aria-label="呼び名をしぼり込む"
          placeholder="呼び名をしぼり込む（例：マス、place）"
          className="w-full rounded-xl border-2 border-stone-200 bg-white py-2 pr-3 pl-9 text-base font-bold focus:border-kappa focus:outline-none sm:text-sm"
        />
      </div>
      {q.trim() ? (
        <p role="status" className="text-sm font-bold text-stone-500">{found.length ? `${found.reduce((n, g) => n + g.names.length, 0)} 件` : "見つかりませんでした。"}</p>
      ) : (
        <nav className="flex flex-wrap gap-2" aria-label="呼び名の分類">
          {groups.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="rounded-xl bg-white px-3 py-1.5 text-sm font-extrabold text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50">
              {g.title}
            </a>
          ))}
        </nav>
      )}
      {found.map((g) => (
        <Tile key={g.id} id={g.id} className="scroll-mt-20 p-0">
          <div className="border-b-2 border-stone-100 px-5 py-3">
            <h3 className="font-black">{g.title}</h3>
            <p className="text-sm font-bold text-stone-500">{g.about}</p>
            {g.source ? <p className="mt-1 text-xs font-bold text-stone-500">くわしい決まり：{g.source}</p> : null}
          </div>
          <dl className="divide-y divide-stone-100">
            {g.names.map((n) => (
              <Row key={n.name} n={n} />
            ))}
          </dl>
        </Tile>
      ))}
    </div>
  );
}

function Row({ n }: { n: Name }) {
  const more = [
    ["記号・書き方", n.example, false],
    ["前の言い方・別の言い方", n.was, false],
    ["コード", n.code, true],
  ] as const;
  return (
    <div className="gap-4 px-5 py-2.5 sm:grid sm:grid-cols-[13rem_1fr]">
      <dt className="font-extrabold">{n.name}</dt>
      <dd className="min-w-0 text-sm">
        <p>{n.what}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-4 text-xs font-bold text-stone-500">
          {more.map(([label, text, mono]) =>
            text ? (
              <span key={label} className="min-w-0 break-words">
                {label}：<span className={`text-stone-700 ${mono ? "font-mono" : ""}`}>{text}</span>
              </span>
            ) : null,
          )}
        </p>
      </dd>
    </div>
  );
}
