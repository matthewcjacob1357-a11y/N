import {
  countCharacters,
  createCharacter,
  parseCharacterInput,
  type Character,
} from "./characters";
import { grokComplete, grokConfigured, grokGenerateImage } from "./grok";
import {
  characterFieldsImplyMinor,
  isKnownMinorName,
  mentionsMinor,
  MINOR_RESEARCH_ERROR,
  parseAdultAge,
} from "./safety";
import { insertScene, listScenes, type CharacterScene } from "./scenes";
import { clip } from "./validate";

export type ResearchResult = {
  character: Character;
  scenes: CharacterScene[];
  imageError: string | null;
};

type ResearchCard = {
  identified_name: string;
  source: string;
  is_minor: boolean;
  canon_age: number | null;
  age: number;
  greeting: string;
  personality: string;
  scenario: string;
  appearance: string;
  avatar_emoji: string;
  scene_prompts: string[];
};

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function asString(value: unknown, max: number): string {
  return clip(value, max);
}

function parseResearchCard(raw: string, fallbackName: string): ResearchCard | { error: string } {
  const parsed = extractJsonObject(raw);
  if (!parsed) return { error: "Research did not return a usable character profile." };

  const identified = asString(parsed.identified_name, 80) || fallbackName;
  const isMinor =
    parsed.is_minor === true ||
    parsed.is_minor === "true" ||
    (typeof parsed.canon_age === "number" && parsed.canon_age < 18);
  if (isMinor || isKnownMinorName(identified) || mentionsMinor(`${identified}\n${asString(parsed.personality, 4000)}`)) {
    return { error: MINOR_RESEARCH_ERROR };
  }

  const age = parseAdultAge(parsed.age) ?? parseAdultAge(parsed.canon_age);
  if (age === null) return { error: MINOR_RESEARCH_ERROR };

  const greeting = asString(parsed.greeting, 1000);
  const personality = asString(parsed.personality, 4000);
  const scenario = asString(parsed.scenario, 2000);
  if (greeting === "" || personality === "") {
    return { error: "Research did not produce a greeting and personality." };
  }
  if (characterFieldsImplyMinor({ name: identified, greeting, personality, scenario })) {
    return { error: MINOR_RESEARCH_ERROR };
  }

  const prompts = Array.isArray(parsed.scene_prompts)
    ? parsed.scene_prompts
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter((item) => item !== "")
        .slice(0, 3)
    : [];

  return {
    identified_name: identified,
    source: asString(parsed.source, 200),
    is_minor: false,
    canon_age: typeof parsed.canon_age === "number" ? parsed.canon_age : age,
    age,
    greeting,
    personality,
    scenario,
    appearance: asString(parsed.appearance, 800),
    avatar_emoji: asString(parsed.avatar_emoji, 8) || "✨",
    scene_prompts: prompts,
  };
}

async function researchCharacter(name: string): Promise<string> {
  const messages = [
    {
      role: "system" as const,
      content: [
        "You research fictional and historical characters for a private adult character-chat app.",
        "Use web search and X search to gather canon facts: identity, source work, age, appearance, personality, relationships, speech, and typical settings.",
        "Adults only. If the named character is under 18, a child, a teenager, or a minor in their primary canon depiction, set is_minor to true.",
        "Never age a minor character up to 18 or older. Never invent an adult sexual version of a minor.",
        "If the name is an original unused name with no canon character, treat it as an original adult and invent a coherent adult identity aged 18 or older.",
        "If you cannot confirm the character is 18 or older, set is_minor to true.",
        "Return only one JSON object with keys:",
        "identified_name, source, is_minor, canon_age, age, greeting, personality, scenario, appearance, avatar_emoji, scene_prompts.",
        "age must be an integer 18-120 for adults.",
        "greeting is first-person, in character, 1-3 sentences.",
        "personality is a full adult character sheet: temperament, voice, values, habits, boundaries, and how they treat a close companion.",
        "scenario is the opening scene.",
        "scene_prompts is an array of 3 cinematic image prompts. Each prompt must depict this adult character, fully clothed, non-sexual, in a scene from their world.",
        "Do not include sexual or nude imagery. Do not depict anyone under 18.",
        "Do not use the words child, kid, minor, teen, underage, or schoolgirl.",
      ].join(" "),
    },
    {
      role: "user" as const,
      content: `Research this character name and write the JSON profile: ${name}`,
    },
  ];
  try {
    return await grokComplete(messages, 3500, {
      tools: [{ type: "web_search" }, { type: "x_search" }],
      timeoutMs: 120_000,
    });
  } catch {
    return grokComplete(messages, 3500, {
      tools: [{ type: "web_search" }],
      timeoutMs: 120_000,
    });
  }
}

function scenePrompt(card: ResearchCard, prompt: string, index: number): string {
  return [
    `Cinematic still of ${card.identified_name}, an adult who is ${card.age} years old.`,
    card.appearance ? `Appearance: ${card.appearance}.` : "",
    prompt,
    `Scene ${index + 1} from: ${card.scenario || card.source || "their world"}.`,
    "Fully clothed, non-sexual, tasteful, photoreal or painterly film still.",
    "The person shown is an adult. Do not depict a child, teenager, or anyone under 18.",
  ]
    .filter(Boolean)
    .join(" ");
}

async function generateScenes(ownerSub: string, character: Character, card: ResearchCard): Promise<string | null> {
  const prompts =
    card.scene_prompts.length > 0
      ? card.scene_prompts
      : [
          `Portrait of ${card.identified_name} in ${card.scenario || "their usual setting"}`,
          `${card.identified_name} in a quiet character moment`,
          `${card.identified_name} in a wide establishing scene`,
        ];

  const errors: string[] = [];
  for (const [index, prompt] of prompts.entries()) {
    try {
      const image = await grokGenerateImage(scenePrompt(card, prompt, index));
      await insertScene(ownerSub, character.id, prompt.slice(0, 240), image.mime, image.bytes);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : "Image generation failed");
    }
  }
  if ((await listScenes(ownerSub, character.id)).length === 0) {
    return errors[0] ?? "Grok did not return any scene images.";
  }
  return errors.length > 0 ? errors[0] : null;
}

export async function researchAndCreateCharacter(
  ownerSub: string,
  rawName: unknown,
): Promise<ResearchResult | { error: string; status: number }> {
  const name = clip(rawName, 80);
  if (name === "") return { error: "Name is required.", status: 400 };
  if (isKnownMinorName(name) || mentionsMinor(name)) {
    return { error: MINOR_RESEARCH_ERROR, status: 400 };
  }
  if (!grokConfigured()) {
    return { error: "Character research needs XAI_API_KEY.", status: 503 };
  }
  if ((await countCharacters(ownerSub)) >= 50) {
    return { error: "You can keep up to 50 characters.", status: 400 };
  }

  let raw: string;
  try {
    raw = await researchCharacter(name);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Research failed.";
    return { error: message, status: 502 };
  }

  const card = parseResearchCard(raw, name);
  if ("error" in card) return { error: card.error, status: 400 };

  const parsed = parseCharacterInput({
    name: card.identified_name,
    age: card.age,
    greeting: card.greeting,
    personality: card.personality,
    scenario: card.scenario,
    avatar_emoji: card.avatar_emoji,
    avatar_color: "#c45c26",
    avatar_url: "",
  });
  if ("error" in parsed) return { error: parsed.error, status: 400 };

  const character = await createCharacter(ownerSub, parsed);
  const imageError = await generateScenes(ownerSub, character, card);
  return {
    character,
    scenes: await listScenes(ownerSub, character.id),
    imageError,
  };
}
