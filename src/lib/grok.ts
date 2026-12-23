const GROK_RESPONSES_URL = "https://api.grok.com/v1/responses";
const GROK_IMAGES_URL = "https://api.grok.com/v1/images/generations";
const GROK_MODEL = "grok-4.7";
const GROK_IMAGE_MODELS = ["grok-imagine-image-2.0", "grok-imagine-image"] as const;

export type GrokMessage = { role: "system" | "user" | "assistant"; content: string };

export type GrokTool = { type: "web_search" } | { type: "x_search" };

export function grokConfigured(): boolean {
  return (process.env.XAI_API_KEY?.trim() ?? "") !== "";
}

function grokKey(): string {
  const key = process.env.XAI_API_KEY?.trim() ?? "";
  if (key === "") {
    throw new Error("XAI_API_KEY is not set");
  }
  return key;
}

async function grokFetch(url: string, body: unknown, timeoutMs: number): Promise<Response> {
  const key = grokKey();
  return fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
}

function readGrokText(payload: {
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
  output_text?: string;
}): string {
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
  return chunks.join("").trim();
}

export async function grokComplete(
  messages: GrokMessage[],
  maxOutputTokens = 1200,
  options?: { tools?: GrokTool[]; timeoutMs?: number },
): Promise<string> {
  const response = await grokFetch(
    GROK_RESPONSES_URL,
    {
      model: GROK_MODEL,
      store: false,
      max_output_tokens: maxOutputTokens,
      input: messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      ...(options?.tools && options.tools.length > 0 ? { tools: options.tools } : {}),
    },
    options?.timeoutMs ?? 60_000,
  );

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

  const text = readGrokText(payload);
  if (text === "") throw new Error("Grok returned an empty reply");
  return text;
}

export type GeneratedImage = {
  bytes: Buffer;
  mime: string;
};

export async function grokGenerateImage(prompt: string): Promise<GeneratedImage> {
  let lastError = "Grok image generation failed";
  for (const model of GROK_IMAGE_MODELS) {
    const response = await grokFetch(
      GROK_IMAGES_URL,
      {
        model,
        prompt,
        n: 1,
        aspect_ratio: "3:4",
        resolution: "1k",
        response_format: "b64_json",
      },
      90_000,
    );
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      lastError = `Grok image request failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : ""}`;
      if (response.status === 404 || response.status === 400) continue;
      throw new Error(lastError);
    }
    const payload = (await response.json()) as {
      data?: Array<{ b64_json?: string; url?: string; mime_type?: string }>;
    };
    const item = payload.data?.[0];
    if (item?.b64_json) {
      const bytes = Buffer.from(item.b64_json, "base64");
      if (bytes.length === 0 || bytes.length > 8_000_000) {
        throw new Error("Grok returned an unusable image");
      }
      return { bytes, mime: item.mime_type?.startsWith("image/") ? item.mime_type : "image/jpeg" };
    }
    lastError = "Grok image generation returned no image data";
  }
  throw new Error(lastError);
}

export function sampleReply(characterName: string, memories: string[], userText: string): string {
  const remembered =
    memories.length > 0
      ? ` I still remember: ${memories.slice(-5).join(" ")}`
      : " I don't have earlier notes from you yet.";
  return `${characterName} (sample reply — add XAI_API_KEY for Grok): I heard you say “${userText.slice(0, 180)}”.${remembered}`;
}
