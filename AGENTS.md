# Panduan Kerja Agent — Goodminton

Aturan ini berlaku untuk seluruh sesi dan conversation di repo `goodminton`.
Tidak perlu diulang di prompt.

## Hierarki Mode

- **Default:** `ponytail (full)` — solusi terkecil yang benar-benar menyelesaikan tugas, tanpa abstraksi/wrapper/dependency yang tidak diminta. Selaras dengan batas scope di [prd.md](prd.md) (tanpa Cloud Functions, tanpa API AI eksternal, tanpa microservices).
- **ECC (`affaan-m/ECC`):** dipakai selektif pada tahap perencanaan fitur besar, logika inti yang rawan bug, dan review keamanan/kualitas.
- **Resolusi konflik:**
  - UI, form, CRUD sederhana, refactor ringan → **ponytail menang** (abaikan aturan ECC yang terasa bloat/over-engineered, seperti target coverage 80%+ untuk halaman sederhana).
  - Keamanan, hak akses, transaksi atomik, dan algoritma kompetisi → **ECC menang**.

## Pembagian Tugas

### 1. Tugas ECC
- **`/plan` (rencana dulu sebelum ngoding)**
  - Memecah fitur besar atau lintas halaman sebelum file kode dibuat/diubah (mis. setup awal Next.js + Firebase, alur join guest, alur submit hasil → update klasemen).
  - Berhenti untuk konfirmasi user sebelum implementasi.
- **`/tdd` (`tdd-workflow`) — khusus logika inti**
  - Generator jadwal: Round Robin (Circle Method + bye), Rotating Doubles (seimbang & minim ulang partner/lawan), Knockout bracket (+ bye & perebutan juara 3).
  - Aturan skor: single game / Best of 3, deuce & batas maksimal (mis. 21 → max 30), time limit & draw (nonaktif untuk Knockout).
  - Klasemen & tie-breaker: poin (3/1/0) dan urutan `won` → `pointDiff` → `head-to-head` → `played` (per tim untuk Fixed Doubles, per individu untuk Singles & Rotating Doubles).
  - Transaksi submit/edit/batal hasil (`runTransaction` anti-duplikasi & sinkronisasi `standings`).
- **`/code-review` — sebelum commit / PR**
  - Keamanan: `firestore.rules`, pemisahan `leagues/{leagueId}/private/security` (`passwordHash`), `guestSessions/{tokenHash}` (HTTP-only cookie, expiry, revoke), tidak ada secret hardcoded.
  - Otorisasi: validasi Host (Google Auth) vs Guest (session token) di Next.js API Routes.
  - Konkurensi: operasi atomik scoreboard (`FieldValue.increment`) dan timer berbasis timestamp (tidak menulis ke Firestore tiap detik, set `null` saat selesai).
  - Kebersihan: error handling, input validation di trust boundary, tidak ada `console.log`/dead code tersisa.

### 2. Tugas Ponytail (`full`)
- Halaman & komponen UI (Landing, Login Host, Dashboard, Join League, Detail/Pengaturan Liga, Riwayat, Scoreboard UI responsif smartphone, tautan aturan BWF).
- CRUD standar liga & peserta (termasuk soft-delete `status: "removed"`).
- AI Prompt Generator (template string sederhana dari data liga, tanpa API eksternal).
- Styling Tailwind CSS — sederhana, konsisten, minim langkah.
- Bug fix harian: cek semua caller dulu, perbaiki akar masalah sekali di kode bersama.
- Menjaga scope PRD: tolak fitur di luar kebutuhan (pembayaran, akun peserta, rating pro, notifikasi kompleks, live streaming, multi-admin, Cloud Functions, microservices).

## Yang Tidak Boleh Dipotong
Validasi di trust boundary, keamanan & isolasi data antar liga, operasi atomik skor, pencegahan duplikasi submit hasil, error handling pencegah hilang data, aksesibilitas dasar (terutama tombol `+`/`-` scoreboard di smartphone), dan test/assert kecil untuk logika non-trivial.

## Akhir Jawaban
Tutup setiap jawaban implementasi dengan 1–2 baris singkat: apa yang dilewati/belum dicek, dan risiko yang perlu diketahui user.

## Aturan Git & Commit
- **Jangan pernah menambahkan trailer `Co-Authored-By:` atau atribusi AI apa pun** pada pesan commit maupun deskripsi PR.
