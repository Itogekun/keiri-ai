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
  const data = await prisma.transaction.findMany({
    where,
    orderBy: { date: "desc" },
  });
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  try {
    // まず生文字列で受けて、JSON化に失敗したらその場で返す
    const raw = await req.text();
    let body: any = {};
    try {
      body = JSON.parse(raw);
    } catch {
      return NextResponse.json({ ok: false, stage: "parse_json", raw }, { status: 400 });
    }

    // 何が来てるかサーバー側ログに全部出す（ターミナルに表示）
    console.log("POST /api/transactions body =", body);

    // 最低限の型変換（ここで落ちたらエラー内容を返す）
    const date = typeof body.date === "string" ? new Date(body.date) : body.date;
    if (!date || isNaN(new Date(date).getTime())) {
      return NextResponse.json({ ok: false, stage: "validate_date", got: body.date }, { status: 400 });
    }

    const amount =
      typeof body.amount === "number"
        ? body.amount
        : typeof body.amount === "string"
        ? Number(
            body.amount
              .replace(/[¥￥,\s]/g, "")
              .replace(/[０-９]/g, (c:string) => String.fromCharCode(c.charCodeAt(0) - 0xFF10 + 0x30))
          )
        : NaN;

    if (!Number.isFinite(amount)) {
      return NextResponse.json({ ok: false, stage: "validate_amount", got: body.amount }, { status: 400 });
    }

    const created = await prisma.transaction.create({
      data: {
        date: new Date(date),
        amount,
        store: body.store ?? "",
        category: body.category ?? "雑費",
        note: body.note ?? "",
        imageBase64: body.imageBase64 ?? null,
        source: body.source ?? "ocr",
      },
    });

    return NextResponse.json({ ok: true, stage: "created", created }, { status: 201 });
  } catch (e: any) {
    console.error("POST /api/transactions exception:", e);
    return NextResponse.json({ ok: false, stage: "exception", error: e?.message ?? "server_error" }, { status: 500 });
  }
}
