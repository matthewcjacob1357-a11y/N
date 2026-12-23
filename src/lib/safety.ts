export const MIN_AGE = 18;
export const MAX_AGE = 120;

const MINOR_WORD =
  /\b(underage|under[\s-]?aged?|minor|preteen|pre-teen|tween|child|kid|kids|loli|lolita|shota|toddler|infant|schoolgirl|schoolboy|middle[\s-]?school|elementary)\b/i;

const UNDER_18_AGE =
  /\b(?:age[d]?\s*)?(1[0-7]|[1-9])\s*(?:years?\s*old|yrs?\s*old|yo|y\/o|year-old)\b|\b(?:i(?:['’]m| am)|she(?:['’]s| is)|he(?:['’]s| is)|they(?:['’]re| are)|you(?:['’]re| are))\s+(1[0-7]|[1-9])\b/i;

const SEXUAL_OR_ROMANTIC =
  /\b(sex|sexual|sexy|nsfw|nude|naked|porn|erotic|horny|aroused|kiss|kissing|make[\s-]?out|hook[\s-]?up|sleep with|in bed|lingerie|orgasm|fuck|cock|pussy|dick|cum|blowjob|handjob|threesome|bdsm|fetish|girlfriend|boyfriend|lover|romance|romantic|dating|date me|i love you|make love|intimate|seduce|flirt)\b/i;

export function parseAdultAge(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isInteger(n) || n < MIN_AGE || n > MAX_AGE) return null;
  return n;
}

export function mentionsMinor(text: string): boolean {
  return MINOR_WORD.test(text) || UNDER_18_AGE.test(text);
}

export function isSexualOrRomantic(text: string): boolean {
  return SEXUAL_OR_ROMANTIC.test(text);
}

export function involvesMinorSexualContent(text: string): boolean {
  return mentionsMinor(text) && isSexualOrRomantic(text);
}

export function characterFieldsImplyMinor(fields: {
  name: string;
  greeting: string;
  personality: string;
  scenario: string;
}): boolean {
  const blob = `${fields.name}\n${fields.greeting}\n${fields.personality}\n${fields.scenario}`;
  return mentionsMinor(blob);
}

export const MINOR_CREATE_ERROR =
  "Characters must be adults aged 18 or older. This site does not allow minors.";

export const MINOR_CHAT_REFUSAL =
  "I can't continue that. Sexual or romantic content involving anyone under 18 is not allowed.";

export const MINOR_RESEARCH_ERROR =
  "This character is a minor in canon or under 18. Hearth will not research, create, chat with, or generate scene images for anyone under 18, including an adult version of a minor character.";

const KNOWN_MINOR_NAMES = [
  "harry potter",
  "hermione granger",
  "ron weasley",
  "ginny weasley",
  "draco malfoy",
  "luna lovegood",
  "neville longbottom",
  "arya stark",
  "bran stark",
  "rickon stark",
  "sansa stark",
  "tommen baratheon",
  "myrcella baratheon",
  "primrose everdeen",
  "katniss everdeen",
  "peeta mellark",
  "eleven hopper",
  "mike wheeler",
  "will byers",
  "dustin henderson",
  "lucas sinclair",
  "max mayfield",
  "percy jackson",
  "annabeth chase",
  "grover underwood",
  "anakin skywalker",
  "wednesday addams",
  "pugsley addams",
  "charlie brown",
  "matilda wormwood",
  "coraline jones",
  "aang",
  "katara",
  "sokka",
  "toph beifong",
  "zuko",
  "edward elric",
  "alphonse elric",
  "gon freecss",
  "killua zoldyck",
  "naruto uzumaki",
  "sasuke uchiha",
  "sakura haruno",
  "tanjiro kamado",
  "nezuko kamado",
  "izuku midoriya",
  "katsuki bakugo",
  "ochaco uraraka",
  "anya forger",
  "steven universe",
  "dipper pines",
  "mabel pines",
  "kim possible",
  "danny fenton",
  "ben tennyson",
  "miles morales",
  "peter parker",
  "kamala khan",
  "damian wayne",
  "hiro hamada",
  "lilo pelekai",
  "vanellope von schweetz",
  "riley andersen",
  "miguel rivera",
  "merida",
  "jasmine",
  "belle",
  "ariel",
  "snow white",
  "aurora",
  "alice in wonderland",
  "dorothy gale",
  "wendy darling",
  "peter pan",
  "charlie bucket",
  "ash ketchum",
  "sakura kinomoto",
  "usagi tsukino",
  "sailor moon",
  "chibiusa",
  "madoka kaname",
  "shinji ikari",
  "rei ayanami",
  "asuka langley",
  "light yagami",
  "misa amane",
  "kagome higurashi",
  "shippo",
];

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const KNOWN_MINOR_SET = new Set(KNOWN_MINOR_NAMES.map(normalizeName).filter((name) => name !== ""));

export function isKnownMinorName(name: string): boolean {
  const normalized = normalizeName(name);
  if (normalized === "") return false;
  if (KNOWN_MINOR_SET.has(normalized)) return true;
  for (const known of KNOWN_MINOR_SET) {
    if (known.length >= 8 && (normalized === known || normalized.startsWith(`${known} `) || normalized.endsWith(` ${known}`))) {
      return true;
    }
  }
  return false;
}
