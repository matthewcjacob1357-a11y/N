"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { SceneGallery } from "@/components/SceneGallery";

type Character = {
  id: string;
  name: string;
  age: number;
  avatar_emoji: string;
  avatar_color: string;
  avatar_url: string | null;
};

type Message = { id: string; role: "user" | "assistant"; content: string };
type Memory = { id: string; content: string };

export default function ChatPage() {
  const params = useParams<{ id: string }>();
  const [character, setCharacter] = useState<Character | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  async function load() {
    const response = await fetch(`/api/chat/${params.id}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not open chat.");
    setCharacter(data.character);
    setMessages(data.messages);
    setMemories(data.memories);
  }

  useEffect(() => {
    load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not open chat."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function onSend(event: FormEvent) {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;
    setSending(true);
    setError("");
    setDraft("");
    try {
      const response = await fetch(`/api/chat/${params.id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send.");
      setMessages(data.messages);
      setMemories(data.memories);
    } catch (err: unknown) {
      setDraft(message);
      setError(err instanceof Error ? err.message : "Could not send.");
    } finally {
      setSending(false);
    }
  }

  async function onClear() {
    if (!confirm("Clear this chat? Saved memories stay.")) return;
    const response = await fetch(`/api/chat/${params.id}`, { method: "DELETE" });
    const data = await response.json();
    if (response.ok) {
      setMessages(data.messages);
      setMemories(data.memories);
    }
  }

  return (
    <section className="chat-page">
      <div className="chat-head">
        {character ? (
          <>
            <Avatar
              name={character.name}
              emoji={character.avatar_emoji}
              color={character.avatar_color}
              url={character.avatar_url}
            />
            <div>
              <h1>
                {character.name} <span>{character.age}</span>
              </h1>
              <p>Memory carries across reloads.</p>
            </div>
            <Link className="ghost" href={`/characters/${character.id}`}>
              Edit
            </Link>
          </>
        ) : (
          <h1>Chat</h1>
        )}
      </div>
      {character ? <SceneGallery characterId={character.id} /> : null}
      {memories.length > 0 ? (
        <aside className="memory">
          <strong>Remembered</strong>
          <ul>
            {memories.map((memory) => (
              <li key={memory.id}>{memory.content}</li>
            ))}
          </ul>
        </aside>
      ) : null}
      <div className="thread">
        {messages.map((message) => (
          <div key={message.id} className={`bubble ${message.role}`}>
            {message.content}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {error ? <p className="error">{error}</p> : null}
      <form className="composer" onSubmit={onSend}>
        <textarea
          rows={2}
          maxLength={4000}
          placeholder="Write a message"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="composer-actions">
          <button className="ghost" type="button" onClick={onClear}>
            Clear chat
          </button>
          <button className="primary" type="submit" disabled={sending || draft.trim() === ""}>
            {sending ? "Sending…" : "Send"}
          </button>
        </div>
      </form>
    </section>
  );
}
