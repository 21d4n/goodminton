# Goodminton

Aplikasi web pengelolaan kompetisi badminton untuk sirkel dan komunitas kecil. Host dapat membuat liga, mengatur peserta, menghasilkan jadwal pertandingan secara otomatis, mencatat skor secara real-time, dan memantau klasemen otomatis. Guest dapat memantau liga dan membantu mencatat skor tanpa perlu membuat akun.

Website: https://goodminton-id.vercel.app

## Fitur Utama

- **Autentikasi Host & Akses Guest Tanpa Akun:** Host masuk menggunakan akun Google, sedangkan Guest cukup memasukkan kode undangan 4 karakter (dan password opsional) dari Host.
- **Halaman Pertandingan:** Menampilkan daftar pertandingan harian yang dikelompokkan per liga dengan navigasi tanggal geser (Kemarin, Hari Ini, Besok, dan tanggal lainnya).
- **Manajemen Liga:** Buat, cari, filter berdasarkan status (Aktif, Mendatang, Selesai), ubah jadwal waktu mulai/berakhir, akhiri liga lebih awal, atau hapus liga secara permanen.
- **Format Kompetisi Lengkap:** Mendukung Singles, Fixed Doubles, dan Rotating Doubles dengan sistem Round Robin (multi-leg) maupun Knockout (otomatis dengan bye dan perebutan juara 3).
- **Aturan Skor Fleksibel:** Pengaturan 1 Round atau Best of N (angka ganjil), target skor bebas, aturan deuce dengan batas maksimal, serta mode Time Limit untuk Round Robin.
- **Live Scoreboard Real-Time:** Pencatatan skor atomik multi-perangkat, timer berbasis timestamp, deteksi Deuce dan Game Point, serta opsi Selesaikan Lebih Awal.
- **Klasemen & Form Otomatis:** Perhitungan poin (3/1/0), urutan tie-breaker (menang, selisih skor, head-to-head, jumlah main), serta tab Form 5 pertandingan terakhir.
- **Tautan Aturan Resmi BWF:** Akses cepat ke aturan resmi badminton BWF langsung dari menu aplikasi dan scoreboard.
