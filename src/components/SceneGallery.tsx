"use client";

import { useEffect, useState } from "react";

type Scene = {
  id: string;
  caption: string;
  url: string;
};

export function SceneGallery({ characterId }: { characterId: string }) {
  const [scenes, setScenes] = useState<Scene[] | null>(null);

  useEffect(() => {
    fetch(`/api/characters/${characterId}/scenes`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load scenes.");
        setScenes(data.scenes);
      })
      .catch(() => setScenes([]));
  }, [characterId]);

  if (!scenes || scenes.length === 0) return null;

  return (
    <section className="scenes">
      <h2>Scenes</h2>
      <div className="scene-grid">
        {scenes.map((scene) => (
          <figure key={scene.id}>
            {/* Generated scene images are served from this app after the owner check. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={scene.url} alt={scene.caption || "Character scene"} />
            {scene.caption ? <figcaption>{scene.caption}</figcaption> : null}
          </figure>
        ))}
      </div>
    </section>
  );
}
