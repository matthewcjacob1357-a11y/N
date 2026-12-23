"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";

type Character = {
  id: string;
  name: string;
  age: number;
  greeting: string;
  avatar_emoji: string;
  avatar_color: string;
  avatar_url: string | null;
};

export default function HomePage() {
  const [characters, setCharacters] = useState<Character[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/characters")
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load characters.");
        setCharacters(data.characters);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load."));
  }, []);

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Your characters</h1>
          <p>Browse, edit, and chat. Research a name to create an adult character from canon.</p>
        </div>
        <Link className="primary" href="/create">
          New character
        </Link>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {characters === null && !error ? <p className="muted">Loading…</p> : null}
      {characters && characters.length === 0 ? (
        <p className="muted">No characters yet. Create one to start chatting.</p>
      ) : null}
      <div className="grid">
        {characters?.map((character) => (
          <article className="card" key={character.id}>
            <Avatar
              name={character.name}
              emoji={character.avatar_emoji}
              color={character.avatar_color}
              url={character.avatar_url}
              size="lg"
            />
            <div>
              <h2>
                {character.name} <span>{character.age}</span>
              </h2>
              <p>{character.greeting}</p>
            </div>
            <div className="card-actions">
              <Link className="primary" href={`/chat/${character.id}`}>
                Chat
              </Link>
              <Link className="ghost" href={`/characters/${character.id}`}>
                Edit
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
