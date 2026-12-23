import { researchAndCreateCharacter } from "@/lib/research";
import { json, refuseCrossSite, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";
export const maxDuration = 180;

const recent = globalThis as unknown as { researchHits?: Map<string, number[]> };

function rateLimited(sub: string): boolean {
  recent.researchHits ??= new Map();
  const now = Date.now();
  const windowMs = 10 * 60_000;
  const hits = (recent.researchHits.get(sub) ?? []).filter((time) => now - time < windowMs);
  if (hits.length >= 6) {
    recent.researchHits.set(sub, hits);
    return true;
  }
  hits.push(now);
  recent.researchHits.set(sub, hits);
  return false;
}

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (rateLimited(identity.sub)) {
    return json({ error: "Too many research requests. Wait a few minutes." }, 429);
  }
  const body = (await request.json().catch(() => null)) as { name?: unknown } | null;
  if (!body) return json({ error: "Invalid JSON." }, 400);
  const result = await researchAndCreateCharacter(identity.sub, body.name);
  if ("error" in result) return json({ error: result.error }, result.status);
  return json(result, 201);
}
