import { requireAdmin } from "@/lib/auth";
import { Suspense } from "react";
import { SearchBox } from "./search-box";
import { AdminTabs } from "./tabs";

/** The admin pages: inside the same frame as the student screens, in Japanese (the staff language). */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div lang="ja" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black">管理</h1>
        <AdminTabs />
      </div>
      <Suspense fallback={<div className="h-10" />}>
        <SearchBox />
      </Suspense>
      {children}
    </div>
  );
}
