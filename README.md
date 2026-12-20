# Satu Persen (`1%`)

> **"1% lebih baik setiap hari."**
>
> Aplikasi personal hidup sehat **offline-first** dan **tanpa server (Rp 0 biaya hosting/database)** yang berjalan di **Android (`.apk`)** dan **Laptop (PWA)** dari satu codebase yang sama — ditenagai **Gemini AI (BYOK)** sebagai *personal health coach* dan **Auto-Sync Google Drive pribadi (`appDataFolder`)**.

---

## Kenapa Satu Persen Berbeda?

- **100% Tanpa Server & Privat:** Semua data kesehatanmu (profil, makanan, olahraga, tidur, berat badan, riwayat chat) disimpan lokal di perangkatmu (`IndexedDB` + `localStorage`).
- **BYOK (*Bring Your Own Key*):** Tidak ada API Key yang ditanam di dalam kode atau APK. Setiap pengguna memasukkan **Gemini API Key gratis** miliknya sendiri — aman di-fork dan dibagikan ke teman tanpa pernah mencampur kuota atau data.
- **Auto-Sync Google Drive Pribadi (`appDataFolder`):** Login dengan akun Google yang sama di HP Android dan Laptop → backup otomatis tersinkron ke folder tersembunyi khusus aplikasi di Google Drive milikmu sendiri (tidak mengotori file Drive harianmu).
- **Siap Dipakai Tanpa Install Android Studio:** Dilengkapi workflow GitHub Actions siap pakai untuk build file **`app-debug.apk`** secara gratis.

---

## Fitur Utama (7 Layar)

| Layar | Fungsi Utama |
|---|---|
| **01 · Onboarding & Basal** | Kalkulator otomatis **BMR, TDEE, target kalori, protein, air putih, dan IMT** memakai rumus medis *Mifflin-St Jeor*. |
| **02 · Setup Gemini AI (BYOK)** | Input API Key lokal, **Tes Koneksi** langsung, **auto-deteksi model aktif** akunmu (default `gemini-3.5-flash-lite`), & panduan buat key 2 menit. |
| **03 · Home Dashboard** | Ring kalori sisa harian, progress makro (protein/karbo/lemak), tombol cepat `+250ml` air putih, jadwal latihan hari ini, target tidur malam, & daftar catatan hari ini. |
| **04 · Coach AI (Chat & Foto)** | Chat santai / kirim foto makanan (warteg, ojol, masak sendiri) → Gemini otomatis menghitung estimasi kalori/makro dan menyimpan kartu **Auto-Log** (makan, olahraga, tidur, air, berat, ubah jadwal) lengkap dengan tombol **Undo**. |
| **05 · Program Latihan** | Program bertahap **3 fase** (Fondasi → Kapasitas → Rutinitas Pagi 5K + Push-up, Pull-up, Squat), checklist interaktif, tombol *"Lembur/Capek? Minta AI Sesuaikan"*, plus log cepat **Badminton, Sepeda, Renang, dan Jalan**. |
| **06 · Progres & Tidur** | Switcher `7 Hari / 30 Hari / 3 Bulan`, grafik SVG tren berat badan & konsistensi jam tidur, modal catat BB/tidur, serta **Review Mingguan Gemini AI**. |
| **07 · Pengaturan & Sync** | Ubah profil/API Key, pilih gaya Coach (`Santai` / `Suportif & Tegas` / `Tegas`), pengingat lokal offline (`@capacitor/local-notifications` di Android & notifikasi web di laptop), **Auto-Sync Google Drive**, serta **Export / Import `.json`**. |

---

## Tech Stack

- **UI & Build:** React 18, TypeScript, Vite 6, Lucide Icons, PWA (`manifest.webmanifest` + Service Worker)
- **Mobile Native:** Capacitor 6 Android (`@capacitor/android`, `@capacitor/camera`, `@capacitor/local-notifications`)
- **Penyimpanan Lokal:** IndexedDB + mirror `localStorage`
- **Otak AI:** Gemini REST API langsung dari perangkat (default `gemini-3.5-flash-lite` + live model discovery)
- **Cloud Backup Opsional:** Google Identity Services + Google Drive API v3 (`appDataFolder`)
- **CI APK Build:** GitHub Actions (Ubuntu + Java 17 + Android SDK)

---

## Cara Mencoba di Laptop (Quick Start — 2 Menit)

### Prasyarat
- **Node.js** versi 18+ (disarankan LTS)
- **Git**

### Langkah Menjalankan
```bash
git clone https://github.com/emredoooo/satupersen.git
cd satupersen
npm install
npm run dev
```

> **Catatan khusus Windows PowerShell:** jika muncul error `npm.ps1 cannot be loaded because running scripts is disabled`, ganti perintah menjadi `npm.cmd install` dan `npm.cmd run dev`.

Buka alamat yang muncul di browser (**`http://localhost:5173`**).

### Install sebagai Aplikasi Desktop (PWA)
Di Chrome / Edge, klik ikon **Install App** (ikon layar dengan tanda `+` di sisi kanan address bar) → klik **Install**. Aplikasi **Satu Persen** akan muncul di Start Menu seperti aplikasi native.

---

## Panduan Setup Gemini API Key Gratis (±2 Menit)

1. Buka [aistudio.google.com/apikey](https://aistudio.google.com/apikey) dan login dengan akun Google.
2. Klik **Create API key** lalu salin kodenya (berawalan `AIza...`).
3. Di aplikasi **Satu Persen**, masuk ke **Setup AI** (atau **Pengaturan → Ganti API Key**).
4. Tempel API Key → klik **Tes Koneksi**.

> **Info Model:** Google memensiunkan `gemini-2.5-flash` untuk akun baru. Aplikasi ini sudah memakai default **`gemini-3.5-flash-lite`** dan otomatis menarik daftar model aktif yang tersedia untuk API Key-mu saat klik **Tes Koneksi** (serta auto-beralih jika model lama ditolak).

---

## Panduan Setup Auto-Sync Google Drive (Opsional)

Gunakan langkah ini agar data di HP Android dan Laptop selalu sama otomatis selama login dengan akun Google yang sama. *(100% gratis — **abaikan banner "Start your Free Trial with $300"** di Google Cloud, tidak perlu kartu kredit.)*

1. Buka [console.cloud.google.com](https://console.cloud.google.com/) dan buat 1 project baru (misal: `Satu Persen`).
2. Masuk ke **APIs & Services → Library**, cari **Google Drive API**, lalu klik **Enable**.
3. Buka menu **Google Auth Platform → Overview**:
   - **App Information:** isi *App name* (`Satu Persen`) dan *User support email* → **Next**.
   - **Audience:** pilih **External** → **Next**.
   - **Contact Information:** isi emailmu → **Next**.
   - **Finish:** centang persetujuan → **Continue** → **Create**.
4. Buka menu **Audience** di sidebar kiri:
   - Scroll ke **Test users** → klik **`+ Add users`**.
   - Masukkan email Google-mu (dan email teman jika ikut memakai, maks. 100 email tanpa perlu verifikasi publik) → **Save**.
5. Buka menu **Data Access** di sidebar kiri → klik **Add or remove scopes**:
   - Tambahkan 2 scope ini:
     - `.../auth/userinfo.email`
     - `https://www.googleapis.com/auth/drive.appdata` *(jika tidak muncul di pencarian, tempel di kotak **Manually add scopes** lalu klik **Add to table**)*.
   - Klik **Update** → **Save**.
6. Buka menu **Clients** di sidebar kiri → klik **`+ Create client`**:
   - **Application type:** `Web application`
   - **Name:** `Satu Persen`
   - **Authorized JavaScript origins:** klik **`+ Add URI`**, tambahkan:
     - `http://localhost:5173`
     - *(opsional)* `http://localhost:4173` *(dan URL hosting statis jika kamu deploy versi web-nya)*
   - **Authorized redirect URIs:** biarkan kosong.
   - Klik **Create**.
7. **Salin `Client ID`-nya saja** (berakhiran `.apps.googleusercontent.com`). **`Client Secret` tidak perlu dipakai** karena aplikasi berjalan lokal tanpa server.
8. **Untuk APK Android (Login Native di dalam HP tanpa buka Chrome):**
   - Di menu **Clients** yang sama, klik **`+ Create client`** lagi.
   - **Application type:** `Android`
   - **Name:** `Satu Persen Android`
   - **Package name:** `id.satupersen.app`
   - **SHA-1 certificate fingerprint:** `11:CE:A1:C3:01:EC:41:EB:36:23:42:DF:A1:9A:97:4A:41:C2:CB:C1` *(sesuai `android/app/debug.keystore` di repo ini)*
   - Klik **Create**. *(Di HP tidak perlu menempel Client ID lagi — cukup klik **Login Google** dan pilih akun langsung dari HP!)*
9. Di aplikasi **Satu Persen** (versi Laptop/Web) → **Pengaturan → Auto-Sync Google Drive**:
   - Tempel **Web Client ID** ke kolom **`Google OAuth Client ID (Web)`**.
   - Klik **Login Google** → pilih akunmu → izinkan akses. *(Jika muncul peringatan *"Google hasn't verified this app"*, klik **Advanced → Go to Satu Persen (unsafe)** — ini wajar selama status aplikasi masih mode Testing pribadi.)*

> **Alternatif tanpa setup Google Cloud:** Kamu tetap bisa memindahkan data antar perangkat kapan saja lewat tombol **Export `.json`** dan **Import `.json`** di halaman Pengaturan.

---

## Cara Build File Android (`.apk`)

### Jalur A — Gratis via GitHub Actions (Rekomendasi, tanpa Android Studio)
1. **Fork** atau push repository ini ke GitHub pribadimu.
2. Buka tab **Actions** → pilih workflow **Build Satu Persen Android APK**.
3. Workflow berjalan otomatis saat ada `push` ke branch `main`/`master` (atau klik **Run workflow** secara manual).
4. Setelah selesai (~3 menit), download artifact **`SatuPersen-debug-apk`**.
5. Ekstrak file zip tersebut lalu install **`app-debug.apk`** di HP Android-mu.

### Jalur B — Build Lokal dengan Android Studio
```bash
npm run build
npx cap sync android
npx cap open android
```
Di Android Studio, pilih **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

---

## Struktur Folder

```text
satupersen/
├── .github/workflows/
│   └── build-apk.yml          # Workflow build APK otomatis di GitHub Actions
├── android/                   # Proyek native Capacitor Android (Gradle + manifest)
├── public/                    # Manifest PWA, icon SVG, service worker
├── src/
│   ├── components/            # BottomNav, Toast
│   ├── context/               # AppContext (state, autosave, Gemini actions, Drive sync)
│   ├── lib/                   # basal, program, storage, gemini, gdrive, notifications
│   ├── screens/               # 7 layar utama (Onboarding → Settings)
│   ├── types/                 # Definisi tipe TypeScript
│   ├── App.tsx
│   ├── index.css              # Design system dark mode
│   └── main.tsx
├── capacitor.config.ts
├── PANDUAN.md                 # Catatan panduan ringkas bahasa Indonesia
└── vite.config.ts
```

---

## Catatan Privasi & Lisensi

- Proyek ini dibuat untuk kebutuhan personal hidup sehat dan bebas dipakai / di-fork untuk belajar maupun pemakaian pribadi.
- Jangan pernah commit file backup pribadimu (`*.json`) atau API Key ke repository publik.

---

## Tentang & Dukungan

- **SatuPersen by mas eM**
- Dukungan: [https://sociabuzz.com/emredoooo/donate](https://sociabuzz.com/emredoooo/donate)
