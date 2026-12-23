import { getCharacter } from "@/lib/characters";
import { listScenes } from "@/lib/scenes";
import { isSafeId } from "@/lib/validate";
import { json, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  if (!isSafeId(id)) return json({ error: "Not found." }, 404);
  const character = await getCharacter(identity.sub, id);
  if (!character) return json({ error: "Not found." }, 404);
  const scenes = await listScenes(identity.sub, id);
  return json({
    scenes: scenes.map((scene) => ({
      ...scene,
      url: `/api/characters/${id}/scenes/${scene.id}`,
    })),
  });
}
