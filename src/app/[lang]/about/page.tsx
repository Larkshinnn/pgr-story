import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getManifest } from "@/lib/content";
import { getDict, isLang, type Lang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/about">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  return { title: getDict(lang).about, alternates: alternates(lang, "/about") };
}

const copy: Record<Lang, { title: string; body: string[]; howTitle: string; how: string[]; progress: string }> = {
  id: {
    title: "Tentang situs ini",
    body: [
      "Arsip Cerita PGR adalah proyek penggemar untuk membaca cerita Punishing: Gray Raven dalam Bahasa Indonesia. Situs ini hanya memuat terjemahan; teks asli bahasa Inggris tidak ditampilkan di sini.",
      "Setiap chapter dilengkapi ringkasan singkat dan lengkap, daftar tokoh, serta peristiwa kunci agar alur cerita lebih mudah dipahami.",
    ],
    howTitle: "Cara kerja",
    how: [
      "Struktur cerita dan gambar berasal dari arsip data game di huaxu.app.",
      "Terjemahan dibuat dengan bantuan AI mengikuti glosarium istilah PGR, lalu diperiksa ulang oleh peninjau terpisah. Kesalahan masih mungkin ada.",
      "Chapter yang belum diterjemahkan ditandai di daftar cerita dan belum bisa dibuka.",
      "Di halaman baca, buka pengaturan (Aa) untuk mengubah ukuran huruf, jenis huruf, atau tema.",
    ],
    progress: "Episode yang sudah diterjemahkan",
  },
};

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const c = copy[lang];
  const t = getDict(lang);
  const manifest = await getManifest();
  const total = Object.values(manifest.groups).reduce((n, g) => n + g.total, 0);

  return (
    <article className="mx-auto max-w-2xl space-y-6 px-4 pt-10 leading-relaxed">
      <h1 className="text-3xl font-bold tracking-tight">{c.title}</h1>
      {c.body.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      <h2 className="pt-2 text-lg font-semibold">{c.howTitle}</h2>
      <ul className="list-disc space-y-2 pl-5 marker:text-muted">
        {c.how.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
      {total > 0 && (
        <p className="rounded-xl border border-border bg-surface p-4 text-sm">
          {c.progress}: <strong className="tabular-nums">{manifest.movies.length.toLocaleString(lang)}</strong> /{" "}
          <span className="tabular-nums">{total.toLocaleString(lang)}</span>
        </p>
      )}
      <p className="text-sm text-muted">{t.disclaimer}</p>
    </article>
  );
}
