# ADR-001: Arsitektur Monolitik Next.js (App Router) + Hono di Runtime Bun

- **Status:** Accepted
- **Tanggal:** 2026-12-03

## Konteks

Prototipe CeilTutor membutuhkan UI interaktif mahasiswa/peneliti sekaligus backend eksperimen terkendali yang menangani autentikasi, orkestrasi 2-tahap LLM (Stage 1 extraction + deterministic policy `HC0–HC3` + Stage 2 response), rate limiting, dan logging append-only.

## Keputusan

Menggunakan **Next.js App Router + Hono** dalam satu repositori monolitik di atas runtime **Bun**, dengan Hono di-mount pada `src/app/api/[[...route]]/route.ts` via `@hono/vercel` untuk seluruh endpoint `/api/v1/*`.

## Konsekuensi

- **Positif:** Satu deployment, end-to-end type safety melalui `src/shared/`, isolasi kode server melalui `import 'server-only'`, dan pengujian API Hono secara terpisah di Vitest tanpa menjalankan UI.
- **Negatif:** Seluruh mutasi klien distandarkan lewat Hono + Axios + TanStack Query (menghindari pencampuran Next.js Server Actions `'use server'`).
