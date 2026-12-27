import { NAME_GROUPS } from "@/lib/admin-names";
import { requireAdmin } from "@/lib/auth";
import { NameList } from "./list";

/** The names used to run and build the service, with what each one means (lib/admin-names.ts). */
export default async function AdminNames() {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black">呼び名の一覧</h2>
        <p className="mt-1 max-w-2xl text-sm font-bold text-stone-500">開発と保守運用のために付けた呼び名です。前の言い方やコードの名前からも探せます。</p>
      </div>
      <NameList groups={NAME_GROUPS} />
    </div>
  );
}
