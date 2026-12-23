create table if not exists character_scenes (
  id text primary key,
  owner_sub text not null,
  character_id text not null references characters (id),
  caption text not null default '',
  mime text not null,
  image_bytes bytea not null,
  created_at timestamptz not null default now()
);

create index if not exists character_scenes_character_idx
  on character_scenes (owner_sub, character_id, created_at);
