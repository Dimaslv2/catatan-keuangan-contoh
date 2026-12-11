"use client";

import { useState } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type Mode = "masuk" | "daftar";

function pesanGalat(error: AuthError) {
  switch (error.code) {
    case "invalid_credentials":
      return "Email atau password salah.";
    case "email_not_confirmed":
      return "Email belum dikonfirmasi. Buka link konfirmasi yang dikirim ke emailmu.";
    case "user_already_exists":
    case "email_exists":
      return "Email ini sudah terdaftar. Silakan masuk.";
    case "weak_password":
      return "Password terlalu lemah. Gunakan minimal 6 karakter.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
    default:
      return error.message;
  }
}

export default function FormMasuk() {
  const [mode, setMode] = useState<Mode>("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  function gantiMode(baru: Mode) {
    setMode(baru);
    setGalat(null);
    setInfo(null);
  }

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (proses) return;
    setProses(true);
    setGalat(null);
    setInfo(null);

    if (mode === "masuk") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setProses(false);
      if (error) setGalat(pesanGalat(error));
      // Kalau berhasil, onAuthStateChange di Aplikasi yang memindahkan ke halaman transaksi.
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    setProses(false);
    if (error) {
      setGalat(pesanGalat(error));
      return;
    }
    // Saat konfirmasi email aktif, Supabase tidak memberi error untuk email yang sudah terdaftar,
    // tapi mengembalikan user tanpa identities.
    if (data.user && data.user.identities?.length === 0) {
      setGalat("Email ini sudah terdaftar. Silakan masuk.");
      return;
    }
    if (!data.session) {
      setInfo("Pendaftaran berhasil. Cek emailmu dan klik link konfirmasi, lalu masuk.");
      setPassword("");
      setMode("masuk");
    }
  }

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-12">
      <h1 className="text-2xl font-bold">Catatan Keuangan Toko</h1>
      <p className="mb-6 text-sm text-gray-500">
        {mode === "masuk" ? "Masuk untuk melihat transaksimu." : "Buat akun untuk mulai mencatat."}
      </p>

      <div className="mb-4 flex gap-2" role="tablist">
        {(["masuk", "daftar"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => gantiMode(m)}
            className={`flex-1 rounded-lg border px-3 py-2 text-sm ${mode === m ? "border-black font-semibold" : "border-gray-200 text-gray-600"}`}
          >
            {m === "masuk" ? "Masuk" : "Daftar"}
          </button>
        ))}
      </div>

      <form onSubmit={kirim} className="space-y-3 rounded-xl border border-gray-200 p-4">
        <label className="block text-sm">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          Password
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === "masuk" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2"
          />
        </label>

        {galat && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {galat}
          </p>
        )}
        {info && (
          <p role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={proses}
          className="w-full rounded-lg bg-primary px-3 py-2 font-semibold text-black disabled:opacity-60"
        >
          {proses ? "Memproses…" : mode === "masuk" ? "Masuk" : "Daftar"}
        </button>
      </form>
    </main>
  );
}
