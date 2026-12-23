import { getCharacter } from "@/lib/characters";
import { clearChat, loadChat, sendChat } from "@/lib/chat";
import { isSafeId } from "@/lib/validate";
import { json, refuseCrossSite, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const recent = globalThis as unknown as { chatHits?: Map<string, number[]> };

function rateLimited(sub: string): boolean {
  recent.chatHits ??= new Map();
  const now = Date.now();
  const windowMs = 60_000;
  const hits = (recent.chatHits.get(sub) ?? []).filter((time) => now - time < windowMs);
  if (hits.length >= 20) {
    recent.chatHits.set(sub, hits);
    return true;
  }
  hits.push(now);
  recent.chatHits.set(sub, hits);
  return false;
}

export async function GET(request: Request, context: RouteContext) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  if (!isSafeId(id)) return json({ error: "Not found." }, 404);
  const character = await getCharacter(identity.sub, id);
  if (!character) return json({ error: "Not found." }, 404);
  const chat = await loadChat(identity.sub, character);
  return json({ character, ...chat });
}

export async function POST(request: Request, context: RouteContext) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (rateLimited(identity.sub)) return json({ error: "Too many messages. Wait a minute." }, 429);
  const { id } = await context.params;
  if (!isSafeId(id)) return json({ error: "Not found." }, 404);
  const character = await getCharacter(identity.sub, id);
  if (!character) return json({ error: "Not found." }, 404);
  const body = (await request.json().catch(() => null)) as { message?: unknown } | null;
  if (!body || typeof body.message !== "string") return json({ error: "Message is required." }, 400);
  try {
    const chat = await sendChat(identity.sub, character, body.message);
    return json({ character, ...chat });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat failed.";
    return json({ error: message }, 400);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  if (!isSafeId(id)) return json({ error: "Not found." }, 404);
  const character = await getCharacter(identity.sub, id);
  if (!character) return json({ error: "Not found." }, 404);
  await clearChat(identity.sub, id);
  const chat = await loadChat(identity.sub, character);
  return json({ character, ...chat });
}
