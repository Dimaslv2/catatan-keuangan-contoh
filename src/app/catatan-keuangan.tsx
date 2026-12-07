"use client";

import { useState } from "react";

type Transaksi = {
  id: number;
  tanggal: string;
  keterangan: string;
  jenis: "pemasukan" | "pengeluaran";
  jumlah: number;
};

const dataContoh: Transaksi[] = [
  { id: 1, tanggal: "2026-12-05", keterangan: "Gaji bulan Desember", jenis: "pemasukan", jumlah: 7500000 },
  { id: 2, tanggal: "2026-12-05", keterangan: "Bayar listrik", jenis: "pengeluaran", jumlah: 450000 },
  { id: 3, tanggal: "2026-12-06", keterangan: "Belanja bulanan", jenis: "pengeluaran", jumlah: 850000 },
  { id: 4, tanggal: "2026-12-06", keterangan: "Jual barang bekas", jenis: "pemasukan", jumlah: 300000 },
  { id: 5, tanggal: "2026-12-07", keterangan: "Makan siang", jenis: "pengeluaran", jumlah: 225000 },
];

function formatRupiah(angka: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(angka);
}

export default function CatatanKeuangan() {
  const [daftar, setDaftar] = useState<Transaksi[]>(dataContoh);
  const [keterangan, setKeterangan] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [jenis, setJenis] = useState<Transaksi["jenis"]>("pengeluaran");

  const pemasukan = daftar.filter((t) => t.jenis === "pemasukan").reduce((a, t) => a + t.jumlah, 0);
  const pengeluaran = daftar.filter((t) => t.jenis === "pengeluaran").reduce((a, t) => a + t.jumlah, 0);
  const saldo = pemasukan - pengeluaran;

  function simpan(e: React.FormEvent) {
    e.preventDefault();
    const angka = Number(jumlah.replace(/\D/g, ""));
    if (!keterangan.trim() || !angka) return;
    const baru: Transaksi = {
      id: Date.now(),
      tanggal: new Date().toISOString().slice(0, 10),
      keterangan: keterangan.trim(),
      jenis,
      jumlah: angka,
    };
    setDaftar([baru, ...daftar]);
    setKeterangan("");
    setJumlah("");
  }

  function hapus(t: Transaksi) {
    if (!window.confirm(`Hapus transaksi "${t.keterangan}"?`)) return;
    setDaftar((sebelum) => sebelum.filter((x) => x.id !== t.id));
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold">Catatan Keuangan Toko</h1>
      <p className="mb-6 text-sm text-gray-500">Catat pemasukan dan pengeluaran harianmu.</p>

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
        <button type="submit" className="w-full rounded-lg bg-primary px-3 py-2 font-semibold text-black">
          Simpan
        </button>
      </form>

      <section>
        <h2 className="mb-2 font-semibold">Daftar transaksi</h2>
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
          {daftar.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t.keterangan}</p>
                <p className="text-xs text-gray-500">{t.tanggal}</p>
              </div>
              <p className={t.jenis === "pemasukan" ? "font-semibold text-green-700" : "font-semibold text-red-700"}>
                {t.jenis === "pemasukan" ? "+" : "−"}
                {formatRupiah(t.jumlah)}
              </p>
              <button
                type="button"
                onClick={() => hapus(t)}
                aria-label={`Hapus transaksi ${t.keterangan}`}
                className="rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                Hapus
              </button>
            </li>
          ))}
          {daftar.length === 0 && (
            <li className="px-4 py-6 text-center text-sm text-gray-500">Belum ada transaksi.</li>
          )}
        </ul>
      </section>
    </main>
  );
}
