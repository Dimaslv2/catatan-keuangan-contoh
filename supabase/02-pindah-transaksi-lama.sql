-- 02: Pindahkan transaksi lama (user_id kosong) ke akun pertama yang daftar.
-- Jalankan SETELAH 01-transaksi-per-akun.sql dan SETELAH kamu daftar lewat aplikasi
-- (kalau konfirmasi email aktif, akunnya juga harus sudah dikonfirmasi agar bisa masuk).

-- (Opsional) Lihat dulu siapa akun pertama dan berapa transaksi yang akan dipindah:
-- select id, email, created_at from auth.users order by created_at limit 1;
-- select count(*) from public.transaksi where user_id is null;   -- harusnya 5

begin;

do $$
declare
  pemilik uuid;
  dipindah integer;
begin
  select id into pemilik
  from auth.users
  order by created_at asc
  limit 1;

  if pemilik is null then
    raise exception 'Belum ada akun di auth.users. Daftar dulu lewat aplikasi, lalu jalankan ulang.';
  end if;

  update public.transaksi
  set user_id = pemilik
  where user_id is null;

  get diagnostics dipindah = row_count;
  raise notice '% transaksi dipindahkan ke akun %', dipindah, pemilik;
end $$;

-- Mulai sekarang setiap transaksi wajib punya pemilik.
alter table public.transaksi alter column user_id set not null;

commit;

-- Cek hasil: jumlah transaksi per akun.
select u.email, count(t.id) as jumlah_transaksi
from public.transaksi t
join auth.users u on u.id = t.user_id
group by u.email;
