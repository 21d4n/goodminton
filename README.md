# Goodminton

Aplikasi web pengelolaan liga badminton untuk sirkel dan komunitas kecil — dengan jadwal otomatis (Round Robin, Rotating Doubles, Knockout), scoreboard real-time multi-perangkat, klasemen otomatis + tie-breaker, akses Guest tanpa akun, dan AI Prompt Generator.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS v4 (Dark OLED Sports Utility)
- **Auth:** Firebase Authentication (Google untuk Host, Custom Token + HTTP-only cookie untuk Guest)
- **Database & Realtime:** Cloud Firestore + Firestore Realtime Listener
- **Testing:** Vitest
- **Deployment:** Vercel

## Menjalankan Secara Lokal

### 1. Install Dependencies

```bash
npm install
```

### 2. Konfigurasi Environment Variables

Duplikat `.env.example` menjadi `.env.local` dan lengkapi kredensial Firebase:

```bash
cp .env.example .env.local
```

- **Firebase Client SDK (`NEXT_PUBLIC_FIREBASE_*`)**: ambil dari *Firebase Console → Project Settings → General → Your apps (Web)*.
- **Firebase Admin SDK (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`)**: ambil dari *Firebase Console → Project Settings → Service accounts → Generate new private key*. Simpan `FIREBASE_PRIVATE_KEY` dalam satu baris dengan `\n`.

### 3. Setup Firebase Project

1. Aktifkan **Authentication → Sign-in method → Google**.
2. Aktifkan **Cloud Firestore** (Production mode).
3. Deploy Security Rules & Composite Indexes:

```bash
npx firebase-tools login
npx firebase-tools use <FIREBASE_PROJECT_ID>
npx firebase-tools deploy --only firestore
```

### 4. Jalankan Development Server

```bash
npm run dev
```

Buka `http://localhost:3000`.

## Script Tersedia

| Script | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server development lokal |
| `npm run build` | Build produksi Next.js |
| `npm run typecheck` | Pengecekan tipe TypeScript (`tsc --noEmit`) |
| `npm run lint` | Pengecekan ESLint |
| `npm run test` | Menjalankan unit test kompetisi & prompt (Vitest) |

## Checklist Deploy ke Vercel

1. Import repository ke Vercel dan tambahkan seluruh variabel dari `.env.example` di *Project Settings → Environment Variables* (untuk Production & Preview).
2. Di *Firebase Console → Authentication → Settings → Authorized domains*, tambahkan domain production Vercel (mis. `goodminton.vercel.app`).
3. Pastikan `firestore.rules` dan `firestore.indexes.json` sudah di-deploy ke Firebase project yang sama.
4. Jalankan QA singkat setelah deploy: login Host, buat liga, join Guest dari perangkat/incognito lain, uji scoreboard real-time & submit hasil.
