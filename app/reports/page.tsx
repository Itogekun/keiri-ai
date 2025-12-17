"use client";
import useSWR from "swr";
import { PieChart, Pie, Tooltip, Legend, ResponsiveContainer } from "recharts";

const fetcher = (url: string) => fetch(url).then(r => r.json());

export default function ReportsPage() {
  const { data } = useSWR("/api/transactions", fetcher);
  const byCat = (data ?? []).reduce((acc: Record<string, number>, t: any) => {
    acc[t.category] = (acc[t.category] ?? 0) + t.amount;
    return acc;
  }, {} as Record<string, number>);
  const chartData = Object.entries(byCat).map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">レポート</h1>
      <div className="h-80 border rounded p-2">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} dataKey="value" nameKey="name" outerRadius={120} label />
            <Tooltip /><Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <a href="/api/export/csv" className="inline-block px-4 py-2 bg-black text-white rounded">
        CSVをダウンロード
      </a>
    </div>
  );
}
