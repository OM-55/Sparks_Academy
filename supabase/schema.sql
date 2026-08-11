-- ==========================================================================
--  SPARKS ACADEMY — SUPABASE SCHEMA
--  Run this in Supabase SQL Editor (Project → SQL Editor → New query).
-- ==========================================================================

-- --------------------------------------------------------------------------
-- 1. ENABLE UUID EXTENSION
-- --------------------------------------------------------------------------
create extension if not exists "uuid-ossp";


-- --------------------------------------------------------------------------
-- 2. SITE CONTENT TABLE  (key/value pairs for hero, about, contact, etc.)
-- --------------------------------------------------------------------------
create table if not exists site_content (
  id         uuid primary key default uuid_generate_v4(),
  key        text not null unique,          -- e.g. 'contact_phone_1'
  value      text not null default '',
  updated_at timestamptz not null default now()
);

-- Seed default values (edit in admin panel later)
insert into site_content (key, value) values
  ('hero_headline',   'Spark Your Future.'),
  ('hero_subheading', 'Join India''s trusted coaching institute for JEE, NEET, MHT-CET and Foundation programs with experienced faculty and outstanding results.'),
  ('about_text',      'Founded with a mission to nurture academic brilliance, Sparks Academy stands as a beacon of quality education for competitive exams in India. We combine conceptual clarity with rigorous test series and personal mentoring.'),
  ('contact_phone_1', '9623438523'),
  ('contact_phone_2', '7719867763'),
  ('contact_email',   'admissions@sparksacademy.edu'),
  ('contact_address', 'Sparks Knowledge Tower, Education Hub Road, Dadar West, Mumbai - 400028')
on conflict (key) do nothing;


-- --------------------------------------------------------------------------
-- 3. STUDENTS TABLE
-- --------------------------------------------------------------------------
create table if not exists students (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  rank        text not null default '',     -- e.g. 'AIR 1'
  exam        text not null default '',     -- e.g. 'JEE Advanced 2025'
  score       text not null default '',     -- e.g. '100% Percentile'
  batch       text not null default '',     -- e.g. 'JEE 2025'
  photo_url   text not null default '',     -- Supabase Storage public URL
  featured    boolean not null default false,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);


-- --------------------------------------------------------------------------
-- 4. GALLERY TABLE
-- --------------------------------------------------------------------------
create table if not exists gallery (
  id          uuid primary key default uuid_generate_v4(),
  title       text not null,
  caption     text not null default '',
  image_url   text not null,               -- Supabase Storage public URL
  category    text not null default 'students',
                                           -- 'classrooms' | 'labs' | 'events' | 'students'
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);


-- --------------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- --------------------------------------------------------------------------

-- site_content
alter table site_content enable row level security;

create policy "Public can read site_content"
  on site_content for select
  to anon
  using (true);

create policy "Authenticated can manage site_content"
  on site_content for all
  to authenticated
  using (true)
  with check (true);

-- students
alter table students enable row level security;

create policy "Public can read students"
  on students for select
  to anon
  using (true);

create policy "Authenticated can manage students"
  on students for all
  to authenticated
  using (true)
  with check (true);

-- gallery
alter table gallery enable row level security;

create policy "Public can read gallery"
  on gallery for select
  to anon
  using (true);

create policy "Authenticated can manage gallery"
  on gallery for all
  to authenticated
  using (true)
  with check (true);


-- --------------------------------------------------------------------------
-- 6. STORAGE BUCKET
-- --------------------------------------------------------------------------
-- Create a single public-read bucket for all site media.
-- Run this AFTER the SQL above; it uses the Storage API.

insert into storage.buckets (id, name, public)
values ('sparks-media', 'sparks-media', true)
on conflict (id) do nothing;

-- Allow anonymous users to READ any object in the bucket
create policy "Public read sparks-media"
  on storage.objects for select
  to anon
  using (bucket_id = 'sparks-media');

-- Allow authenticated users to INSERT / UPDATE / DELETE objects
create policy "Authenticated upload sparks-media"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'sparks-media');

create policy "Authenticated update sparks-media"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'sparks-media');

create policy "Authenticated delete sparks-media"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'sparks-media');
