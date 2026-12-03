# Panduan Kontribusi CeilTutor

Terima kasih atas minat Anda untuk berkontribusi pada **CeilTutor**. Proyek ini bersifat **non-open-source** (_proprietary research software_), namun kontribusi pengembangan dan perbaikan melalui _Pull Request_ tetap diperbolehkan sesuai ketentuan di [LICENSE](./LICENSE).

---

## 1. Prasyarat & Setup Lokal

1. Pastikan **Bun** (`>= 1.4`) dan **Git** sudah terpasang.
2. Salin template environment dan isi kredensial yang dibutuhkan:
   ```bash
   cp .env.example .env
   ```
3. Pasang dependensi dan Git hooks (Lefthook):
   ```bash
   bun install
   bun run prepare
   ```
4. Pastikan pemeriksaan awal berjalan hijau:
   ```bash
   bun run format:check
   bun run lint
   bun run typecheck
   bun run check:rules
   bun run test
   ```

---

## 2. Aturan Branching

- `main` — Branch stabil produksi / eksperimen utama (selaras dengan Neon branch `main`). Dilarang _push_ langsung ke `main`.
- `pilot` — Branch stabil untuk uji pendahuluan (_pilot study_, selaras dengan Neon branch `pilot`).
- `dev` — Branch integrasi pengembangan aktif (selaras dengan Neon branch `dev`).
- Branch kerja wajib dibuat dari `dev` (atau dari `main` khusus `hotfix/*`) dengan format `kebab-case` huruf kecil:
  - `feat/<nama-fitur>` — penambahan fitur baru
  - `fix/<nama-perbaikan>` — perbaikan bug
  - `refactor/<nama-modul>` — penyederhanaan kode / pemecahan file `> 300` LOC
  - `docs/<topik>` — perubahan dokumentasi di `docs/`
  - `test/<cakupan>` — penambahan unit, integration, E2E, atau load test
  - `chore/<topik>` — pemeliharaan CI, CT, konfigurasi, atau dependensi
  - `hotfix/<topik>` — perbaikan mendesak pasca _Experiment Freeze_

Setelah _Pull Request_ di-merge (disarankan _Squash and Merge_), hapus branch kerja agar repositori tetap bersih.

---

## 3. Aturan Commit (Full Bahasa Indonesia)

Seluruh pesan commit wajib mengikuti format **Conventional Commits** dengan deskripsi, _body_, dan _footer_ **sepenuhnya dalam Bahasa Indonesia**:

```text
<tipe>(<ruang-lingkup>): <deskripsi singkat huruf kecil dalam bahasa indonesia>
```

- **Tipe yang diizinkan:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- **Contoh benar:**
  - `feat(policy): tambah pemetaan deterministik batas petunjuk HC0 sampai HC3`
  - `fix(logger): tambah redaction key sensitif pada root dan nested object`
  - `docs(repo): tambah aturan kontribusi dan template pull request`
  - `ci(workflow): tambah pipeline pemeriksaan lint dan test otomatis`
- **Contoh ditolak:**
  - `feat: add login page` (menggunakan bahasa Inggris)
  - `update kode` (tidak memakai format Conventional Commits)

---

## 4. Standar Kode & Keamanan Wajib

Sebelum membuka _Pull Request_, pastikan seluruh aturan di [AGENTS.md](./AGENTS.md) terpenuhi:

1. **Zero Hardcode & Wajib `.env`:** Seluruh secret, URL, parameter LLM, rate limit, dan konfigurasi operasional wajib berasal dari `.env` yang tervalidasi Zod.
2. **Zero Comments:** Dilarang menulis komentar (`//`, `/* ... */`, `{/* ... */}`) di dalam file kode (`src/`, `tests/`, `scripts/`, dan config `.ts`).
3. **Maksimal 300 LOC & Kompleksitas Rendah:** Pecah file yang mendekati/melebihi 300 baris menjadi modul terfokus; gunakan _early return_ dan hindari abstraksi berlebihan.
4. **Server Boundary:** Setiap file di `src/server/**` wajib diawali `import 'server-only'`.
5. **Security & Blinding Review:** Jalankan pemeriksaan berbasis skill `security-audit` sebelum menyelesaikan perubahan pada API, auth, logging, rate limit, cache, atau state klien.
6. **Experiment Freeze:** Setelah tag `v1.0.0-experiment-frozen` dibuat, dilarang mengubah logika perlakuan `HC0–HC3` maupun prompt selama eksperimen utama berlangsung.
