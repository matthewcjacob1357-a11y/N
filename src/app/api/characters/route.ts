import {
  countCharacters,
  createCharacter,
  listCharacters,
  parseCharacterInput,
  seedIfEmpty,
} from "@/lib/characters";
import { json, refuseCrossSite, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await seedIfEmpty(identity.sub);
  const characters = await listCharacters(identity.sub);
  return json({ characters });
}

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if ((await countCharacters(identity.sub)) >= 50) {
    return json({ error: "You can keep up to 50 characters." }, 400);
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return json({ error: "Invalid JSON." }, 400);
  const parsed = parseCharacterInput(body);
  if ("error" in parsed) return json({ error: parsed.error }, 400);
  const character = await createCharacter(identity.sub, parsed);
  return json({ character }, 201);
}
