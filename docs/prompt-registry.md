# LLM Prompt Registry & Model Pinning

> **Status:** DRAFT (Pra-Pilot) — Belum di-freeze.

| Versi Prompt   | Model ID (Pinned) | Temperature | TopP  | Status | Catatan                                           |
| -------------- | ----------------- | ----------- | ----- | ------ | ------------------------------------------------- |
| `v0.1.0-draft` | `TBD`             | `0.2`       | `TBD` | Draft  | Akan dikunci setelah Fase 1 & Review 3 Dosen Ahli |

## Aturan Experiment Freeze

Setelah uji pendahuluan (_pilot study_) selesai dan perbaikan final diterapkan:

1. Konfigurasi prompt dan parameter model dikunci (`LOCKED`).
2. Tag Git permanen `v1.0.0-experiment-frozen` dibuat.
3. Tidak ada perubahan prompt maupun parameter model selama eksperimen utama.
