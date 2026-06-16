import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { readCsv } from "@/lib/data";

export const dynamic = "force-dynamic";

const SYSTEM_INSTRUCTIONS = `Sen bir Telco CRM ve güven temelli kişiselleştirme asistanısın.
Türkçe, kısa, saygılı ve manipülatif olmayan yanıt üret.
Kurallar:
- Şikayet çözülmeden agresif satış önerme.
- İzin yoksa pazarlama mesajı üretme; yalnızca servis iletişimi öner.
- Sahte aciliyet, korku dili, hassas kişisel çıkarım ve gizli ticari niyet kullanma.
- Ulusal kimlik numarası, açık adres, telefon numarası veya hassas kişisel veri istemeyi önerme.
- Kimlik doğrulama gerekiyorsa yalnızca "kurumun onaylı güvenli doğrulama adımı" gibi genel ifade kullan.
- Öneriyi "Aksiyon", "Gerekçe", "Müşteriye söylenecek yanıt" ve "Güvenlik kuralı" başlıklarıyla yaz.`;

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { customerId?: string; task?: string };
    if (!body.customerId) {
      return NextResponse.json({ error: "customerId zorunlu" }, { status: 400 });
    }

    const rows = await readCsv("next_best_action_recommendations.csv");
    const customer = rows.find((row) => row.customer_id === body.customerId);
    if (!customer) {
      return NextResponse.json({ error: "Müşteri bulunamadı" }, { status: 404 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json(
        {
          error: "OPENAI_API_KEY tanımlı değil. ChatGPT API üretimini açmak için web/.env.local dosyasına ekleyin.",
          fallback: {
            action: customer.next_best_action,
            rationale: customer.reason_for_action,
            customer_message: `${customer.complaint_category} konunuz için önceliğimiz çözüm adımını netleştirmek. Detayları şeffaf şekilde paylaşacağız.`,
            guardrail: customer.trust_guardrail
          }
        },
        { status: 200 }
      );
    }

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const model = process.env.OPENAI_MODEL ?? "gpt-5-mini";
    const prompt = `Görev: ${body.task ?? "Temsilci destek yanıtı ve müşteri mesajı üret"}

Müşteri sinyalleri:
${JSON.stringify(customer, null, 2)}

Çıktı Türkçe olsun. En fazla 180 kelime kullan.`;

    const response = await client.responses.create({
      model,
      instructions: SYSTEM_INSTRUCTIONS,
      input: prompt,
      max_output_tokens: 900,
      reasoning: { effort: "low" }
    });

    const text = response.output_text?.trim();
    if (!text) {
      return NextResponse.json({
        model,
        customer,
        error: "OpenAI yanıtında final metin yok. Daha yüksek max_output_tokens değeri veya farklı OPENAI_MODEL deneyin.",
        fallback: {
          action: customer.next_best_action,
          rationale: customer.reason_for_action,
          customer_message: `${customer.complaint_category} konunuz için önceliğimiz çözüm adımını netleştirmek. Detayları şeffaf şekilde paylaşacağız.`,
          guardrail: customer.trust_guardrail
        }
      });
    }

    return NextResponse.json({
      model,
      customer,
      text
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen yapay zeka route hatası";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
