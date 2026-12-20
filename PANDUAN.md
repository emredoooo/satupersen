# Panduan Lengkap — Satu Persen

Aplikasi personal hidup sehat **offline-first** yang bisa dipakai di **Android (`.apk`)** dan **Laptop Windows (PWA)** dengan otak **Gemini AI (BYOK)** serta **Auto-Sync Google Drive pribadi**.

---

## 1. Cara Menjalankan & Install di Laptop Windows (Sekarang Juga!)

Buka PowerShell di folder `satu-persen`:

```powershell
cd C:\Users\emred\Documents\helper\satu-persen
npm.cmd install   # gunakan npm.cmd jika npm.ps1 diblokir PowerShell
npm.cmd run dev
```

Lalu buka alamat yang muncul di Chrome / Edge (biasanya `http://localhost:5173`).

- **Install seperti aplikasi Windows (PWA):**
  1. Klik ikon **Install / Layar dengan tanda `+`** di sisi kanan address bar Chrome/Edge.
  2. Klik **Install**.
  3. Sekarang **Satu Persen** muncul sebagai aplikasi desktop sendiri di Start Menu!

---

## 2. Cara Membuat Gemini API Key Gratis (±2 Menit)

Karena aplikasi ini memakai konsep **BYOK (Bring Your Own Key)**, tidak ada API Key yang ditanam di kode — data & kuotamu 100% aman dan terpisah kalau APK-nya dibagikan ke teman.

1. Buka [aistudio.google.com/apikey](https://aistudio.google.com/apikey) dan login akun Google.
2. Klik **Create API key**.
3. Salin kode yang muncul (berawalan `AIza...`).
4. Buka aplikasi **Satu Persen** → **Setup AI** (atau **Pengaturan → Ganti API Key**).
5. Tempel kodenya lalu klik **Tes Koneksi**. Selesai!

*(Pilihan model default `gemini-3.5-flash-lite` mendukung teks & foto makanan. Aplikasi juga otomatis mendeteksi daftar model aktif dari API Key-mu saat klik **Tes Koneksi**.)*

---

## 3. Cara Mengaktifkan Auto-Sync Google Drive (`appDataFolder`)

Supaya datamu di HP Android & Laptop **selalu sama otomatis asal login akun Google yang sama**, tanpa server & gratis *(abaikan banner "Start your Free Trial with $300" — tidak perlu kartu kredit)*:

1. Buka [console.cloud.google.com](https://console.cloud.google.com/) dan buat 1 project baru (misal: `Satu Persen`).
2. Masuk ke **APIs & Services → Library**, cari **Google Drive API**, lalu klik **Enable**.
3. Buka **Google Auth Platform → Overview**:
   - **App Information:** isi `Satu Persen` & emailmu → **Next**.
   - **Audience:** pilih **External** → **Next**.
   - **Contact Information:** isi emailmu → **Next**.
   - **Finish:** centang persetujuan → **Continue** → **Create**.
4. Buka menu **Audience** (sidebar kiri) → bagian **Test users** → **`+ Add users`** → masukkan email Google-mu (dan teman jika ikut pakai, maks. 100 email) → **Save**.
5. Buka menu **Data Access** (sidebar kiri) → **Add or remove scopes**:
   - Tambahkan `.../auth/userinfo.email` dan `https://www.googleapis.com/auth/drive.appdata` *(bisa paste di kotak **Manually add scopes** → **Add to table**)*.
   - Klik **Update** → **Save**.
6. Buka menu **Clients** (sidebar kiri) → **`+ Create client`**:
   - Application type: **Web application** | Name: `Satu Persen`.
   - **Authorized JavaScript origins:** tambahkan `http://localhost:5173` (opsional `http://localhost:4173` atau URL hosting statis milikmu).
   - **Authorized redirect URIs:** biarkan kosong.
   - Klik **Create**.
7. Salin **`Client ID`-nya saja** (`xxxx.apps.googleusercontent.com` — **Client Secret tidak perlu**).
8. **Untuk APK Android (login native tanpa buka Chrome):**
   - Di menu **Clients**, klik **`+ Create client`** lagi → pilih **Android**.
   - **Package name:** `id.satupersen.app`
   - **SHA-1 fingerprint:** `11:CE:A1:C3:01:EC:41:EB:36:23:42:DF:A1:9A:97:4A:41:C2:CB:C1`
   - Klik **Create**. (Di HP nanti tinggal klik **Login Google** dan pilih akun langsung dari daftar akun HP.)
9. Di versi Laptop, tempel **Web Client ID** di **Pengaturan → Auto-Sync Google Drive → Google OAuth Client ID (Web)** lalu klik **Login Google**. *(Kalau muncul peringatan "Google hasn't verified this app", klik **Advanced → Go to Satu Persen (unsafe)** — wajar untuk mode Testing pribadi.)*

*(Cadangan tanpa login Google: kamu selalu bisa pakai tombol **Export .json** dan **Import .json** di Pengaturan.)*

---

## 4. Cara Build File Android (`.apk`)

Proyek native Android Capacitor sudah disiapkan di folder `android/`. Karena laptop ini belum terpasang Java/Android Studio, ada **2 cara**:

### Jalur A — Gratis & Paling Mudah (GitHub Actions, tanpa install Android Studio)
1. Upload folder `satu-persen` ke repository GitHub pribadimu.
2. File workflow `.github/workflows/build-apk.yml` sudah siap pakai.
3. Buka tab **Actions** di GitHub → pilih **Build Satu Persen Android APK** → klik **Run workflow**.
4. Setelah selesai (~3 menit), download artifact **`SatuPersen-debug-apk`**, ekstrak, dan install `app-debug.apk` di HP Android-mu!

### Jalur B — Build Lokal di Laptop
1. Install **Android Studio** (otomatis membawa JDK & Android SDK).
2. Di PowerShell:
   ```powershell
   cd C:\Users\emred\Documents\helper\satu-persen
   npm.cmd run build
   npx.cmd cap sync android
   npx.cmd cap open android
   ```
3. Di Android Studio klik **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
