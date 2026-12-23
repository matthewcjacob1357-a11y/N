import { sql } from "./db";
import { grokComplete, grokConfigured, sampleReply, type GrokMessage } from "./grok";
import { newId } from "./ids";
import {
  involvesMinorSexualContent,
  isSexualOrRomantic,
  mentionsMinor,
  MINOR_CHAT_REFUSAL,
} from "./safety";
import type { Character } from "./characters";

export type ChatMessage = {
  id: string;
  conversation_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export type Memory = {
  id: string;
  content: string;
  created_at: string;
};

const HISTORY_LIMIT = 24;
const MEMORY_LIMIT = 40;
const MAX_USER_CHARS = 4000;

export async function getOrCreateConversation(ownerSub: string, characterId: string): Promise<string> {
  const existing = await sql<{ id: string }>(
    "select id from conversations where owner_sub = $1 and character_id = $2",
    [ownerSub, characterId],
  );
  if (existing[0]) return existing[0].id;
  const id = newId();
  await sql(
    "insert into conversations (id, owner_sub, character_id) values ($1, $2, $3)",
    [id, ownerSub, characterId],
  );
  return id;
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  return sql<ChatMessage>(
    `select id, conversation_id, role, content, created_at
     from messages where conversation_id = $1 order by created_at asc`,
    [conversationId],
  );
}

export async function listMemories(ownerSub: string, characterId: string): Promise<Memory[]> {
  return sql<Memory>(
    `select id, content, created_at from memories
     where owner_sub = $1 and character_id = $2
     order by created_at asc`,
    [ownerSub, characterId],
  );
}

async function insertMessage(
  conversationId: string,
  role: "user" | "assistant",
  content: string,
): Promise<ChatMessage> {
  const id = newId();
  const rows = await sql<ChatMessage>(
    `insert into messages (id, conversation_id, role, content)
     values ($1, $2, $3, $4)
     returning id, conversation_id, role, content, created_at`,
    [id, conversationId, role, content],
  );
  await sql("update conversations set updated_at = now() where id = $1", [conversationId]);
  return rows[0];
}

async function addMemory(ownerSub: string, characterId: string, content: string): Promise<void> {
  const trimmed = content.trim().slice(0, 400);
  if (trimmed === "") return;
  const existing = await listMemories(ownerSub, characterId);
  const needle = trimmed.toLowerCase();
  if (
    existing.some((memory) => {
      const hay = memory.content.toLowerCase();
      return hay === needle || hay.includes(needle) || needle.includes(hay);
    })
  ) {
    return;
  }
  if (existing.length >= MEMORY_LIMIT) {
    await sql("delete from memories where id = $1", [existing[0].id]);
  }
  await sql(
    "insert into memories (id, owner_sub, character_id, content) values ($1, $2, $3, $4)",
    [newId(), ownerSub, characterId, trimmed],
  );
}

function extractLocalMemories(userText: string): string[] {
  const facts: string[] = [];
  const patterns = [
    /\bmy name is ([^.!?\n]{1,60})/i,
    /\bi(?:['’]m| am) ([^.!?\n]{1,80})/i,
    /\bmy favorite ([^.!?\n]{1,80})/i,
    /\bremember (?:that )?([^.!?\n]{1,160})/i,
    /\bi (?:like|love|hate|prefer) ([^.!?\n]{1,80})/i,
  ];
  for (const pattern of patterns) {
    const match = userText.match(pattern);
    if (match) facts.push(match[0].trim());
  }
  return facts.filter(
    (fact, index) =>
      facts.findIndex(
        (other) =>
          other.toLowerCase() === fact.toLowerCase() ||
          other.toLowerCase().includes(fact.toLowerCase()) ||
          fact.toLowerCase().includes(other.toLowerCase()),
      ) === index,
  );
}

async function extractMemoriesWithGrok(
  character: Character,
  userText: string,
  assistantText: string,
): Promise<string[]> {
  const raw = await grokComplete(
    [
      {
        role: "system",
        content:
          "Extract durable facts the character should remember about the user. Return a JSON array of short strings only. If nothing new is worth remembering, return []. Do not include sexual content involving anyone under 18.",
      },
      {
        role: "user",
        content: `Character: ${character.name}, age ${character.age}\nUser: ${userText}\nCharacter reply: ${assistantText}`,
      },
    ],
    400,
  );
  const start = raw.indexOf("[");
  const end = raw.lastIndexOf("]");
  if (start === -1 || end === -1) return extractLocalMemories(userText);
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
    if (!Array.isArray(parsed)) return extractLocalMemories(userText);
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter((item) => item !== "" && !involvesMinorSexualContent(item))
      .slice(0, 8);
  } catch {
    return extractLocalMemories(userText);
  }
}

function buildSystemPrompt(character: Character, memories: Memory[]): string {
  const memoryBlock =
    memories.length === 0
      ? "You have no stored memories of this user yet."
      : memories.map((memory, index) => `${index + 1}. ${memory.content}`).join("\n");

  return [
    `You are ${character.name}, an adult character who is ${character.age} years old.`,
    "Stay in character. Write natural dialogue and brief action beats.",
    `Personality: ${character.personality}`,
    character.scenario ? `Scenario: ${character.scenario}` : "",
    "This is a private adult chat. Consensual romantic and NSFW roleplay is allowed because every character here is 18 or older.",
    "Hard rule: refuse and do not generate sexual or romantic content involving minors or anyone under 18, including characters described as under 18, ageplay that makes someone under 18, or the user claiming to be under 18.",
    "If a request would sexualize a minor, refuse in character without generating that content.",
    "Memories from earlier chats with this user:",
    memoryBlock,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function loadChat(ownerSub: string, character: Character) {
  const conversationId = await getOrCreateConversation(ownerSub, character.id);
  let messages = await listMessages(conversationId);
  if (messages.length === 0) {
    const greeting = await insertMessage(conversationId, "assistant", character.greeting);
    messages = [greeting];
  }
  const memories = await listMemories(ownerSub, character.id);
  return { conversationId, messages, memories, grok: grokConfigured() };
}

export async function sendChat(
  ownerSub: string,
  character: Character,
  rawText: string,
): Promise<{ messages: ChatMessage[]; memories: Memory[]; grok: boolean; refused?: boolean }> {
  const text = rawText.replace(/\u0000/g, "").trim().slice(0, MAX_USER_CHARS);
  if (text === "") {
    throw new Error("Message is empty.");
  }
  if (character.age < 18) {
    throw new Error(MINOR_CHAT_REFUSAL);
  }

  const conversationId = await getOrCreateConversation(ownerSub, character.id);
  const prior = await listMessages(conversationId);
  if (prior.length === 0) {
    await insertMessage(conversationId, "assistant", character.greeting);
  }
  await insertMessage(conversationId, "user", text);

  const blocked =
    involvesMinorSexualContent(text) ||
    (mentionsMinor(text) && isSexualOrRomantic(text)) ||
    /\b(i(?:['’]m| am)|we(?:['’]re| are)) (?:under ?18|underage|a minor|1[0-7])\b/i.test(text);

  let reply: string;
  let refused = false;
  if (blocked) {
    reply = MINOR_CHAT_REFUSAL;
    refused = true;
  } else {
    const history = (await listMessages(conversationId)).slice(-HISTORY_LIMIT);
    const memories = await listMemories(ownerSub, character.id);
    const pendingFacts = grokConfigured() ? [] : extractLocalMemories(text);
    if (!grokConfigured()) {
      reply = sampleReply(
        character.name,
        [...memories.map((memory) => memory.content), ...pendingFacts],
        text,
      );
    } else {
      const prompt: GrokMessage[] = [
        { role: "system", content: buildSystemPrompt(character, memories) },
        ...history.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      ];
      reply = await grokComplete(prompt);
      if (involvesMinorSexualContent(reply) || (mentionsMinor(reply) && isSexualOrRomantic(reply))) {
        reply = MINOR_CHAT_REFUSAL;
        refused = true;
      }
    }
  }

  await insertMessage(conversationId, "assistant", reply);

  if (!refused) {
    const facts = grokConfigured()
      ? await extractMemoriesWithGrok(character, text, reply).catch(() => extractLocalMemories(text))
      : extractLocalMemories(text);
    for (const fact of facts) {
      await addMemory(ownerSub, character.id, fact);
    }
  }

  return {
    messages: await listMessages(conversationId),
    memories: await listMemories(ownerSub, character.id),
    grok: grokConfigured(),
    refused,
  };
}

export async function clearChat(ownerSub: string, characterId: string): Promise<void> {
  const conversationId = await getOrCreateConversation(ownerSub, characterId);
  await sql("delete from messages where conversation_id = $1", [conversationId]);
}
