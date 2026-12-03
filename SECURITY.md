# Kebijakan Keamanan & Integritas Riset CeilTutor

## Pelaporan Kerentanan (_Responsible Disclosure_)

Proyek ini merupakan platform eksperimen akademik tertutup (non-open-source). Jika Anda menemukan celah keamanan, kebocoran kredensial, atau potensi kebocoran kondisi eksperimen (_blinding leak_):

1. **Jangan** membuat _Issue_ publik untuk kerentanan keamanan yang belum ditangani.
2. Laporkan secara privat kepada pemilik repositori / peneliti utama melalui jalur komunikasi resmi tim.
3. Sertakan deskripsi ringkas, file terdampak, langkah reproduksi aman (menggunakan data dummy), dan dampak terhadap _trust boundary_.

## Ruang Lingkup Prioritas Keamanan

- Isolasi variabel eksperimen (`treatment` vs `control` dan batas `HC0–HC3` tidak boleh bocor ke klien mahasiswa).
- Kerahasiaan kredensial `.env` (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `GEMINI_API_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_AI_GATEWAY_TOKEN`).
- Proteksi _prompt injection_, validasi input Zod, pembatasan akses RBAC (`student`, `rater`, `admin`), dan redaction log server.
