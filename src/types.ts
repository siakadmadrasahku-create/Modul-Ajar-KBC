export interface KopSuratSettings {
  namaInstansiAtas?: string;
  namaKantor: string;
  namaMadrasah: string;
  alamatMadrasah: string;
  kontakMadrasah: string;
  website: string;
  logoUrl: string | null;
  logoPosisi: 'kiri' | 'kiri-kanan' | 'tengah';
}

export interface TTDSettings {
  tempatPenetapan: string;
  tanggalPenetapan: string;
  kepalaMadrasahNama: string;
  kepalaMadrasahNIP: string;
  guruKelasNama: string;
  guruKelasNIP: string;
  jabatanGuru: string;
}

export interface MadrasahItem {
  id: string; // Kode unik e.g. "mi-maarif-nu-2-sanggreman"
  nama: string; // Nama Madrasah e.g. "MI Ma'arif NU 2 Sanggreman"
  kodeMadrasah: string; // Kode Singkat / Identitas Madrasah
  nsmOrNpsn?: string;
  alamat?: string;
  kontak?: string;
  createdAt: string;
}

export interface SupabaseConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  tableName?: string;
  isEnabled: boolean;
  lastSyncedAt?: string | null;
}

export interface TeacherItem {
  id: string;
  nama: string;
  nip: string;
  jabatanAtauKelas: string;
  kontak?: string;
  email?: string;
}

export interface SeksiIdentitas {
  namaMadrasah: string;
  mataPelajaran: string;
  materi: string;
  faseKelas: string;
  semester: 'Ganjil (1)' | 'Genap (2)';
  tahunPelajaran: string;
  alokasiWaktu: string;
}

export interface MateriBankItem {
  id: string;
  mataPelajaran: string;
  faseKelas: string;
  judulMateri: string;
  uraianMateri: string;
  semester?: 'Ganjil (1)' | 'Genap (2)';
  tahunAjaran?: string;
  topikPancaCintaDefault?: string[];
  capaianPembelajaranDefault?: string;
  tujuanPembelajaranDefault?: string[];
  isDefault?: boolean;
}

export interface SeksiIdentifikasi {
  kesiapanMurid: {
    pahamUtuh: string;
    pahamSebagian: string;
    belumPaham: string;
  };
  materiPelajaran: string;
  dimensiProfilLulusan: string[];
  topikPancaCinta: string[];
  materiIntegrasiKBC: string;
}

export interface SeksiDesainPembelajaran {
  capaianPembelajaran: string;
  lintasDisiplinIlmu: string;
  tujuanPembelajaran: string[];
}

export interface SeksiKerangkaPembelajaran {
  praktekPedagogik: string;
  kemitraanPembelajaran: string;
  lingkunganPembelajaran: string;
  pemanfaatanDigital: string;
}

export interface LangkahKegiatan {
  kegiatanAwal: {
    durasi: string;
    kegiatan: string[];
  };
  kegiatanInti: {
    durasi: string;
    kegiatan: string[];
  };
  mengaplikasi: {
    durasi: string;
    kegiatan: string[];
  };
  merefleksi: {
    durasi: string;
    kegiatan: string[];
  };
  penutup: {
    durasi: string;
    kegiatan: string[];
  };
}

export interface SoalKuis {
  id: string;
  pertanyaan: string;
  pilihan: string[];
  kunciJawaban: number;
  penjelasanKbc: string;
}

export interface Flashcard {
  id: string;
  depan: string;
  belakang: string;
}

export interface HotspotGambar {
  x: number;
  y: number;
  judul: string;
  penjelasan: string;
}

export interface HasilKuisItem {
  id: string;
  namaSiswa: string;
  skor: number;
  totalSoal: number;
  nilai: number;
  tanggal: string;
}

export interface MediaDigital {
  soalKuis: SoalKuis[];
  riwayatHasilKuis?: HasilKuisItem[];
  materiInteraktif: {
    ringkasanRingkas: string;
    poinPenting: string[];
    flashcards: Flashcard[];
  };
  gambarInteraktif: {
    deskripsiVisual: string;
    promptGambar: string;
    imageUrl?: string;
    hotspots?: HotspotGambar[];
  };
}

export interface SeksiAssesmen {
  teknikAssesmen: string;
  rubrikAssesmenSikapCinta: string;
  instrumenPenilaian: string;
  lkpd: {
    judulLkpd: string;
    petunjuk: string;
    tugasAktivitas: string[];
    pertanyaanDiskusi: string[];
    lembarRefleksiSiswa: string;
  };
  mediaDigital: MediaDigital;
}

export interface ModulAjarCinta {
  id: string;
  judul: string;
  modeBuat: 'AI' | 'MANUAL';
  createdAt: string;
  updatedAt: string;
  identitas: SeksiIdentitas;
  identifikasi: SeksiIdentifikasi;
  desainPembelajaran: SeksiDesainPembelajaran;
  kerangkaPembelajaran: SeksiKerangkaPembelajaran;
  pengalamanBelajar: LangkahKegiatan;
  assesmen: SeksiAssesmen;
  kopSurat: KopSuratSettings;
  ttd: TTDSettings;
}

export const PANCA_CINTA_OPTIONS = [
  'Cinta Allah SWT & Rasul-Nya',
  'Cinta Orang Tua & Guru',
  'Cinta Sesama & Bangsa',
  'Cinta Ilmu & Alam Lingkungan',
  'Cinta Diri Sendiri & Kesehatan'
];

export const PROFIL_LULUSAN_OPTIONS = [
  'Beriman, Bertakwa, & Berakhlak Mulia',
  'Berkeadaban (Ta’addub)',
  'Kewarganegaraan dan Kebangsaan (Muwatanah)',
  'Keteladanan (Qudwah)',
  'Toleransi (Tasamuh)',
  'Kesetaraan (Musawah)',
  'Musyawarah (Syura)',
  'Gotong Royong & Empati',
  'Bernalar Kritis & Kreatif',
  'Mandiri'
];

export const MAPEL_MI_OPTIONS = [
  'Akidah Akhlak',
  'Al-Qur’an Hadis',
  'Fikih',
  'Sejarah Kebudayaan Islam (SKI)',
  'Bahasa Arab',
  'Pendidikan Pancasila',
  'Bahasa Indonesia',
  'Matematika',
  'IPAS (Ilmu Pengetahuan Alam & Sosial)',
  'Seni Budaya & Prakarya',
  'Pendidikan Jasmani, Olahraga & Kesehatan'
];

export const DEFAULT_TAHUN_AJARAN_OPTIONS = [
  '2024/2025',
  '2025/2026',
  '2026/2027',
  '2027/2028'
];
