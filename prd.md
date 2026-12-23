# PRD – Website Pengelolaan Kompetisi Badminton

## 1. Overview

### 1.1 Deskripsi Produk

Aplikasi web untuk membantu pengelolaan kompetisi badminton dalam lingkup sirkel atau komunitas kecil.

Aplikasi memungkinkan host membuat liga, mengatur peserta, menentukan format kompetisi, mengelola jadwal pertandingan, mencatat skor secara real-time, dan melihat klasemen secara otomatis.

Guest dapat bergabung melalui kode atau tautan undangan tanpa perlu membuat akun.

### 1.2 Tujuan

* Mempermudah penyelenggaraan liga badminton.
* Mengurangi pencatatan skor dan klasemen secara manual.
* Memungkinkan beberapa perangkat mengakses scoreboard yang sama secara real-time.
* Menyediakan jadwal pertandingan yang adil dan mudah dipahami.
* Menyediakan riwayat pertandingan dan statistik liga.

### 1.3 Target Pengguna

* **Host**: penyelenggara liga yang bertanggung jawab mengatur kompetisi.
* **Guest**: anggota sirkel yang mengakses liga untuk melihat informasi dan membantu mencatat pertandingan.

---

## 2. Teknologi

| Komponen | Teknologi |
| :--- | :--- |
| Frontend dan Backend | Next.js + TypeScript |
| Styling | Tailwind CSS |
| Authentication Host | Firebase Authentication (Google) |
| Database | Cloud Firestore |
| Realtime | Firestore Realtime Listener |
| Guest Access | Temporary Session Token |
| Deployment | Vercel |

Tidak menggunakan Gemini API, Firebase Cloud Functions, microservices, atau infrastruktur tambahan yang tidak diperlukan.

---

## 3. Role dan Hak Akses

### 3.1 Host

Host harus login menggunakan Google.

Host dapat:

* Membuat dan mengelola liga.
* Mengatur aturan pertandingan.
* Menambahkan dan menghapus peserta.
* Menghasilkan jadwal pertandingan.
* Melihat klasemen dan statistik.
* Mengakses serta mengelola hasil pertandingan.
* Mengakhiri liga.
* Menggunakan fitur AI Prompt Generator.

### 3.2 Guest

Guest tidak perlu membuat akun.

Guest dapat:

* Bergabung menggunakan kode atau tautan undangan.
* Melihat informasi liga.
* Melihat jadwal dan klasemen.
* Membuka scoreboard.
* Mengubah skor dan mengoperasikan timer.
* Mengonfirmasi serta mengirim hasil pertandingan.

Guest tidak dapat mengubah pengaturan liga, mengelola peserta, atau mengedit hasil pertandingan yang sudah dikirim.

Akses guest menggunakan temporary session token yang divalidasi oleh backend.

---

## 4. Fitur Utama

### 4.1 Authentication dan Dashboard

* Login host menggunakan Google.
* Landing page menyediakan pilihan masuk sebagai host atau bergabung sebagai guest.
* Dashboard host menampilkan ringkasan liga yang pernah dibuat.
* Host dapat membuat liga baru.
* Tersedia halaman riwayat liga.

### 4.2 Manajemen Liga

Host dapat menentukan:

* Nama liga.
* Jenis kompetisi.
* Format pertandingan.
* Tanggal mulai dan berakhir.
* Lokasi pertandingan.
* Daftar peserta atau tim.
* Pengaturan akses undangan.

**Jenis kompetisi:**

* Singles.
* Doubles.

**Format doubles:**

* **Fixed Pairs**: pasangan tetap sepanjang kompetisi.
* **Rotating Pairs**: pasangan berubah pada setiap pertandingan.

**Status liga:**

* Upcoming.
* Active.
* Completed.

Host dapat mengakhiri liga sebelum tanggal berakhir.

### 4.3 Manajemen Peserta

* Host dapat menambahkan peserta berdasarkan nama.
* Untuk fixed doubles, host membuat tim berisi dua anggota dan nama tim.
* Host dapat menghapus peserta atau tim.
* Jika peserta dihapus, pertandingan yang sudah selesai tetap dihitung. Pertandingan tersisa yang melibatkan peserta tersebut dibatalkan.

### 4.4 Pengaturan Pertandingan

Host dapat menentukan:

* Format permainan, seperti satu game atau Best of 3.
* Target skor maksimal.
* Penggunaan aturan deuce.
* Mode pertandingan Round Robin: normal score atau time limit.

**Deuce**: kondisi ketika kedua pemain mencapai skor seri pada batas utama. Jika deuce aktif, pertandingan dilanjutkan sampai salah satu pemain unggul dua poin, dengan batas maksimal skor. Jika tidak aktif, pemain yang mencapai target skor lebih dahulu menang.

Contoh target 21:

* Deuce aktif: pertandingan dapat berlanjut hingga maksimal 30.
* Deuce nonaktif: pemain yang mencapai 21 lebih dahulu menang.

**Mode time limit:**

* Pertandingan berhenti ketika waktu habis.
* Skor lebih tinggi menjadi pemenang.
* Jika skor seri, hasil pertandingan adalah draw.
* Hasil harus dikonfirmasi sebelum dikirim.

Knockout tidak menggunakan time limit dan tidak mengenal hasil draw.

### 4.5 Jadwal Pertandingan

#### Round Robin

Menggunakan algoritma Circle Method.

* Setiap peserta atau tim bertemu seluruh peserta atau tim lainnya.
* Jumlah ronde ditentukan berdasarkan jumlah peserta dan konfigurasi liga.
* Jika jumlah peserta ganjil, satu peserta mendapat bye setiap ronde.
* Pertandingan boleh dimainkan tidak sesuai urutan jadwal.
* Urutan tampilan pertandingan dibuat bervariasi agar tidak selalu menampilkan pasangan yang sama terlebih dahulu.

#### Rotating Doubles

Menggunakan algoritma rotasi pasangan sederhana.

Prioritas:

* Jumlah pertandingan setiap pemain dibuat seimbang.
* Variasi partner sebanyak mungkin.
* Mengurangi pengulangan partner.
* Mengurangi pertemuan lawan yang berulang.

Jadwal harus memperhatikan jumlah peserta dan kemungkinan kombinasi pasangan.

#### Knockout

Menggunakan sistem eliminasi standar.

* Peserta yang kalah tereliminasi.
* Bracket otomatis dibuat.
* Bye diberikan jika jumlah peserta tidak memenuhi jumlah slot bracket.
* Tersedia pertandingan perebutan juara ketiga.

### 4.6 Scoreboard

Scoreboard menjadi halaman utama ketika pertandingan berlangsung.

**Informasi yang ditampilkan:**

* Nama pemain atau tim.
* Skor masing-masing pihak.
* Timer pertandingan jika menggunakan time limit.
* Tombol tambah dan kurangi skor.
* Tombol play/pause timer.
* Tombol selesai pertandingan.

**Ketentuan:**

* Skor diperbarui secara real-time.
* Timer dapat dioperasikan host maupun guest.
* Beberapa guest dapat mengoperasikan scoreboard secara bersamaan.
* Perubahan skor menggunakan operasi atomik agar perubahan dari beberapa perangkat tidak saling menimpa.
* Tombol minus digunakan untuk memperbaiki kesalahan input.
* Sebelum hasil dikirim, tampilkan ringkasan skor dan konfirmasi.
* Pertandingan yang sudah selesai tidak dapat dikirim ulang oleh guest.

Timer menggunakan timestamp agar sinkron antarperangkat. Database tidak diperbarui setiap detik.

### 4.7 Klasemen dan Statistik

Untuk Round Robin, sistem menghitung klasemen secara otomatis.

**Sistem menampilkan:**

* Posisi.
* Nama peserta atau tim.
* Pertandingan dimainkan.
* Menang.
* Kalah.
* Seri.
* Poin liga.
* Skor diperoleh.
* Skor kebobolan.
* Selisih skor.
* Win rate.

**Poin liga:**

* Menang: 3 poin.
* Seri: 1 poin.
* Kalah: 0 poin.

**Urutan tie-breaker:**

1. Jumlah kemenangan.
2. Selisih skor.
3. Head-to-head.
4. Jumlah pertandingan dimainkan.

Untuk rotating doubles, statistik klasemen dihitung per individu.

### 4.8 Riwayat Pertandingan

* Menampilkan daftar pertandingan yang telah selesai.
* Menampilkan hasil dan skor pertandingan.
* Host dapat mengedit atau membatalkan hasil.
* Perubahan hasil otomatis memperbarui klasemen dan statistik.
* Guest tidak dapat mengubah hasil yang telah dikirim.

### 4.9 Undangan Liga

Host dapat mengatur akses liga melalui:

* Kode undangan empat karakter alfanumerik.
* Tautan undangan.
* Password opsional.

Jika password diaktifkan, guest harus memasukkannya ketika bergabung.

Password harus divalidasi di backend dan tidak disimpan dalam bentuk teks biasa.

Temporary session token digunakan untuk mempertahankan akses guest selama sesi masih berlaku.

### 4.10 AI Prompt Generator

Fitur ini menggunakan template prompt bawaan aplikasi tanpa membutuhkan API AI eksternal.

Host dapat memilih template:

* Prompt desain poster liga.
* Prompt visual jadwal pertandingan.
* Prompt visual klasemen.

**Alur penggunaan:**

1. Host memilih jenis template.
2. Sistem mengambil data liga secara otomatis.
3. Sistem memasukkan data ke dalam template prompt.
4. Prompt ditampilkan dalam text editor.
5. Host dapat mengubah isi prompt.
6. Host dapat menyalin prompt untuk digunakan pada AI eksternal.

Data yang dimasukkan menyesuaikan jenis prompt, seperti nama liga, peserta, format kompetisi, lokasi, jadwal, dan klasemen.

Template prompt tidak perlu ditampilkan sebelum proses generate.

### 4.11 Aturan Badminton

Sediakan tautan untuk melihat aturan resmi badminton dari BWF.

Tautan dapat diakses melalui halaman liga dan scoreboard.

---

## 5. Struktur Halaman

### 5.1 Halaman Umum

* Landing Page.
* Join League.
* Login Host.

### 5.2 Halaman Host

* Dashboard.
* Riwayat Liga.
* Buat Liga.
* Detail Liga.
* Pengaturan Liga.
* Manajemen Peserta.
* Jadwal.
* Klasemen.
* Riwayat Pertandingan.
* AI Prompt Generator.

### 5.3 Halaman Guest

* Join League.
* Detail Liga.
* Jadwal.
* Klasemen.
* Scoreboard.
* Riwayat Pertandingan.

---

## 6. Prinsip UI/UX

Aplikasi harus mengutamakan kemudahan penggunaan oleh anggota sirkel yang tidak terbiasa menggunakan aplikasi pengelolaan kompetisi.

**Prinsip desain:**

1. **Sederhana**: tampilkan informasi yang benar-benar dibutuhkan.
2. **Mudah dipahami**: gunakan istilah umum dan hindari istilah teknis yang tidak diperlukan.
3. **Navigasi jelas**: pengguna harus mudah berpindah antara jadwal, klasemen, dan pertandingan.
4. **Responsif**: nyaman digunakan melalui smartphone maupun desktop.
5. **Minim langkah**: pencatatan hasil pertandingan harus cepat dan tidak berbelit.
6. **Konsisten**: tombol, warna status, dan komponen memiliki perilaku yang konsisten.

Scoreboard harus menjadi tampilan paling jelas ketika pertandingan berlangsung. Tombol tambah dan kurangi skor harus mudah dijangkau melalui smartphone.

Gunakan konfirmasi sebelum tindakan penting seperti mengirim hasil, membatalkan hasil, menghapus peserta, dan mengakhiri liga.

---

## 7. Aturan Data dan Keamanan

* Data setiap liga harus terisolasi berdasarkan kepemilikan dan hak akses.
* Host hanya dapat mengelola liga miliknya.
* Guest hanya dapat mengakses liga melalui sesi yang valid.
* Validasi hak akses dilakukan di backend.
* Perubahan skor harus menggunakan operasi atomik.
* Pengiriman hasil pertandingan harus mencegah duplikasi.
* Timer operasional yang sudah tidak diperlukan dibersihkan setelah pertandingan selesai.
* Temporary session token memiliki masa berlaku dan dapat dicabut.
* Hasil pertandingan yang sudah selesai tetap disimpan sebagai riwayat permanen.

---

## 8. Batasan Scope

Aplikasi tidak ditujukan untuk penyelenggaraan turnamen profesional.

**Tidak termasuk:**

* Sistem pembayaran dan pendaftaran berbayar.
* Profil dan akun peserta.
* Sistem rating pemain profesional.
* Integrasi AI eksternal.
* Generate gambar langsung.
* Live streaming pertandingan.
* Sistem notifikasi kompleks.
* Analitik kompetisi tingkat lanjut.
* Multi-organisasi atau multi-admin kompleks.

Prioritas utama adalah pengelolaan liga, jadwal, scoreboard, dan klasemen yang berjalan dengan baik.

---

## 9. Kriteria Keberhasilan

Aplikasi dianggap memenuhi kebutuhan apabila:

1. Host dapat membuat dan mengatur liga.
2. Host dapat menambahkan peserta dan menghasilkan jadwal.
3. Jadwal Round Robin, rotating doubles, dan knockout dapat dibuat.
4. Guest dapat bergabung tanpa membuat akun.
5. Scoreboard dapat digunakan secara real-time dari beberapa perangkat.
6. Hasil pertandingan tercatat tanpa duplikasi.
7. Klasemen diperbarui otomatis setelah hasil pertandingan berubah.
8. Host dapat mengelola riwayat pertandingan.
9. Prompt generator dapat menghasilkan prompt berisi data liga secara otomatis.
10. Seluruh fitur utama dapat digunakan dengan nyaman melalui smartphone.