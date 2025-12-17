import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Keiri.AI (Phase1)", description: "AI receipt to CSV" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="min-h-screen bg-white text-gray-900">
        <header className="border-b">
          <nav className="max-w-5xl mx-auto flex gap-4 p-4 text-sm">
            <Link className="hover:underline" href="/">Home</Link>
            <Link className="hover:underline" href="/upload">Upload</Link>
            <Link className="hover:underline" href="/transactions">Transactions</Link>
            <Link className="hover:underline" href="/reports">Reports</Link>
          </nav>
        </header>
        <main className="max-w-5xl mx-auto p-6">{children}</main>
      </body>
    </html>
  );
}
