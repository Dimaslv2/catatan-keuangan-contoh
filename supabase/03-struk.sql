-- 03: Foto struk (opsional) per transaksi
-- Jalankan sekali di Supabase Dashboard → SQL Editor, SETELAH 01 dan 02.
-- Foto disimpan di bucket privat "struk" dengan path: <user_id>/<nama-file>.

begin;

-- 1. Kolom path foto di tabel transaksi (null = tidak ada struk).
alter table public.transaksi
  add column if not exists struk_path text;

-- Path struk harus berada di folder milik pemilik transaksi sendiri,
-- jadi tidak bisa "menunjuk" ke file di folder akun lain.
alter table public.transaksi
  drop constraint if exists transaksi_struk_path_milik_sendiri;
alter table public.transaksi
  add constraint transaksi_struk_path_milik_sendiri
  check (struk_path is null or split_part(struk_path, '/', 1) = user_id::text);

-- 2. Bucket privat "struk": maks 5 MB, hanya gambar JPEG/PNG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('struk', 'struk', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public             = excluded.public,
    file_size_limit    = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- 3. Policy storage: tiap akun hanya bisa lihat/unggah/ubah/hapus file
--    di folder pertama yang namanya sama dengan user id-nya.
drop policy if exists struk_baca   on storage.objects;
drop policy if exists struk_tambah on storage.objects;
drop policy if exists struk_ubah   on storage.objects;
drop policy if exists struk_hapus  on storage.objects;

create policy struk_baca on storage.objects
  for select to authenticated
  using (
    bucket_id = 'struk'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy struk_tambah on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'struk'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy struk_ubah on storage.objects
  for update to authenticated
  using (
    bucket_id = 'struk'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (  -- tidak bisa memindahkan file ke folder akun lain
    bucket_id = 'struk'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy struk_hapus on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'struk'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;

-- 4. Cek hasil.
select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'struk';

-- Harus ada 4 policy struk_*. Kalau ada policy lain di storage.objects yang
-- menyebut bucket 'struk' (atau berlaku untuk semua bucket), periksa juga:
-- policy digabung dengan OR, jadi satu policy longgar bisa membuka folder orang lain.
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;
