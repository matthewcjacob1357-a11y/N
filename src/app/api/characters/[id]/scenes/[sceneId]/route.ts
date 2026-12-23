import { getCharacter } from "@/lib/characters";
import { getScene, sceneBytes } from "@/lib/scenes";
import { isSafeId } from "@/lib/validate";
import { json, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; sceneId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id, sceneId } = await context.params;
  if (!isSafeId(id) || !isSafeId(sceneId)) return json({ error: "Not found." }, 404);
  const character = await getCharacter(identity.sub, id);
  if (!character) return json({ error: "Not found." }, 404);
  if (character.age < 18) return json({ error: "Not found." }, 404);
  const scene = await getScene(identity.sub, id, sceneId);
  if (!scene) return json({ error: "Not found." }, 404);
  const bytes = new Uint8Array(sceneBytes(scene.image_bytes));
  return new Response(bytes, {
    status: 200,
    headers: {
      "content-type": scene.mime || "image/jpeg",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
