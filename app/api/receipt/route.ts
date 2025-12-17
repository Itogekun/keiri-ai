import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { openai } from "@/lib/openai";

const ResultSchema = z.object({
  date: z.string(),
  store: z.string().optional(),
  amount: z.number().int().nonnegative(),
  category: z.string(),
  note: z.string().optional(),
});

function extractJson(text: string): string {
  // remove code fences if any
  const match = text.match(/\{[\s\S]*\}/);
  return match ? match[0] : text;
}

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file") as File | null;
    if (!file) return NextResponse.json({ ok: false, error: "no_file" }, { status: 400 });

    const arrayBuf = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuf).toString("base64");
    const mime = file.type || "image/jpeg";
    const dataUrl = `data:${mime};base64,${base64}`;

    const prompt = `
あなたは日本の経費仕訳アシスタントです。レシート画像から以下を抽出し、**JSONのみ**を返してください。
- date (YYYY-MM-DD)
- store（店名、省略可）
- amount（円、整数）
- category（交際費/会議費/旅費交通費/消耗品費/通信費/水道光熱費/地代家賃/雑費/接待交際費 から最も近い1つ）
- note（自由記述、省略可）
説明文やコードフェンスは不要です。`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "Return only valid JSON." },
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: dataUrl } },
          ] as any,
        },
      ],
      temperature: 0.1,
    });

    const text = completion.choices[0]?.message?.content ?? "{}";
    const jsonText = extractJson(text);
    const parsed = ResultSchema.safeParse(JSON.parse(jsonText));
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: "parse_error", raw: text }, { status: 422 });
    }

    return NextResponse.json({
      ok: true,
      data: { ...parsed.data, imageBase64: base64, confidence: 0.85 },
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e?.message ?? "fail" }, { status: 500 });
  }
}
