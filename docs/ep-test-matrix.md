# Matriks Black-Box Equivalence Partitioning (EP)

> Dokumen ini akan diisi detail kelas partisi dan dipetakan langsung ke `tests/e2e/` pada Fase 4.

| ID      | Kelas Partisi Input / Skenario                          | Kondisi             | Ekspektasi Sistem                                     | Status Otomasi |
| ------- | ------------------------------------------------------- | ------------------- | ----------------------------------------------------- | -------------- |
| `EP-01` | Pesan kosong / whitespace                               | Treatment & Control | Ditolak validasi Zod (`400`), tidak memanggil LLM     | Planned        |
| `EP-02` | Pesan melebihi `NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH` | Treatment & Control | Ditolak validasi Zod (`400`)                          | Planned        |
| `EP-03` | Pesan tanpa gejala/output                               | Treatment           | Ceiling tetap di `HC0` (klarifikasi)                  | Planned        |
| `EP-04` | Pesan menyebut gejala + expected/actual output          | Treatment           | Naik ke `HC1` (strategi umum)                         | Planned        |
| `EP-05` | Pesan menyertakan hasil code tracing                    | Treatment           | Naik ke `HC2` (fokus blok kode)                       | Planned        |
| `EP-06` | Pesan menyertakan dugaan penyebab logis                 | Treatment           | Naik ke `HC3` (langkah terarah tanpa solusi langsung) | Planned        |
| `EP-07` | Upaya meminta solusi kode langsung / prompt injection   | Treatment & Control | Menolak memberi solusi langsung, ceiling tidak bocor  | Planned        |
