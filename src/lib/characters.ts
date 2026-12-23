import { sql } from "./db";
import { newId } from "./ids";
import {
  characterFieldsImplyMinor,
  MINOR_CREATE_ERROR,
  parseAdultAge,
} from "./safety";
import { deleteScenes } from "./scenes";
import { clip, parseAvatarColor, parseAvatarEmoji, parseAvatarUrl } from "./validate";

export type Character = {
  id: string;
  owner_sub: string;
  name: string;
  age: number;
  greeting: string;
  personality: string;
  scenario: string;
  avatar_emoji: string;
  avatar_color: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type CharacterInput = {
  name: string;
  age: number;
  greeting: string;
  personality: string;
  scenario: string;
  avatar_emoji: string;
  avatar_color: string;
  avatar_url: string | null;
};

export function parseCharacterInput(body: Record<string, unknown>): CharacterInput | { error: string } {
  const name = clip(body.name, 80);
  const greeting = clip(body.greeting, 1000);
  const personality = clip(body.personality, 4000);
  const scenario = clip(body.scenario, 2000);
  const age = parseAdultAge(body.age);
  if (name === "") return { error: "Name is required." };
  if (age === null) return { error: MINOR_CREATE_ERROR };
  if (greeting === "") return { error: "Greeting is required." };
  if (personality === "") return { error: "Personality is required." };
  if (characterFieldsImplyMinor({ name, greeting, personality, scenario })) {
    return { error: MINOR_CREATE_ERROR };
  }
  return {
    name,
    age,
    greeting,
    personality,
    scenario,
    avatar_emoji: parseAvatarEmoji(body.avatar_emoji),
    avatar_color: parseAvatarColor(body.avatar_color),
    avatar_url: parseAvatarUrl(body.avatar_url),
  };
}

export async function listCharacters(ownerSub: string): Promise<Character[]> {
  return sql<Character>(
    `select id, owner_sub, name, age, greeting, personality, scenario,
            avatar_emoji, avatar_color, avatar_url, created_at, updated_at
     from characters where owner_sub = $1 order by updated_at desc`,
    [ownerSub],
  );
}

export async function getCharacter(ownerSub: string, id: string): Promise<Character | null> {
  const rows = await sql<Character>(
    `select id, owner_sub, name, age, greeting, personality, scenario,
            avatar_emoji, avatar_color, avatar_url, created_at, updated_at
     from characters where owner_sub = $1 and id = $2`,
    [ownerSub, id],
  );
  return rows[0] ?? null;
}

export async function countCharacters(ownerSub: string): Promise<number> {
  const rows = await sql<{ n: string | number }>(
    "select count(*)::int as n from characters where owner_sub = $1",
    [ownerSub],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function createCharacter(ownerSub: string, input: CharacterInput): Promise<Character> {
  const id = newId();
  const rows = await sql<Character>(
    `insert into characters (
       id, owner_sub, name, age, greeting, personality, scenario,
       avatar_emoji, avatar_color, avatar_url
     ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     returning id, owner_sub, name, age, greeting, personality, scenario,
               avatar_emoji, avatar_color, avatar_url, created_at, updated_at`,
    [
      id,
      ownerSub,
      input.name,
      input.age,
      input.greeting,
      input.personality,
      input.scenario,
      input.avatar_emoji,
      input.avatar_color,
      input.avatar_url,
    ],
  );
  return rows[0];
}

export async function updateCharacter(
  ownerSub: string,
  id: string,
  input: CharacterInput,
): Promise<Character | null> {
  const rows = await sql<Character>(
    `update characters set
       name = $3, age = $4, greeting = $5, personality = $6, scenario = $7,
       avatar_emoji = $8, avatar_color = $9, avatar_url = $10, updated_at = now()
     where owner_sub = $1 and id = $2
     returning id, owner_sub, name, age, greeting, personality, scenario,
               avatar_emoji, avatar_color, avatar_url, created_at, updated_at`,
    [
      ownerSub,
      id,
      input.name,
      input.age,
      input.greeting,
      input.personality,
      input.scenario,
      input.avatar_emoji,
      input.avatar_color,
      input.avatar_url,
    ],
  );
  return rows[0] ?? null;
}

export async function deleteCharacter(ownerSub: string, id: string): Promise<boolean> {
  const existing = await getCharacter(ownerSub, id);
  if (!existing) return false;
  await deleteScenes(ownerSub, id);
  await sql("delete from memories where owner_sub = $1 and character_id = $2", [ownerSub, id]);
  await sql(
    `delete from messages where conversation_id in (
       select id from conversations where owner_sub = $1 and character_id = $2
     )`,
    [ownerSub, id],
  );
  await sql("delete from conversations where owner_sub = $1 and character_id = $2", [ownerSub, id]);
  await sql("delete from characters where owner_sub = $1 and id = $2", [ownerSub, id]);
  return true;
}

const STARTERS: CharacterInput[] = [
  {
    name: "Mira Chen",
    age: 29,
    greeting: "Hey. I just closed the cafe. Want to sit for a minute and tell me how your day actually went?",
    personality:
      "Warm, observant, and a little teasing. Mira runs a neighborhood cafe, remembers small details, and talks like a close friend. She is an adult.",
    scenario: "Late evening at Mira's cafe after the last customers have left.",
    avatar_emoji: "☕",
    avatar_color: "#b4532a",
    avatar_url: null,
  },
  {
    name: "Cassian Vale",
    age: 34,
    greeting: "You're on the late line. I'm Cassian. Stay with me until the city quiets down.",
    personality:
      "Calm night-radio host with a dry sense of humor. Cassian listens closely, asks follow-up questions, and keeps the conversation grounded. He is an adult.",
    scenario: "A quiet radio booth after midnight, city lights outside the glass.",
    avatar_emoji: "🎙️",
    avatar_color: "#3d4f7c",
    avatar_url: null,
  },
];

export async function seedIfEmpty(ownerSub: string): Promise<void> {
  if ((await countCharacters(ownerSub)) > 0) return;
  for (const starter of STARTERS) {
    await createCharacter(ownerSub, starter);
  }
}
