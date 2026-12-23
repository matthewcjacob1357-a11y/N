"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export function ResearchForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [working, setWorking] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || working) return;
    setWorking(true);
    setError("");
    setStatus("Researching this character with Grok…");
    try {
      const response = await fetch("/api/characters/research", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not research this character.");
        setStatus("");
        return;
      }
      if (data.imageError) {
        setStatus(`Character created. Scene images: ${data.imageError}`);
      }
      router.push(`/chat/${data.character.id}`);
      router.refresh();
    } catch {
      setError("Could not research this character.");
      setStatus("");
    } finally {
      setWorking(false);
    }
  }

  return (
    <form className="form research-form" onSubmit={onSubmit}>
      <label>
        Character name
        <input
          required
          maxLength={80}
          placeholder="Ellen Ripley"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <p className="hint">
        Grok researches the character, writes a personality, greeting, and scenario, then creates
        them. Adults only. Minors in canon are refused.
      </p>
      {status ? <p className="muted">{status}</p> : null}
      {error ? <p className="error">{error}</p> : null}
      <button className="primary" type="submit" disabled={working || name.trim() === ""}>
        {working ? "Researching…" : "Research and create"}
      </button>
    </form>
  );
}
