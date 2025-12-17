import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const where: any = {};
  if (from || to) where.date = {};
  if (from) where.date.gte = new Date(from!);
  if (to)   where.date.lte = new Date(to!);

  const list = await prisma.transaction.findMany({ where, orderBy: { date: "asc" }});

  const header = ["date","store","amount","category","note"];
  const rows = list.map(t => [
    t.date.toISOString().slice(0,10),
    (t.store ?? "").replaceAll(",", " "),
    t.amount.toString(),
    t.category,
    (t.note ?? "").replaceAll("\n"," "),
  ]);

  const csv = [header, ...rows].map(r => r.map(x => `"${x}"`).join(",")).join("\n");
  const bom = Buffer.from([0xEF,0xBB,0xBF]);
  const body = Buffer.concat([bom, Buffer.from(csv)]);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=transactions.csv",
    },
  });
}
