-- شغّل الملف ده كله مرة واحدة في Supabase > SQL Editor

create extension if not exists pgcrypto;

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid references public.folders(id) on delete set null, -- لو اتمسح فولدر، الملفات بترجع "الكل" ومبتتمسحش
  name text not null,
  path text not null,
  thumb_path text,
  kind text not null check (kind in ('image','video','file')),
  mime text,
  size bigint not null default 0,
  created_at timestamptz not null default now(),
  deleted_at timestamptz, -- المهملات: الحذف مؤقت لحد ما تحذف نهائي بنفسك
  url text,        -- رابط الملف الكامل (على R2 أو Supabase)
  thumb_url text,  -- رابط الصورة المصغرة
  storage text not null default 'supabase' -- 'r2' أو 'supabase'
);

-- لو الجدول موجود قبل كده (تحديث): الأعمدة دي بتتضاف من غير ما تتأثر بياناتك
alter table public.media add column if not exists url text;
alter table public.media add column if not exists thumb_url text;
alter table public.media add column if not exists storage text not null default 'supabase';
alter table public.media add column if not exists bucket text; -- أي حساب/bucket على R2 فيه الملف (null = الأول)

-- المساحة المستخدمة لكل bucket (عشان البرنامج يعرف يكمل على اللي بعده لما واحد يمتلي)
create or replace function public.bucket_usage()
returns table(bucket text, bytes bigint) language sql stable as $$
  select coalesce(m.bucket, '') as bucket, coalesce(sum(m.size), 0)::bigint as bytes
  from public.media m where m.storage = 'r2' group by 1
$$;
grant execute on function public.bucket_usage() to anon;

create index if not exists media_folder_idx on public.media (folder_id, created_at desc);
create index if not exists media_deleted_idx on public.media (deleted_at);
create index if not exists media_created_idx on public.media (created_at desc);

-- بدون تسجيل دخول: المفتاح العام (anon) مسموح له يقرا ويكتب
alter table public.folders enable row level security;
alter table public.media enable row level security;

drop policy if exists "anon folders" on public.folders;
create policy "anon folders" on public.folders for all to anon using (true) with check (true);
drop policy if exists "anon media" on public.media;
create policy "anon media" on public.media for all to anon using (true) with check (true);

-- التخزين
insert into storage.buckets (id, name, public) values ('media', 'media', true)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('backups', 'backups', false)
  on conflict (id) do nothing;

drop policy if exists "media read" on storage.objects;
create policy "media read" on storage.objects for select to anon using (bucket_id = 'media');
drop policy if exists "media insert" on storage.objects;
create policy "media insert" on storage.objects for insert to anon with check (bucket_id = 'media');
drop policy if exists "media delete" on storage.objects;
create policy "media delete" on storage.objects for delete to anon using (bucket_id = 'media');
