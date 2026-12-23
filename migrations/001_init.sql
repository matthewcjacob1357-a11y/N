create table if not exists characters (
  id text primary key,
  owner_sub text not null,
  name text not null,
  age integer not null,
  greeting text not null,
  personality text not null,
  scenario text not null default '',
  avatar_emoji text not null default '✨',
  avatar_color text not null default '#c45c26',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint characters_adult_age check (age >= 18 and age <= 120)
);

create index if not exists characters_owner_idx on characters (owner_sub, updated_at desc);

create table if not exists conversations (
  id text primary key,
  owner_sub text not null,
  character_id text not null references characters (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists conversations_owner_character_idx
  on conversations (owner_sub, character_id);

create table if not exists messages (
  id text primary key,
  conversation_id text not null references conversations (id),
  role text not null,
  content text not null,
  created_at timestamptz not null default now(),
  constraint messages_role check (role in ('user', 'assistant'))
);

create index if not exists messages_conversation_idx on messages (conversation_id, created_at);

create table if not exists memories (
  id text primary key,
  owner_sub text not null,
  character_id text not null references characters (id),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists memories_character_idx on memories (owner_sub, character_id, created_at);
