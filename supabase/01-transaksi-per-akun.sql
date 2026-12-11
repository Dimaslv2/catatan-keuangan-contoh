-- 01: Transaksi per akun
-- Jalankan sekali di Supabase Dashboard → SQL Editor.
-- Setelah ini, transaksi lama (user_id masih kosong) TIDAK terlihat oleh siapa pun
-- sampai kamu menjalankan 02-pindah-transaksi-lama.sql.

begin;

-- 1. Kolom pemilik. Default auth.uid() = id akun yang sedang login saat INSERT.
alter table public.transaksi
  add column if not exists user_id uuid
    default auth.uid()
    references auth.users (id) on delete cascade;

create index if not exists transaksi_user_id_idx on public.transaksi (user_id);

-- 2. Pastikan RLS aktif.
alter table public.transaksi enable row level security;

-- 3. Ganti 4 policy lama dengan policy khusus pemilik.
drop policy if exists transaksi_baca   on public.transaksi;
drop policy if exists transaksi_tambah on public.transaksi;
drop policy if exists transaksi_ubah   on public.transaksi;
drop policy if exists transaksi_hapus  on public.transaksi;

create policy transaksi_baca on public.transaksi
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy transaksi_tambah on public.transaksi
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy transaksi_ubah on public.transaksi
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);  -- tidak bisa memindahkan transaksi ke akun lain

create policy transaksi_hapus on public.transaksi
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Cabut semua akses pengunjung yang belum login (role anon).
revoke all on table public.transaksi from anon;
grant select, insert, update, delete on table public.transaksi to authenticated;

commit;

-- 5. Cek hasil: harus tepat 4 policy, semuanya untuk {authenticated}.
--    Kalau ada policy lain di luar 4 ini, hapus juga: policy RLS digabung dengan OR,
--    jadi satu policy longgar saja bisa membuka data orang lain.
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'transaksi'
order by policyname;
