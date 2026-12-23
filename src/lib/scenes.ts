import { sql } from "./db";
import { newId } from "./ids";

export type CharacterScene = {
  id: string;
  character_id: string;
  caption: string;
  mime: string;
  created_at: string;
};

export type CharacterSceneImage = CharacterScene & {
  image_bytes: Buffer | Uint8Array;
};

const MAX_SCENES = 8;

export async function listScenes(ownerSub: string, characterId: string): Promise<CharacterScene[]> {
  return sql<CharacterScene>(
    `select id, character_id, caption, mime, created_at
     from character_scenes
     where owner_sub = $1 and character_id = $2
     order by created_at asc`,
    [ownerSub, characterId],
  );
}

export async function getScene(
  ownerSub: string,
  characterId: string,
  sceneId: string,
): Promise<CharacterSceneImage | null> {
  const rows = await sql<CharacterSceneImage>(
    `select id, character_id, caption, mime, image_bytes, created_at
     from character_scenes
     where owner_sub = $1 and character_id = $2 and id = $3`,
    [ownerSub, characterId, sceneId],
  );
  return rows[0] ?? null;
}

export async function countScenes(ownerSub: string, characterId: string): Promise<number> {
  const rows = await sql<{ n: string | number }>(
    "select count(*)::int as n from character_scenes where owner_sub = $1 and character_id = $2",
    [ownerSub, characterId],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function insertScene(
  ownerSub: string,
  characterId: string,
  caption: string,
  mime: string,
  bytes: Buffer,
): Promise<CharacterScene> {
  if ((await countScenes(ownerSub, characterId)) >= MAX_SCENES) {
    throw new Error("This character already has the maximum number of scene images.");
  }
  const id = newId();
  const rows = await sql<CharacterScene>(
    `insert into character_scenes (id, owner_sub, character_id, caption, mime, image_bytes)
     values ($1, $2, $3, $4, $5, $6)
     returning id, character_id, caption, mime, created_at`,
    [id, ownerSub, characterId, caption.slice(0, 240), mime, bytes],
  );
  return rows[0];
}

export async function deleteScenes(ownerSub: string, characterId: string): Promise<void> {
  await sql("delete from character_scenes where owner_sub = $1 and character_id = $2", [
    ownerSub,
    characterId,
  ]);
}

export function sceneBytes(value: Buffer | Uint8Array): Buffer {
  return Buffer.isBuffer(value) ? value : Buffer.from(value);
}
