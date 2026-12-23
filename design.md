# Design System & UI/UX Specification – Goodminton

Dokumen ini menjadi panduan desain antarmuka (*Design System*, *Layout*, *Komponen*, dan *Blueprint Halaman*) untuk aplikasi web pengelolaan kompetisi badminton **Goodminton** (Next.js + Tailwind CSS + Cloud Firestore).

Seluruh arahan visual mengadaptasi gaya **Dark OLED Sports Utility** dari 4 gambar referensi (gaya *FotMob Dark UI*): latar hitam pekat (`#000000`), kartu *dark graphite* dengan sudut membulat besar, navigasi melayang (*floating glassmorphic pill*), tombol kapsul kontras tinggi (*inverted white pill*), aksen hijau olahraga (*vibrant sport green*), dan tipografi angka presisi (`tabular-nums`).

---

## 1. Prinsip Desain & Identitas Visual

Menggabungkan estetika referensi dengan 6 prinsip UI/UX pada [prd.md](file:///c:/Code/goodminton/prd.md):

1. **OLED Dark & High Contrast**: Latar belakang utama hitam murni (`#000000`) agar skor, nama pemain, dan kartu pertandingan menonjol tajam di layar smartphone (termasuk di bawah pencahayaan GOR).
2. **Pill-First Interactive Language**: Semua elemen kontrol interaktif utama (CTA, filter, *segmented control*, navigasi bawah, *search bar*, tombol ikon) menggunakan bentuk kapsul (`rounded-full`) atau lingkaran penuh agar terasa ringan, modern, dan mudah ditekan dengan ibu jari.
3. **Sederhana & Minim Langkah**: Informasi disajikan dalam kartu terkelompok (*grouped cards*) dengan hierarki tipografi yang tegas. Dari daftar pertandingan ke *Live Scoreboard* cukup **1 ketukan**.
4. **Konsisten Lintas Role (Host & Guest)**: Tampilan visual tetap sama bagi Host dan Guest; kontrol administratif (edit hasil, hapus peserta, pengaturan liga, AI Prompt) disembunyikan secara bersih bagi Guest.
5. **Mobile-First, Desktop-Ready**: Dirancang optimal untuk layar `360px–430px` (smartphone di pinggir lapangan), dan terskala rapi pada tablet/desktop dalam kontainer terpusat (`max-w-3xl` hingga `max-w-5xl`).

---

## 2. Design Tokens (Tailwind CSS)

### 2.1 Palet Warna (Color System)

| Token | Hex / Value | Tailwind Utility | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Canvas (Base)** | `#000000` | `bg-black` | Latar utama halaman (*viewport background*) |
| **Surface Header** | `#121214` | `bg-[#121214]` | Header atas halaman Detail Liga & area Tab |
| **Surface Card** | `#1A1A1C` | `bg-[#1A1A1C]` | Kartu klasemen, kartu daftar liga, baris pertandingan, grid dalam menu |
| **Surface Elevated** | `#242426` | `bg-[#242426]` | Header accordion grup ronde, tombol `Sembunyikan semua`, kontrol sekunder |
| **Surface Active Pill** | `#3A3A3C` | `bg-[#3A3A3C]` | Item aktif di *segmented control* (`Ringkas / Lengkap`) |
| **Surface Glass** | `rgba(24, 24, 26, 0.85)` | `bg-[#18181A]/85 backdrop-blur-xl` | Floating Bottom Nav, circular icon button, grouped top pill |
| **Border Hairline** | `rgba(255, 255, 255, 0.07)` | `border-white/[0.07]` | Pemisah antarbaris pertandingan & antarbaris klasemen |
| **Border Control** | `rgba(255, 255, 255, 0.12)` | `border-white/[0.12]` | Outline tipis pada pill navigasi, *search bar*, tombol lingkaran, modal sheet |
| **Accent Green (Primary)** | `#5CD669` | `text-[#5CD669]` / `bg-[#5CD669]` | Tab aktif bottom nav, teks aktif *segmented control*, link aksi (`Edit`, `+ Buat Liga`), indikator zona Juara/Puncak klasemen, skor *live* |
| **Accent Blue (Secondary)** | `#3B82F6` | `text-[#3B82F6]` / `bg-[#3B82F6]` | Indikator zona Podium/Runner-up di klasemen, status *Upcoming* / info |
| **Accent Amber (Warning)** | `#F59E0B` | `text-[#F59E0B]` / `bg-[#F59E0B]` | Status *Deuce*, timer dijeda (*paused*), status liga *Upcoming* |
| **Accent Red (Danger/Live)** | `#EF4444` | `text-[#EF4444]` / `bg-[#EF4444]` | Titik *pulse* indikator *Live*, tombol destruktif (Hapus Peserta, Batalkan Hasil, Akhiri Liga) |
| **CTA White Fill** | `#FFFFFF` | `bg-white text-black` | Tombol aksi utama (*Inverted White Pill*: `Gabung`, `Buat Liga`, `Salin Kode`, `Kirim Hasil`, `Buka`) |
| **Text Primary** | `#FFFFFF` | `text-white` | Judul halaman, nama liga, nama pemain/tim, angka skor, kolom `PTS` |
| **Text Secondary** | `#A1A1AA` | `text-zinc-400` | Subjudul (lokasi/format), tab tidak aktif, header tabel, waktu/label ronde, *placeholder* |
| **Text Muted** | `#6E6E73` | `text-[#6E6E73]` | Ikon metadata kecil (BO3, timer), status *cancelled*, data minor |

### 2.2 Tipografi

* **Font Family**: `Inter` atau `Plus Jakarta Sans` (sans-serif geometris modern yang bersih seperti SF Pro pada referensi iOS).
* **Angka Presisi**: Wajib menerapkan `tabular-nums` (`font-variant-numeric: tabular-nums`) pada seluruh angka klasemen, skor pertandingan, countdown timer, dan kode undangan agar kolom sejajar sempurna dan angka tidak bergeser saat berubah *real-time*.

| Peran | Ukuran & Weight | Line Height | Tailwind Class |
| :--- | :--- | :--- | :--- |
| **Page Title (Daftar Liga)** | `30px` Bold | `1.15` | `text-[30px] font-bold tracking-tight text-white` |
| **Brand Wordmark** | `22px` ExtraBold | `1.0` | `text-[22px] font-extrabold tracking-wide uppercase text-white` |
| **League Detail Title** | `24px` Bold | `1.2` | `text-2xl font-bold tracking-tight text-white` |
| **Section Heading** | `18px` Bold | `1.3` | `text-lg font-bold text-white` |
| **Card Header / Accordion** | `14px` SemiBold | `1.3` | `text-sm font-semibold text-white` |
| **Body / Team / Player Name** | `14px–15px` Medium | `1.35` | `text-[15px] font-medium text-white` |
| **Table Header / Meta** | `12px–13px` Medium | `1.2` | `text-xs font-medium text-zinc-400` |
| **Table Number / PTS** | `14px` Regular / Bold | `1.2` | `text-sm tabular-nums` (`font-bold text-white` untuk `PTS`) |
| **Micro Label (Bottom Nav)** | `11px` Medium | `1.1` | `text-[11px] font-medium` |
| **Live Scoreboard Digit** | `64px–88px` Bold | `1.0` | `text-7xl md:text-8xl font-bold tabular-nums tracking-tight` |

### 2.3 Radius, Spasi, & Elevasi

* **Screen Horizontal Padding**: `16px` (`px-4`) pada mobile; `24px` (`px-6`) pada desktop.
* **Section Vertical Gap**: `20px–24px` (`space-y-5` / `space-y-6`).
* **Stacked Card Gap**: `10px–12px` (`space-y-2.5` / `space-y-3`) seperti daftar kartu di Gambar 4.
* **Radius Standar**:
  * **Tombol, Badge, Search Input, Segmented Track, Bottom Nav**: `9999px` (`rounded-full`).
  * **Kartu Utama (Klasemen, Grup Pertandingan, Item Liga)**: `18px–20px` (`rounded-[20px]`).
  * **Sheet / Expanded Menu / Modal Konfirmasi**: Luar `28px` (`rounded-[28px]`), kontainer grid dalam `20px` (`rounded-[20px]`).
  * **Avatar User / Badge Tim**: `12px` (`rounded-xl`) untuk avatar profil di menu (Gambar 3), `9999px` (`rounded-full`) untuk inisial pemain/tim di tabel & daftar pertandingan.
* **Elevasi**: Tidak menggunakan *drop shadow* berat pada kartu statis; pemisahan visual dicapai lewat perbedaan *luminance* permukaan (`#000000` → `#1A1A1C` → `#242426`) dan garis tepi `1px` samar (`border-white/[0.08]`). *Shadow* lembut (`shadow-2xl shadow-black/70`) hanya digunakan pada elemen melayang (*floating bottom nav* dan *expanded menu sheet*).

---

## 3. Sistem Komponen & Gaya Tombol

Seluruh bentuk dan perilaku tombol mengikuti 4 gambar referensi secara persis:

### 3.1 Varian Tombol (Button Styles)

| Varian | Referensi Visual | Bentuk & Tailwind Styling | Contoh Penggunaan di Goodminton |
| :--- | :--- | :--- | :--- |
| **Primary White Pill** | `Following` (Gbr 1), `Follow` (Gbr 4) | `rounded-full bg-white text-black font-semibold text-sm px-5 py-2 hover:bg-zinc-200 active:scale-[0.98] transition` | `Buat Liga`, `Gabung Liga`, `Buka`, `Salin Kode`, `Kirim Hasil`, `Salin Prompt` |
| **Secondary Dark Pill** | `Hide all ^` (Gbr 2) | `rounded-full bg-[#242426] text-white font-semibold text-sm px-5 py-2.5 border border-white/[0.08] hover:bg-[#2E2E30] active:scale-[0.98]` | `Sembunyikan semua ^`, `Generate Jadwal`, `Edit Skor`, `Batal` |
| **Circular Glass Icon Button** | `<` Back (Gbr 1), `≡` Menu (Gbr 2), `🔍` Bottom (Gbr 1–4) | `w-10 h-10 rounded-full bg-[#18181A]/90 border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95` (ukuran `w-14 h-14` untuk tombol bulat di samping bottom nav) | Kembali `<`, Buka Hamburger Menu `≡`, Pencarian / Tambah Cepat `+`, BWF Rules |
| **Grouped Control Pill** | `[🔔 \| Following]` (Gbr 1), `[• Live \| 📅]` (Gbr 2) | Wadah kapsul: `inline-flex items-center gap-1 p-1 rounded-full bg-[#18181A] border border-white/[0.12]`. Isi di dalamnya berupa pill kecil aktif/ikon | Filter `[• Live \| Filter Ronde]`, Header Liga `[Undang \| Salin Kode]` |
| **Segmented Control Pill** | `Short \| Full \| Form` (Gbr 1) | Track: `inline-flex p-1 rounded-full bg-[#1A1A1C]`. Item aktif: `rounded-full bg-[#3A3A3C] text-[#5CD669] font-semibold px-4 py-1.5 text-sm`. Item pasif: `text-white/85 px-4 py-1.5 text-sm` | Switch klasemen `Ringkas \| Lengkap`, pilih `Singles \| Doubles`, `Round Robin \| Knockout`, `1 Game \| Best of 3` |
| **Pill Dropdown** | `2026/27 v` & `Overall v` (Gbr 1) | `inline-flex items-center gap-2 rounded-full bg-[#18181A] border border-white/[0.12] px-4 py-2 text-sm font-medium text-white` | Pilih Status/Ronde, Filter Mode Tampilan |
| **Green Action Text Link** | `Edit`, `Don't show again` (Gbr 4) | `text-sm font-medium text-[#5CD669] hover:opacity-80 transition` | `+ Buat Liga`, `Kelola`, `Lihat semua`, `Aturan BWF` |
| **Destructive Pill** | Konsisten dengan sistem pill | `rounded-full bg-red-500/15 text-red-400 border border-red-500/30 font-semibold text-sm px-5 py-2.5 hover:bg-red-500/25` | `Hapus Peserta`, `Batalkan Hasil`, `Akhiri Liga` |

### 3.2 Floating Bottom Navigation Bar (Gambar 1–4)

Digunakan sebagai navigasi utama di layar mobile (dan dapat tetap menjadi *centered floating dock* di desktop):

* **Posisi**: `fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-32px)] max-w-md flex items-center gap-2.5`.
* **Main Pill Container**: `flex-1 flex items-center justify-between p-1.5 rounded-full bg-[#18181A]/88 backdrop-blur-xl border border-white/[0.12] shadow-2xl shadow-black/80`.
* **Item Tab**:
  * **Aktif**: `rounded-full bg-white/[0.12] px-4 py-2 flex flex-col items-center gap-0.5 text-[#5CD669]`.
  * **Tidak Aktif**: `px-3.5 py-2 flex flex-col items-center gap-0.5 text-white/85 hover:text-white`.
  * **Isi Tab**:
    * **Konteks Global (Host)**: `Liga` (trophy), `Jadwal` (court/calendar), `Riwayat` (clock/list).
    * **Konteks Dalam Liga (Host & Guest)**: `Jadwal` (court icon), `Klasemen` / `Bracket` (trophy/table icon), `Riwayat` (history icon), `Menu` / `Peserta` (untuk Host).
* **Detached Circular Action Button** (kanan bottom nav, seperti ikon `🔍` pada Gambar 1–4):
  * Ukuran `w-14 h-14 shrink-0 rounded-full bg-[#18181A]/88 backdrop-blur-xl border border-white/[0.12] flex items-center justify-center text-white shadow-2xl`.
  * Fungsi kontekstual:
    * Di Halaman Daftar Liga (Host): Ikon `+` (Buat Liga Baru) atau `🔍` (Cari Liga).
    * Di Halaman Detail Liga: Ikon `🔍` (Cari pemain/pertandingan) atau `Share` (Salin kode undangan).
* **Bottom Safe Padding**: Seluruh konten halaman diberi `pb-28` agar baris terakhir tidak pernah tertutup oleh *floating bottom nav*.

### 3.3 Search Input Pill (Gambar 4)

* Bentuk: `w-full h-11 rounded-full bg-[#161618] border border-white/[0.10] px-4 flex items-center gap-2.5 focus-within:border-white/30 transition`.
* Ikon `Search` (`18px`, `text-zinc-400`) + input transparan `text-sm text-white placeholder:text-zinc-500`.

### 3.4 Badge & Status Chip

* **Live Badge**: `inline-flex items-center gap-1.5 rounded-full bg-[#242426] px-3 py-1 text-xs font-semibold text-white` dengan titik indikator `w-2 h-2 rounded-full bg-[#EF4444] animate-pulse` (saat filter Live aktif: latar `bg-[#5CD669]/20 text-[#5CD669]` atau titik merah terang).
* **Count Badge** (seperti angka `5` pada Gambar 2): `min-w-[24px] h-6 px-1.5 rounded-md bg-[#2E2E30] text-xs font-semibold text-zinc-200 flex items-center justify-center tabular-nums`.
* **Status Liga**:
  * `active`: `bg-[#5CD669]/15 text-[#5CD669]` ("Aktif")
  * `upcoming`: `bg-[#3B82F6]/15 text-[#60A5FA]` ("Mendatang")
  * `completed`: `bg-zinc-800 text-zinc-400` ("Selesai")

---

## 4. Blueprint Halaman Berdasarkan 4 Referensi Utama

### 4.1 Tabel Klasemen & Detail Liga — Referensi Gambar 1

**Route**: `/league/[leagueId]` (Tab default: `Klasemen` untuk Round Robin, atau `Bracket` untuk Knockout).
**Sumber Data Firestore**: `leagues/{leagueId}`, `leagues/{leagueId}/standings/{entityId}`, `leagues/{leagueId}/matches/{matchId}` (untuk tie-breaker *head-to-head*).

#### Struktur Layout (Atas ke Bawah)

1. **Header Area (`bg-[#121214] pt-3 px-4`)**:
   * **Top Control Bar**:
     * Kiri: Circular Back Button `<` (kembali ke Daftar Liga / Landing).
     * Tengah-Kiri: Pill Info / Format Dropdown (`Round Robin` atau status `Aktif` dengan chevron jika Host ingin ubah status).
     * Kanan: **Grouped Control Pill**:
       * Ikon `Share / Link` (buka sheet Undangan dengan kode 4 karakter `invite.code` & tautan).
       * Tombol **White Pill** `Kode: A7K9` (1 ketukan menyalin kode/tautan undangan; bagi Guest menampilkan tombol `Undang` / `Bagikan`).
   * **League Hero Block (`mt-5 mb-4 flex items-center gap-3.5`)**:
     * Kiri: Ikon/Emblem Liga (`w-12 h-12 rounded-2xl bg-[#1F1F22] border border-white/10 flex items-center justify-center` — ikon kok badminton / trofi putih kontras tinggi).
     * Kanan:
       * Judul Liga (`leagues.name`): `text-2xl font-bold text-white leading-tight`.
       * Subjudul: `text-sm text-zinc-400` menampilkan `location • Singles / Fixed Doubles / Rotating Doubles` (contoh: `GOR Senayan • Rotating Doubles`).
   * **Horizontal Navigation Tabs (`flex items-center gap-6 overflow-x-auto no-scrollbar border-b border-white/[0.06]`)**:
     * Gaya minimalis persis Gambar 1: teks `15px` *semibold*, tab aktif berwarna putih `#FFFFFF` dengan garis indikator tipis di bawah (`border-b-2 border-white pb-3`), tab lain `text-zinc-400 pb-3`.
     * Daftar Tab:
       * Host: `Klasemen` (atau `Bracket`) · `Jadwal` · `Riwayat` · `Peserta` · `Pengaturan`
       * Guest: `Klasemen` (atau `Bracket`) · `Jadwal` · `Riwayat`

2. **Filter & View Controls (`bg-black px-4 pt-4 pb-3 flex items-center justify-between gap-2`)**:
   * Kiri: **Segmented Control Pill** (`bg-[#1A1A1C] p-1 rounded-full`):
     * `Ringkas` | `Lengkap` (aktif memiliki latar `#3A3A3C` dan teks `#5CD669`, persis seperti `Short | Full | Form` pada Gambar 1).
   * Kanan: **Pill Dropdown / Info** (`bg-[#18181A] border border-white/[0.12] rounded-full px-3.5 py-2 text-sm text-white`):
     * Menampilkan keterangan/opsi seperti `Individu` (otomatis untuk Singles & Rotating Doubles) / `Tim` (Fixed Doubles), atau akses cepat `Aturan BWF ↗`.

3. **Standings Table Card (`mx-4 rounded-[20px] bg-[#18181A] overflow-hidden`)**:
   * **Table Header Row** (`px-3 py-3 text-xs font-medium text-zinc-400 border-b border-white/[0.06]`):
     * **Mode `Ringkas`** (fit 100% lebar mobile tanpa scroll horizontal):
       `#` | `Pemain / Tim` | `M` (`played`) | `W` (`won`) | `GD` (`pointDiff`) | `PTS` (`leaguePoints`)
     * **Mode `Lengkap`** (`overflow-x-auto` halus pada layar sempit, semua kolom tampil utuh pada desktop):
       `#` | `Pemain / Tim` | `M` (`played`) | `W` (`won`) | `D` (`drawn`) | `L` (`lost`) | `+/-` (`pointsFor-pointsAgainst`) | `GD` (`pointDiff`) | `WR` (`winRate%`) | `PTS` (`leaguePoints`)
   * **Table Body Rows (`divide-y divide-white/[0.05]`)**:
     * Tinggi baris nyaman `h-[52px]`, padding kanan `pr-3`, posisi `relative`.
     * **Left Zone Indicator Bar** (identik dengan garis vertikal kiri pada Gambar 1):
       * Peringkat 1 (Puncak / Juara): `absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#5CD669]`.
       * Peringkat 2–3 (Podium): `absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-[#3B82F6]`.
       * Peringkat 4+: tanpa garis warna.
     * **Kolom Peringkat (`#`)**: `w-7 text-center text-sm font-medium text-white tabular-nums`.
     * **Kolom Nama**: Avatar lingkaran kecil (`w-6 h-6 rounded-full bg-[#2A2A2E] text-[11px] font-bold text-white flex items-center justify-center`) + `standings.name` (`truncate text-[14px] font-medium text-white`).
     * **Kolom Angka**: `text-sm text-zinc-200 tabular-nums text-center`; `+/-` diformat `142-118`; `GD` diformat `+24` / `-8`; `WR` diformat `75%`; kolom `PTS` paling kanan menggunakan `font-bold text-white`.
   * **Footer Legend di Bawah Kartu (`px-5 pt-3 pb-2 text-xs text-zinc-500`)**:
     * Keterangan ringkas sistem poin (`Menang 3 • Seri 1 • Kalah 0`) dan urutan *tie-breaker* (`Menang → Selisih Skor → Head-to-Head → Main`), serta info tambahan jika Rotating Doubles (*"Klasemen dihitung per individu"*).

---

### 4.2 Daftar Pertandingan (Jadwal & Riwayat) — Referensi Gambar 2

**Route**: Tab `Jadwal` & Tab `Riwayat` di `/league/[leagueId]` (serta tampilan global pertandingan aktif).
**Sumber Data Firestore**: `leagues/{leagueId}/matches/{matchId}` (real-time listener `onSnapshot` diurutkan berdasarkan `round` & `matchOrder`).

#### Struktur Layout (Atas ke Bawah)

1. **Top App Bar (`px-4 pt-3 pb-2 flex items-center justify-between bg-black`)**:
   * Kiri: Wordmark `GOODMINTON` (tipografi tegas putih seperti `FOTMOB` dengan aksen grafis kok kecil di kiri). *(Saat berada di dalam Detail Liga, header menggunakan Header Detail Liga dari Bagian 4.1 + tombol `≡` di kanan atas)*.
   * Kanan (`flex items-center gap-2`):
     * **Grouped Control Pill**:
       * Toggle Pill `• Live` (menyaring pertandingan dengan `status === "live"`; jika ada yang live, titik berubah merah `#EF4444` berkedip; jika filter aktif, pill mendapat highlight `#2E2E30` + border putih samar).
       * Ikon Filter/Kalender (membuka pemilih ronde cepat / filter peserta).
     * **Circular Hamburger Button (`≡`)**: `w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12]` — mengetuk tombol ini membuka **Expanded Hamburger Menu** (Referensi Gambar 3).

2. **Horizontal Round / Filter Strip (`flex items-center gap-6 px-4 py-3 overflow-x-auto no-scrollbar border-b border-white/[0.06]`)**:
   * Mengadaptasi strip tanggal `Fri, 25 Dec | Sat, 26 Dec | Sun, 27 Dec` pada Gambar 2 menjadi navigasi **Ronde / Status**:
     * Contoh Round Robin: `Semua` · **`Ronde 1`** · `Ronde 2` · `Ronde 3` · `Ronde 4`
     * Contoh Knockout: `Perempat Final` · **`Semifinal`** · `Perebutan Juara 3` · `Final`
   * Item aktif: `text-[15px] font-bold text-white whitespace-nowrap`.
   * Item tidak aktif: `text-[15px] font-medium text-zinc-500 whitespace-nowrap`.

3. **Collapsible Match Group Accordion Card (`mx-4 mt-4 rounded-[20px] bg-[#161618] overflow-hidden border border-white/[0.05]`)**:
   * **Group Header Bar (`bg-[#222224] px-4 py-3 flex items-center justify-between cursor-pointer`)**:
     * Kiri: Ikon bulat kecil (emblem liga atau nomor ronde dalam lingkaran) + Judul Grup (`Ronde 1` atau `Liga Minggu Pagi - Ronde 1`) dalam `text-sm font-semibold text-white`.
     * Kanan: Ikon info/status opsional + **Count Badge** (`5`, tampil saat grup dilipat seperti kartu Indonesia - Super League di Gambar 2) + ikon Chevron (`ChevronUp` saat terbuka, `ChevronDown` saat dilipat).
   * **Match Rows (`divide-y divide-white/[0.06]`)**:
     * Setiap baris (`min-h-[68px] px-3.5 py-3 hover:bg-white/[0.03] active:bg-white/[0.05] transition cursor-pointer relative`) menggunakan layout **3 kolom simetris** persis seperti Gambar 2:
       * **Kolom Kiri (`flex-1 flex items-center justify-end gap-2.5 text-right min-w-0`)**:
         * `sideA.displayName` (`text-[14px] font-medium truncate`; putih penuh jika aktif/menang, `text-zinc-400` jika kalah). Untuk Rotating Doubles, nama pasangan ditampilkan ringkas `Andi / Budi`.
         * Avatar Inisial Side A (`w-7 h-7 rounded-full bg-[#2A2A2E] text-[11px] font-bold shrink-0`).
       * **Kolom Tengah (`w-[76px] shrink-0 flex flex-col items-center justify-center`)**:
         * Status `scheduled`: Teks waktu/urutan (`Match #1` atau `VS`) dalam `text-sm font-medium text-zinc-400 tabular-nums`.
         * Status `live`: Skor langsung (`18 - 16`) dalam `text-[15px] font-bold text-[#5CD669] tabular-nums`, disertai baris mikro di bawahnya `• LIVE` atau sisa waktu timer (`09:14`).
         * Status `completed`: Skor akhir (`21 - 18` untuk single game; atau `2 - 1` untuk Best of 3 dengan skor per game `21-18, 19-21, 21-15` dalam `text-[10px] text-zinc-400`).
         * Status `cancelled`: Label `Batal` (`text-xs text-zinc-500 line-through`).
       * **Kolom Kanan (`flex-1 flex items-center justify-start gap-2.5 text-left min-w-0`)**:
         * Avatar Inisial Side B (`w-7 h-7 rounded-full bg-[#2A2A2E] text-[11px] font-bold shrink-0`).
         * `sideB.displayName` (`text-[14px] font-medium truncate`).
     * **Micro Meta Badges (Pojok Kanan Bawah Baris, seperti ikon `TV 🔔` di Gambar 2)**:
       * Menampilkan indikator sangat ringkas dalam `text-[10px] text-zinc-500 flex items-center gap-1.5`:
         * Contoh: `BO3`, `15m` (jika *time limit*), atau `Edit` (khusus Host di tab Riwayat).
   * **Interaksi Baris**:
     * Ketuk baris `scheduled` atau `live` → langsung masuk ke **Live Scoreboard**.
     * Ketuk baris `completed` → membuka **Ringkasan Hasil Sheet** (detail skor per game, waktu selesai; untuk Host dilengkapi tombol `Edit Hasil` & `Batalkan Hasil`).

4. **Mid-Page Collapse Toggle (`my-5 flex justify-center`)**:
   * Tombol **Secondary Dark Pill** `Sembunyikan semua ^` / `Tampilkan semua v` (`rounded-full bg-[#242426] px-5 py-2.5 text-sm font-semibold text-white inline-flex items-center gap-2`), persis mengikuti tombol `Hide all ^` pada Gambar 2.

5. **Collapsed Group Cards di Bawahnya**:
   * Grup ronde lainnya yang terlipat tampil sebagai kartu membulat tunggal (`rounded-[20px] bg-[#1A1A1C] px-4 py-3.5 flex items-center justify-between`) dengan nama ronde di kiri, **Count Badge** (`5`) dan chevron `v` di kanan.

6. **Adaptasi Bracket Knockout** (jika `tournamentFormat === "knockout"`):
   * Menggunakan strip ronde di atas (`Perempat Final | Semifinal | Juara 3 | Final`) yang menampilkan kartu pertandingan bergaya sama, ditambah tombol segmented `Daftar | Bagan` untuk melihat visual *bracket* horizontal bergulir pada kartu `#1A1A1C` dengan garis penghubung `border-white/15`.

---

### 4.3 Expanded Hamburger Menu ("Lainnya") — Referensi Gambar 3

**Pemicu**: Ketukan pada tombol lingkaran `≡` di pojok kanan atas.
**Perilaku**: Muncul sebagai *floating popover sheet* di atas layar dengan latar belakang meredup (`bg-black/65 backdrop-blur-sm`) sehingga konteks daftar pertandingan di belakangnya tetap terasa (identik dengan Gambar 3). Ketuk area luar (*backdrop*) atau tekan `Esc` untuk menutup.

#### Struktur Layout

1. **Outer Floating Container (`mx-4 mt-16 rounded-[28px] bg-[#0E0E10] border border-white/[0.10] p-4 shadow-2xl shadow-black/90`)**:
   * **Header Row (`flex items-center justify-between px-1 pb-4`)**:
     * Kiri: Judul `Menu` (atau `Lainnya`) dalam `text-2xl font-bold text-white`.
     * Kanan: **User / Session Avatar** (`w-11 h-11 rounded-xl overflow-hidden border border-white/15 bg-[#242426]`):
       * Host: Foto profil Google (ketuk untuk melihat info akun & opsi *Logout*).
       * Guest: Avatar inisial `G` dengan label kecil `Guest` di sampingnya.
   * **Inner Action Grid Card (`rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] px-3 py-6`)**:
     * Grid `grid-cols-3 gap-y-7 gap-x-2` — setiap item berupa tombol vertikal (`flex flex-col items-center gap-2.5 text-center group active:scale-95 transition`):
       * Ikon putih bersih (`w-7 h-7 text-white`, dengan satu ikon unggulan **AI Prompt** beraksen gradien hijau-biru lembut seperti ikon `Predictor` di Gambar 3).
       * Label singkat (`text-[12px] font-medium text-zinc-200 leading-tight`).

#### Isi Menu Berdasarkan Role

* **Untuk Host (Grid 3×2 — 6 Item)**:
  1. **AI Prompt** (ikon gradien hijau-biru) → Membuka halaman AI Prompt Generator (PRD 4.10).
  2. **Peserta** (ikon `Users`) → Membuka Manajemen Peserta (PRD 4.3).
  3. **Undangan** (ikon `KeyRound` / `Link`) → Membuka modal kode 4 karakter, tautan, & pengaturan password (PRD 4.9).
  4. **Aturan BWF** (ikon `BookOpen`) → Membuka tautan resmi aturan badminton BWF di tab baru (PRD 4.11).
  5. **Riwayat Liga** (ikon `History` / `Trophy`) → Menuju halaman Riwayat Liga Host (PRD 4.1).
  6. **Pengaturan** (ikon `Settings`) → Membuka Pengaturan Liga & opsi Akhiri Liga (PRD 4.2, 4.4).

* **Untuk Guest (Grid 3×1 — 3 Item)**:
  1. **Info Liga** (ikon `Info` / `Trophy`) → Menampilkan ringkasan aturan pertandingan liga (*target score*, *deuce*, *time limit*, lokasi).
  2. **Aturan BWF** (ikon `BookOpen`) → Tautan resmi aturan badminton BWF (PRD 4.11).
  3. **Keluar Sesi** (ikon `LogOut`) → Menghapus/mencabut sesi guest saat ini dan kembali ke Landing Page.

---

### 4.4 Daftar Liga (Dashboard Host & Riwayat Liga) — Referensi Gambar 4

**Route**: `/dashboard` (Host) & `/history` (Riwayat Liga).
**Sumber Data Firestore**: Query `leagues` dimana `hostId === currentUser.uid`, dikelompokkan menurut `status` (`active`, `upcoming`, `completed`).

#### Struktur Layout (Atas ke Bawah)

1. **Large Bold Page Title (`px-4 pt-5 pb-3`)**:
   * Judul `Liga Saya` (atau `Riwayat Liga`) dalam `text-[30px] font-bold tracking-tight text-white` (identik dengan `Leagues` di Gambar 4).

2. **Pill Search Bar (`px-4 pb-6`)**:
   * `🔍 Cari liga...` (`rounded-full bg-[#161618] border border-white/[0.10] h-11 px-4`) untuk menyaring liga berdasarkan nama atau lokasi secara instan.

3. **Section 1: `Aktif & Mendatang` (Meniru Section `Following` di Gambar 4)**:
   * **Section Header (`px-4 pb-3 flex items-center justify-between`)**:
     * Kiri: `Aktif & Mendatang` (`text-lg font-bold text-white`).
     * Kanan: **Green Action Link** `+ Buat Liga` (`text-sm font-medium text-[#5CD669]`, meniru posisi & gaya `Edit`).
   * **Stacked League Cards (`px-4 space-y-2.5`)**:
     * Setiap kartu: `rounded-[18px] bg-[#1A1A1C] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#222224] active:scale-[0.99] transition cursor-pointer`.
     * Kiri (`flex items-center gap-3.5 min-w-0`):
       * Emblem Liga (`w-9 h-9 rounded-xl bg-[#262629] flex items-center justify-center shrink-0` — ikon kok / inisial berwarna lembut sesuai format).
       * Blok teks:
         * `leagues.name` (`text-[15px] font-medium text-white truncate`).
         * Metadata ringkas (`text-xs text-zinc-400 truncate`): `Doubles (Rotating) • GOR Jaya • 8 Peserta`.
     * Kanan: Badge status ringkas (`Aktif` hijau `#5CD669` / `Mendatang` biru `#60A5FA`).

4. **Section 2: `Riwayat Selesai` (Meniru Section `Suggested` di Gambar 4)**:
   * **Section Header (`px-4 pt-7 pb-3 flex items-center justify-between`)**:
     * Kiri: `Selesai` (`text-lg font-bold text-white`).
     * Kanan: **Green Action Link** `Lihat semua` (`text-sm font-medium text-[#5CD669]`, meniru `Don't show again`).
   * **Stacked Completed League Cards (`px-4 space-y-2.5`)**:
     * Kartu identik dengan Section 1, namun di sisi kanan memiliki **Inverted White Pill Button** `Lihat` (`rounded-full bg-white text-black text-sm font-semibold px-5 py-1.5 shrink-0`, identik dengan tombol `Follow` di Gambar 4).

5. **Floating Bottom Navigation Bar**:
   * Tab `Liga` aktif berwarna hijau `#5CD669` di dalam highlight kapsul, disertai tombol bulat melayang `+` di sebelah kanan untuk membuat liga baru dari mana saja.

---

## 5. Blueprint Layar Fungsional Lainnya (Sesuai PRD)

Seluruh halaman tambahan tetap mempertahankan 100% bahasa visual OLED hitam, kartu `#1A1A1C`, tombol kapsul putih, dan aksen `#5CD669`.

### 5.1 Landing Page, Login Host, & Join League (PRD 4.1, 4.9)

* **Landing Page (`/`)**:
  * Latar `#000000` bersih, *hero* ringkas dengan wordmark `GOODMINTON`, slogan singkat (*"Kelola liga badminton sirkel, skor real-time, klasemen otomatis"*).
  * Dua kartu pilihan utama (`rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-5`):
    1. **Gabung sebagai Guest** (tanpa akun): Form langsung berisi **4 kotak input kode undangan** (`w-14 h-14 rounded-2xl bg-[#121214] border border-white/[0.12] text-center text-2xl font-bold uppercase tabular-nums focus:border-[#5CD669]`) + tombol **White Pill** `Gabung Liga`.
    2. **Masuk sebagai Host**: Penjelasan singkat 1 baris + tombol **Secondary Dark Pill** / **White Pill** dengan ikon Google `Masuk dengan Google`.
* **Join League via Tautan (`/join/[code]`)**:
  * Otomatis memeriksa kode lewat `inviteCodes/{code}` dan menampilkan kartu pratinjau liga (Nama Liga, Lokasi, Format).
  * Jika `leagues.invite.hasPassword === true`, muncul input pill `Password Liga` sebelum tombol **White Pill** `Masuk ke Liga`. Validasi dilakukan di Next.js API Route yang mengembalikan *HTTP-only cookie* sesi guest (`guestSessions/{tokenHash}`).

### 5.2 Live Scoreboard — Halaman Utama Saat Bertanding (PRD 4.6, 4.11)

Dirancang agar menjadi layar paling jelas, paling cepat dioperasikan dengan satu tangan di pinggir lapangan, dan aman dari salah pencet saat banyak perangkat guest mengakses bersamaan.

* **Top Bar (`px-4 pt-3 pb-2 flex items-center justify-between`)**:
  * Kiri: Circular Back Button `<` (kembali ke Daftar Pertandingan).
  * Tengah: Status Pill (`Game 1 dari 3 • Target 21` + indikator `• LIVE` hijau/merah).
  * Kanan: Circular Icon Button `📖` (**Aturan BWF**, sesuai PRD 4.11 wajib tersedia di halaman liga & scoreboard).
* **Timer Bar (Khusus Mode `roundRobinMode === "time_limit"`)**:
  * Kartu kapsul di atas area skor (`mx-4 my-2 rounded-full bg-[#1A1A1C] border border-white/[0.10] px-4 py-2 flex items-center justify-between`):
    * Kiri: Ikon timer + angka mundur besar `14:32` (`text-xl font-bold tabular-nums text-white`; berubah amber `#F59E0B` saat *paused* dan merah `#EF4444` saat `< 01:00`).
    * Kanan: Tombol pill `Mulai` / `Jeda` (`rounded-full bg-white text-black px-4 py-1.5 text-xs font-bold` saat *idle/paused*, `bg-[#242426] text-white` saat *running*).
    * *Catatan Sinkronisasi*: Client menghitung mundur lokal dari `timer.startedAt` & `timer.elapsedSeconds` tanpa menulis ke Firestore tiap detik.
* **Deuce / Match Point Banner (Kondisional)**:
  * Pill tipis terpusat (`bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 rounded-full px-3.5 py-1 text-xs font-semibold`) ketika skor memasuki kondisi *Deuce* (`maxDeuceScore`, misal maks 30) atau *Game Point*.
* **Score Cards Grid (`px-4 mt-3 grid grid-cols-2 gap-3`)**:
  * Dua kartu sejajar (`rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-4 flex flex-col items-center justify-between min-h-[300px]`):
    * **Header Kartu**: Nama pemain/tim (`sideA.displayName` / `sideB.displayName`, `text-base font-bold text-white text-center line-clamp-2`) + riwayat skor game sebelumnya jika Best of 3 (`G1: 21`, `G2: 18` dalam `text-xs text-zinc-400 tabular-nums`).
    * **Angka Skor Utama**: `text-[72px] sm:text-[84px] font-bold text-white tabular-nums leading-none my-4`.
    * **Kontrol Skor Ergonomis**:
      * Tombol **`+1` Besar** (`w-full h-16 rounded-2xl bg-[#5CD669] text-black text-2xl font-extrabold active:scale-95 transition flex items-center justify-center` — mengirim operasi atomik `FieldValue.increment(1)`).
      * Tombol **`-1` Koreksi** di bawahnya (`mt-2.5 w-full h-10 rounded-full bg-[#242426] border border-white/[0.08] text-zinc-300 text-sm font-semibold active:scale-95` — terpisah visual agar tidak tidak sengaja tertekan, mengirim `FieldValue.increment(-1)` dengan batas bawah `0`).
* **Bottom Action Bar (`fixed bottom-4 inset-x-4 max-w-md mx-auto`)**:
  * Untuk Best of 3 (jika game selesai namun match belum berakhir): White Pill `Lanjut Game Berikutnya`.
  * Untuk menyelesaikan pertandingan: White Pill penuh (`w-full h-12 rounded-full bg-white text-black font-bold text-[15px]`) `Selesai & Kirim Hasil`.
* **Modal Konfirmasi Kirim Hasil**:
  * Sheet gelap (`rounded-[28px] bg-[#121214] border border-white/[0.12] p-5`) menampilkan ringkasan nama kedua pihak, skor akhir tiap game, pemenang (atau `Seri / Draw` pada mode *time limit*), peringatan bahwa hasil tidak dapat diubah lagi oleh Guest, serta dua tombol: `Kembali` (Dark Pill) dan `Konfirmasi & Kirim` (White Pill, memanggil Next.js API Route dengan Firestore Transaction).

### 5.3 Buat Liga & Pengaturan Liga (PRD 4.2, 4.4)

* Disusun dalam kartu-kartu formulir bertumpuk (`rounded-[20px] bg-[#1A1A1C] p-4 space-y-4`) di atas latar `#000000`:
  1. **Informasi Dasar**: Input pill/rounded untuk Nama Liga, Lokasi, Tanggal Mulai & Berakhir.
  2. **Format Kompetisi**: Memanfaatkan **Segmented Control Pill** (Gambar 1) untuk memilih:
     * `Singles` | `Doubles`
     * Jika Doubles → `Fixed Pairs` | `Rotating Pairs`
     * `Round Robin` | `Knockout`
  3. **Aturan Pertandingan (`matchSettings`)**:
     * Segmented Control: `1 Game` | `Best of 3`
     * Input angka `Target Skor` (default `21`) dengan tombol preset pill cepat (`15` · `21` · `30`).
     * Toggle Switch hijau `#5CD669`: `Aktifkan Deuce` → memunculkan input `Batas Maksimal Deuce` (default `30`).
     * Jika Round Robin → Segmented Control: `Normal` | `Time Limit` (jika Time Limit, tampil input durasi menit, misal `15 menit`). *Disembunyikan otomatis untuk Knockout*.
  4. **Akses Undangan (`invite`)**:
     * Tampilan kode 4 karakter alfanumerik (otomatis dibuat) + tombol salin tautan.
     * Toggle Switch hijau `#5CD669`: `Gunakan Password Undangan` → input password (di-hash di backend ke `private/security`).
  5. **Zona Berbahaya (Khusus Halaman Pengaturan Liga)**:
     * Kartu gelap dengan tombol **Destructive Pill** `Akhiri Liga Sekarang` (memicu modal konfirmasi untuk mengubah `status` menjadi `"completed"`).

### 5.4 Manajemen Peserta (PRD 4.3)

* **Form Tambah Cepat di Atas**:
  * Singles / Rotating Doubles: Input pill `Nama pemain...` + tombol **White Pill** `Tambah`.
  * Fixed Doubles: Kartu `#1A1A1C` berisi input `Nama Tim`, `Pemain 1`, `Pemain 2` + tombol **White Pill** `Tambah Tim`.
* **Daftar Peserta**:
  * Kartu bertumpuk (`rounded-[18px] bg-[#1A1A1C] px-4 py-3 flex items-center justify-between`, gaya Gambar 4): Avatar inisial + Nama Pemain/Tim (plus subteks `Anggota 1 & Anggota 2` untuk Fixed Doubles) di kiri; ikon hapus (`Trash2`, `text-zinc-500 hover:text-red-400`) di kanan.
  * Peserta dengan `status === "removed"` tidak tampil di daftar aktif (atau tampil di bagian terlipat `Dihapus` dengan gaya redup).
* **CTA Generate Jadwal**:
  * Sticky/bottom **White Pill** `Buat Jadwal Pertandingan` (aktif jika jumlah peserta minimal terpenuhi, misal ≥ 2 untuk Singles/Fixed, ≥ 4 untuk Rotating Doubles).
* **Modal Konfirmasi Hapus Peserta**:
  * Menjelaskan secara eksplisit: *"Pertandingan yang sudah selesai tetap dihitung di klasemen. Pertandingan tersisa yang melibatkan peserta ini akan dibatalkan."*

### 5.5 AI Prompt Generator (PRD 4.10)

* Diakses dari **Expanded Hamburger Menu → `AI Prompt`** (khusus Host).
* **Pemilih Template (3 Kartu / Segmented Pill)**:
  1. `Poster Liga`
  2. `Visual Jadwal`
  3. `Visual Klasemen`
* **Alur UI**:
  1. Host mengetuk salah satu template + tombol **White Pill** `Buat Prompt` (template mentah tidak ditampilkan sebelum generate, sesuai PRD).
  2. Sistem mengisi data liga terbaru (nama, lokasi, format, daftar peserta, jadwal, atau tabel klasemen) ke dalam **Text Editor** gelap (`rounded-[20px] bg-[#1A1A1C] border border-white/[0.10] p-4 min-h-[260px] text-sm text-zinc-100 leading-relaxed focus:border-[#5CD669]`).
  3. Host dapat menyunting teks langsung di editor.
  4. Bar aksi bawah: Tombol `Reset` (Secondary Dark Pill) + `Salin Prompt` (White Pill; berubah menjadi badge `#5CD669` *"Prompt Tersalin"* selama 2 detik).

---

## 6. Responsivitas & Adaptasi Desktop

Meskipun referensi berasal dari antarmuka mobile, Goodminton adalah aplikasi web responsif (`prd.md` poin 6.4):

| Breakpoint | Lebar Kontainer | Adaptasi Navigasi & Layout |
| :--- | :--- | :--- |
| **Mobile (`< 768px`)** | `100%` (`px-4`) | Persis 1:1 dengan 4 gambar referensi: Floating Bottom Pill Nav + Detached Circle Button; tabel klasemen mode `Ringkas` tanpa scroll horizontal; scoreboard 2 kolom berdampingan. |
| **Tablet (`768px–1023px`)** | `max-w-2xl mx-auto` | Kartu dan navigasi tetap terpusat dengan ruang napas hitam di kiri-kanan; tabel klasemen langsung menampilkan semua kolom `Lengkap`. |
| **Desktop (`≥ 1024px`)** | `max-w-4xl mx-auto` | Top Header membentang rapi di dalam kontainer; Floating Bottom Pill Nav tetap mengambang di tengah bawah (`max-w-md`) atau ditemani shortcut keyboard; Expanded Menu (Gambar 3) muncul sebagai *anchored popover* tepat di bawah tombol `≡` kanan atas (`max-w-sm`); Scoreboard tampil ekstra lega dengan angka `text-8xl` agar dapat ditampilkan di monitor/TV GOR. |

---

## 7. Matriks Visibilitas UI (Host vs Guest)

| Fitur / Elemen UI | Host | Guest |
| :--- | :---: | :---: |
| Dashboard Daftar Liga & Riwayat Liga (Gbr 4) | Tampil | Tidak (langsung ke Detail Liga) |
| Tabel Klasemen & Mode Ringkas/Lengkap (Gbr 1) | Tampil | Tampil |
| Daftar Pertandingan & Filter Live/Ronde (Gbr 2) | Tampil | Tampil |
| Live Scoreboard (`+1`, `-1`, Timer, Kirim Hasil) | Tampil | Tampil (jika match belum selesai) |
| Edit / Batalkan Hasil di Riwayat Pertandingan | Tampil | Disembunyikan |
| Tab `Peserta` & `Pengaturan` di Detail Liga | Tampil | Disembunyikan |
| Hamburger Menu (Gbr 3) — `AI Prompt`, `Peserta`, `Undangan`, `Pengaturan` | Tampil | Disembunyikan |
| Hamburger Menu (Gbr 3) — `Info Liga`, `Aturan BWF`, `Keluar Sesi` | `Aturan BWF` tampil | Tampil |
| Tautan Aturan BWF di Halaman Liga & Scoreboard | Tampil | Tampil |

---

## 8. State UI, Interaksi Mikro, & Konfirmasi

1. **Loading Skeleton**: Menggunakan *shimmer* lembut di atas permukaan `#1A1A1C` (`bg-white/[0.06] animate-pulse`) yang meniru persis bentuk kartu liga, baris pertandingan 3-kolom, dan baris klasemen.
2. **Empty States**: Kartu `#1A1A1C` terpusat dengan ikon monokrom `text-zinc-500`, judul singkat 1 kalimat, dan 1 tombol **White Pill** aksi (contoh: *"Belum ada jadwal pertandingan"* → tombol `Buat Jadwal`).
3. **Toast Feedback**: Pill melayang di atas bottom nav (`rounded-full bg-[#242426] border border-white/[0.12] px-4 py-2.5 text-sm text-white shadow-xl`) dengan titik indikator hijau `#5CD669` (sukses) atau merah `#EF4444` (galat).
4. **Konfirmasi Tindakan Penting (Wajib sesuai PRD 6)**:
   * Seluruh tindakan kritis — **Kirim Hasil Pertandingan**, **Edit/Batalkan Hasil**, **Hapus Peserta**, dan **Akhiri Liga** — wajib menggunakan *Dark Floating Confirmation Sheet* (`rounded-[28px] bg-[#121214] border border-white/[0.12] p-5`) dengan tombol `Batal` (Secondary Dark Pill) dan tombol konfirmasi utama (White Pill untuk kirim hasil, Destructive Red Pill untuk hapus/batal/akhiri).
5. **Real-Time Visual Feedback**: Saat skor berubah dari perangkat lain melalui Firestore Listener, angka skor yang diperbarui berkedip lembut (`text-[#5CD669]` transisi kembali ke `text-white` dalam `400ms`) agar pengguna sadar ada pembaruan langsung tanpa mengganggu fokus.
