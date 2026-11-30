# Arsip Cerita PGR — Punishing: Gray Raven dalam Bahasa Indonesia

Website (frontend saja, Next.js 16) untuk membaca cerita *Punishing: Gray Raven* dalam Bahasa
Indonesia, dengan ringkasan di setiap chapter. Teks asli Inggris tidak ditampilkan di situs;
chapter yang belum diterjemahkan hanya ditandai di daftar.

- Rencana proyek: [docs/PLAN.md](docs/PLAN.md)
- Desain UI: [docs/DESIGN.md](docs/DESIGN.md)
- Panduan terjemahan & glosarium: [docs/TRANSLATION_GUIDE.md](docs/TRANSLATION_GUIDE.md)

## Menjalankan

Butuh Node.js ≥ 22.18.

```bash
npm install
npm run dev                  # http://localhost:3000 → dialihkan ke /id
```

Build produksi: `npm run build && npm start`. Untuk build uji yang cepat (prerender minimal):
`PRERENDER=minimal npm run build`.

## Cara kerja singkat

| Bagian | Lokasi |
|---|---|
| Rute halaman (`/[lang]/story/[groupId]/[chapterId]/[movieId]`) | `src/app/[lang]/` |
| Baca struktur cerita dari `data/story/` | `src/lib/api.ts` |
| Baca terjemahan/ringkasan dari `content/` | `src/lib/content.ts` |
| Penelusur alur cerita (pilihan bercabang) | `src/lib/story/flow.ts` |
| Parser markup teks game (`<i>`, `<color>`, `<phonetic>`) | `src/lib/story/rich-text.ts` |
| Key baris yang diterjemahkan | `src/lib/story/units.ts` |
| Label UI | `src/lib/i18n.ts` |

Struktur cerita (chapter, stage, pilihan bercabang, latar) disimpan di `data/story/` tanpa teks
Inggris; dibuat dari `.cache/` oleh `npm run story:export`. Teks Indonesia ada di `content/`.
Chapter tanpa terjemahan Indonesia tidak punya halaman dan hanya ditandai di daftar.

Setelah menambah terjemahan atau chapter baru, jalankan `npm run story:export` lalu build ulang.

## Menambah terjemahan

```bash
npm run content:fetch      # unduh indeks + semua transkrip Inggris ke .cache/ (±150 MB, tidak di-commit)
npm run content:extract    # buat file kerja pipeline/work/src/*.txt dan pipeline/batches.json
# terjemahkan → content/id/movies/{movieId}.json (format di docs/TRANSLATION_GUIDE.md §6)
npm run content:validate   # cek key, tag markup, baris yang belum diterjemahkan
npm run content:validate -- --stamp   # simpan sidik jari teks Inggris (deteksi perubahan dari game)
npm run content:manifest   # perbarui progres (content/manifest.json)
```

Validasi per chapter (termasuk file judul & ringkasan wajib ada):
`npm run content:validate -- --chapter 1013`.

Struktur `content/`:

```
content/
├─ id/movies/{movieId}.json   terjemahan per baris (key = actionId)
├─ id/chapters/{chapterId}.json judul chapter & stage
├─ id/speakers.json           nama pembicara generik (System → Sistem, dst.)
├─ id/groups.json             nama kategori
├─ summaries/{chapterId}.json ringkasan chapter (en + id)
└─ manifest.json              progres terjemahan (dibuat otomatis)
```

`npm run check:flow` menjalankan parser alur ke semua transkrip di `.cache/` dan melaporkan
baris yang tidak pernah tampil atau tampil ganda (hasil saat ini: 0 error, 99,98% baris
terjangkau). Tambahkan ID transkrip untuk detail, mis. `npm run check:flow -- zx01618ba`.

Untuk produksi, set `SITE_URL` (mis. `https://arsip-pgr.example`) agar URL kanonis dan
`hreflang` benar.

## Catatan

Proyek penggemar non-komersial, tidak berafiliasi dengan Kuro Games. Teks asli dan gambar
milik pemiliknya masing-masing; data diambil dari huaxu.app.
