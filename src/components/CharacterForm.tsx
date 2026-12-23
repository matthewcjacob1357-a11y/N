"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export type CharacterFormValues = {
  name: string;
  age: string;
  greeting: string;
  personality: string;
  scenario: string;
  avatar_emoji: string;
  avatar_color: string;
  avatar_url: string;
};

const EMPTY: CharacterFormValues = {
  name: "",
  age: "18",
  greeting: "",
  personality: "",
  scenario: "",
  avatar_emoji: "✨",
  avatar_color: "#c45c26",
  avatar_url: "",
};

export function CharacterForm({
  initial,
  characterId,
}: {
  initial?: Partial<CharacterFormValues>;
  characterId?: string;
}) {
  const router = useRouter();
  const [values, setValues] = useState<CharacterFormValues>({ ...EMPTY, ...initial });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function set<K extends keyof CharacterFormValues>(key: K, value: CharacterFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const age = Number(values.age);
    if (!Number.isInteger(age) || age < 18) {
      setError("Characters must be adults aged 18 or older. This site does not allow minors.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(characterId ? `/api/characters/${characterId}` : "/api/characters", {
        method: characterId ? "PUT" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, age }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not save this character.");
        return;
      }
      router.push(`/chat/${data.character.id}`);
      router.refresh();
    } catch {
      setError("Could not save this character.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={onSubmit}>
      <label>
        Name
        <input
          required
          maxLength={80}
          value={values.name}
          onChange={(event) => set("name", event.target.value)}
        />
      </label>
      <label>
        Age (18+)
        <input
          required
          type="number"
          min={18}
          max={120}
          step={1}
          value={values.age}
          onChange={(event) => set("age", event.target.value)}
        />
      </label>
      <p className="hint">Every character must be an adult. Ages under 18 are refused.</p>
      <label>
        Greeting
        <textarea
          required
          maxLength={1000}
          rows={3}
          value={values.greeting}
          onChange={(event) => set("greeting", event.target.value)}
        />
      </label>
      <label>
        Personality
        <textarea
          required
          maxLength={4000}
          rows={5}
          value={values.personality}
          onChange={(event) => set("personality", event.target.value)}
        />
      </label>
      <label>
        Scenario
        <textarea
          maxLength={2000}
          rows={3}
          value={values.scenario}
          onChange={(event) => set("scenario", event.target.value)}
        />
      </label>
      <div className="form-row">
        <label>
          Avatar emoji
          <input
            maxLength={8}
            value={values.avatar_emoji}
            onChange={(event) => set("avatar_emoji", event.target.value)}
          />
        </label>
        <label>
          Color
          <input
            type="color"
            value={values.avatar_color}
            onChange={(event) => set("avatar_color", event.target.value)}
          />
        </label>
      </div>
      <label>
        Avatar image URL (https, optional)
        <input
          type="url"
          placeholder="https://"
          value={values.avatar_url}
          onChange={(event) => set("avatar_url", event.target.value)}
        />
      </label>
      {error ? <p className="error">{error}</p> : null}
      <button className="primary" type="submit" disabled={saving}>
        {saving ? "Saving…" : characterId ? "Save character" : "Create character"}
      </button>
    </form>
  );
}
