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
      "Arsip Cerita PGR adalah proyek penggemar untuk membaca cerita Punishing: Gray Raven dalam Bahasa Indonesia. Teks asli bahasa Inggris tetap bisa dibaca kapan saja lewat tombol ID / EN di bagian atas.",
      "Setiap chapter dilengkapi ringkasan singkat dan lengkap, daftar tokoh, serta peristiwa kunci agar alur cerita lebih mudah dipahami.",
    ],
    howTitle: "Cara kerja",
    how: [
      "Teks asli dan gambar diambil dari arsip data game di huaxu.app.",
      "Terjemahan dibuat dengan bantuan AI mengikuti glosarium istilah PGR, lalu diperiksa ulang oleh peninjau terpisah. Kesalahan masih mungkin ada.",
      "Episode yang belum diterjemahkan otomatis ditampilkan dalam teks asli.",
      "Di halaman baca, buka pengaturan (Aa) untuk mengubah ukuran huruf, jenis huruf, tema, atau menampilkan teks asli di bawah terjemahan.",
    ],
    progress: "Episode yang sudah diterjemahkan",
  },
  en: {
    title: "About this site",
    body: [
      "PGR Story Archive is a fan project for reading the story of Punishing: Gray Raven, with an Indonesian translation and the original English text one click away (the ID / EN switch at the top).",
      "Every chapter comes with a short and a full summary, the main characters and the key events, so the plot is easier to follow.",
    ],
    howTitle: "How it works",
    how: [
      "The original text and artwork come from the game data archive at huaxu.app.",
      "Translations are AI-assisted, follow a glossary of PGR terms, and are checked by a separate reviewer. Mistakes are still possible.",
      "Episodes that aren't translated yet are shown in the original English.",
      "On a reading page, open the settings (Aa) to change font size, typeface or theme.",
    ],
    progress: "Episodes translated into Indonesian",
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
