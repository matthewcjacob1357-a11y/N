import { grokConfigured } from "@/lib/grok";
import { json, requireViewer } from "@/lib/viewer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  return json({
    name: identity.kind === "person" ? identity.name : identity.name,
    grok: grokConfigured(),
  });
}
