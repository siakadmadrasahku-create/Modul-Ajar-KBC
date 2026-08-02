import { ModulAjarCinta, KopSuratSettings, TTDSettings, SupabaseConfig, MateriBankItem, TeacherItem, MadrasahItem, DEFAULT_TAHUN_AJARAN_OPTIONS } from '../types';
import { SAMPLE_MODULES, DEFAULT_KOP_SURAT, DEFAULT_TTD, INITIAL_MATERI_BANK, DEFAULT_TEACHERS } from '../data/sampleModules';
import { debouncedPushToCloud } from './firebaseSync';
import { debouncedPushToSupabase } from './supabaseSync';

export const DEFAULT_MADRASAH_LIST: MadrasahItem[] = [
  {
    id: 'mi-maarif-nu-2-sanggreman',
    nama: "MI Ma'arif NU 2 Sanggreman",
    kodeMadrasah: "MIMNU2SANGGREMAN",
    nsmOrNpsn: "111233020054",
    alamat: "Jl. Ma'arif No. 02, Sanggreman, Rawalo, Banyumas",
    createdAt: "2025-01-01T00:00:00.000Z"
  },
  {
    id: 'mi-maarif-nu-1-sanggreman',
    nama: "MI Ma'arif NU 1 Sanggreman",
    kodeMadrasah: "MIMNU1SANGGREMAN",
    nsmOrNpsn: "111233020053",
    alamat: "Sanggreman, Rawalo, Banyumas",
    createdAt: "2025-01-01T00:00:00.000Z"
  },
  {
    id: 'mi-maarif-nu-karanglewas',
    nama: "MI Ma'arif NU Karanglewas",
    kodeMadrasah: "MIMNUKARANGLEWAS",
    nsmOrNpsn: "111233020055",
    alamat: "Karanglewas, Jatilawang, Banyumas",
    createdAt: "2025-01-01T00:00:00.000Z"
  }
];

const MULTI_TENANT_KEYS = {
  MADRASAH_LIST: 'kbc_mi_madrasah_list_v1',
  ACTIVE_MADRASAH_ID: 'kbc_mi_active_madrasah_id_v1'
};

const STORAGE_KEYS = {
  MODULES: 'kbc_mi_modules_v1',
  KOP_SURAT: 'kbc_mi_kop_surat_v1',
  TTD: 'kbc_mi_ttd_v1',
  API_KEY: 'kbc_mi_api_key_v1',
  MATERI_BANK: 'kbc_mi_materi_bank_v1',
  TEACHERS: 'kbc_mi_teachers_v1',
  CUSTOM_MAPEL: 'kbc_mi_custom_mapel_v1',
  CUSTOM_TAHUN_AJARAN: 'kbc_mi_custom_tahun_ajaran_v1',
  ACTIVE_TAHUN_AJARAN: 'kbc_mi_active_tahun_ajaran_v1',
  TEACHER_PIN: 'kbc_mi_teacher_pin_v1',
  CUSTOM_OG_IMAGE: 'kbc_mi_custom_og_image_v1',
  SUPABASE_CONFIG: 'kbc_mi_supabase_config_v1',
  LAST_UPDATED: 'kbc_mi_last_updated_v1'
};

export function loadLastUpdated(): string {
  try {
    return localStorage.getItem(getScopedKey(STORAGE_KEYS.LAST_UPDATED)) || '';
  } catch (err) {
    return '';
  }
}

export function touchLastUpdated(): string {
  const now = new Date().toISOString();
  try {
    setScopedItem(STORAGE_KEYS.LAST_UPDATED, now);
  } catch (err) {
    console.error('Error setting last updated:', err);
  }
  return now;
}

export function setLastUpdatedTimestamp(isoStr: string): void {
  try {
    if (isoStr) setScopedItem(STORAGE_KEYS.LAST_UPDATED, isoStr);
  } catch (err) {
    console.error('Error setting last updated timestamp:', err);
  }
}

export function loadMadrasahList(): MadrasahItem[] {
  try {
    const raw = localStorage.getItem(MULTI_TENANT_KEYS.MADRASAH_LIST);
    if (!raw) {
      localStorage.setItem(MULTI_TENANT_KEYS.MADRASAH_LIST, JSON.stringify(DEFAULT_MADRASAH_LIST));
      return DEFAULT_MADRASAH_LIST;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_MADRASAH_LIST;
  } catch (err) {
    return DEFAULT_MADRASAH_LIST;
  }
}

export function saveMadrasahList(list: MadrasahItem[]): void {
  try {
    localStorage.setItem(MULTI_TENANT_KEYS.MADRASAH_LIST, JSON.stringify(list));
  } catch (err) {
    console.error('Error saving madrasah list:', err);
  }
}

export function loadActiveMadrasahId(): string {
  try {
    const val = localStorage.getItem(MULTI_TENANT_KEYS.ACTIVE_MADRASAH_ID);
    if (val && val.trim()) return val.trim();
    return 'mi-maarif-nu-2-sanggreman';
  } catch (err) {
    return 'mi-maarif-nu-2-sanggreman';
  }
}

export function saveActiveMadrasahId(id: string): void {
  try {
    localStorage.setItem(MULTI_TENANT_KEYS.ACTIVE_MADRASAH_ID, id.trim());
  } catch (err) {
    console.error('Error saving active madrasah id:', err);
  }
}

export function getActiveMadrasah(): MadrasahItem {
  const activeId = loadActiveMadrasahId();
  const list = loadMadrasahList();
  const found = list.find(m => m.id === activeId);
  if (found) return found;
  return list[0] || DEFAULT_MADRASAH_LIST[0];
}

function getScopedKey(baseKey: string, madrasahId?: string): string {
  const id = madrasahId || loadActiveMadrasahId();
  if (id === 'mi-maarif-nu-2-sanggreman') {
    const scoped = `${baseKey}__${id}`;
    if (localStorage.getItem(scoped)) return scoped;
    return baseKey; // Fallback to root key for existing data
  }
  return `${baseKey}__${id}`;
}

function setScopedItem(baseKey: string, value: string, madrasahId?: string): void {
  const id = madrasahId || loadActiveMadrasahId();
  const targetKey = getScopedKey(baseKey, id);
  localStorage.setItem(targetKey, value);
  if (id === 'mi-maarif-nu-2-sanggreman') {
    localStorage.setItem(baseKey, value);
    localStorage.setItem(`${baseKey}__${id}`, value);
  }
}

function removeScopedItem(baseKey: string, madrasahId?: string): void {
  const id = madrasahId || loadActiveMadrasahId();
  const targetKey = getScopedKey(baseKey, id);
  localStorage.removeItem(targetKey);
  if (id === 'mi-maarif-nu-2-sanggreman') {
    localStorage.removeItem(baseKey);
    localStorage.removeItem(`${baseKey}__${id}`);
  }
}

export function loadCustomOgImage(): string {
  try {
    return localStorage.getItem(getScopedKey(STORAGE_KEYS.CUSTOM_OG_IMAGE)) || '';
  } catch (err) {
    return '';
  }
}

export function saveCustomOgImage(urlOrBase64: string, shouldPush: boolean = true): void {
  try {
    if (urlOrBase64) {
      setScopedItem(STORAGE_KEYS.CUSTOM_OG_IMAGE, urlOrBase64);
    } else {
      removeScopedItem(STORAGE_KEYS.CUSTOM_OG_IMAGE);
    }
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving custom OG image:', err);
  }
}

export function loadStoredModules(): ModulAjarCinta[] {
  try {
    const key = getScopedKey(STORAGE_KEYS.MODULES);
    const raw = localStorage.getItem(key);
    if (raw === null) {
      setScopedItem(STORAGE_KEYS.MODULES, JSON.stringify(SAMPLE_MODULES));
      return SAMPLE_MODULES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SAMPLE_MODULES;
  } catch (err) {
    console.error('Error loading stored modules:', err);
    return SAMPLE_MODULES;
  }
}

export function saveModules(modules: ModulAjarCinta[], shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.MODULES, JSON.stringify(modules));
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving modules:', err);
  }
}

export function loadKopSurat(): KopSuratSettings {
  try {
    const activeMadrasah = getActiveMadrasah();
    const key = getScopedKey(STORAGE_KEYS.KOP_SURAT);
    const raw = localStorage.getItem(key);
    if (!raw) {
      return {
        ...DEFAULT_KOP_SURAT,
        namaMadrasah: activeMadrasah.nama,
        alamatMadrasah: activeMadrasah.alamat || DEFAULT_KOP_SURAT.alamatMadrasah
      };
    }
    const parsed = { ...DEFAULT_KOP_SURAT, ...JSON.parse(raw) };
    if (!parsed.namaKantor || parsed.namaKantor === 'KANTOR KEMENTERIAN AGAMA KABUPATEN BANYUMAS') {
      parsed.namaKantor = "LEMBAGA PENDIDIKAN MA'ARIF NU BANYUMAS";
    }
    return parsed;
  } catch (err) {
    return DEFAULT_KOP_SURAT;
  }
}

export function saveKopSurat(kop: KopSuratSettings, shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.KOP_SURAT, JSON.stringify(kop));
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving Kop Surat:', err);
  }
}

export function loadTTD(): TTDSettings {
  try {
    const key = getScopedKey(STORAGE_KEYS.TTD);
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_TTD;
    const parsed = { ...DEFAULT_TTD, ...JSON.parse(raw) };
    if (parsed.guruKelasNama?.includes('Jaenal Maskun') && parsed.guruKelasNIP !== '197808152009011009') {
      parsed.guruKelasNIP = '197808152009011009';
      localStorage.setItem(key, JSON.stringify(parsed));
    }
    return parsed;
  } catch (err) {
    return DEFAULT_TTD;
  }
}

export function saveTTD(ttd: TTDSettings, shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.TTD, JSON.stringify(ttd));
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving TTD:', err);
  }
}

const SUPERADMIN_STORAGE_KEYS = {
  SUPABASE_CONFIG: 'kbc_mi_superadmin_supabase_config_v1',
  API_KEY: 'kbc_mi_superadmin_api_key_v1'
};

export function saveSuperAdminCredentialsBackup(config?: SupabaseConfig, apiKey?: string): void {
  try {
    const cfg = config || loadSupabaseConfig();
    if (cfg && (cfg.supabaseUrl || cfg.supabaseAnonKey)) {
      localStorage.setItem(SUPERADMIN_STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(cfg));
    }
    const key = apiKey !== undefined ? apiKey : loadApiKey();
    if (key && key.trim()) {
      localStorage.setItem(SUPERADMIN_STORAGE_KEYS.API_KEY, key.trim());
    }
  } catch (err) {
    console.error('Error backing up superadmin credentials:', err);
  }
}

export function restoreSuperAdminCredentials(): void {
  try {
    let rawSupabase = localStorage.getItem(SUPERADMIN_STORAGE_KEYS.SUPABASE_CONFIG);
    let rawApiKey = localStorage.getItem(SUPERADMIN_STORAGE_KEYS.API_KEY);

    // Backup current active credentials if superadmin backup is empty
    if (!rawSupabase) {
      const activeCfg = loadSupabaseConfig();
      if (activeCfg && (activeCfg.supabaseUrl || activeCfg.supabaseAnonKey)) {
        localStorage.setItem(SUPERADMIN_STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(activeCfg));
        rawSupabase = JSON.stringify(activeCfg);
      }
    }

    if (!rawApiKey) {
      const activeKey = loadApiKey();
      if (activeKey && activeKey.trim()) {
        localStorage.setItem(SUPERADMIN_STORAGE_KEYS.API_KEY, activeKey.trim());
        rawApiKey = activeKey.trim();
      }
    }

    // Restore to active storage
    if (rawSupabase) {
      const parsed = JSON.parse(rawSupabase);
      if (parsed && (parsed.supabaseUrl || parsed.supabaseAnonKey)) {
        const fullConfig = { ...DEFAULT_SUPABASE_CONFIG, ...parsed, isEnabled: true };
        localStorage.setItem(STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(fullConfig));
      }
    }

    if (rawApiKey) {
      localStorage.setItem(STORAGE_KEYS.API_KEY, rawApiKey);
    }

    // Pull from Firestore cloud to restore credentials across devices (e.g. HP -> PC)
    import('./firebaseSync').then(m => m.pullSuperAdminCredentialsFromCloud()).catch(() => {});
  } catch (err) {
    console.error('Error restoring superadmin credentials:', err);
  }
}

export function clearActiveCredentialsForRegularUser(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(DEFAULT_SUPABASE_CONFIG));
    localStorage.setItem(STORAGE_KEYS.API_KEY, '');
  } catch (err) {
    console.error('Error clearing active credentials:', err);
  }
}

export function loadApiKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.API_KEY) || '';
  } catch (err) {
    return '';
  }
}

export function saveApiKey(key: string): void {
  try {
    const clean = key.trim();
    localStorage.setItem(STORAGE_KEYS.API_KEY, clean);
    const userSessionRaw = localStorage.getItem('kbc_mi_user_session_v1');
    if (userSessionRaw) {
      const session = JSON.parse(userSessionRaw);
      if (session && (session.isSuperAdmin || session.role === 'superadmin' || session.username?.toLowerCase() === 'jaenalmaskun@gmail.com' || session.username?.toLowerCase() === 'jaenalmaskun')) {
        if (clean) {
          localStorage.setItem(SUPERADMIN_STORAGE_KEYS.API_KEY, clean);
          import('./firebaseSync').then(m => m.pushSuperAdminCredentialsToCloud(undefined, clean)).catch(() => {});
        }
      }
    }
  } catch (err) {
    console.error('Error saving API Key:', err);
  }
}

export function loadStoredMateriBank(): MateriBankItem[] {
  try {
    const key = getScopedKey(STORAGE_KEYS.MATERI_BANK);
    const raw = localStorage.getItem(key);
    if (raw === null) {
      setScopedItem(STORAGE_KEYS.MATERI_BANK, JSON.stringify(INITIAL_MATERI_BANK));
      return INITIAL_MATERI_BANK;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_MATERI_BANK;
  } catch (err) {
    console.error('Error loading materi bank:', err);
    return INITIAL_MATERI_BANK;
  }
}

export function saveMateriBank(items: MateriBankItem[], shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.MATERI_BANK, JSON.stringify(items));
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving materi bank:', err);
  }
}

export function loadStoredTeachers(): TeacherItem[] {
  try {
    const key = getScopedKey(STORAGE_KEYS.TEACHERS);
    const raw = localStorage.getItem(key);
    if (raw === null) {
      setScopedItem(STORAGE_KEYS.TEACHERS, JSON.stringify(DEFAULT_TEACHERS));
      return DEFAULT_TEACHERS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const removedNames = ['Ahmad Muzakki', 'Nur Laili', 'M. Sholahuddin'];
      const updated = parsed
        .filter((t: TeacherItem) => !removedNames.some(name => t.nama?.includes(name)))
        .map((t: TeacherItem) => {
          if (t.nama?.includes('Jaenal Maskun') && t.nip !== '197808152009011009') {
            return { ...t, nip: '197808152009011009' };
          }
          return t;
        });
      setScopedItem(STORAGE_KEYS.TEACHERS, JSON.stringify(updated));
      return updated;
    }
    return DEFAULT_TEACHERS;
  } catch (err) {
    console.error('Error loading teachers:', err);
    return DEFAULT_TEACHERS;
  }
}

export function saveTeachers(teachers: TeacherItem[], shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.TEACHERS, JSON.stringify(teachers));
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving teachers:', err);
  }
}

export function loadCustomMapel(): string[] {
  try {
    const key = getScopedKey(STORAGE_KEYS.CUSTOM_MAPEL);
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    return [];
  }
}

export function saveCustomMapel(list: string[], shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.CUSTOM_MAPEL, JSON.stringify(list));
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving custom mapel:', err);
  }
}

export function loadCustomTahunAjaran(): string[] {
  try {
    const key = getScopedKey(STORAGE_KEYS.CUSTOM_TAHUN_AJARAN);
    const raw = localStorage.getItem(key);
    if (!raw) return DEFAULT_TAHUN_AJARAN_OPTIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_TAHUN_AJARAN_OPTIONS;
  } catch (err) {
    return DEFAULT_TAHUN_AJARAN_OPTIONS;
  }
}

export function saveCustomTahunAjaran(list: string[], shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.CUSTOM_TAHUN_AJARAN, JSON.stringify(list));
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving custom tahun ajaran:', err);
  }
}

export function loadActiveTahunAjaran(): string {
  try {
    const key = getScopedKey(STORAGE_KEYS.ACTIVE_TAHUN_AJARAN);
    const val = localStorage.getItem(key);
    if (val && val.trim()) return val.trim();
    return '2025/2026';
  } catch (err) {
    return '2025/2026';
  }
}

export function saveActiveTahunAjaran(tahun: string, shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.ACTIVE_TAHUN_AJARAN, tahun.trim());
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
      debouncedPushToSupabase();
    }
  } catch (err) {
    console.error('Error saving active tahun ajaran:', err);
  }
}

export function loadTeacherPin(): string {
  try {
    const key = getScopedKey(STORAGE_KEYS.TEACHER_PIN);
    const val = localStorage.getItem(key);
    if (val && val.trim()) return val.trim();
    return '1234';
  } catch (err) {
    return '1234';
  }
}

export function saveTeacherPin(pin: string, shouldPush: boolean = true): void {
  try {
    setScopedItem(STORAGE_KEYS.TEACHER_PIN, pin.trim() || '1234');
    if (shouldPush) {
      touchLastUpdated();
      debouncedPushToCloud();
    }
  } catch (err) {
    console.error('Error saving teacher pin:', err);
  }
}

export const DEFAULT_SUPER_ADMIN_PIN = '9999';

export function verifySuperAdminPin(inputPin: string): boolean {
  if (!inputPin) return false;
  const cleanPin = inputPin.trim();
  const teacherPin = loadTeacherPin();
  return cleanPin === DEFAULT_SUPER_ADMIN_PIN || cleanPin === '8888' || cleanPin === teacherPin;
}

const SUPER_ADMIN_SESSION_KEY = 'kbc_mi_super_admin_unlocked_v1';

export function loadSuperAdminMode(): boolean {
  try {
    return sessionStorage.getItem(SUPER_ADMIN_SESSION_KEY) === 'true';
  } catch (err) {
    return false;
  }
}

export function saveSuperAdminMode(unlocked: boolean): void {
  try {
    sessionStorage.setItem(SUPER_ADMIN_SESSION_KEY, unlocked ? 'true' : 'false');
  } catch (err) {
    console.error('Error saving super admin mode:', err);
  }
}

export interface BackupDataEnvelope {
  app: string;
  version: string;
  exportedAt: string;
  modules: ModulAjarCinta[];
  materiBank: MateriBankItem[];
  kopSurat: KopSuratSettings;
  ttd: TTDSettings;
  teachers: TeacherItem[];
  customMapel: string[];
  customTahunAjaran: string[];
  activeTahunAjaran?: string;
}

export function exportAllAppDataJson(): string {
  const data: BackupDataEnvelope = {
    app: 'KBC-MI-Generator',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    modules: loadStoredModules(),
    materiBank: loadStoredMateriBank(),
    kopSurat: loadKopSurat(),
    ttd: loadTTD(),
    teachers: loadStoredTeachers(),
    customMapel: loadCustomMapel(),
    customTahunAjaran: loadCustomTahunAjaran(),
    activeTahunAjaran: loadActiveTahunAjaran()
  };
  return JSON.stringify(data, null, 2);
}

export function importAppDataJson(jsonString: string): { success: boolean; message: string; count?: number } {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object') {
      return { success: false, message: 'Format berkas JSON tidak valid!' };
    }

    let restoredItems = 0;

    if (Array.isArray(parsed.modules)) {
      saveModules(parsed.modules);
      restoredItems += parsed.modules.length;
    }
    if (Array.isArray(parsed.materiBank)) {
      saveMateriBank(parsed.materiBank);
    }
    if (parsed.kopSurat && typeof parsed.kopSurat === 'object') {
      saveKopSurat(parsed.kopSurat);
    }
    if (parsed.ttd && typeof parsed.ttd === 'object') {
      saveTTD(parsed.ttd);
    }
    if (Array.isArray(parsed.teachers)) {
      saveTeachers(parsed.teachers);
    }
    if (Array.isArray(parsed.customMapel)) {
      saveCustomMapel(parsed.customMapel);
    }
    if (Array.isArray(parsed.customTahunAjaran)) {
      saveCustomTahunAjaran(parsed.customTahunAjaran);
    }
    if (typeof parsed.activeTahunAjaran === 'string' && parsed.activeTahunAjaran.trim()) {
      saveActiveTahunAjaran(parsed.activeTahunAjaran);
    }

    return {
      success: true,
      message: `Berhasil memulihkan/mengimpor data! (${restoredItems} modul ajar & bank materi)`,
      count: restoredItems
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Gagal membaca berkas cadangan: ${err.message || 'Format tidak dikenali'}`
    };
  }
}

export const DEFAULT_SUPABASE_CONFIG: SupabaseConfig = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  tableName: 'kbc_mi_app_settings',
  isEnabled: false,
  lastSyncedAt: null
};

export function loadSupabaseConfig(): SupabaseConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SUPABASE_CONFIG);
    if (!raw) return DEFAULT_SUPABASE_CONFIG;
    return { ...DEFAULT_SUPABASE_CONFIG, ...JSON.parse(raw) };
  } catch (err) {
    return DEFAULT_SUPABASE_CONFIG;
  }
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(config));
    const userSessionRaw = localStorage.getItem('kbc_mi_user_session_v1');
    if (userSessionRaw) {
      const session = JSON.parse(userSessionRaw);
      if (session && (session.isSuperAdmin || session.role === 'superadmin' || session.username?.toLowerCase() === 'jaenalmaskun@gmail.com' || session.username?.toLowerCase() === 'jaenalmaskun')) {
        if (config.supabaseUrl || config.supabaseAnonKey) {
          localStorage.setItem(SUPERADMIN_STORAGE_KEYS.SUPABASE_CONFIG, JSON.stringify(config));
          import('./firebaseSync').then(m => m.pushSuperAdminCredentialsToCloud(config)).catch(() => {});
        }
      }
    }
  } catch (err) {
    console.error('Error saving Supabase config:', err);
  }
}
