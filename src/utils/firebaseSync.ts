import { doc, getDoc, setDoc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  SupabaseConfig,
  ModulAjarCinta,
  KopSuratSettings,
  TTDSettings,
  MateriBankItem,
  TeacherItem
} from '../types';
import {
  exportAllAppDataJson,
  importAppDataJson,
  loadStoredModules,
  loadStoredMateriBank,
  loadKopSurat,
  loadTTD,
  loadStoredTeachers,
  loadCustomMapel,
  loadCustomTahunAjaran,
  loadActiveTahunAjaran,
  loadTeacherPin,
  loadCustomOgImage,
  loadActiveMadrasahId,
  loadLastUpdated,
  touchLastUpdated,
  setLastUpdatedTimestamp,
  saveModules,
  saveMateriBank,
  saveKopSurat,
  saveTTD,
  saveTeachers,
  saveCustomMapel,
  saveCustomTahunAjaran,
  saveActiveTahunAjaran,
  saveTeacherPin,
  saveCustomOgImage,
  loadSupabaseConfig,
  saveSupabaseConfig,
  loadApiKey,
  saveApiKey,
  DEFAULT_SUPABASE_CONFIG
} from './storage';

export interface CloudAppData {
  modules: ModulAjarCinta[];
  materiBank: MateriBankItem[];
  kopSurat: KopSuratSettings;
  ttd: TTDSettings;
  teachers: TeacherItem[];
  customMapel: string[];
  customTahunAjaran: string[];
  activeTahunAjaran: string;
  teacherPin: string;
  customOgImage: string;
  lastUpdated: string;
}

export function getMadrasahDocRef() {
  const activeId = loadActiveMadrasahId();
  return doc(db, 'app_settings', activeId);
}

let isUpdatingFromCloud = false;
let syncTimeout: any = null;
const QUOTA_STORAGE_KEY = 'kbc_mi_firestore_quota_exceeded_v1';
const QUOTA_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes pause when Firestore quota issue occurs

export function clearQuotaCooldown(): void {
  try {
    localStorage.removeItem(QUOTA_STORAGE_KEY);
  } catch (e) {}
}

function setQuotaExceeded(): void {
  try {
    localStorage.setItem(QUOTA_STORAGE_KEY, Date.now().toString());
  } catch (e) {
    // ignore
  }
}

function checkQuotaCooldown(): boolean {
  try {
    const savedTime = localStorage.getItem(QUOTA_STORAGE_KEY);
    if (savedTime) {
      const timeMs = parseInt(savedTime, 10);
      if (!isNaN(timeMs) && Date.now() - timeMs < QUOTA_COOLDOWN_MS) {
        return true; // Quota still cooling down
      } else {
        localStorage.removeItem(QUOTA_STORAGE_KEY); // Reset after 24h
      }
    }
  } catch (e) {
    // ignore
  }
  return false;
}

export function isCloudSyncInProgress(): boolean {
  return isUpdatingFromCloud;
}

/**
 * Pushes all local storage state to Cloud Firestore document `app_settings/{madrasahId}`.
 * Debounced to prevent excessive network requests during rapid typing.
 */
export async function pushLocalDataToCloud(): Promise<boolean> {
  if (isUpdatingFromCloud) return false;
  if (checkQuotaCooldown()) {
    console.warn('Firebase Firestore quota harian terlampaui. Penyimpanan otomatis dialihkan ke LocalStorage & Supabase.');
    return false;
  }

  try {
    const docRef = getMadrasahDocRef();
    const modules = loadStoredModules();
    const materiBank = loadStoredMateriBank();
    const kopSurat = loadKopSurat();
    const ttd = loadTTD();
    const teachers = loadStoredTeachers();
    const customMapel = loadCustomMapel();
    const customTahunAjaran = loadCustomTahunAjaran();
    const activeTahunAjaran = loadActiveTahunAjaran();
    const teacherPin = loadTeacherPin();
    const customOgImage = loadCustomOgImage();

    // Sanitize large base64 strings if necessary to keep Firestore doc < 1MB
    const sanitizedOgImage = customOgImage && customOgImage.length > 500000 ? '' : customOgImage;
    const sanitizedKop = {
      ...kopSurat,
      logoUrl: (kopSurat.logoUrl && kopSurat.logoUrl.length > 500000) ? null : kopSurat.logoUrl
    };

    const payload: CloudAppData = {
      modules,
      materiBank,
      kopSurat: sanitizedKop,
      ttd,
      teachers,
      customMapel,
      customTahunAjaran,
      activeTahunAjaran,
      teacherPin,
      customOgImage: sanitizedOgImage,
      lastUpdated: new Date().toISOString()
    };

    await setDoc(docRef, payload, { merge: true });
    console.log(`✅ Data madrasah [${loadActiveMadrasahId()}] tersimpan di Cloud Database!`);
    return true;
  } catch (error: any) {
    const errStr = String(error?.message || error || '');
    if (error?.code === 'resource-exhausted' || errStr.includes('Quota limit exceeded') || errStr.includes('resource-exhausted')) {
      setQuotaExceeded();
      console.warn('⚠️ Firebase Firestore quota limit reached (Free Daily Write limit). App fallback to LocalStorage active.');
    } else {
      console.error('Gagal menyimpan data ke Cloud Database:', error);
    }
    return false;
  }
}

/**
 * Schedule a debounced push to Cloud Firestore.
 */
export function debouncedPushToCloud(delayMs: number = 200) {
  if (checkQuotaCooldown()) return;
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    pushLocalDataToCloud().catch(err => console.warn('Cloud sync push notice:', err));
  }, delayMs);
}

/**
 * Fetches the document from Cloud Firestore and updates local storage safely.
 */
export async function pullCloudDataToLocal(): Promise<boolean> {
  if (checkQuotaCooldown()) return false;
  try {
    const docRef = getMadrasahDocRef();
    const snapshot = await getDoc(docRef);
    if (snapshot.exists()) {
      const data = snapshot.data() as Partial<CloudAppData>;

      const localLastUpdatedStr = loadLastUpdated();
      const cloudLastUpdatedStr = data.lastUpdated || '';

      const localTime = localLastUpdatedStr ? new Date(localLastUpdatedStr).getTime() : 0;
      const cloudTime = cloudLastUpdatedStr ? new Date(cloudLastUpdatedStr).getTime() : 0;

      // If local data has a newer update timestamp than cloud, do not overwrite local storage. Push local data to Cloud.
      if (localTime > cloudTime && localLastUpdatedStr) {
        console.log('⚡ Local data is newer than Cloud data. Uploading local data to Cloud Database...');
        await pushLocalDataToCloud();
        return true;
      }

      applyCloudDataToLocal(data);
      return true;
    } else {
      // Document doesn't exist yet, seed cloud with initial local data if quota allows
      if (!checkQuotaCooldown()) {
        await pushLocalDataToCloud();
      }
      return true;
    }
  } catch (error: any) {
    const errStr = String(error?.message || error || '');
    if (error?.code === 'resource-exhausted' || errStr.includes('Quota limit exceeded') || errStr.includes('resource-exhausted')) {
      setQuotaExceeded();
      console.warn('⚠️ Firebase Firestore quota limit reached on pull. Using LocalStorage state.');
    } else {
      console.error('Gagal mengambil data dari Cloud Database:', error);
    }
    return false;
  }
}

/**
 * Applies cloud data into localStorage without triggering infinite loop pushes.
 */
export function applyCloudDataToLocal(data: Partial<CloudAppData>): void {
  isUpdatingFromCloud = true;
  try {
    if (Array.isArray(data.modules)) {
      const currentLocalModules = loadStoredModules();
      const mergedModulesMap = new Map<string, ModulAjarCinta>();

      // Populate cloud modules first
      data.modules.forEach(m => {
        if (m && m.id) mergedModulesMap.set(m.id, m);
      });

      // Preserve local modules if missing in cloud or if local version is newer
      currentLocalModules.forEach(m => {
        if (!m || !m.id) return;
        const cloudModule = mergedModulesMap.get(m.id);
        if (!cloudModule) {
          mergedModulesMap.set(m.id, m);
        } else {
          const localTime = m.updatedAt ? new Date(m.updatedAt).getTime() : 0;
          const cloudTime = cloudModule.updatedAt ? new Date(cloudModule.updatedAt).getTime() : 0;
          if (localTime >= cloudTime) {
            mergedModulesMap.set(m.id, m);
          }
        }
      });

      const finalModules = Array.from(mergedModulesMap.values());
      saveModules(finalModules, false);
    }
    if (Array.isArray(data.materiBank)) {
      saveMateriBank(data.materiBank, false);
    }
    if (data.kopSurat && typeof data.kopSurat === 'object') {
      saveKopSurat(data.kopSurat, false);
    }
    if (data.ttd && typeof data.ttd === 'object') {
      saveTTD(data.ttd, false);
    }
    if (Array.isArray(data.teachers)) {
      saveTeachers(data.teachers, false);
    }
    if (Array.isArray(data.customMapel)) {
      saveCustomMapel(data.customMapel, false);
    }
    if (Array.isArray(data.customTahunAjaran)) {
      saveCustomTahunAjaran(data.customTahunAjaran, false);
    }
    if (typeof data.activeTahunAjaran === 'string' && data.activeTahunAjaran.trim()) {
      saveActiveTahunAjaran(data.activeTahunAjaran, false);
    }
    if (typeof data.teacherPin === 'string' && data.teacherPin.trim()) {
      saveTeacherPin(data.teacherPin, false);
    }
    if (typeof data.customOgImage === 'string') {
      saveCustomOgImage(data.customOgImage, false);
    }
    if (data.lastUpdated) {
      setLastUpdatedTimestamp(data.lastUpdated);
    }
  } finally {
    setTimeout(() => {
      isUpdatingFromCloud = false;
    }, 500);
  }
}

/**
 * Subscribes to real-time changes in Firestore Cloud Database.
 * Any edits from other devices/browsers will immediately update local state.
 */
export function subscribeToCloudDatabase(onCloudUpdate: () => void): Unsubscribe {
  if (checkQuotaCooldown()) {
    console.warn('⚠️ Realtime Cloud Firestore listener: Quota cooldown active. Using LocalStorage state.');
    return () => {};
  }
  return onSnapshot(
    getMadrasahDocRef(),
    (snapshot) => {
      if (snapshot.exists() && !isUpdatingFromCloud) {
        if (snapshot.metadata.hasPendingWrites) {
          return;
        }

        const data = snapshot.data() as Partial<CloudAppData>;

        const localLastUpdatedStr = loadLastUpdated();
        const cloudLastUpdatedStr = data.lastUpdated || '';

        const localTime = localLastUpdatedStr ? new Date(localLastUpdatedStr).getTime() : 0;
        const cloudTime = cloudLastUpdatedStr ? new Date(cloudLastUpdatedStr).getTime() : 0;

        if (localTime > cloudTime && localLastUpdatedStr) {
          console.log('⚡ Local storage is newer than Cloud snapshot. Syncing local state to Cloud...');
          pushLocalDataToCloud().catch(err => console.warn('Cloud sync push notice:', err));
          return;
        }

        applyCloudDataToLocal(data);
        onCloudUpdate();
      }
    },
    (error) => {
      const errStr = String(error?.message || error || '');
      if (error?.code === 'resource-exhausted' || errStr.includes('Quota limit exceeded') || errStr.includes('resource-exhausted')) {
        setQuotaExceeded();
        console.warn('⚠️ Realtime Cloud Firestore listener: Quota harian terlampaui. Menggunakan data lokal (LocalStorage).');
      } else {
        console.warn('Realtime Cloud Firestore listener notice:', error);
      }
    }
  );
}

const SUPERADMIN_DOC_REF = () => doc(db, 'app_settings', 'global_superadmin_config');

export async function pushSuperAdminCredentialsToCloud(config?: SupabaseConfig, apiKey?: string): Promise<boolean> {
  try {
    const docRef = SUPERADMIN_DOC_REF();
    const currentCfg = config || loadSupabaseConfig();
    const currentKey = apiKey !== undefined ? apiKey : loadApiKey();

    const payload: any = {
      updatedAt: new Date().toISOString()
    };

    if (currentCfg && (currentCfg.supabaseUrl || currentCfg.supabaseAnonKey)) {
      payload.supabaseConfig = currentCfg;
    }
    if (currentKey && currentKey.trim()) {
      payload.apiKey = currentKey.trim();
    }

    await setDoc(docRef, payload, { merge: true });
    console.log('✅ Super Admin credentials pushed to Cloud Firestore successfully!');
    return true;
  } catch (err) {
    console.warn('Could not push superadmin credentials to cloud:', err);
    return false;
  }
}

export async function pullSuperAdminCredentialsFromCloud(): Promise<{ supabaseConfig?: SupabaseConfig; apiKey?: string } | null> {
  try {
    const docRef = SUPERADMIN_DOC_REF();
    const snapshot = await getDoc(docRef);
    if (snapshot.exists()) {
      const data = snapshot.data();
      const config = data?.supabaseConfig as SupabaseConfig | undefined;
      const key = data?.apiKey as string | undefined;

      if (config && (config.supabaseUrl || config.supabaseAnonKey)) {
        saveSupabaseConfig({ ...DEFAULT_SUPABASE_CONFIG, ...config, isEnabled: true });
      }
      if (key && key.trim()) {
        saveApiKey(key.trim());
      }
      return { supabaseConfig: config, apiKey: key };
    }
  } catch (err) {
    console.warn('Could not pull superadmin credentials from cloud:', err);
  }
  return null;
}
