import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '15mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Helper function to resolve dynamic base URL for absolute Open Graph tags
function getBaseUrl(req: express.Request): string {
  const envUrl = process.env.APP_URL;
  if (envUrl && envUrl.trim().length > 0 && !envUrl.includes('MY_APP_URL')) {
    return envUrl.trim().replace(/\/$/, '');
  }
  let proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  if (proto.includes(',')) {
    proto = proto.split(',')[0].trim();
  }
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  
  // Enforce https for external domains / Cloud Run
  if (!host.includes('localhost') && !host.includes('127.0.0.1')) {
    proto = 'https';
  }
  return `${proto}://${host}`;
}

// Helper function to verify if a file exists on disk and is a valid binary image (JPEG, PNG, GIF)
function isValidImageFile(filePath: string): boolean {
  try {
    if (!fs.existsSync(filePath)) return false;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 1000) return false;
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(4);
    fs.readSync(fd, buf, 0, 4, 0);
    fs.closeSync(fd);
    const hex = buf.toString('hex');
    return hex.startsWith('ffd8ff') || hex.startsWith('89504e47') || hex.startsWith('47494638');
  } catch (e) {
    return false;
  }
}

// Open Graph Image Endpoint (Serves custom or system default round emblem image with CORS & caching headers)
let customOgImageBuffer: Buffer | null = null;
let customOgMimeType: string = 'image/jpeg';

app.get([
  '/og-image.jpg',
  '/og-image.png',
  '/og-image-round.jpg',
  '/og-image-round.png',
  '/favicon.ico',
  '/favicon.png',
  '/favicon.jpg',
  '/apple-touch-icon.png',
  '/api/og-image'
], (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  res.setHeader('Access-Control-Allow-Origin', '*');

  // If user uploaded a custom OG image
  if (customOgImageBuffer) {
    res.setHeader('Content-Type', customOgMimeType);
    return res.send(customOgImageBuffer);
  }

  // Check if custom image file exists in public directory
  const customFilePath = path.join(process.cwd(), 'public', 'custom-og-image.jpg');
  if (isValidImageFile(customFilePath)) {
    res.setHeader('Content-Type', 'image/jpeg');
    return res.sendFile(customFilePath);
  }

  // System Default Round Emblem Image (Checks public, dist, and src folders)
  const pathsToCheck = [
    path.join(process.cwd(), 'public', 'og-image-round.jpg'),
    path.join(process.cwd(), 'public', 'og-image.jpg'),
    path.join(process.cwd(), 'dist', 'og-image-round.jpg'),
    path.join(process.cwd(), 'dist', 'og-image.jpg'),
    path.join(process.cwd(), 'src', 'assets', 'images', 'og_badge_jaenal_inside_1784949367744.jpg'),
    path.join(process.cwd(), 'src', 'assets', 'images', 'og_jaenal_vibrant_1784948587404.jpg'),
    path.join(process.cwd(), 'src', 'assets', 'images', 'og_image_round_jaenal_1784946706402.jpg')
  ];

  const finalPath = pathsToCheck.find(p => isValidImageFile(p));

  if (finalPath) {
    if (req.path.endsWith('.ico')) {
      res.setHeader('Content-Type', 'image/x-icon');
    } else if (req.path.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    } else {
      res.setHeader('Content-Type', 'image/jpeg');
    }
    return res.sendFile(finalPath);
  }
  
  res.status(404).send('Image not found');
});

// API endpoint to update custom OG image dynamically
app.post('/api/custom-og-image', (req, res) => {
  try {
    const { imageData, action } = req.body || {};

    if (action === 'reset') {
      customOgImageBuffer = null;
      const customFilePath = path.join(process.cwd(), 'public', 'custom-og-image.jpg');
      if (fs.existsSync(customFilePath)) {
        try { fs.unlinkSync(customFilePath); } catch (e) {}
      }
      return res.json({ success: true, message: 'Gambar Open Graph berhasil dikembalikan ke default sistem.' });
    }

    if (!imageData || typeof imageData !== 'string') {
      return res.status(400).json({ success: false, error: 'Data gambar tidak valid' });
    }

    if (imageData.startsWith('data:image/')) {
      const matches = imageData.match(/^data:(image\/\w+);base64,(.+)$/);
      if (matches) {
        customOgMimeType = matches[1];
        customOgImageBuffer = Buffer.from(matches[2], 'base64');
      } else {
        return res.status(400).json({ success: false, error: 'Format data URL gambar tidak dikenali' });
      }
    } else {
      return res.status(400).json({ success: false, error: 'Gunakan format Base64 / Data URL yang valid' });
    }

    // Save to public directory for persistence
    const customFilePath = path.join(process.cwd(), 'public', 'custom-og-image.jpg');
    fs.writeFileSync(customFilePath, customOgImageBuffer);

    return res.json({
      success: true,
      message: 'Gambar Open Graph custom berhasil diperbarui!'
    });
  } catch (err: any) {
    console.error('Error updating custom OG image:', err);
    return res.status(500).json({ success: false, error: err.message || 'Gagal menyimpan gambar custom' });
  }
});

// Helper function to resolve Gemini API key
function getApiKey(req: express.Request): string | undefined {
  const headerKey = req.headers['x-gemini-api-key'] as string;
  if (headerKey && headerKey.trim().length > 0) {
    return headerKey.trim();
  }
  if (req.body && req.body.userApiKey && String(req.body.userApiKey).trim().length > 0) {
    return String(req.body.userApiKey).trim();
  }
  return process.env.GEMINI_API_KEY;
}

// Helper with exponential backoff & fallback models for high server load (503 / 429)
async function generateContentWithRetry(
  ai: GoogleGenAI,
  requestParams: { contents: any; config?: any },
  preferredModels = ['gemini-3.6-flash', 'gemini-2.5-flash', 'gemini-1.5-flash']
) {
  let lastError: any = null;

  for (const modelName of preferredModels) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: modelName,
          contents: requestParams.contents,
          config: requestParams.config,
        });

        if (response && response.text) {
          return response;
        }
      } catch (err: any) {
        lastError = err;
        const errMsg = String(err?.message || err || '');
        const isTransient =
          errMsg.includes('503') ||
          errMsg.includes('429') ||
          errMsg.includes('RESOURCE_EXHAUSTED') ||
          errMsg.includes('UNAVAILABLE') ||
          errMsg.includes('high demand') ||
          errMsg.includes('overloaded');

        if (isTransient) {
          // Pause briefly before retrying or switching models
          await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
        } else {
          // Non-transient error, break to try next fallback model
          break;
        }
      }
    }
  }

  const rawMsg = lastError?.message || String(lastError || '');
  if (
    rawMsg.includes('503') ||
    rawMsg.includes('UNAVAILABLE') ||
    rawMsg.includes('high demand')
  ) {
    throw new Error(
      'Layanan Google AI sedang mengalami lonjakan trafik/beban tinggi. Sistem telah mencoba beberapa kali. Silakan klik tombol lagi dalam beberapa saat.'
    );
  }
  if (
    rawMsg.includes('429') ||
    rawMsg.includes('RESOURCE_EXHAUSTED')
  ) {
    throw new Error(
      'Batas kuota API Key Gemini telah tercapai (Rate Limit / Quota Exceeded). Silakan periksa kuota API Key Anda di Google AI Studio atau coba beberapa saat lagi.'
    );
  }

  throw lastError || new Error('Gagal memproses permintaan AI.');
}

// Endpoint dedicated to testing Gemini API Key connection
app.post('/api/test-api-key', async (req, res) => {
  try {
    const apiKey = getApiKey(req);
    if (!apiKey) {
      return res.status(400).json({
        success: false,
        error: 'API Key Gemini belum diisi atau dikonfigurasi.'
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const response = await generateContentWithRetry(ai, {
      contents: 'Tes koneksi API Key Gemini AI. Jawab singkat: OK',
    });

    if (response.text) {
      return res.json({
        success: true,
        message: 'Koneksi API Key Gemini AI Berhasil! Kunci API aktif dan siap digunakan untuk menyusun modul KBC.'
      });
    } else {
      throw new Error('Respon dari Gemini AI kosong.');
    }
  } catch (error: any) {
    console.error('Error testing API key:', error);
    return res.status(400).json({
      success: false,
      error: error.message || 'Kunci API Gemini tidak valid atau terjadi kesalahan koneksi.'
    });
  }
});

app.post('/api/generate-modul', async (req, res) => {
  try {
    const apiKey = getApiKey(req);
    if (!apiKey) {
      return res.status(400).json({
        error: 'API Key Gemini belum dikonfigurasi. Masukkan API Key di menu Pengaturan atau pastikan GEMINI_API_KEY diatur di environment.'
      });
    }

    const {
      namaMadrasah = 'MI Ma\'arif NU 2 Sanggreman',
      mataPelajaran = 'Akidah Akhlak',
      materi = 'Meneladani Sifat Ar-Rahman dalam Kasih Sayang',
      faseKelas = 'Fase B (Kelas III MI)',
      semester = 'Ganjil (1)',
      tahunPelajaran = '2025/2026',
      alokasiWaktu = '2 x 35 Menit (2 JP)',
      topikPancaCinta = [],
      instruksiKhusus = ''
    } = req.body;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const promptText = `Anda adalah Pakar Pengembang Kurikulum Berbasis Cinta (KBC) Madrasah Ibtidaiyah (MI) Kementerian Agama Republik Indonesia.
Buatkan Modul Ajar Berbasis Cinta (KBC) yang SANGAT LENGKAP, DETAIL, RUNTUT, TERSTRUKTUR, DAN JELAS sesuai parameter berikut:

- Nama Madrasah (Seksi Identitas Modul): ${namaMadrasah}
- Mata Pelajaran: ${mataPelajaran}
- Materi Utama: ${materi}
- Fase / Kelas: ${faseKelas}
- Semester: ${semester}
- Tahun Pelajaran: ${tahunPelajaran}
- Alokasi Waktu: ${alokasiWaktu}
- Fokus Topik Panca Cinta: ${Array.isArray(topikPancaCinta) && topikPancaCinta.length > 0 ? topikPancaCinta.join(', ') : 'Disesuaikan secara otomatis'}
- Catatan Tambahan/Khusus: ${instruksiKhusus || 'Sajikan dengan nuansa Islami Rahmatan lil Aalamin, ramah anak, dan mendalam.'}

PETUNJUK PENYUSUNAN SANGAT DETAIL DENGAN DESKRIPSI URAIAN LENGKAP:
1. Seksi Identitas Modul: (Nama Madrasah, Mata Pelajaran, Materi, Fase/Kelas, Semester, Tahun Pelajaran, Alokasi Waktu).
2. Seksi Identifikasi (WAJIB DIBUAT SANGAT LENGKAP & JELAS SEHINGGA KRISTAL):
   - Kesiapan Murid (Asesmen Diagnostik Awal):
     * pahamUtuh: Uraikan secara sangat mendalam & rinci mengenai karakteristik pemahaman murid kategori tinggi/mahir, indikator spesifik penguasaan materi, serta bentuk intervensi diferensiasi berupa tantangan pengayaan dan peran sebagai tutor sebaya KBC.
     * pahamSebagian: Uraikan secara sangat mendalam & rinci mengenai materi/konsep yang sudah dipahami dan bagian mana yang masih membingungkan, serta bentuk pendampingan terarah yang diberikan guru.
     * belumPaham: Uraikan secara sangat mendalam & rinci mengenai kesulitan/hambatan dasar murid, kebutuhan scaffolding/bimbingan personal intensif melalui media konkret/visual, serta perlakuan afektif penuh kehangatan KBC.
   - Materi Pelajaran (WAJIB DIURAIKAN SANGAT LENGKAP, DETAIL, & KOMPREHENSIF MEMUAT 6 POIN SUB-BAB UTAMA BERIKUT TANPA SIMBOL ASTERIKS ** ATAU *):
     1. Pengertian, Etimologi, & Konsep Utama (Definisi mendalam, etimologi/istilah, dan pemahaman konsep secara utuh sesuai level MI).
     2. Landasan Syariat & Dalil Al-Qur'an / Hadis atau Keilmuan Relevan (Lafaz Latin/terjemahan, landasan hukum/syariat, serta pesan moral spiritual utama yang terkandung).
     3. Ketentuan, Syarat, Rukun, & Komponen Pokok (Syarat sah/wajib, kriteria teknis, atau elemen-elemen penting yang wajib dipahami cermat oleh murid).
     4. Tata Cara, Urutan Langkah, & Adab Pembiasaan (Tahapan pelaksanaan runtut dari awal sampai akhir, keutamaan, serta adab-adab kebaikan terpuji).
     5. Integrasi Nilai Panca Cinta KBC & Hikmah (Kaitan materi dengan Cinta Allah SWT & Rasul-Nya, Cinta Sesama, Cinta Lingkungan, dan Cinta Diri, serta hikmah emosional/sosial).
     6. Penerapan Praktis & Pembiasaan Akhlak Sehari-hari (Contoh-contoh konkret aksi nyata dan pembiasaan positif yang langsung dipraktikkan di madrasah, rumah, dan masyarakat).
   - Dimensi Profil Lulusan: Cantumkan dimensi Profil Pelajar Pancasila & Rahmatan lil 'Alamin yang dipilih, LENGKAP dengan uraian deskripsi rinci bagaimana masing-masing dimensi tersebut ditumbuhkan dalam materi ini.
   - Topik Panca Cinta: Cantumkan pilar Panca Cinta KBC (misal: Cinta Allah SWT & Rasul-Nya, Cinta Orang Tua & Guru, Cinta Sesama & Bangsa, Cinta Ilmu & Alam Lingkungan, Cinta Diri Sendiri & Kesehatan) LENGKAP dengan uraian deskripsi rinci bagaimana nilai cinta tersebut dipraktikkan secara nyata.
   - Materi Integrasi KBC: Uraikan secara rinci dan komprehensif bagaimana kehangatan sapaan, kelembutan tutur kata, empati sosial, dan pembiasaan aksi kebaikan terintegrasi dalam materi.
3. Seksi Desain Pembelajaran (WAJIB URAIAN DESKRIPSI LENGKAP, RINCI, DAN TRANSPARAN):
   - Capaian Pembelajaran (CP): Uraikan deskripsi CP secara lengkap dan utuh mencakup ranah pengetahuan, keterampilan, serta karakter sikap cinta KBC sesuai Fase.
   - Lintas Disiplin Ilmu: Uraikan deskripsi lengkap dan komprehensif bagaimana materi ini terhubung dengan mata pelajaran lain (seperti Bahasa Indonesia, IPAS, Seni Budaya, PJOK) dilengkapi contoh penerapannya.
   - Tujuan Pembelajaran (TP & ATP): Buat minimal 3-4 Tujuan Pembelajaran yang spesifik, terukur, lengkap dengan indikator ketercapaian dan nuansa nilai KBC.
4. Seksi Kerangka Pembelajaran: (Praktek Pedagogik [Mindful Learning, Deep Learning, Differentiated], Kemitraan Pembelajaran [Orang Tua & Komunitas], Lingkungan Pembelajaran [Aman, Nyaman, Inklusif, Penuh Cinta], Pemanfaatan Digital).
5. Seksi Pengalaman Belajar (WAJIB DIBUAT SANGAT DETIL, LENGKAP, TERSTRUKTUR, BERTAHAP, DAN KOMPREHENSIF MEMUAT URAIAN KONKRET INTERAKSI GURU DAN SISWA DENGAN DURASI & PERINCIAN MENDALAM):
   - Kegiatan Awal (Minimal 5-6 poin uraian rinci dan mendalam):
     * Pembuka & Orientasi Penuh Cinta: Guru membuka pembelajaran dengan sapaan hangat "Assalamu'alaikum anak-anakku yang disayangi Allah SWT", pembiasaan budaya 5S (Senyum, Sapa, Salam, Sopan, Santun), serta pemeriksaan kebersihan dan kerapian kelas.
     * Spiritualisasi & Doa Bersuci: Berdoa bersama dipimpin oleh ketua kelas/murid secara bergantian dengan khusyuk, membaca doa bersuci, salawat nabi, serta hafalan ayat/surat pendek pilihan.
     * Emotion Check-in & Kesiapan Psikologis: Guru mengecek kondisi emosi/perasaan murid hari ini menggunakan roda emosi atau sapaan personal untuk memastikan kesiapan belajar murid secara mindful.
     * Apersepsi & Pemantik KBC: Guru menyajikan cerita inspiratif, fenomena gambar/video kontekstual, atau pertanyaan pemantik yang menggugah empati dan rasa ingin tahu murid terkait materi.
     * Penyampaian Tujuan & Motivasi: Guru menyampaikan tujuan pembelajaran, alur kegiatan, dan nilai kebaikan/hikmah KBC yang akan didapatkan peserta didik selama proses belajar.
   - Kegiatan Inti (Minimal 6-8 poin uraian rinci dan mendalam):
     * Eksplorasi Konsep & Literasi KBC: Peserta didik membaca/menyimak paparan materi secara mendalam dan kontekstual melalui literasi teks/bahan ajar KBC, ilustrasi visual, atau media digital.
     * Tanya Jawab & Identifikasi Masalah: Guru memfasilitasi sesi diskusi interaktif dengan pertanyaan bernalar kritis yang merangsang kepekaan afektif dan pemahaman murid.
     * Pengelompokan Heterogen Ramah Anak: Murid dibagi menjadi kelompok-kelompok kecil (Kelompok Cinta) yang heterogen untuk mendiskusikan studi kasus, gambar peristiwa, atau lembar kerja.
     * Investigasi & Diskusi Kolaboratif: Peserta didik berdiskusi aktif dalam suasana saling menghargai, mendengarkan pendapat teman tanpa memotong, dan menggali tindakan kebaikan yang tepat.
     * Bimbingan Terarah & Diferensiasi (Scaffolding): Guru berkeliling mendampingi kelompok, memberikan intervensi khusus dan bantuan bertahap bagi murid yang paham sebagian/belum paham, serta memberikan tantangan bagi murid yang paham utuh.
     * Peragaan / Praktik Pemahaman: Murid mensimulasikan atau memeragakan tata cara/langkah-langkah materi dalam kelompok secara langsung di depan kelas.
     * Presentasi Penuh Apresiasi: Masing-masing kelompok mempresentasikan hasil diskusi di depan kelas, kelompok lain menyimak dengan sopan dan memberikan kalimat pujian/tepuk kasih sayang KBC.
     * Penguatan Digital & Media Interaktif: Guru memperkuat pemahaman konsep materi menggunakan media digital (flashcard interaktif, kuis digital, atau gambar interaktif).
   - Mengaplikasi (Minimal 4-5 poin uraian rinci dan mendalam):
     * Praktik Aksi Nyata KBC: Peserta didik mempraktikkan secara langsung sikap/perilaku kebaikan dalam bentuk aksi nyata (misal: simulasi bertutur kata santun, saling menolong, atau merawat lingkungan).
     * Karya Kebaikan / Pohon Cinta: Murid membuat produk sederhana berupa daun komitmen/kartu doa/pohon cinta KBC dan menempelkannya di papan ekspresi kelas.
     * Misi Kebaikan Tersembunyi: Mengambil kupon aksi kebaikan dari "Kotak Kebaikan Cinta KBC" untuk dilaksanakan hingga akhir jam pelajaran atau di rumah.
   - Merefleksi (Minimal 4-5 poin uraian rinci dan mendalam):
     * Kontemplasi & Hening Sejenak: Peserta didik memejamkan mata diiringi nada instrumen lembut untuk merenungkan nikmat Allah SWT dan pentingnya mengamalkan materi yang telah dipelajari.
     * Refleksi Emosi & Lembar Refleksi: Murid mengisi lembar refleksi emosi dan menuliskan satu pesan kebaikan/rasa syukur atas bimbingan Allah SWT.
     * Saling Mengapresiasi (Peer Appreciation): Murid memberikan apresiasi/terima kasih tulus kepada teman sebaya atas kerja sama dan kebaikan selama proses belajar.
   - Penutup (Minimal 4-5 poin uraian rinci dan mendalam):
     * Rangkuman & Kesimpulan Bersama: Guru bersama murid menyimpulkan poin-poin utama pembelajaran dan pesan moral spiritual KBC.
     * Apresiasi Positif & Bintang KBC: Guru memberikan pujian dan bintang kebaikan kepada seluruh kelas atas kesungguhan, kerja sama, dan akhlak terpuji.
     * Tindak Lanjut & Jurnal Rumah: Guru memberikan panduan pembiasaan di rumah bersama orang tua melalui "Jurnal Kasih Sayang Keluarga".
     * Doa Penutup & Salam Kasih: Pembacaan doa penutup majelis (Kaffaratul Majlis), permohonan keberkahan ilmu, dan diakhiri salam kasih kehangatan KBC.
6. Seksi Assesmen: (Teknik Asesmen, Rubrik Asesmen Sikap Cinta, Instrumen Penilaian).
7. LKPD dan Media Digital WAJIB DIPENUHI SANGAT SPESIFIK UNTUK MATERI "${materi}":
   - LKPD (Judul, Petunjuk, Tugas Aktivitas, Pertanyaan Diskusi, Lembar Refleksi Siswa).
   - Soal Kuis Digital: Wajib minimal 25 nomor soal pilihan ganda interaktif lengkap dengan kunci jawaban (index 0-3) dan pembahasan bernuansa KBC khusus materi "${materi}".
   - Materi Interaktif: Ringkasan ringkas, minimal 4 poin penting, minimal 4 flashcard interaktif (depan & belakang) khusus materi "${materi}".
   - Gambar Interaktif: Deskripsi visual detail dan prompt gambar bahasa Inggris untuk ilustrasi pembelajaran "${materi}", plus minimal 3 hotspot interaktif (koordinat x, y 10-90, judul, penjelasan).

Sajikan dalam JSON rapi tanpa tambahan teks pembuka/penutup markdown.`;

    const response = await generateContentWithRetry(ai, {
      contents: promptText,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            identitas: {
              type: Type.OBJECT,
              properties: {
                namaMadrasah: { type: Type.STRING },
                mataPelajaran: { type: Type.STRING },
                materi: { type: Type.STRING },
                faseKelas: { type: Type.STRING },
                semester: { type: Type.STRING },
                tahunPelajaran: { type: Type.STRING },
                alokasiWaktu: { type: Type.STRING }
              },
              required: ['namaMadrasah', 'mataPelajaran', 'materi', 'faseKelas', 'semester', 'tahunPelajaran', 'alokasiWaktu']
            },
            identifikasi: {
              type: Type.OBJECT,
              properties: {
                kesiapanMurid: {
                  type: Type.OBJECT,
                  properties: {
                    pahamUtuh: { type: Type.STRING },
                    pahamSebagian: { type: Type.STRING },
                    belumPaham: { type: Type.STRING }
                  },
                  required: ['pahamUtuh', 'pahamSebagian', 'belumPaham']
                },
                materiPelajaran: { type: Type.STRING },
                dimensiProfilLulusan: { type: Type.ARRAY, items: { type: Type.STRING } },
                topikPancaCinta: { type: Type.ARRAY, items: { type: Type.STRING } },
                materiIntegrasiKBC: { type: Type.STRING }
              },
              required: ['kesiapanMurid', 'materiPelajaran', 'dimensiProfilLulusan', 'topikPancaCinta', 'materiIntegrasiKBC']
            },
            desainPembelajaran: {
              type: Type.OBJECT,
              properties: {
                capaianPembelajaran: { type: Type.STRING },
                lintasDisiplinIlmu: { type: Type.STRING },
                tujuanPembelajaran: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ['capaianPembelajaran', 'lintasDisiplinIlmu', 'tujuanPembelajaran']
            },
            kerangkaPembelajaran: {
              type: Type.OBJECT,
              properties: {
                praktekPedagogik: { type: Type.STRING },
                kemitraanPembelajaran: { type: Type.STRING },
                lingkunganPembelajaran: { type: Type.STRING },
                pemanfaatanDigital: { type: Type.STRING }
              },
              required: ['praktekPedagogik', 'kemitraanPembelajaran', 'lingkunganPembelajaran', 'pemanfaatanDigital']
            },
            pengalamanBelajar: {
              type: Type.OBJECT,
              properties: {
                kegiatanAwal: {
                  type: Type.OBJECT,
                  properties: {
                    durasi: { type: Type.STRING },
                    kegiatan: { type: Type.ARRAY, items: { type: Type.STRING } }
                  },
                  required: ['durasi', 'kegiatan']
                },
                kegiatanInti: {
                  type: Type.OBJECT,
                  properties: {
                    durasi: { type: Type.STRING },
                    kegiatan: { type: Type.ARRAY, items: { type: Type.STRING } }
                  },
                  required: ['durasi', 'kegiatan']
                },
                mengaplikasi: {
                  type: Type.OBJECT,
                  properties: {
                    durasi: { type: Type.STRING },
                    kegiatan: { type: Type.ARRAY, items: { type: Type.STRING } }
                  },
                  required: ['durasi', 'kegiatan']
                },
                merefleksi: {
                  type: Type.OBJECT,
                  properties: {
                    durasi: { type: Type.STRING },
                    kegiatan: { type: Type.ARRAY, items: { type: Type.STRING } }
                  },
                  required: ['durasi', 'kegiatan']
                },
                penutup: {
                  type: Type.OBJECT,
                  properties: {
                    durasi: { type: Type.STRING },
                    kegiatan: { type: Type.ARRAY, items: { type: Type.STRING } }
                  },
                  required: ['durasi', 'kegiatan']
                }
              },
              required: ['kegiatanAwal', 'kegiatanInti', 'mengaplikasi', 'merefleksi', 'penutup']
            },
            assesmen: {
              type: Type.OBJECT,
              properties: {
                teknikAssesmen: { type: Type.STRING },
                rubrikAssesmenSikapCinta: { type: Type.STRING },
                instrumenPenilaian: { type: Type.STRING },
                lkpd: {
                  type: Type.OBJECT,
                  properties: {
                    judulLkpd: { type: Type.STRING },
                    petunjuk: { type: Type.STRING },
                    tugasAktivitas: { type: Type.ARRAY, items: { type: Type.STRING } },
                    pertanyaanDiskusi: { type: Type.ARRAY, items: { type: Type.STRING } },
                    lembarRefleksiSiswa: { type: Type.STRING }
                  },
                  required: ['judulLkpd', 'petunjuk', 'tugasAktivitas', 'pertanyaanDiskusi', 'lembarRefleksiSiswa']
                },
                mediaDigital: {
                  type: Type.OBJECT,
                  properties: {
                    soalKuis: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING },
                          pertanyaan: { type: Type.STRING },
                          pilihan: { type: Type.ARRAY, items: { type: Type.STRING } },
                          kunciJawaban: { type: Type.INTEGER },
                          penjelasanKbc: { type: Type.STRING }
                        },
                        required: ['id', 'pertanyaan', 'pilihan', 'kunciJawaban', 'penjelasanKbc']
                      }
                    },
                    materiInteraktif: {
                      type: Type.OBJECT,
                      properties: {
                        ringkasanRingkas: { type: Type.STRING },
                        poinPenting: { type: Type.ARRAY, items: { type: Type.STRING } },
                        flashcards: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              id: { type: Type.STRING },
                              depan: { type: Type.STRING },
                              belakang: { type: Type.STRING }
                            },
                            required: ['id', 'depan', 'belakang']
                          }
                        }
                      },
                      required: ['ringkasanRingkas', 'poinPenting', 'flashcards']
                    },
                    gambarInteraktif: {
                      type: Type.OBJECT,
                      properties: {
                        deskripsiVisual: { type: Type.STRING },
                        promptGambar: { type: Type.STRING },
                        hotspots: {
                          type: Type.ARRAY,
                          items: {
                            type: Type.OBJECT,
                            properties: {
                              x: { type: Type.NUMBER },
                              y: { type: Type.NUMBER },
                              judul: { type: Type.STRING },
                              penjelasan: { type: Type.STRING }
                            },
                            required: ['x', 'y', 'judul', 'penjelasan']
                          }
                        }
                      },
                      required: ['deskripsiVisual', 'promptGambar']
                    }
                  },
                  required: ['soalKuis', 'materiInteraktif', 'gambarInteraktif']
                }
              },
              required: ['teknikAssesmen', 'rubrikAssesmenSikapCinta', 'instrumenPenilaian', 'lkpd', 'mediaDigital']
            }
          }
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error('Hasil respon AI kosong.');
    }

    let cleanJson = resultText.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```(json)?\n?/, '').replace(/\n?```$/, '');
    }

    let generatedData: any = {};
    try {
      generatedData = JSON.parse(cleanJson);
    } catch (parseErr) {
      console.error('JSON parse error from Gemini output:', parseErr, cleanJson);
      throw new Error('Respon AI tidak berformat JSON yang valid. Silakan coba generate kembali.');
    }

    if (generatedData?.identifikasi?.materiPelajaran && typeof generatedData.identifikasi.materiPelajaran === 'string') {
      generatedData.identifikasi.materiPelajaran = generatedData.identifikasi.materiPelajaran.replace(/\*\*/g, '').replace(/__/g, '');
    }
    return res.json({
      success: true,
      modul: generatedData
    });
  } catch (error: any) {
    console.error('Error generating modul:', error);
    return res.status(500).json({
      error: error.message || 'Gagal memproses pembuatan modul ajar berbasis AI.'
    });
  }
});

app.post('/api/generate-materi-uraian', async (req, res) => {
  try {
    const apiKey = getApiKey(req);
    if (!apiKey) {
      return res.status(400).json({
        error: 'API Key Gemini belum dikonfigurasi. Silakan masukkan API Key di Pengaturan.'
      });
    }

    const {
      mataPelajaran = 'Akidah Akhlak',
      faseKelas = 'Fase B (Kelas III MI)',
      judulMateri = 'Meneladani Sifat Ar-Rahman dalam Kasih Sayang',
      topikPancaCinta = []
    } = req.body;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const promptText = `Anda adalah pakar ahli kurikulum Madrasah Ibtidaiyah (MI) Kementerian Agama RI dan Kurikulum Berbasis Cinta (KBC).
Buatkan URAIAN MATERI PELAJARAN yang SANGAT RUNTUT, LENGKAP, TERSTRUKTUR, SANGAT DETAIL, DAN KOMPREHENSIF untuk:
- Mata Pelajaran: ${mataPelajaran}
- Fase / Kelas Target: ${faseKelas}
- Judul / Pokok Bahasan Utama: ${judulMateri}
- Fokus Integrasi Panca Cinta: ${Array.isArray(topikPancaCinta) && topikPancaCinta.length > 0 ? topikPancaCinta.join(', ') : 'Disesuaikan dengan konteks kasih sayang & akhlak terpuji'}

Petunjuk Struktur Wajib (Gunakan teks biasa TANPA simbol markdown asteriks ** atau *):
1. Gunakan penomoran poin 1 sampai 6 dengan judul sub-materi jelas dan uraian penjelasan rinci. Jangan gunakan simbol ** atau * untuk cetak tebal.
2. Wajib mencakup 6 sub-bahasan utama berikut secara komprehensif:
   - Poin 1: Pengertian, Etimologi, & Konsep Utama (Penjelasan rinci konsep dasar, etimologi istilah, dan pemahaman awal yang utuh).
   - Poin 2: Landasan Syariat & Dalil Al-Qur'an / Hadis atau Keilmuan Relevan (Teks Latin/terjemahan, landasan hukum/syariat, serta pesan moral spiritual utama).
   - Poin 3: Ketentuan, Syarat, Rukun, & Komponen Pokok (Syarat sah/wajib, kriteria teknis, atau elemen-elemen penting yang wajib dipahami cermat).
   - Poin 4: Tata Cara, Urutan Langkah, & Adab Pembiasaan (Tahapan pelaksanaan runtut dari awal sampai akhir, keutamaan, serta adab-adab kebaikan terpuji).
   - Poin 5: Integrasi Nilai Panca Cinta KBC & Hikmah (Kaitan materi dengan Panca Cinta KBC, hikmah emosional, kehangatan hubungan, dan kepedulian sosial).
   - Poin 6: Penerapan Praktis & Pembiasaan Akhlak Sehari-hari (Contoh-contoh konkret aksi nyata dan pembiasaan positif di sekolah, rumah, dan masyarakat).
3. Bahasa disesuaikan dengan tingkat perkembangan emosional & kognitif murid ${faseKelas}, namun tetap kaya materi akademik & spiritual.

Kembalikan respon JSON persis dengan format berikut (tanpa simbol **):
{
  "uraianMateri": "1. Pengertian, Etimologi, & Konsep Utama: ...\n\n2. Landasan Syariat & Dalil: ...\n\n3. Ketentuan, Syarat, & Rukun: ...\n\n4. Tata Cara & Adab Pembiasaan: ...\n\n5. Integrasi Panca Cinta & Hikmah: ...\n\n6. Penerapan Praktis Sehari-hari: ...",
  "capaianPembelajaranDefault": "Peserta didik mampu memahami..."
}`;

    const response = await generateContentWithRetry(ai, {
      contents: promptText,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            uraianMateri: { type: Type.STRING },
            capaianPembelajaranDefault: { type: Type.STRING }
          },
          required: ['uraianMateri']
        }
      }
    });

    if (!response.text) {
      throw new Error('Tidak ada respon dari Gemini AI.');
    }

    const result = JSON.parse(response.text);
    const cleanedUraian = (result.uraianMateri || '').replace(/\*\*/g, '').replace(/__/g, '');
    const cleanedCp = (result.capaianPembelajaranDefault || '').replace(/\*\*/g, '').replace(/__/g, '');
    return res.json({
      success: true,
      uraianMateri: cleanedUraian,
      capaianPembelajaranDefault: cleanedCp
    });

  } catch (error: any) {
    console.error('Error generating materi uraian:', error);
    return res.status(500).json({
      error: error.message || 'Gagal membuat uraian materi AI.'
    });
  }
});

app.post('/api/generate-quiz-media', async (req, res) => {
  try {
    const apiKey = getApiKey(req);
    if (!apiKey) {
      return res.status(400).json({
        error: 'API Key Gemini belum dikonfigurasi. Masukkan API Key di menu Pengaturan.'
      });
    }

    const {
      mataPelajaran = 'Akidah Akhlak',
      materi = 'Meneladani Sifat Ar-Rahman dalam Kasih Sayang',
      faseKelas = 'Fase B (Kelas III MI)',
      jumlahSoal = 25
    } = req.body;

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });

    const promptText = `Anda adalah Pakar Pengembang Media Digital KBC Madrasah Ibtidaiyah (MI) Kementerian Agama RI.
Buatkan Media Digital KBC lengkap (Kuis Interaktif, Flashcard, Ringkasan, Deskripsi Visual, Hotspot) khusus untuk:
- Mata Pelajaran: ${mataPelajaran}
- Topik/Materi: ${materi}
- Fase/Kelas: ${faseKelas}

Wajib buatkan:
1. Soal Kuis Digital: Wajib buatkan sebanyak ${jumlahSoal} nomor soal pilihan ganda interaktif beserta pilihan (A, B, C, D), kunci jawaban (index 0-3), dan pembahasan KBC yang mendalam, variatif, edukatif, dan sangat relevan dengan ${materi}.
2. Materi Interaktif: Ringkasan ringkas, minimal 4 poin penting, minimal 4 flashcard interaktif (depan & belakang).
3. Gambar Interaktif: Deskripsi visual detail, prompt gambar bahasa Inggris untuk ilustrasi pembelajaran, dan minimal 3 hotspot interaktif (koordinat x, y 10-90, judul, penjelasan).

Sajikan dalam JSON rapi tanpa markdown:`;

    const response = await generateContentWithRetry(ai, {
      contents: promptText,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            soalKuis: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  pertanyaan: { type: Type.STRING },
                  pilihan: { type: Type.ARRAY, items: { type: Type.STRING } },
                  kunciJawaban: { type: Type.INTEGER },
                  penjelasanKbc: { type: Type.STRING }
                },
                required: ['id', 'pertanyaan', 'pilihan', 'kunciJawaban', 'penjelasanKbc']
              }
            },
            materiInteraktif: {
              type: Type.OBJECT,
              properties: {
                ringkasanRingkas: { type: Type.STRING },
                poinPenting: { type: Type.ARRAY, items: { type: Type.STRING } },
                flashcards: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      depan: { type: Type.STRING },
                      belakang: { type: Type.STRING }
                    },
                    required: ['id', 'depan', 'belakang']
                  }
                }
              },
              required: ['ringkasanRingkas', 'poinPenting', 'flashcards']
            },
            gambarInteraktif: {
              type: Type.OBJECT,
              properties: {
                deskripsiVisual: { type: Type.STRING },
                promptGambar: { type: Type.STRING },
                hotspots: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      x: { type: Type.NUMBER },
                      y: { type: Type.NUMBER },
                      judul: { type: Type.STRING },
                      penjelasan: { type: Type.STRING }
                    },
                    required: ['x', 'y', 'judul', 'penjelasan']
                  }
                }
              },
              required: ['deskripsiVisual', 'promptGambar', 'hotspots']
            }
          },
          required: ['soalKuis', 'materiInteraktif', 'gambarInteraktif']
        }
      }
    });

    if (!response.text) {
      throw new Error('Tidak ada respon dari Gemini AI.');
    }

    const generatedMedia = JSON.parse(response.text);

    // Try to auto-generate image as well
    let imageUrl: string | undefined = undefined;
    const promptImg = generatedMedia.gambarInteraktif?.promptGambar || `Illustration for Islamic primary school lesson ${materi}`;
    try {
      const imgAi = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });
      const imgRes = await imgAi.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: { parts: [{ text: promptImg + ', clean vector style, bright educational colors, child-friendly, high resolution.' }] },
        config: { imageConfig: { aspectRatio: '4:3' } }
      });
      if (imgRes.candidates && imgRes.candidates[0]?.content?.parts) {
        for (const part of imgRes.candidates[0].content.parts) {
          if (part.inlineData) {
            imageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
            break;
          }
        }
      }
    } catch (e) {
      console.log('Quiz media image using educational illustration fallback provider.');
    }

    if (!imageUrl) {
      imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(promptImg + ', Islamic primary school vector educational illustration, child friendly')}&width=800&height=600&nologo=true&seed=${Date.now()}`;
    }

    if (generatedMedia.gambarInteraktif) {
      generatedMedia.gambarInteraktif.imageUrl = imageUrl;
    }

    return res.json({
      success: true,
      mediaDigital: generatedMedia
    });

  } catch (error: any) {
    console.error('Error generating quiz media:', error);
    return res.status(500).json({
      error: error.message || 'Gagal menghasilkan media digital KBC.'
    });
  }
});

app.post('/api/generate-image', async (req, res) => {
  const { prompt = 'A warm Islamic elementary school educational illustration for Modul Ajar KBC' } = req.body;
  const apiKey = getApiKey(req);

  let imageUrl: string | null = null;

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [
            {
              text: prompt + ', clean vector style, bright educational colors, child-friendly, high resolution.'
            }
          ]
        },
        config: {
          imageConfig: {
            aspectRatio: '4:3'
          }
        }
      });

      if (response.candidates && response.candidates[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            imageUrl = `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
            break;
          }
        }
      }
    } catch (error: any) {
      console.log('Switching to educational image fallback provider due to image API availability/quota.');
    }
  }

  if (!imageUrl) {
    // Fallback to high-quality educational image generator so an image is ALWAYS displayed
    const cleanPrompt = String(prompt).replace(/[^\w\s]/gi, ' ').trim();
    imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt + ', Islamic primary school vector educational illustration, child friendly')}&width=800&height=600&nologo=true&seed=${Date.now()}`;
  }

  return res.json({ success: true, imageUrl });
});

// Catch-all for API endpoints to prevent falling through to index.html SPA routing
app.all('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    error: `API endpoint '${req.originalUrl}' tidak ditemukan di server.`
  });
});

async function startServer() {
  const injectOgTags = (htmlContent: string, req: express.Request): string => {
    const baseUrl = getBaseUrl(req);
    const absImageRoundUrl = `${baseUrl}/og-image-round.jpg`;
    const absImageUrl = `${baseUrl}/og-image.jpg`;
    const fullCurrentUrl = `${baseUrl}${req.originalUrl || '/'}`;

    let processed = htmlContent
      .replace(/content="\/og-image-round\.jpg"/g, `content="${absImageRoundUrl}"`)
      .replace(/content="\/og-image\.jpg"/g, `content="${absImageUrl}"`)
      .replace(/href="\/og-image-round\.jpg"/g, `href="${absImageRoundUrl}"`);

    if (!processed.includes('og:url')) {
      processed = processed.replace(
        '</head>',
        `  <meta property="og:url" content="${fullCurrentUrl}" />\n    <link rel="canonical" href="${fullCurrentUrl}" />\n  </head>`
      );
    }

    return processed;
  };

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });

    // Middleware to intercept root HTML requests in dev mode to inject absolute OG URLs
    app.use(async (req, res, next) => {
      const isHtmlRoute = req.method === 'GET' &&
        !req.url.startsWith('/api') &&
        !req.url.startsWith('/@') &&
        !req.url.startsWith('/src') &&
        (!req.url.includes('.') || req.url.endsWith('.html'));

      if (isHtmlRoute) {
        try {
          const indexPath = path.join(process.cwd(), 'index.html');
          if (fs.existsSync(indexPath)) {
            let html = fs.readFileSync(indexPath, 'utf-8');
            html = await vite.transformIndexHtml(req.url, html);
            html = injectOgTags(html, req);
            res.setHeader('Content-Type', 'text/html; charset=utf-8');
            return res.send(html);
          }
        } catch (e) {
          return next(e);
        }
      }
      next();
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const distIndexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(distIndexPath)) {
        let html = fs.readFileSync(distIndexPath, 'utf-8');
        html = injectOgTags(html, req);
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.send(html);
      }
      res.sendFile(distIndexPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server MODUL AJAR BERBASIS CINTA berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer();
