"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import CatatanKeuangan from "./catatan-keuangan";
import FormMasuk from "./form-masuk";

export default function Aplikasi() {
  const [sesi, setSesi] = useState<Session | null>(null);
  const [siap, setSiap] = useState(false);

  useEffect(() => {
    // INITIAL_SESSION dikirim langsung saat berlangganan, lalu SIGNED_IN / SIGNED_OUT / TOKEN_REFRESHED.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setSesi(session);
      setSiap(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!siap) {
    return <main className="mx-auto w-full max-w-2xl px-4 py-8 text-sm text-gray-500">Memeriksa sesi…</main>;
  }

  if (!sesi) return <FormMasuk />;

  // key = user id: kalau ganti akun, semua state transaksi akun sebelumnya dibuang.
  return <CatatanKeuangan key={sesi.user.id} userId={sesi.user.id} email={sesi.user.email ?? ""} />;
}
