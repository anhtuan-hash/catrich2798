create table if not exists public.augustverse_music_config (
 id text primary key check(id='global'), config jsonb not null check(jsonb_typeof(config)='object' and octet_length(config::text)<=120000), revision text not null, updated_at timestamptz not null default now()
);
alter table public.augustverse_music_config enable row level security;
revoke all on public.augustverse_music_config from public, anon, authenticated;
grant select,insert,update on public.augustverse_music_config to service_role;
insert into public.augustverse_music_config(id,config,revision) values ('global','{"enabled":true,"guest":true,"autoplay":true,"loop":true,"shuffle":true,"volume":75,"tracks":["https://drive.google.com/file/d/1I1acb0KqXGNG3vk1WLvcKqoGWqkvo1bo/view","https://drive.google.com/file/d/118BovypZsztGcR6Yck74ojDjVvjEyebn/view","https://drive.google.com/file/d/1EO8pQvf6DYsT1pg0yfu5Tk0J9OWiV6wN/view"],"url":"https://www.youtube.com/watch?v=B6tfL7AN5Rw&list=RDB6tfL7AN5Rw"}'::jsonb,'manual-recovery-initial-migration') on conflict(id) do nothing;