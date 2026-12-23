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
