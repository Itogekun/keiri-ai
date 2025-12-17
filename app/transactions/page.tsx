"use client";
import useSWR from "swr";
import dayjs from "dayjs";
import { useMemo, useState } from "react";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const CATEGORIES = [
  "交際費","会議費","旅費交通費","消耗品費","通信費",
  "水道光熱費","地代家賃","雑費","接待交際費",
];

function normalizeAmount(input: string | number): number {
  if (typeof input === "number") return Math.round(input);
  const half = input
    .replace(/[０-９]/g, (c: string) => String.fromCharCode(c.charCodeAt(0) - 0xFF10 + 0x30))
    .replace(/[¥￥,\s]/g, "");
  const n = Number(half);
  return Number.isFinite(n) ? Math.round(n) : NaN;
}

export default function TransactionsPage() {
  const { data, mutate, isLoading } = useSWR("/api/transactions", fetcher);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState<boolean>(false); // ← 編集モード

  const total = useMemo(
    () => (data ?? []).reduce((s: number, x: any) => s + (x.amount ?? 0), 0),
    [data]
  );

  async function patch(id: string, patch: any) {
    setSavingId(id);
    const res = await fetch(`/api/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    setSavingId(null);
    if (!res.ok) { alert("更新に失敗しました"); return; }
    mutate();
  }

  async function del(id: string) {
    if (!confirm("この取引を削除しますか？")) return;
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    mutate();
  }

  if (isLoading) return <div className="p-6">読み込み中…</div>;

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold">取引一覧</h1>
        <div className="flex items-center gap-3 text-sm">
          <div>件数：{data?.length ?? 0} / 合計：¥{total.toLocaleString()}</div>
          <label className="flex items-center gap-1 select-none">
            <input
              type="checkbox"
              checked={editMode}
              onChange={(e) => setEditMode(e.target.checked)}
            />
            編集モード
          </label>
          <button onClick={() => mutate()} className="px-3 py-1 border rounded">再読込</button>
        </div>
      </div>

      <table className="w-full text-sm border">
        <thead className="bg-gray-50">
          <tr>
            <th className="p-2 border w-[140px]">日付</th>
            <th className="p-2 border">店名</th>
            <th className="p-2 border w-[120px]">金額</th>
            <th className="p-2 border w-[160px]">科目</th>
            <th className="p-2 border">メモ</th>
            <th className="p-2 border w-[64px]"></th>
          </tr>
        </thead>
        <tbody>
          {data?.map((t: any) => (
            <tr key={t.id} className="align-top">
              {/* 日付 */}
              <td className="p-2 border">
                {editMode ? (
                  <input
                    type="date"
                    defaultValue={dayjs(t.date).format("YYYY-MM-DD")}
                    className="w-[140px] border rounded p-1"
                    onBlur={(e) => {
                      const v = e.target.value;
                      const cur = dayjs(t.date).format("YYYY-MM-DD");
                      if (v && v !== cur) patch(t.id, { date: v });
                    }}
                    disabled={savingId === t.id}
                  />
                ) : (
                  dayjs(t.date).format("YYYY-MM-DD")
                )}
              </td>

              {/* 店名 */}
              <td className="p-2 border">
                {editMode ? (
                  <input
                    type="text"
                    defaultValue={t.store ?? ""}
                    className="w-full border rounded p-1"
                    onBlur={(e) => {
                      const v = e.target.value;
                      if (v !== (t.store ?? "")) patch(t.id, { store: v });
                    }}
                    disabled={savingId === t.id}
                  />
                ) : (
                  t.store
                )}
              </td>

              {/* 金額 */}
              <td className="p-2 border text-right">
                {editMode ? (
                  <input
                    type="text"
                    defaultValue={String(t.amount)}
                    className="w-[120px] border rounded p-1 text-right"
                    inputMode="numeric"
                    onBlur={(e) => {
                      const n = normalizeAmount(e.target.value);
                      if (Number.isFinite(n) && n !== t.amount) patch(t.id, { amount: n });
                      else e.target.value = String(t.amount);
                    }}
                    disabled={savingId === t.id}
                  />
                ) : (
                  <>¥{t.amount.toLocaleString()}</>
                )}
              </td>

              {/* 科目 */}
              <td className="p-2 border">
                {editMode ? (
                  <select
                    defaultValue={t.category}
                    className="w-full border rounded p-1"
                    onChange={(e) => patch(t.id, { category: e.target.value })}
                    disabled={savingId === t.id}
                  >
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                ) : (
                  t.category
                )}
              </td>

              {/* メモ */}
              <td className="p-2 border">
                {editMode ? (
                  <input
                    type="text"
                    defaultValue={t.note ?? ""}
                    className="w-full border rounded p-1"
                    placeholder="備考"
                    onBlur={(e) => {
                      const val = e.target.value;
                      if (val !== (t.note ?? "")) patch(t.id, { note: val });
                    }}
                    disabled={savingId === t.id}
                  />
                ) : (
                  t.note ?? ""
                )}
              </td>

              {/* 削除 */}
              <td className="p-2 border text-right">
                <button
                  title="削除"
                  onClick={() => del(t.id)}
                  className="inline-flex items-center justify-center w-8 h-8 rounded hover:bg-gray-100 text-red-600 text-lg leading-none"
                >
                  ×
                </button>
              </td>
            </tr>
          ))}
          {!data?.length && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-gray-500">
                データがありません。/upload から登録してください。
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
