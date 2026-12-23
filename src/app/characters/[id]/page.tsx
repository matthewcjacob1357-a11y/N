"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CharacterForm, type CharacterFormValues } from "@/components/CharacterForm";
import { SceneGallery } from "@/components/SceneGallery";

export default function EditCharacterPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [initial, setInitial] = useState<CharacterFormValues | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/characters/${params.id}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Not found.");
        const character = data.character;
        setInitial({
          name: character.name,
          age: String(character.age),
          greeting: character.greeting,
          personality: character.personality,
          scenario: character.scenario,
          avatar_emoji: character.avatar_emoji,
          avatar_color: character.avatar_color,
          avatar_url: character.avatar_url ?? "",
        });
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Not found."));
  }, [params.id]);

  async function onDelete() {
    if (!confirm("Delete this character and their chat memory?")) return;
    const response = await fetch(`/api/characters/${params.id}`, { method: "DELETE" });
    if (response.ok) router.push("/");
  }

  return (
    <section className="narrow">
      <h1>Edit character</h1>
      {error ? <p className="error">{error}</p> : null}
      {initial ? <SceneGallery characterId={params.id} /> : null}
      {initial ? <CharacterForm characterId={params.id} initial={initial} /> : <p className="muted">Loading…</p>}
      {initial ? (
        <button className="danger" type="button" onClick={onDelete}>
          Delete character
        </button>
      ) : null}
    </section>
  );
}
