# Keiri.AI (Phase1 MVP) — Fixed Build

- Prisma schema を複数行ブロックに修正（P1012対策）
- OpenAI 画像入力のメッセージ形式を修正

## セットアップ
```bash
npm i
npm run prisma:migrate
npm run dev
```
`.env` を作成：
```
OPENAI_API_KEY=あなたのキー
DATABASE_URL="file:./dev.db"
NEXT_PUBLIC_APP_URL=http://localhost:3000
```
