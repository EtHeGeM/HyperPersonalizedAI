import { NextRequest, NextResponse } from "next/server";
import { AgentChatMessage, getAgentCustomerIndex, runAgentChatbot, runAgentOrchestration } from "@/lib/agent";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const customers = await getAgentCustomerIndex();
    return NextResponse.json({ customers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen ajan müşteri listesi route hatası";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      customerId?: string;
      transcript?: string;
      useOpenAI?: boolean;
      objective?: string;
      messages?: AgentChatMessage[];
    };
    if (!body.customerId) {
      return NextResponse.json({ error: "customerId zorunlu" }, { status: 400 });
    }

    if (Array.isArray(body.messages)) {
      const messages = body.messages
        .filter((message) => message && (message.role === "user" || message.role === "assistant"))
        .map((message) => ({
          role: message.role,
          content: String(message.content ?? "").slice(0, 2000)
        }))
        .filter((message) => message.content.trim());

      if (!messages.length) {
        return NextResponse.json({ error: "messages içinde en az bir kullanıcı mesajı zorunlu" }, { status: 400 });
      }

      const result = await runAgentChatbot({
        customerId: body.customerId,
        messages,
        useOpenAI: body.useOpenAI,
        objective: body.objective
      });

      return NextResponse.json(result);
    }

    const result = await runAgentOrchestration({
      customerId: body.customerId,
      transcript: body.transcript,
      useOpenAI: body.useOpenAI,
      objective: body.objective
    });

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen ajan route hatası";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
