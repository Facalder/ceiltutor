# Experiment Protocol & Blinding Checklist

1. **Neon Branch Isolation:** Gunakan branch `dev` untuk pengembangan, `pilot` untuk uji pendahuluan (10–15 mahasiswa), dan `main` untuk eksperimen utama (50–60 mahasiswa).
2. **Informed Consent Gate:** Peserta wajib menyetujui _informed consent_ (`consent_records`) sebelum mengakses paket soal.
3. **Strict Blinding:** Peserta tidak boleh mengetahui grup perlakuan (`treatment` vs `control`) maupun level `HC0–HC3` melalui UI ataupun respons network API.
4. **Snapshot Backup:** Buat snapshot/branch backup Neon setiap selesai satu pertemuan luring.
5. **Blind Export (RQ1):** Ekspor `chat_turns` wajib menghapus `user_id`, NIM, nama, dan label kondisi sebelum dinilai oleh rater ($\ge 2$ penilai, target $\kappa \ge 0.75$).
