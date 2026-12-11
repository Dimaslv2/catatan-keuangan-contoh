"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Transaksi = {
  id: number;
  tanggal: string;
  keterangan: string;
  jenis: "pemasukan" | "pengeluaran";
  jumlah: number;
  struk_path: string | null;
};

const KOLOM = "id, tanggal, keterangan, jenis, jumlah, struk_path";
const BUCKET_STRUK = "struk";
const MAKS_UKURAN_STRUK = 5 * 1024 * 1024; // samakan dengan file_size_limit bucket
const EKSTENSI_STRUK: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function formatRupiah(angka: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka);
}

export default function CatatanKeuangan({ userId, email }: { userId: string; email: string }) {
  const [keluarProses, setKeluarProses] = useState(false);
  const [daftar, setDaftar] = useState<Transaksi[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [keterangan, setKeterangan] = useState("");

  useEffect(() => {
    let batal = false;
    supabase
      .from("transaksi")
      .select(KOLOM)
      .order("tanggal", { ascending: false })
      .order("id", { ascending: false })
      .then(({ data, error }) => {
        if (batal) return;
        if (error) {
          setGalat(error.message);
        } else {
          setDaftar((data ?? []).map((t) => ({ ...t, jumlah: Number(t.jumlah) })));
        }
        setMemuat(false);
      });
    return () => {
      batal = true;
    };
  }, []);
  const [jumlah, setJumlah] = useState("");
  const [jenis, setJenis] = useState<Transaksi["jenis"]>("pengeluaran");
  const [struk, setStruk] = useState<File | null>(null);
  const inputStrukRef = useRef<HTMLInputElement>(null);
  const [menyimpan, setMenyimpan] = useState(false);
  const [galatAksi, setGalatAksi] = useState<string | null>(null);
  const [sibukId, setSibukId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [editKeterangan, setEditKeterangan] = useState("");
  const [editJumlah, setEditJumlah] = useState("");

  const pemasukan = daftar.filter((t) => t.jenis === "pemasukan").reduce((a, t) => a + t.jumlah, 0);
  const pengeluaran = daftar.filter((t) => t.jenis === "pengeluaran").reduce((a, t) => a + t.jumlah, 0);
  const saldo = pemasukan - pengeluaran;

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    const angka = Number(jumlah.replace(/\D/g, ""));
    if (!keterangan.trim() || !angka || menyimpan) return;
    setMenyimpan(true);
    setGalatAksi(null);

    // 1. Unggah foto struk dulu (kalau ada) ke folder milik akun ini: <userId>/<acak>.<ext>
    let strukPath: string | null = null;
    if (struk) {
      strukPath = `${userId}/${crypto.randomUUID()}.${EKSTENSI_STRUK[struk.type]}`;
      const { error: galatUnggah } = await supabase.storage
        .from(BUCKET_STRUK)
        .upload(strukPath, struk, { contentType: struk.type, upsert: false });
      if (galatUnggah) {
        setMenyimpan(false);
        setGalatAksi(`Gagal mengunggah foto struk: ${galatUnggah.message}`);
        return;
      }
    }

    // 2. Simpan transaksinya.
    const { data, error } = await supabase
      .from("transaksi")
      .insert({
        tanggal: new Date().toLocaleDateString("en-CA"),
        keterangan: keterangan.trim(),
        jenis,
        jumlah: angka,
        struk_path: strukPath,
      })
      .select(KOLOM)
      .single();
    if (error) {
      // Jangan tinggalkan foto yatim kalau transaksinya gagal tersimpan.
      if (strukPath) await supabase.storage.from(BUCKET_STRUK).remove([strukPath]);
      setMenyimpan(false);
      setGalatAksi(`Gagal menyimpan transaksi: ${error.message}`);
      return;
    }
    setMenyimpan(false);
    setDaftar((sebelum) => [{ ...data, jumlah: Number(data.jumlah) }, ...sebelum]);
    setKeterangan("");
    setJumlah("");
    gantiStruk(null);
  }

  function gantiStruk(file: File | null) {
    if (file && !EKSTENSI_STRUK[file.type]) {
      setGalatAksi("Foto struk harus berformat JPG, PNG, atau WebP.");
      file = null;
    } else if (file && file.size > MAKS_UKURAN_STRUK) {
      setGalatAksi("Foto struk maksimal 5 MB.");
      file = null;
    }
    setStruk(file);
    if (!file && inputStrukRef.current) inputStrukRef.current.value = "";
  }

  async function lihatStruk(t: Transaksi) {
    if (!t.struk_path) return;
    setGalatAksi(null);
    // Buka tab dulu secara sinkron supaya tidak diblokir popup blocker,
    // lalu arahkan ke signed URL (bucket privat) setelah didapat.
    const tab = window.open("", "_blank");
    const { data, error } = await supabase.storage.from(BUCKET_STRUK).createSignedUrl(t.struk_path, 60);
    if (error || !data) {
      tab?.close();
      setGalatAksi(`Gagal membuka foto struk: ${error?.message ?? "tidak diketahui"}`);
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = data.signedUrl;
    } else {
      window.location.href = data.signedUrl;
    }
  }

  async function hapus(t: Transaksi) {
    if (!window.confirm(`Hapus transaksi "${t.keterangan}"?`)) return;
    setSibukId(t.id);
    setGalatAksi(null);
    const { data, error } = await supabase.from("transaksi").delete().eq("id", t.id).select("id");
    setSibukId(null);
    if (error) {
      setGalatAksi(`Gagal menghapus transaksi: ${error.message}`);
      return;
    }
    if (!data || data.length === 0) {
      setGalatAksi("Transaksi tidak terhapus. Cek policy DELETE (RLS) di tabel transaksi.");
      return;
    }
    setDaftar((sebelum) => sebelum.filter((x) => x.id !== t.id));
    if (editId === t.id) setEditId(null);
    if (t.struk_path) {
      const { error: galatStruk } = await supabase.storage.from(BUCKET_STRUK).remove([t.struk_path]);
      if (galatStruk) {
        setGalatAksi(`Transaksi terhapus, tapi foto struknya gagal dihapus: ${galatStruk.message}`);
      }
    }
  }

  async function keluar() {
    setKeluarProses(true);
    setGalatAksi(null);
    const { error } = await supabase.auth.signOut();
    // Kalau berhasil, onAuthStateChange (SIGNED_OUT) menampilkan form Masuk dan komponen ini dilepas.
    if (error) {
      setKeluarProses(false);
      setGalatAksi(`Gagal keluar: ${error.message}`);
    }
  }

  function mulaiEdit(t: Transaksi) {
    setEditId(t.id);
    setEditKeterangan(t.keterangan);
    setEditJumlah(String(t.jumlah));
    setGalatAksi(null);
  }

  async function simpanEdit(e: React.FormEvent, t: Transaksi) {
    e.preventDefault();
    const angka = Number(editJumlah.replace(/\D/g, ""));
    if (!editKeterangan.trim() || !angka) return;
    setSibukId(t.id);
    setGalatAksi(null);
    const { data, error } = await supabase
      .from("transaksi")
      .update({ keterangan: editKeterangan.trim(), jumlah: angka })
      .eq("id", t.id)
      .select(KOLOM);
    setSibukId(null);
    if (error) {
      setGalatAksi(`Gagal mengubah transaksi: ${error.message}`);
      return;
    }
    if (!data || data.length === 0) {
      setGalatAksi("Transaksi tidak berubah. Cek policy UPDATE (RLS) di tabel transaksi.");
      return;
    }
    const baru = { ...data[0], jumlah: Number(data[0].jumlah) };
    setDaftar((sebelum) => sebelum.map((x) => (x.id === t.id ? baru : x)));
    setEditId(null);
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <header className="mb-6 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">Catatan Keuangan Toko</h1>
          <p className="text-sm text-gray-500">Catat pemasukan dan pengeluaran harianmu.</p>
          <p className="truncate text-xs text-gray-500">Masuk sebagai {email}</p>
        </div>
        <button
          type="button"
          onClick={keluar}
          disabled={keluarProses}
          className="shrink-0 rounded-lg border border-gray-200 px-3 py-1 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-60"
        >
          {keluarProses ? "Keluar…" : "Keluar"}
        </button>
      </header>

      <section className="mb-6 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-primary p-4 text-black col-span-2">
          <p className="text-sm">Saldo</p>
          <p className="text-3xl font-bold">{formatRupiah(saldo)}</p>
        </div>
        <div className="rounded-xl border border-green-200 bg-green-50 p-4">
          <p className="text-sm text-green-700">Pemasukan</p>
          <p className="text-lg font-semibold text-green-700">{formatRupiah(pemasukan)}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm text-red-700">Pengeluaran</p>
          <p className="text-lg font-semibold text-red-700">{formatRupiah(pengeluaran)}</p>
        </div>
      </section>

      <form onSubmit={simpan} className="mb-6 space-y-3 rounded-xl border border-gray-200 p-4">
        <h2 className="font-semibold">Tambah transaksi</h2>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setJenis("pemasukan")}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm ${jenis === "pemasukan" ? "border-green-600 bg-green-50 text-green-700" : "border-gray-200"}`}
          >
            Pemasukan
          </button>
          <button
            type="button"
            onClick={() => setJenis("pengeluaran")}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm ${jenis === "pengeluaran" ? "border-red-600 bg-red-50 text-red-700" : "border-gray-200"}`}
          >
            Pengeluaran
          </button>
        </div>
        <input
          value={keterangan}
          onChange={(e) => setKeterangan(e.target.value)}
          placeholder="Keterangan, misalnya: Beli kopi"
          className="w-full rounded-lg border border-gray-200 px-3 py-2"
        />
        <input
          value={jumlah}
          onChange={(e) => setJumlah(e.target.value)}
          inputMode="numeric"
          placeholder="Jumlah (Rp)"
          className="w-full rounded-lg border border-gray-200 px-3 py-2"
        />
        <div>
          <label htmlFor="foto-struk" className="mb-1 block text-sm text-gray-600">
            Foto struk <span className="text-gray-400">(opsional, JPG/PNG/WebP, maks 5 MB)</span>
          </label>
          <div className="flex items-center gap-2">
            <input
              id="foto-struk"
              ref={inputStrukRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => gantiStruk(e.target.files?.[0] ?? null)}
              disabled={menyimpan}
              className="min-w-0 flex-1 text-sm text-gray-600 file:mr-3 file:rounded-lg file:border file:border-gray-200 file:bg-white file:px-3 file:py-1 file:text-sm"
            />
            {struk && (
              <button
                type="button"
                onClick={() => gantiStruk(null)}
                disabled={menyimpan}
                className="shrink-0 rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
              >
                Hapus foto
              </button>
            )}
          </div>
        </div>
        <button
          type="submit"
          disabled={menyimpan}
          className="w-full rounded-lg bg-primary px-3 py-2 font-semibold text-black disabled:opacity-60"
        >
          {menyimpan ? "Menyimpan…" : "Simpan"}
        </button>
      </form>

      {galatAksi && (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {galatAksi}
        </p>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Daftar transaksi</h2>
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {daftar.map((t) =>
            editId === t.id ? (
              <li key={t.id} className="px-4 py-3">
                <form onSubmit={(e) => simpanEdit(e, t)} className="space-y-2">
                  <input
                    value={editKeterangan}
                    onChange={(e) => setEditKeterangan(e.target.value)}
                    aria-label="Keterangan"
                    autoFocus
                    className="w-full rounded-lg border border-gray-200 px-3 py-2"
                  />
                  <input
                    value={editJumlah}
                    onChange={(e) => setEditJumlah(e.target.value)}
                    aria-label="Jumlah (Rp)"
                    inputMode="numeric"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      disabled={sibukId === t.id}
                      className="rounded-lg border border-gray-200 px-3 py-1 text-xs text-gray-600"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={sibukId === t.id}
                      className="rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-black disabled:opacity-60"
                    >
                      {sibukId === t.id ? "Menyimpan…" : "Simpan"}
                    </button>
                  </div>
                </form>
              </li>
            ) : (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{t.keterangan}</p>
                  <p className="text-xs text-gray-500">
                    {t.tanggal}
                    {t.struk_path && (
                      <>
                        {" · "}
                        <button
                          type="button"
                          onClick={() => lihatStruk(t)}
                          className="text-blue-600 underline hover:text-blue-800"
                        >
                          Lihat struk
                        </button>
                      </>
                    )}
                  </p>
                </div>
                <p className={t.jenis === "pemasukan" ? "font-semibold text-green-700" : "font-semibold text-red-700"}>
                  {t.jenis === "pemasukan" ? "+" : "−"}
                  {formatRupiah(t.jumlah)}
                </p>
                <button
                  type="button"
                  onClick={() => mulaiEdit(t)}
                  disabled={sibukId === t.id}
                  aria-label={`Edit transaksi ${t.keterangan}`}
                  className="rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:bg-gray-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => hapus(t)}
                  disabled={sibukId === t.id}
                  aria-label={`Hapus transaksi ${t.keterangan}`}
                  className="rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                >
                  {sibukId === t.id ? "Menghapus…" : "Hapus"}
                </button>
              </li>
            )
          )}
          {memuat && <li className="px-4 py-6 text-center text-sm text-gray-500">Memuat transaksi…</li>}
          {galat && (
            <li className="px-4 py-6 text-center text-sm text-red-700">Gagal memuat transaksi: {galat}</li>
          )}
          {!memuat && !galat && daftar.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-gray-500">Belum ada transaksi.</li>
          )}
        </ul>
      </section>
    </main>
  );
}
