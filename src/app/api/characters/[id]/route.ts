import {
  deleteCharacter,
  getCharacter,
  parseCharacterInput,
  updateCharacter,
} from "@/lib/characters";
import { isSafeId } from "@/lib/validate";
import { json, refuseCrossSite, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  if (!isSafeId(id)) return json({ error: "Not found." }, 404);
  const character = await getCharacter(identity.sub, id);
  if (!character) return json({ error: "Not found." }, 404);
  return json({ character });
}

export async function PUT(request: Request, context: RouteContext) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  if (!isSafeId(id)) return json({ error: "Not found." }, 404);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ error: "Invalid JSON." }, 400);
  const parsed = parseCharacterInput(body);
  if ("error" in parsed) return json({ error: parsed.error }, 400);
  const character = await updateCharacter(identity.sub, id, parsed);
  if (!character) return json({ error: "Not found." }, 404);
  return json({ character });
}

export async function DELETE(request: Request, context: RouteContext) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  if (!isSafeId(id)) return json({ error: "Not found." }, 404);
  const ok = await deleteCharacter(identity.sub, id);
  if (!ok) return json({ error: "Not found." }, 404);
  return json({ ok: true });
}
