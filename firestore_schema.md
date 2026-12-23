# Skema Database Cloud Firestore – Website Pengelolaan Kompetisi Badminton

Karena aplikasi ini menggunakan **Next.js + Cloud Firestore** tanpa Cloud Functions, desain skema terbaik adalah memanfaatkan **subcollection di bawah `leagues`** untuk isolasi data, serta memisahkan data sensitif (seperti hash password dan session token) agar aman saat diakses lewat Firestore Realtime Listener.

---

## 1. Peta Struktur Koleksi

* `leagues/{leagueId}` — Data utama liga, pengaturan pertandingan, dan metadata undangan.
  * `private/security` — Menyimpan `passwordHash` (terpisah agar tidak ikut terbaca oleh *client* saat membaca dokumen liga).
  * `participants/{participantId}` — Daftar pemain (Singles / Rotating Doubles) atau tim (Fixed Doubles).
  * `matches/{matchId}` — Jadwal, *live scoreboard*, timer, dan riwayat hasil pertandingan.
  * `standings/{entityId}` — Klasemen otomatis (per tim untuk Fixed Doubles, per individu untuk Singles & Rotating Doubles).
* `inviteCodes/{code}` — *Lookup table* untuk kode undangan 4 karakter agar pencarian cepat ($O(1)$) dan dijamin unik.
* `guestSessions/{tokenHash}` — Manajemen *temporary session token* guest untuk validasi di Next.js API Routes.

---

## 2. Detail Collections & Fields

### A. `leagues/{leagueId}`
Menyimpan konfigurasi inti liga.

```typescript
{
  hostId: string,              // UID dari Firebase Auth (Google)
  name: string,                // Nama liga
  location: string,
  competitionType: "singles" | "doubles",
  doublesFormat: "fixed" | "rotating" | null, // null jika singles
  tournamentFormat: "round_robin" | "knockout",
  status: "upcoming" | "active" | "completed",
  startDate: Timestamp,
  endDate: Timestamp,
  
  // Pengaturan Pertandingan
  matchSettings: {
    gameFormat: "single_game" | "best_of_3",
    targetScore: number,       // Misal: 21
    deuceEnabled: boolean,
    maxDeuceScore: number,     // Misal: 30 (jika deuceEnabled = true)
    roundRobinMode: "normal" | "time_limit", // Knockout selalu "normal"
    timeLimitSeconds: number | null // Misal: 900 (15 menit)
  },

  // Pengaturan Undangan (Publik/Aman dibaca)
  invite: {
    code: string,              // 4 karakter alfanumerik, misal: "A7K9"
    hasPassword: boolean,      // Flag untuk UI apakah perlu input password
    isActive: boolean
  },

  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### B. `leagues/{leagueId}/private/security`
Dokumen tunggal (ID: `security`) yang **hanya bisa dibaca/tulis oleh Backend (Next.js API Route via Firebase Admin SDK)**.

```typescript
{
  passwordHash: string | null, // Hash (bcrypt/argon2) dari password undangan
  updatedAt: Timestamp
}
```

### C. `leagues/{leagueId}/participants/{participantId}`
Menangani peserta individu maupun tim *Fixed Doubles*.

```typescript
{
  type: "player" | "team",
  name: string,                // Nama pemain atau Nama Tim
  members: string[],           // Kosong/1 nama jika player; 2 nama jika Fixed Doubles
  status: "active" | "removed", // Soft-delete agar riwayat match lama tetap utuh
  createdAt: Timestamp
}
```

### D. `leagues/{leagueId}/matches/{matchId}`
Digunakan bersamaan untuk **Jadwal**, **Live Scoreboard**, dan **Riwayat Pertandingan**.

```typescript
{
  round: number,               // Nomor ronde (Round Robin / Knockout)
  matchOrder: number,          // Urutan tampilan yang sudah diacak/divariasi
  status: "scheduled" | "live" | "completed" | "cancelled",
  
  // Peserta di lapangan (Array ID untuk mendukung Singles, Fixed, & Rotating Doubles)
  sideA: {
    participantIds: string[],  // 1 ID (Singles/Fixed) atau 2 ID (Rotating Doubles)
    displayName: string        // Denormalisasi nama agar scoreboard cepat render
  },
  sideB: {
    participantIds: string[],
    displayName: string
  },

  // Khusus Knockout (null jika Round Robin)
  knockoutMeta: {
    bracketPosition: number,
    nextMatchId: string | null,
    nextMatchSlot: "sideA" | "sideB" | null,
    isThirdPlaceMatch: boolean
  } | null,

  // Live Scoreboard (Diubah secara atomik dengan FieldValue.increment)
  currentGame: number,         // 1, 2, atau 3
  liveScore: {
    sideA: number,
    sideB: number
  },

  // Riwayat skor per game (untuk Best of 3 atau final score)
  games: [
    { gameNumber: 1, sideA: 21, sideB: 18 },
    { gameNumber: 2, sideA: 19, sideB: 21 }
  ],

  // Timer berbasis Timestamp (Dihapus / set null setelah status = "completed")
  timer: {
    state: "idle" | "running" | "paused",
    startedAt: Timestamp | null, // Waktu server saat tombol Play ditekan
    elapsedSeconds: number       // Akumulasi detik sebelum Pause terakhir
  } | null,

  // Hasil Akhir
  winner: "sideA" | "sideB" | "draw" | null,
  completedAt: Timestamp | null,
  completedBy: string | null,  // hostId atau "guest:{sessionId}"
  updatedAt: Timestamp
}
```

### E. `leagues/{leagueId}/standings/{entityId}`
`entityId` merujuk ke `participantId` (individu untuk Singles/Rotating Doubles, tim untuk Fixed Doubles). Diperbarui secara atomik oleh Next.js API Route setiap kali hasil pertandingan dikirim, diedit, atau dibatalkan.

```typescript
{
  participantId: string,
  name: string,
  played: number,
  won: number,
  lost: number,
  drawn: number,
  leaguePoints: number,        // (won * 3) + (drawn * 1)
  pointsFor: number,           // Total skor diperoleh
  pointsAgainst: number,       // Total skor kebobolan
  pointDiff: number,           // pointsFor - pointsAgainst
  winRate: number,             // (won / played) * 100
  updatedAt: Timestamp
}
```

### F. `inviteCodes/{code}`
ID dokumen adalah kode 4 karakter (misal: `inviteCodes/X9B2`).

```typescript
{
  leagueId: string,
  createdAt: Timestamp
}
```

### G. `guestSessions/{tokenHash}`
ID dokumen adalah hasil hash (SHA-256) dari *session token* yang disimpan di *HTTP-only cookie* guest.

```typescript
{
  leagueId: string,
  isRevoked: boolean,
  expiresAt: Timestamp,        // Misal: 24 jam setelah join
  createdAt: Timestamp
}
```

---

## 3. Catatan Implementasi Teknis

* **Operasi Atomik Scoreboard:** Untuk tombol `+` dan `-` pada scoreboard, gunakan `FieldValue.increment(1)` dan `FieldValue.increment(-1)` pada `liveScore.sideA` / `liveScore.sideB`. Ini memastikan beberapa perangkat guest bisa menekan tombol bersamaan tanpa saling menimpa (*race condition*).
* **Sinkronisasi Timer:** Client tidak menulis ke Firestore setiap detik. Saat `timer.state === "running"`, setiap perangkat menghitung sisa waktu secara lokal dengan rumus:
  $$\text{Total Berjalan} = \text{elapsedSeconds} + (\text{Waktu Sekarang} - \text{startedAt})$$
  Saat pertandingan selesai, set `timer: null` untuk membersihkan data operasional.
* **Mencegah Duplikasi Submit & Update Klasemen:** Proses *submit* hasil akhir pertandingan harus melewati **Next.js API Route** menggunakan **Firestore Transaction** (`runTransaction`). Di dalam transaksi tersebut, backend mengecek apakah `match.status !== "completed"`; jika belum, ubah status menjadi `"completed"`, simpan hasil akhir, dan hitung ulang dokumen di `standings` secara bersamaan.
* **Tie-Breaker Head-to-Head:** Karena *head-to-head* bergantung pada perbandingan antar 2 peserta yang poinnya sama, cukup lakukan *sorting* primer di query Firestore berdasarkan `won` dan `pointDiff`, lalu terapkan *tie-breaker* `head-to-head` di sisi *client* atau *server* menggunakan daftar `matches` yang sudah `completed`.