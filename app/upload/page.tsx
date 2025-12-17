"use client";
import { useState } from "react";

type Candidate = {
  id: string; // クライアント側の一時ID
  status: "queued" | "parsing" | "ready" | "saving" | "saved" | "error";
  error?: string;
  previewUrl?: string;
  data?: {
    date: string;       // YYYY-MM-DD
    store?: string;
    amount: number;     // 円（整数）
    category: string;
    note?: string;
    imageBase64?: string;
  };
};

const CATEGORIES = [
  "交際費","会議費","旅費交通費","消耗品費","通信費",
  "水道光熱費","地代家賃","雑費","接待交際費"
];

// 全角→半角＋通貨記号/カンマ除去→number
function normalizeAmount(input: string | number): number {
  if (typeof input === "number") return Math.round(input);
  const half = input
    .replace(/[０-９]/g, (c: string) => String.fromCharCode(c.charCodeAt(0) - 0xFF10 + 0x30))
    .replace(/[¥￥,\s]/g, "");
  const n = Number(half);
  return Number.isFinite(n) ? Math.round(n) : NaN;
}

// 日付文字列（YYYY/MM/DD 等）→ YYYY-MM-DD に揃える（input[type=date]互換）
function normalizeDate(input: string): string {
  const s = (input || "").trim().replace(/[./]/g, "-");
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const mm = m[2].padStart(2, "0");
    const dd = m[3].padStart(2, "0");
    return `${m[1]}-${mm}-${dd}`;
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
  }
  return "";
}

export default function UploadPage() {
  const [items, setItems] = useState<Candidate[]>([]);
  const [busy, setBusy] = useState(false);

  function addFiles(fileList: FileList) {
    const files = Array.from(fileList);
    const arr: Candidate[] = files.map((f) => ({
      id: crypto.randomUUID(),
      status: "queued",
      previewUrl: URL.createObjectURL(f),
    }));
    setItems((prev) => [...prev, ...arr]);
    void parseAllSequential(files, arr.map((a) => a.id));
  }

  // 1枚ずつ順次解析（API制限/競合を避ける）
  async function parseAllSequential(files: File[], ids: string[]) {
    setBusy(true);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      const file = files[i];

      setItems((prev) => prev.map((it) => (it.id === id ? { ...it, status: "parsing" } : it)));

      const fd = new FormData();
      fd.append("file", file);
      try {
        const res = await fetch("/api/receipt", { method: "POST", body: fd });
        const j = await res.json();
        if (!res.ok || j?.ok === false) {
          setItems((prev) =>
            prev.map((it) => (it.id === id ? { ...it, status: "error", error: j?.error ?? res.statusText } : it))
          );
          continue;
        }
        const date = normalizeDate(j.data.date);
        const amount = normalizeAmount(j.data.amount);
        setItems((prev) =>
          prev.map((it) =>
            it.id === id
              ? {
                  ...it,
                  status: "ready",
                  data: {
                    date,
                    store: j.data.store ?? "",
                    amount,
                    category: j.data.category,
                    note: j.data.note ?? "",
                    imageBase64: j.data.imageBase64 ?? undefined,
                  },
                }
              : it
          )
        );
      } catch (e: any) {
        setItems((prev) =>
          prev.map((it) => (it.id === id ? { ...it, status: "error", error: e?.message ?? "解析失敗" } : it))
        );
      }
    }
    setBusy(false);
  }

  // ▼ここから：あなたが指摘してくれた関数たち（UploadPage の中に定義）
  function setField(id: string, patch: Partial<Candidate["data"]>) {
    setItems((prev) =>
      prev.map((x) =>
        x.id === id && x.data ? { ...x, data: { ...x.data, ...patch } } : x
      )
    );
  }

  function removeItem(id: string) {
    setItems((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
  }
  // ▲ここまで

  // 個別保存
  async function saveOne(id: string) {
    const it = items.find((x) => x.id === id);
    if (!it?.data) return;
    const date = normalizeDate(it.data.date);
    const amount = normalizeAmount(it.data.amount as any);
    if (!date) return alert("日付を正しく入力してください（YYYY-MM-DD）");
    if (!Number.isFinite(amount)) return alert("金額を正しく入力してください");

    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, status: "saving" } : x)));

    const payload = { ...it.data, date, amount, source: "ocr" };
    const res = await fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await res.json().catch(() => ({} as any));
    if (!res.ok || j?.ok === false) {
      setItems((prev) =>
        prev.map((x) => (x.id === id ? { ...x, status: "error", error: j?.error ?? "保存失敗" } : x))
      );
      return;
    }
    setItems((prev) => prev.map((x) => (x.id === id ? { ...x, status: "saved" } : x)));
  }

  // まとめて保存（ready のものだけ順次）
  async function saveAll() {
    const ready = items.filter((x) => x.status === "ready");
    for (const it of ready) await saveOne(it.id);
    alert("保存が完了しました（成功分）");
  }

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-4">
      <h1 className="text-2xl font-bold">レシートをアップロード（複数OK）</h1>

      <input
        type="file"
        accept="image/*,application/pdf"
        multiple
        onClick={(e) => { (e.currentTarget as HTMLInputElement).value = ""; }} // 同じファイルでもonChange発火
        onChange={(e) => e.target.files && addFiles(e.target.files)}
        className="border p-2 rounded w-full"
      />

      <div className="flex items-center gap-3">
        <button
          onClick={saveAll}
          disabled={busy || items.every((i) => i.status !== "ready")}
          className="px-4 py-2 bg-black text-white rounded disabled:opacity-40"
        >
          解析済みを一括保存
        </button>
        <a href="/transactions" className="text-blue-600 underline">一覧を開く</a>
      </div>

      {!items.length && <p className="text-sm text-gray-500">ファイルを選ぶとここに並びます。</p>}

      {/* ▼ プレビューのサイズを統一（見やすさUP） */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((it) => (
          <li key={it.id} className="border rounded p-3 space-y-2">
            {it.previewUrl && (
              <div className="relative w-full h-56 bg-gray-50 rounded border flex items-center justify-center">
                {(it.status !== "saving" && it.status !== "saved") && (
                  <button
                    onClick={() => removeItem(it.id)}
                    title="このカードを削除"
                    className="absolute top-1 right-1 w-7 h-7 leading-none text-lg text-red-600 rounded bg-white/80 hover:bg-white"
                  >
                    ×
                  </button>
                )}
                <img
                  src={it.previewUrl}
                  alt="preview"
                  className="max-h-full max-w-full object-contain"
                  loading="lazy"
                />
              </div>
            )}

            <div className="flex items-center justify-between text-sm">
              <div className="font-semibold">
                状態：
                {it.status === "queued" && "待機中"}
                {it.status === "parsing" && "解析中…"}
                {it.status === "ready" && "確認OK（保存可）"}
                {it.status === "saving" && "保存中…"}
                {it.status === "saved" && "保存済み"}
                {it.status === "error" && `エラー: ${it.error}`}
              </div>
            </div>

            {it.data && (
              <div className="text-sm space-y-2">
                <label className="block">
                  <span className="mr-2">日付：</span>
                  <input
                    type="date"
                    value={it.data.date}
                    onChange={(e) => setField(it.id, { date: e.target.value })}
                    className="border rounded p-1"
                  />
                </label>

                <label className="block">
                  <span className="mr-2">店名：</span>
                  <input
                    type="text"
                    value={it.data.store ?? ""}
                    onChange={(e) => setField(it.id, { store: e.target.value })}
                    className="border rounded p-1 w-full"
                    placeholder="FamilyMart など"
                  />
                </label>

                <label className="block">
                  <span className="mr-2">金額：</span>
                  <input
                    type="text"
                    value={String(it.data.amount)}
                    onChange={(e) => setField(it.id, { amount: normalizeAmount(e.target.value) || 0 })}
                    className="border rounded p-1 w-40 text-right"
                    inputMode="numeric"
                    placeholder="¥1,234"
                  />
                </label>

                <div className="flex items-center gap-2">
                  <span>科目：</span>
                  <select
                    value={it.data.category}
                    onChange={(e) => setField(it.id, { category: e.target.value })}
                    className="border rounded p-1"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <span>備考：</span>
                  <input
                    type="text"
                    value={it.data.note ?? ""}
                    onChange={(e) => setField(it.id, { note: e.target.value })}
                    className="flex-1 border rounded p-1"
                    placeholder="任意"
                  />
                </div>

                <div>
                  <button
                    onClick={() => saveOne(it.id)}
                    disabled={it.status !== "ready"}
                    className="mt-2 px-3 py-1 bg-black text-white rounded disabled:opacity-40"
                  >
                    この1件を保存
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
