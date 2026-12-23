const GROK_RESPONSES_URL = "https://api.grok.com/v1/responses";
const GROK_MODEL = "grok-4.7";

export type GrokMessage = { role: "system" | "user" | "assistant"; content: string };

export function grokConfigured(): boolean {
  return (process.env.XAI_API_KEY?.trim() ?? "") !== "";
}

export async function grokComplete(messages: GrokMessage[], maxOutputTokens = 1200): Promise<string> {
  const key = process.env.XAI_API_KEY?.trim() ?? "";
  if (key === "") {
    throw new Error("XAI_API_KEY is not set");
  }

  const response = await fetch(GROK_RESPONSES_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GROK_MODEL,
      store: false,
      max_output_tokens: maxOutputTokens,
      input: messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Grok request failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`);
  }

  const payload = (await response.json()) as {
    output?: Array<{
      type?: string;
      content?: Array<{ type?: string; text?: string }>;
    }>;
    output_text?: string;
  };

  if (typeof payload.output_text === "string" && payload.output_text.trim() !== "") {
    return payload.output_text.trim();
  }

  const chunks: string[] = [];
  for (const item of payload.output ?? []) {
    if (item.type && item.type !== "message") continue;
    for (const part of item.content ?? []) {
      if ((part.type === "output_text" || part.type === "text") && part.text) {
        chunks.push(part.text);
      }
    }
  }
  const text = chunks.join("").trim();
  if (text === "") throw new Error("Grok returned an empty reply");
  return text;
}

export function sampleReply(characterName: string, memories: string[], userText: string): string {
  const remembered =
    memories.length > 0
      ? ` I still remember: ${memories.slice(-5).join(" ")}`
      : " I don't have earlier notes from you yet.";
  return `${characterName} (sample reply — add XAI_API_KEY for Grok): I heard you say “${userText.slice(0, 180)}”.${remembered}`;
}
