export default function Home() {
  return (
    <main className="max-w-2xl mx-auto p-6 space-y-4">
      <h1 className="text-3xl font-bold">Keiri.AI（Phase1）</h1>
      <p>レシートをAIで仕訳してCSV出力。左のメニュー or 下のリンクからどうぞ。</p>
      <ul className="list-disc ml-6">
        <li><a className="text-blue-600 underline" href="/upload">/upload（アップロード）</a></li>
        <li><a className="text-blue-600 underline" href="/transactions">/transactions（一覧）</a></li>
        <li><a className="text-blue-600 underline" href="/reports">/reports（レポート & CSV）</a></li>
      </ul>
    </main>
  );
}
