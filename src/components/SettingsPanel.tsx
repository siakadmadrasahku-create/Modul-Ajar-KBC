import React, { useState, useEffect } from 'react';
import { KopSuratSettings, TTDSettings, SupabaseConfig, DEFAULT_TAHUN_AJARAN_OPTIONS, MadrasahItem } from '../types';
import { safeFetchJson } from '../utils/apiHelper';
import defaultOgBadgeImage from '../assets/images/og_badge_jaenal_inside_1784949367744.jpg';
import {
  exportAllAppDataJson,
  importAppDataJson,
  loadActiveTahunAjaran,
  saveActiveTahunAjaran,
  loadCustomTahunAjaran,
  saveCustomTahunAjaran,
  loadTeacherPin,
  saveTeacherPin,
  loadCustomOgImage,
  saveCustomOgImage,
  loadSupabaseConfig,
  saveSupabaseConfig,
  loadMadrasahList,
  saveActiveMadrasahId,
  getActiveMadrasah
} from '../utils/storage';
import { pushLocalDataToCloud, pullCloudDataToLocal, clearQuotaCooldown } from '../utils/firebaseSync';
import {
  testSupabaseConnection,
  pushDataToSupabase,
  pullDataFromSupabase
} from '../utils/supabaseSync';
import {
  FileText,
  Upload,
  Image as ImageIcon,
  CheckCircle,
  Key,
  PenTool,
  Save,
  Trash2,
  Eye,
  EyeOff,
  Sparkles,
  Info,
  Download,
  Database,
  Laptop,
  AlertTriangle,
  RefreshCw,
  Calendar,
  Plus,
  Lock,
  ShieldCheck,
  KeyRound,
  Share2,
  Globe,
  Copy,
  ExternalLink,
  UploadCloud,
  RotateCcw,
  Layers,
  Zap,
  CheckCircle2,
  Server,
  Building2,
  School,
  Crown,
  ChevronRight,
  MapPin,
  Phone,
  Hash
} from 'lucide-react';

interface SettingsPanelProps {
  kopSurat: KopSuratSettings;
  onSaveKopSurat: (kop: KopSuratSettings) => void;
  ttd: TTDSettings;
  onSaveTTD: (ttd: TTDSettings) => void;
  apiKey: string;
  onSaveApiKey: (key: string) => void;
  onSaveActiveTahun?: (tahun: string) => void;
  onDataRestored?: () => void;
  onOpenMadrasahModal?: () => void;
  activeMadrasah?: MadrasahItem;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  kopSurat,
  onSaveKopSurat,
  ttd,
  onSaveTTD,
  apiKey,
  onSaveApiKey,
  onSaveActiveTahun,
  onDataRestored,
  onOpenMadrasahModal,
  activeMadrasah
}) => {
  const [activeTab, setActiveTab] = useState<'madrasah' | 'kop' | 'ttd' | 'api' | 'tahun' | 'pin' | 'supabase' | 'backup' | 'og'>('madrasah');

  // Supabase Configuration State
  const [supabaseForm, setSupabaseForm] = useState<SupabaseConfig>(() => loadSupabaseConfig());
  const [showSupabaseKey, setShowSupabaseKey] = useState<boolean>(false);
  const [supabaseTesting, setSupabaseTesting] = useState<boolean>(false);
  const [supabaseSyncing, setSupabaseSyncing] = useState<boolean>(false);
  const [supabaseResult, setSupabaseResult] = useState<{ success: boolean; message: string } | null>(null);
  const [supabaseSavedMsg, setSupabaseSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setSupabaseForm(loadSupabaseConfig());
  }, [activeTab, apiKey]);

  const handleSaveSupabaseConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveSupabaseConfig(supabaseForm);
    setSupabaseSavedMsg('Pengaturan koneksi Akun Supabase berhasil disimpan!');
    setTimeout(() => setSupabaseSavedMsg(null), 3500);
  };

  const handleTestSupabase = async () => {
    setSupabaseTesting(true);
    setSupabaseResult(null);
    try {
      const res = await testSupabaseConnection(supabaseForm);
      setSupabaseResult(res);
    } catch (err: any) {
      setSupabaseResult({
        success: false,
        message: err.message || 'Gagal menguji koneksi Supabase.'
      });
    } finally {
      setSupabaseTesting(false);
    }
  };

  const handlePushSupabase = async () => {
    setSupabaseSyncing(true);
    setSupabaseResult(null);
    try {
      saveSupabaseConfig(supabaseForm);
      const res = await pushDataToSupabase(supabaseForm);
      setSupabaseResult(res);
      if (res.success) {
        setSupabaseForm(prev => ({ ...prev, lastSyncedAt: new Date().toISOString() }));
      }
    } catch (err: any) {
      setSupabaseResult({
        success: false,
        message: err.message || 'Gagal mengunggah data ke Supabase.'
      });
    } finally {
      setSupabaseSyncing(false);
    }
  };

  const handlePullSupabase = async () => {
    setSupabaseSyncing(true);
    setSupabaseResult(null);
    try {
      saveSupabaseConfig(supabaseForm);
      const res = await pullDataFromSupabase(supabaseForm);
      setSupabaseResult(res);
      if (res.success) {
        setSupabaseForm(prev => ({ ...prev, lastSyncedAt: new Date().toISOString() }));
        if (onDataRestored) onDataRestored();
      }
    } catch (err: any) {
      setSupabaseResult({
        success: false,
        message: err.message || 'Gagal memuat data dari Supabase.'
      });
    } finally {
      setSupabaseSyncing(false);
    }
  };

  // Teacher PIN State
  const [pinInput, setPinInput] = useState<string>(() => loadTeacherPin());
  const [showPinText, setShowPinText] = useState<boolean>(false);
  const [pinSavedMsg, setPinSavedMsg] = useState<string | null>(null);

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pinInput.trim();
    if (!trimmed) {
      setPinSavedMsg('PIN tidak boleh kosong!');
      setTimeout(() => setPinSavedMsg(null), 3000);
      return;
    }
    saveTeacherPin(trimmed);
    setPinSavedMsg(`PIN Mode Guru berhasil diperbarui menjadi: "${trimmed}"`);
    setTimeout(() => setPinSavedMsg(null), 3500);
  };

  // Active Tahun Ajaran & Options State
  const [activeTahun, setActiveTahun] = useState<string>(() => loadActiveTahunAjaran());
  const [customTahunList, setCustomTahunList] = useState<string[]>(() => loadCustomTahunAjaran());
  const [newTahunInput, setNewTahunInput] = useState('');
  const [tahunSaveMsg, setTahunSaveMsg] = useState<string | null>(null);

  const allTahunList = Array.from(new Set([...customTahunList, ...DEFAULT_TAHUN_AJARAN_OPTIONS]));

  const handleSelectActiveTahun = (val: string) => {
    setActiveTahun(val);
    saveActiveTahunAjaran(val);
    if (onSaveActiveTahun) onSaveActiveTahun(val);
    pushLocalDataToCloud().catch(err => console.error(err));
    setTahunSaveMsg(`Tahun ajaran aktif berhasil disimpan: ${val}`);
    setTimeout(() => setTahunSaveMsg(null), 3000);
  };

  // Custom Open Graph Image State
  const [customOgImage, setCustomOgImage] = useState<string>(() => loadCustomOgImage());
  const [ogUploadMsg, setOgUploadMsg] = useState<string | null>(null);
  const [ogUploading, setOgUploading] = useState<boolean>(false);
  const [ogCacheBuster, setOgCacheBuster] = useState<number>(Date.now());

  // Dynamically update document head favicon whenever custom icon/og image changes
  useEffect(() => {
    const faviconUrl = customOgImage || `/og-image-round.jpg?v=${ogCacheBuster}`;
    const iconLinks = document.querySelectorAll<HTMLLinkElement>("link[rel*='icon'], link[rel='apple-touch-icon']");
    iconLinks.forEach((link) => {
      link.href = faviconUrl;
    });
  }, [customOgImage, ogCacheBuster]);

  const handleOgFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Sila pilih berkas gambar yang valid (JPG, PNG, WEBP, ICO)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran gambar terlalu besar! Maksimal 5MB.');
      return;
    }

    setOgUploading(true);
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const base64Data = evt.target?.result as string;
      if (!base64Data) {
        setOgUploading(false);
        return;
      }

      try {
        saveCustomOgImage(base64Data);
        setCustomOgImage(base64Data);

        // Upload to server backend so /og-image-round.jpg & /favicon.ico serve it directly
        const res = await safeFetchJson<{ success: boolean; message?: string; error?: string }>('/api/custom-og-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageData: base64Data })
        });

        if (res.success) {
          setOgUploadMsg('Favicon tab browser & gambar Open Graph berhasil diperbarui!');
        } else {
          setOgUploadMsg(`Gambar disimpan secara lokal (${res.error || 'Server notice'})`);
        }
      } catch (err) {
        setOgUploadMsg('Gambar Favicon disimpan di penyimpanan browser lokal.');
      } finally {
        setOgUploading(false);
        setOgCacheBuster(Date.now());
        setTimeout(() => setOgUploadMsg(null), 4000);
      }
    };

    reader.readAsDataURL(file);
  };

  const handleResetOgImage = async () => {
    if (!confirm('Apakah Anda yakin ingin mengembalikan Favicon & Gambar Open Graph ke tampilan default sistem?')) return;

    setOgUploading(true);
    try {
      saveCustomOgImage('');
      setCustomOgImage('');

      await safeFetchJson('/api/custom-og-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' })
      });

      setOgUploadMsg('Favicon & Gambar Open Graph dikembalikan ke default sistem!');
    } catch (err) {
      setOgUploadMsg('Favicon & Gambar Open Graph dikembalikan ke default.');
    } finally {
      setOgUploading(false);
      setOgCacheBuster(Date.now());
      setTimeout(() => setOgUploadMsg(null), 4000);
    }
  };

  const handleDownloadOgImage = async () => {
    try {
      const imgTargetUrl = customOgImage || defaultOgBadgeImage;
      const response = await fetch(imgTargetUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = customOgImage ? 'og-image-custom.jpg' : 'og-image-round.jpg';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
    } catch (err) {
      const a = document.createElement('a');
      a.href = customOgImage || defaultOgBadgeImage;
      a.download = 'og-image-round.jpg';
      a.target = '_blank';
      a.click();
    }
  };

  const handleAddTahunInSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTahunInput.trim();
    if (!trimmed) return;
    if (allTahunList.includes(trimmed)) {
      setTahunSaveMsg(`Tahun ajaran "${trimmed}" sudah ada.`);
      setTimeout(() => setTahunSaveMsg(null), 3000);
      return;
    }
    const updated = [trimmed, ...customTahunList];
    setCustomTahunList(updated);
    saveCustomTahunAjaran(updated);
    setActiveTahun(trimmed);
    saveActiveTahunAjaran(trimmed);
    if (onSaveActiveTahun) onSaveActiveTahun(trimmed);
    pushLocalDataToCloud().catch(err => console.error(err));
    setNewTahunInput('');
    setTahunSaveMsg(`Tahun ajaran baru "${trimmed}" ditambahkan & disimpan sebagai tahun aktif!`);
    setTimeout(() => setTahunSaveMsg(null), 3500);
  };

  // Backup & Restore State
  const [backupStatus, setBackupStatus] = useState<{ success?: boolean; message?: string } | null>(null);

  // Cloud Database Sync State
  const [cloudSyncing, setCloudSyncing] = useState<boolean>(false);
  const [cloudMsg, setCloudMsg] = useState<{ success: boolean; message: string } | null>(null);

  const handleManualPushCloud = async () => {
    setCloudSyncing(true);
    setCloudMsg(null);
    clearQuotaCooldown();
    try {
      const ok = await pushLocalDataToCloud();
      if (ok) {
        setCloudMsg({
          success: true,
          message: 'Seluruh data aplikasi berhasil disinkronkan dan disimpan aman ke Cloud Database!'
        });
      } else {
        setCloudMsg({
          success: false,
          message: 'Gagal mengunggah data ke Cloud Database.'
        });
      }
    } catch (err: any) {
      setCloudMsg({
        success: false,
        message: err.message || 'Terjadi kesalahan saat menyambung ke Cloud Database.'
      });
    } finally {
      setCloudSyncing(false);
      setTimeout(() => setCloudMsg(null), 4000);
    }
  };

  const handleManualPullCloud = async () => {
    setCloudSyncing(true);
    setCloudMsg(null);
    clearQuotaCooldown();
    try {
      const ok = await pullCloudDataToLocal();
      if (ok) {
        setCloudMsg({
          success: true,
          message: 'Data terbaru berhasil dimuat dari Cloud Database!'
        });
        if (onDataRestored) onDataRestored();
      } else {
        setCloudMsg({
          success: false,
          message: 'Gagal memuat data dari Cloud Database.'
        });
      }
    } catch (err: any) {
      setCloudMsg({
        success: false,
        message: err.message || 'Gagal tersambung ke Cloud Database.'
      });
    } finally {
      setCloudSyncing(false);
      setTimeout(() => setCloudMsg(null), 4000);
    }
  };

  const handleDownloadBackup = () => {
    try {
      const jsonStr = exportAllAppDataJson();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `Cadangan_KBC_MI_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupStatus({
        success: true,
        message: 'Berkas cadangan (.json) berhasil diunduh! Anda dapat menyimpannya di Google Drive, Flashdisk, atau mengirimnya via WhatsApp untuk dipulihkan di komputer/HP lain.'
      });
    } catch (err: any) {
      setBackupStatus({
        success: false,
        message: 'Gagal mengunduh cadangan data: ' + err.message
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      const res = importAppDataJson(content);
      setBackupStatus({
        success: res.success,
        message: res.message
      });

      if (res.success) {
        setTimeout(() => {
          if (onDataRestored) {
            onDataRestored();
          } else {
            window.location.reload();
          }
        }, 1200);
      }
    };
    reader.readAsText(file);
  };

  // Kop State
  const [kopForm, setKopForm] = useState<KopSuratSettings>(kopSurat);
  const [kopSaved, setKopSaved] = useState<boolean>(false);

  // TTD State
  const [ttdForm, setTtdForm] = useState<TTDSettings>(ttd);
  const [ttdSaved, setTtdSaved] = useState<boolean>(false);

  useEffect(() => {
    setKopForm(kopSurat);
  }, [kopSurat]);

  useEffect(() => {
    setTtdForm(ttd);
  }, [ttd]);

  // API Key State
  const [keyInput, setKeyInput] = useState<string>(apiKey);
  const [showKey, setShowKey] = useState<boolean>(false);
  const [keySaved, setKeySaved] = useState<boolean>(false);
  const [testingKey, setTestingKey] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Handle Logo Upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 3 * 1024 * 1024) {
        alert('Ukuran file logo terlalu besar. Maksimal 3MB.');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setKopForm(prev => ({ ...prev, logoUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveKop = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveKopSurat(kopForm);
    setKopSaved(true);
    setTimeout(() => setKopSaved(false), 3000);
  };

  const handleSaveTTD = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTTD(ttdForm);
    setTtdSaved(true);
    setTimeout(() => setTtdSaved(false), 3000);
  };

  const handleSaveApi = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveApiKey(keyInput);
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 3000);
  };

  const handleTestKey = async () => {
    setTestingKey(true);
    setTestResult(null);
    try {
      const data = await safeFetchJson<{ success: boolean; message?: string; error?: string }>('/api/test-api-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': keyInput
        },
        body: JSON.stringify({ userApiKey: keyInput })
      });

      if (data.success) {
        setTestResult({
          success: true,
          message: data.message || 'Koneksi API Key Gemini AI Berhasil! Kunci API aktif dan siap digunakan.'
        });
      } else {
        setTestResult({
          success: false,
          message: data.error || 'Gagal terhubung ke Gemini AI.'
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Koneksi ke server backend gagal.'
      });
    } finally {
      setTestingKey(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50 text-slate-800">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 p-5 rounded-2xl text-white shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <div className="bg-white/20 p-2 rounded-xl backdrop-blur-md">
              <PenTool className="w-5 h-5 text-emerald-100" />
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Pengaturan Modul Ajar & Sistem</h2>
          </div>
          <p className="text-xs text-emerald-100/90 leading-relaxed max-w-2xl">
            Kelola Kop Surat Resmi Madrasah, Data Penandatangan TTD, Kunci API Gemini AI, Tahun Ajaran Aktif, Keamanan PIN, dan Cadangan Data Aplikasi.
          </p>
        </div>
        <div className="bg-white/15 border border-white/20 px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center space-x-1.5 shrink-0 backdrop-blur-xs">
          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
          <span>TA Aktif: {activeTahun}</span>
        </div>
      </div>

      {/* Main Container Card for Navigation & Settings Content */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Modern Tab Bar Container */}
        <div className="bg-slate-100/90 p-2 border-b border-slate-200">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-1.5">
            <button
              onClick={() => setActiveTab('madrasah')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'madrasah'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Building2 className={`w-4 h-4 ${activeTab === 'madrasah' ? 'text-white' : 'text-emerald-600'}`} />
              <span className="truncate">Profil Madrasah</span>
            </button>

            <button
              onClick={() => setActiveTab('kop')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'kop'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <FileText className={`w-4 h-4 ${activeTab === 'kop' ? 'text-white' : 'text-emerald-600'}`} />
              <span className="truncate">Kop Surat</span>
            </button>

            <button
              onClick={() => setActiveTab('ttd')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'ttd'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <PenTool className={`w-4 h-4 ${activeTab === 'ttd' ? 'text-white' : 'text-emerald-600'}`} />
              <span className="truncate">Penandatangan</span>
            </button>

            <button
              onClick={() => setActiveTab('api')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'api'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Key className={`w-4 h-4 ${activeTab === 'api' ? 'text-white' : 'text-amber-500'}`} />
              <span className="truncate">API Key AI</span>
            </button>

            <button
              onClick={() => setActiveTab('tahun')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'tahun'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Calendar className={`w-4 h-4 ${activeTab === 'tahun' ? 'text-white' : 'text-teal-600'}`} />
              <span className="truncate">Tahun Ajaran</span>
            </button>

            <button
              onClick={() => setActiveTab('pin')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'pin'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Lock className={`w-4 h-4 ${activeTab === 'pin' ? 'text-white' : 'text-violet-600'}`} />
              <span className="truncate">PIN Guru</span>
            </button>

            <button
              onClick={() => setActiveTab('supabase')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'supabase'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Server className={`w-4 h-4 ${activeTab === 'supabase' ? 'text-white' : 'text-emerald-600'}`} />
              <span className="truncate">Akun Supabase</span>
            </button>

            <button
              onClick={() => setActiveTab('backup')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'backup'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Database className={`w-4 h-4 ${activeTab === 'backup' ? 'text-white' : 'text-cyan-600'}`} />
              <span className="truncate">Cadangan</span>
            </button>

            <button
              onClick={() => setActiveTab('og')}
              className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all flex items-center justify-center space-x-1.5 ${
                activeTab === 'og'
                  ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-500/20 scale-[1.02]'
                  : 'bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900 border border-slate-200/80'
              }`}
            >
              <Share2 className={`w-4 h-4 ${activeTab === 'og' ? 'text-white' : 'text-emerald-600'}`} />
              <span className="truncate">Favicon & OG Logo</span>
            </button>
          </div>
        </div>

        {/* Tab Active Content Area */}
        <div className="p-4 sm:p-6 bg-slate-50">

      {/* Tab Content 0: Pengaturan Profil Madrasah */}
      {activeTab === 'madrasah' && (
        <div className="space-y-5 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                <Building2 className="w-4 h-4 text-emerald-600" />
                <span>Pengaturan & Profil Madrasah</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola identitas madrasah, NSM/NPSM, alamat resmi, dan manajemen multi-madrasah.
              </p>
            </div>
            {onOpenMadrasahModal && (
              <button
                type="button"
                onClick={onOpenMadrasahModal}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center space-x-1.5 shrink-0"
              >
                <Building2 className="w-4 h-4" />
                <span>Buka Pengelola Madrasah / Multi-Tenant</span>
              </button>
            )}
          </div>

          {/* Active Madrasah Overview Card */}
          <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white rounded-2xl p-5 space-y-4 shadow-md border border-slate-700">
            <div className="flex items-start justify-between flex-wrap gap-3">
              <div className="flex items-center space-x-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                  <School className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="bg-emerald-500/30 text-emerald-200 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                      MADRASAH AKTIF
                    </span>
                    {activeMadrasah?.akreditasi && (
                      <span className="bg-amber-400/20 text-amber-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-amber-400/30">
                        Akreditasi {activeMadrasah.akreditasi}
                      </span>
                    )}
                  </div>
                  <h4 className="text-base sm:text-lg font-black text-white mt-1">
                    {activeMadrasah?.nama || kopSurat.namaMadrasah || "MI Ma'arif NU 2 Sanggreman"}
                  </h4>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-700/80">
              <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/60">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">NSM / Kode Madrasah</span>
                <span className="font-mono font-bold text-slate-100 text-xs">
                  {activeMadrasah?.kodeMadrasah || kopSurat.kontakMadrasah || '-'}
                </span>
              </div>
              <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/60">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Kota / Kabupaten</span>
                <span className="font-bold text-slate-100 text-xs">
                  {activeMadrasah?.kotaKabupaten || kopSurat.alamatMadrasah || '-'}
                </span>
              </div>
              <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700/60">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Status Sekolah</span>
                <span className="font-bold text-slate-100 text-xs">
                  {activeMadrasah?.statusSekolah || 'Swasta (LP Ma\'arif NU)'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <p className="text-slate-300 text-[11px]">
                <strong className="text-slate-100">Alamat:</strong> {activeMadrasah?.alamatLengkap || kopSurat.alamatMadrasah || '-'}
              </p>
            </div>
          </div>

          {/* Quick Notice Card */}
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 space-y-2">
            <h4 className="font-bold flex items-center space-x-1.5 text-emerald-950">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Multi-Tenant Madrasah System (Aman & Terisolasi)</span>
            </h4>
            <p className="text-emerald-800 leading-relaxed text-[11px]">
              Setiap madrasah terdaftar memiliki basis data modul ajar dan guru tersendiri. Sebagai Admin/Guru Madrasah, Anda hanya melihat profil madrasah Anda sendiri. Pengelola/Super Admin dapat beralih ke madrasah lain secara aman menggunakan PIN Super Admin.
            </p>
            {onOpenMadrasahModal && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenMadrasahModal}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-colors inline-flex items-center space-x-1"
                >
                  <span>Kelola Daftar & Profil Madrasah</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Content 1: Kop Surat & Logo */}
      {activeTab === 'kop' && (
        <form onSubmit={handleSaveKop} className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <ImageIcon className="w-4 h-4 text-emerald-600" />
              <span>Format Kop Surat Resmi Madrasah</span>
            </h3>
            {kopSaved && (
              <span className="text-xs bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-full flex items-center space-x-1 font-bold animate-pulse">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>Kop Surat Tersimpan!</span>
              </span>
            )}
          </div>

          {/* Logo Upload Section */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 block">Logo Madrasah / Kementerian Agama</label>
            <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 sm:space-x-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="w-20 h-20 bg-white rounded-xl border border-slate-300 flex items-center justify-center overflow-hidden relative shrink-0 shadow-2xs">
                {kopForm.logoUrl ? (
                  <img src={kopForm.logoUrl} alt="Logo Madrasah" className="w-full h-full object-contain p-1" />
                ) : (
                  <ImageIcon className="w-8 h-8 text-slate-400" />
                )}
              </div>
              <div className="space-y-2 flex-1 w-full text-center sm:text-left">
                <p className="text-[11px] text-slate-500">
                  Upload logo resmi (PNG/JPG maks 3MB). Logo akan muncul di bagian header Kop Surat dokumen Modul Ajar.
                </p>
                <div className="flex items-center justify-center sm:justify-start space-x-2">
                  <label className="cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3 py-1.5 rounded-lg flex items-center space-x-1.5 font-bold transition-all shadow-xs">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Unggah Logo</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  {kopForm.logoUrl && (
                    <button
                      type="button"
                      onClick={() => setKopForm(prev => ({ ...prev, logoUrl: null }))}
                      className="bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs px-3 py-1.5 rounded-lg flex items-center space-x-1 transition-all border border-rose-200 font-semibold"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Form Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-slate-700 font-bold block">Nama Kantor Kemenag / Dinas</label>
              <input
                type="text"
                value={kopForm.namaKantor}
                onChange={e => setKopForm({ ...kopForm, namaKantor: e.target.value })}
                placeholder="misal: LEMBAGA PENDIDIKAN MA'ARIF NU BANYUMAS"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-slate-700 font-bold block">Nama Madrasah / Sekolah</label>
              <input
                type="text"
                value={kopForm.namaMadrasah}
                onChange={e => setKopForm({ ...kopForm, namaMadrasah: e.target.value })}
                placeholder="misal: MADRASAH IBTIDAIYAH NEGERI 1 BANYUMAS"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-emerald-800 font-bold focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-slate-700 font-bold block">Alamat Lengkap Madrasah</label>
              <input
                type="text"
                value={kopForm.alamatMadrasah}
                onChange={e => setKopForm({ ...kopForm, alamatMadrasah: e.target.value })}
                placeholder="misal: Jl. Pemuda No. 12, Purwokerto, Jawa Tengah"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-slate-700 font-bold block">Kontak (Telepon / Email)</label>
              <input
                type="text"
                value={kopForm.kontakMadrasah}
                onChange={e => setKopForm({ ...kopForm, kontakMadrasah: e.target.value })}
                placeholder="misal: Telp: (0281) 635123 | Email: min1banyumas@kemenag.go.id"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div className="space-y-1">
              <label className="text-slate-700 font-bold block">Website Madrasah</label>
              <input
                type="text"
                value={kopForm.website}
                onChange={e => setKopForm({ ...kopForm, website: e.target.value })}
                placeholder="misal: www.min1banyumas.sch.id"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Live Kop Preview Box */}
          <div className="space-y-1 pt-2">
            <span className="text-[11px] text-slate-500 font-bold">Pratinjau Kop Surat Dokumen:</span>
            <div className="bg-white text-black p-4 rounded-xl border border-slate-300 text-center font-serif text-xs space-y-1 shadow-2xs">
              <div className="flex items-center justify-center space-x-3">
                {kopForm.logoUrl && (
                  <img src={kopForm.logoUrl} alt="Logo" className="w-12 h-12 object-contain" />
                )}
                <div>
                  <h5 className="font-bold uppercase text-[11px] text-slate-800 leading-tight">
                    {kopForm.namaKantor || "LEMBAGA PENDIDIKAN MA'ARIF NU BANYUMAS"}
                  </h5>
                  <h3 className="font-extrabold uppercase text-xs text-emerald-900 leading-tight">
                    {kopForm.namaMadrasah || 'MADRASAH IBTIDAIYAH NEGERI 1 BANYUMAS'}
                  </h3>
                  <p className="text-[9px] font-sans text-slate-600 mt-0.5">
                    {kopForm.alamatMadrasah} | {kopForm.kontakMadrasah}
                  </p>
                </div>
              </div>
              <div className="border-b-2 border-black pt-2"></div>
              <div className="border-b border-black -mt-0.5"></div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-2 transition-all shadow-xs mt-2"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Pengaturan Kop Surat</span>
          </button>
        </form>
      )}

      {/* Tab Content 2: Penandatangan TTD */}
      {activeTab === 'ttd' && (
        <form onSubmit={handleSaveTTD} className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <PenTool className="w-4 h-4 text-emerald-600" />
              <span>Data Penandatangan Dokumen Modul Ajar</span>
            </h3>
            {ttdSaved && (
              <span className="text-xs bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-full flex items-center space-x-1 animate-pulse font-bold">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>Data TTD Tersimpan!</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-slate-700 font-bold block">Tempat & Tanggal Penetapan</label>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={ttdForm.tempatPenetapan}
                  onChange={e => setTtdForm({ ...ttdForm, tempatPenetapan: e.target.value })}
                  placeholder="misal: Rawalo"
                  className="w-1/2 bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="text"
                  value={ttdForm.tanggalPenetapan}
                  onChange={e => setTtdForm({ ...ttdForm, tanggalPenetapan: e.target.value })}
                  placeholder="misal: 24 Juli 2026"
                  className="w-1/2 bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Kepala Madrasah Section */}
            <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <h4 className="font-extrabold text-slate-900 text-xs flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>Kepala Madrasah</span>
              </h4>
              <div className="space-y-1.5">
                <div>
                  <label className="text-slate-600 font-semibold text-[11px] block">Nama Lengkap & Gelar</label>
                  <input
                    type="text"
                    value={ttdForm.kepalaMadrasahNama}
                    onChange={e => setTtdForm({ ...ttdForm, kepalaMadrasahNama: e.target.value })}
                    placeholder="misal: Siti Rochimah, S.Pd.I."
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-bold focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-semibold text-[11px] block">NIP Kepala Madrasah</label>
                  <input
                    type="text"
                    value={ttdForm.kepalaMadrasahNIP}
                    onChange={e => setTtdForm({ ...ttdForm, kepalaMadrasahNIP: e.target.value })}
                    placeholder="misal: 19780512 200501 2 006"
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Guru Kelas / Mapel Section */}
            <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <h4 className="font-extrabold text-slate-900 text-xs flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                <span>Guru Kelas / Penyusun</span>
              </h4>
              <div className="space-y-1.5">
                <div>
                  <label className="text-slate-600 font-semibold text-[11px] block">Nama Lengkap & Gelar</label>
                  <input
                    type="text"
                    value={ttdForm.guruKelasNama}
                    onChange={e => setTtdForm({ ...ttdForm, guruKelasNama: e.target.value })}
                    placeholder="misal: Jaenal Maskun, S.Pd.I."
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-bold focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-semibold text-[11px] block">NIP Guru</label>
                  <input
                    type="text"
                    value={ttdForm.guruKelasNIP}
                    onChange={e => setTtdForm({ ...ttdForm, guruKelasNIP: e.target.value })}
                    placeholder="misal: 19850314 201001 1 012"
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="text-slate-600 font-semibold text-[11px] block">Jabatan Guru</label>
                  <input
                    type="text"
                    value={ttdForm.jabatanGuru}
                    onChange={e => setTtdForm({ ...ttdForm, jabatanGuru: e.target.value })}
                    placeholder="misal: Guru Kelas III / Penyusun"
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-slate-900 font-medium focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Live TTD Preview Box */}
          <div className="space-y-1 pt-2">
            <span className="text-[11px] text-slate-500 font-bold">Pratinjau Blok TTD di Akhir Modul:</span>
            <div className="bg-white text-black p-4 rounded-xl border border-slate-300 text-xs shadow-2xs">
              <div className="text-right text-[11px] text-slate-700 mb-4">
                {ttdForm.tempatPenetapan || 'Banyumas'}, {ttdForm.tanggalPenetapan || '24 Juli 2026'}
              </div>
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <p className="font-semibold text-slate-800 text-[11px]">Mengetahui,</p>
                  <p className="font-semibold text-slate-800 text-[11px]">Kepala Madrasah</p>
                  <div className="h-14"></div>
                  <p className="font-bold text-slate-900 underline">{ttdForm.kepalaMadrasahNama || 'Nama Kepala Madrasah'}</p>
                  <p className="text-[10px] text-slate-700">NIP. {ttdForm.kepalaMadrasahNIP || '-'}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 text-[11px]">Penyusun,</p>
                  <p className="font-semibold text-slate-800 text-[11px]">{ttdForm.jabatanGuru || 'Guru Kelas'}</p>
                  <div className="h-14"></div>
                  <p className="font-bold text-slate-900 underline">{ttdForm.guruKelasNama || 'Nama Guru'}</p>
                  <p className="text-[10px] text-slate-700">NIP. {ttdForm.guruKelasNIP || '-'}</p>
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-2 transition-all shadow-xs mt-2"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Data Penandatangan TTD</span>
          </button>
        </form>
      )}

      {/* Tab Content 3: API Key */}
      {activeTab === 'api' && (
        <form onSubmit={handleSaveApi} className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Key className="w-4 h-4 text-emerald-600" />
              <span>Konfigurasi API Key Gemini AI</span>
            </h3>
            {keySaved && (
              <span className="text-xs bg-emerald-100 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-full flex items-center space-x-1 font-bold animate-pulse">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>API Key Tersimpan!</span>
              </span>
            )}
          </div>

          <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl text-xs text-slate-700 space-y-1.5">
            <div className="flex items-start space-x-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-emerald-900">Generasi Tercepat & Akurat</p>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Aplikasi ini menggunakan model AI Gemini 3.6 Flash untuk teks penyusunan modul lengkap 7 seksi dan Gemini 3.1 Flash Lite Image untuk pembuatan ilustrasi visual media digital. Jika Anda memasukkan API Key khusus di sini, aplikasi akan memprioritaskan API Key Anda. Jika dikosongkan, backend akan menggunakan API Key bawaan lingkungan.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 block">Kunci API Gemini (Gemini API Key)</label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={keyInput}
                onChange={e => setKeyInput(e.target.value)}
                placeholder="misal: AIzaSy..."
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-xs text-slate-900 pr-10 focus:outline-none focus:border-emerald-500 font-mono font-medium"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {testResult && (
            <div
              className={`p-3 rounded-xl text-xs flex items-start space-x-2 font-medium ${
                testResult.success
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-rose-100 text-rose-900 border border-rose-300'
              }`}
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="flex items-center space-x-2 pt-2">
            <button
              type="submit"
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-2 transition-all shadow-xs"
            >
              <Save className="w-4 h-4" />
              <span>Simpan API Key</span>
            </button>
            <button
              type="button"
              onClick={handleTestKey}
              disabled={testingKey}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-1.5 transition-all border border-slate-300 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>{testingKey ? 'Menguji...' : 'Uji Koneksi'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Tab Content 4: Tahun Ajaran Aktif */}
      {activeTab === 'tahun' && (
        <div className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>Pengaturan Tahun Ajaran Aktif (Global Default)</span>
            </h3>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-xs space-y-2 text-slate-700">
            <p className="font-bold text-slate-900 text-xs flex items-center space-x-1.5">
              <span>📌 Tahun Ajaran Aktif Berlakunya Statis</span>
            </p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Tahun ajaran yang Anda pilih di bawah ini akan digunakan secara otomatis sebagai **default bawaan** di seluruh formulir pembuatan modul ajar baru (Mode AI & Manual) serta Bank Materi. Anda cukup mengubahnya sekali di sini saat terjadi pergantian tahun pelajaran baru.
            </p>
          </div>

          {tahunSaveMsg && (
            <div className="p-3 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-bold">{tahunSaveMsg}</span>
            </div>
          )}

          {/* Active Year Selection */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <label className="text-xs font-bold text-slate-700 block">
              Pilih Tahun Ajaran Aktif Saat Ini:
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-2 sm:space-y-0 sm:space-x-3">
              <select
                value={activeTahun}
                onChange={e => handleSelectActiveTahun(e.target.value)}
                className="flex-1 bg-white border border-emerald-500 rounded-xl px-3.5 py-2.5 text-xs font-bold text-emerald-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 shadow-2xs"
              >
                {allTahunList.map((t, idx) => (
                  <option key={idx} value={t} className="bg-white text-slate-900">
                    Tahun Ajaran: {t} {t === activeTahun ? '(AKTIF)' : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleSelectActiveTahun(activeTahun)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs flex items-center justify-center space-x-1.5 shadow-md shrink-0 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Tahun Ajaran</span>
              </button>
            </div>
            <div className="bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold px-3 py-2 rounded-xl text-xs flex items-center space-x-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Status Terpasang: Tahun Ajaran {activeTahun} (AKTIF)</span>
            </div>
          </div>

          {/* Form Add New Dynamic Academic Year */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <label className="text-xs font-bold text-slate-700 block flex items-center space-x-1.5">
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>Tambah Opsi Tahun Ajaran Baru (Dinamis)</span>
            </label>
            <form onSubmit={handleAddTahunInSettings} className="flex items-center space-x-2">
              <input
                type="text"
                value={newTahunInput}
                onChange={e => setNewTahunInput(e.target.value)}
                placeholder="misal: 2028/2029, 2029/2030"
                className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 font-bold"
              />
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl text-xs transition-all shadow-xs shrink-0 flex items-center space-x-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah & Aktifkan</span>
              </button>
            </form>
            <p className="text-[10px] text-slate-500">
              Format: YYYY/YYYY (Contoh: 2028/2029). Tahun ajaran baru akan otomatis tersimpan dan tersedia di seluruh dropdown aplikasi.
            </p>
          </div>

          {/* List of Registered Academic Years */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
            <label className="text-xs font-bold text-slate-700 block">
              Daftar Tahun Ajaran Terdaftar di Sistem:
            </label>
            <div className="flex flex-wrap gap-2 pt-1">
              {allTahunList.map((t, idx) => {
                const isActive = t === activeTahun;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectActiveTahun(t)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center space-x-1.5 ${
                      isActive
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{t}</span>
                    {isActive && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* Tab Content 5: PIN Mode Guru */}
      {activeTab === 'pin' && (
        <div className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Pengaturan PIN Keamanan Mode Guru</span>
            </h3>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            PIN ini digunakan untuk mengunci Dashboard Guru ketika Anda membagikan link kuis atau membuka tampilan Mode Siswa. Siswa tidak dapat mengakses menu pembuat modul atau data guru tanpa memasukkan PIN ini.
          </p>

          {pinSavedMsg && (
            <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs px-3.5 py-2.5 rounded-xl flex items-center space-x-2 font-bold animate-fadeIn">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{pinSavedMsg}</span>
            </div>
          )}

          <form onSubmit={handleSavePin} className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="space-y-2 max-w-sm">
              <label className="text-xs font-bold text-slate-700 block flex items-center space-x-1.5">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                <span>PIN Akses Dashboard Guru:</span>
              </label>
              <div className="relative">
                <input
                  type={showPinText ? 'text' : 'password'}
                  value={pinInput}
                  onChange={e => setPinInput(e.target.value)}
                  placeholder="Masukkan PIN Baru (misal: 1234)..."
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-bold tracking-widest text-slate-900 focus:outline-none focus:border-emerald-500 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPinText(!showPinText)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPinText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Default PIN saat ini adalah <code className="bg-slate-200 px-1.5 py-0.5 rounded text-emerald-800 font-bold border border-slate-300">1234</code>. Anda dapat menggantinya sesuai keinginan.
              </p>
            </div>

            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs flex items-center space-x-2 transition-all shadow-xs"
            >
              <Save className="w-4 h-4" />
              <span>Simpan PIN Guru</span>
            </button>
          </form>

          <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-200 text-xs text-slate-700 space-y-1.5">
            <p className="font-bold text-emerald-900 flex items-center space-x-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              <span>Bagaimana Mode Siswa Bekerja?</span>
            </p>
            <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-600 pl-1">
              <li>Saat Anda membagikan link kuis ke siswa (menggunakan tombol <strong>Salin Link Kuis Siswa</strong>), siswa langsung berada dalam tampilan kuis.</li>
              <li>Jika siswa menekan tombol <strong>Mode Guru</strong>, sistem akan meminta PIN ini terlebih dahulu.</li>
              <li>Selama PIN belum diisi dengan benar, Dashboard Guru, Modul Ajar, dan Pengaturan tetap aman terproteksi.</li>
            </ul>
          </div>
        </div>
      )}

      {/* Tab Content 5.5: Dynamic Supabase Connection */}
      {activeTab === 'supabase' && (
        <div className="space-y-5 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 pb-3 gap-2">
            <div className="flex items-center space-x-2">
              <div className="bg-emerald-100 p-2 rounded-xl text-emerald-700">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Integrasi & Keterhubungan Akun Supabase (Dynamic)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Hubungkan database aplikasi ini dengan proyek Supabase pribadi Anda secara dinamis.
                </p>
              </div>
            </div>

            <div className="shrink-0">
              {supabaseForm.supabaseUrl && supabaseForm.supabaseAnonKey ? (
                <span className="inline-flex items-center space-x-1.5 bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs px-3 py-1 rounded-full font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Proyek Terkonfigurasi</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1.5 bg-amber-100 text-amber-800 border border-amber-300 text-xs px-3 py-1 rounded-full font-bold">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Belum Terkonfigurasi</span>
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveSupabaseConfig} className="space-y-4">
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-4">
              {/* URL Supabase */}
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1">
                  1. Supabase Project URL
                </label>
                <input
                  type="url"
                  placeholder="Contoh: https://xyzprojectid.supabase.co"
                  value={supabaseForm.supabaseUrl}
                  onChange={(e) => setSupabaseForm(prev => ({ ...prev, supabaseUrl: e.target.value }))}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Dapatkan URL ini di Dashboard Supabase Anda: <strong>Project Settings &gt; API &gt; Project URL</strong>.
                </p>
              </div>

              {/* Anon API Key */}
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1">
                  2. Supabase Anon API Key (public)
                </label>
                <div className="relative">
                  <input
                    type={showSupabaseKey ? 'text' : 'password'}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    value={supabaseForm.supabaseAnonKey}
                    onChange={(e) => setSupabaseForm(prev => ({ ...prev, supabaseAnonKey: e.target.value }))}
                    className="w-full bg-white border border-slate-300 rounded-xl pl-3.5 pr-10 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSupabaseKey(!showSupabaseKey)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showSupabaseKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Dapatkan Kunci API ini di Dashboard Supabase Anda: <strong>Project Settings &gt; API &gt; Project API keys (anon public)</strong>.
                </p>
              </div>

              {/* Table Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">
                    3. Nama Tabel Supabase
                  </label>
                  <input
                    type="text"
                    placeholder="kbc_mi_app_settings"
                    value={supabaseForm.tableName || 'kbc_mi_app_settings'}
                    onChange={(e) => setSupabaseForm(prev => ({ ...prev, tableName: e.target.value }))}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all font-mono"
                  />
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex items-center space-x-2.5 cursor-pointer bg-white border border-slate-200 px-3.5 py-2 rounded-xl w-full">
                    <input
                      type="checkbox"
                      checked={supabaseForm.isEnabled}
                      onChange={(e) => setSupabaseForm(prev => ({ ...prev, isEnabled: e.target.checked }))}
                      className="w-4 h-4 text-emerald-600 rounded-md border-slate-300 focus:ring-emerald-500"
                    />
                    <span className="text-xs font-bold text-slate-800">
                      Aktifkan Sinkronisasi Supabase
                    </span>
                  </label>
                </div>
              </div>
            </div>

            {supabaseSavedMsg && (
              <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 px-3.5 py-2.5 rounded-xl text-xs flex items-center space-x-2 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{supabaseSavedMsg}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 transition-all shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan</span>
              </button>

              <button
                type="button"
                onClick={handleTestSupabase}
                disabled={supabaseTesting || !supabaseForm.supabaseUrl || !supabaseForm.supabaseAnonKey}
                className="bg-teal-700 hover:bg-teal-800 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 transition-all disabled:opacity-50"
              >
                <Zap className={`w-4 h-4 ${supabaseTesting ? 'animate-bounce text-amber-300' : 'text-amber-300'}`} />
                <span>{supabaseTesting ? 'Menguji Koneksi...' : 'Uji Koneksi Supabase'}</span>
              </button>

              <button
                type="button"
                onClick={handlePushSupabase}
                disabled={supabaseSyncing || !supabaseForm.supabaseUrl || !supabaseForm.supabaseAnonKey}
                className="bg-emerald-800 hover:bg-emerald-900 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 transition-all disabled:opacity-50"
              >
                <UploadCloud className="w-4 h-4 text-emerald-300" />
                <span>{supabaseSyncing ? 'Mengunggah...' : 'Unggah Data ke Supabase'}</span>
              </button>

              <button
                type="button"
                onClick={handlePullSupabase}
                disabled={supabaseSyncing || !supabaseForm.supabaseUrl || !supabaseForm.supabaseAnonKey}
                className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-4 py-2.5 rounded-xl text-xs flex items-center space-x-2 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-cyan-300 ${supabaseSyncing ? 'animate-spin' : ''}`} />
                <span>{supabaseSyncing ? 'Memuat...' : 'Muat Data dari Supabase'}</span>
              </button>
            </div>
          </form>

          {/* Result Alert Box */}
          {supabaseResult && (
            <div className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
              supabaseResult.success
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}>
              <div className="flex items-center space-x-2 font-extrabold text-sm">
                {supabaseResult.success ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                )}
                <span>{supabaseResult.success ? 'Koneksi & Sync Supabase Berhasil!' : 'Pemberitahuan Supabase'}</span>
              </div>
              <p className="text-xs leading-relaxed font-medium pl-7">
                {supabaseResult.message}
              </p>
            </div>
          )}

          {/* Guide Note Box */}
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs space-y-2 text-slate-700">
            <div className="flex items-center justify-between">
              <p className="font-extrabold text-slate-900 flex items-center space-x-1.5 text-xs">
                <Info className="w-4 h-4 text-emerald-600" />
                <span>Skrip SQL Pembuatan Tabel & Akses Supabase (Bebas Error)</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  const tbl = supabaseForm.tableName || 'kbc_mi_app_settings';
                  const sqlText = `-- 1. Buat Tabel jika belum ada
CREATE TABLE IF NOT EXISTS ${tbl} (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Buka Akses Tabel (Matikan RLS agar bebas Sync)
ALTER TABLE ${tbl} DISABLE ROW LEVEL SECURITY;`;
                  navigator.clipboard.writeText(sqlText);
                  alert('Skrip SQL berhasil disalin! Buka menu SQL Editor di Supabase, Paste lalu klik Run.');
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1 rounded-lg text-[11px] flex items-center space-x-1 transition-all shadow-2xs"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin SQL Supabase</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Silakan buka menu <strong>SQL Editor</strong> di Dashboard Supabase Anda, buat New Query, lalu Salin, Paste, dan klik <strong>Run</strong> pada skrip SQL berikut:
            </p>
            <div className="bg-slate-900 text-emerald-400 p-3 rounded-lg font-mono text-[11px] overflow-x-auto select-all leading-relaxed">
{`-- 1. Buat Tabel jika belum ada
CREATE TABLE IF NOT EXISTS ${supabaseForm.tableName || 'kbc_mi_app_settings'} (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Buka Akses Tabel (Matikan RLS agar bebas Sync)
ALTER TABLE ${supabaseForm.tableName || 'kbc_mi_app_settings'} DISABLE ROW LEVEL SECURITY;`}
            </div>
          </div>
        </div>
      )}

      {/* Tab Content 6: Cadangan Data & Ganti Perangkat */}
      {activeTab === 'backup' && (
        <div className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Database className="w-4 h-4 text-emerald-600" />
              <span>Penyimpanan Cloud Database & Cadangan Perangkat</span>
            </h3>
          </div>

          {/* Cloud Database Auto-Sync Card */}
          <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white p-4.5 rounded-2xl shadow-xs space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start space-x-3">
                <div className="bg-emerald-500/20 p-2.5 rounded-xl backdrop-blur-md shrink-0 border border-emerald-400/30">
                  <Globe className="w-6 h-6 text-emerald-300" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs sm:text-sm font-extrabold flex items-center space-x-2 text-white">
                    <span>Cloud Database Real-Time Terhubung</span>
                    <span className="bg-emerald-400/20 border border-emerald-400/40 text-emerald-200 text-[10px] px-2 py-0.5 rounded-full font-bold">
                      AKTIF
                    </span>
                  </h4>
                  <p className="text-[11px] text-emerald-100/90 leading-relaxed">
                    Setiap perubahan Modul Ajar, Bank Materi, Kop Surat, TTD, dan Daftar Guru disinkronkan secara otomatis dan aman ke Cloud Database. Anda dapat membuka link aplikasi dari **HP, Laptop, Tablet, atau Komputer Manapun** dan seluruh data Anda akan langsung tersedia!
                  </p>
                </div>
              </div>
            </div>

            {cloudMsg && (
              <div className={`p-3 rounded-xl text-xs flex items-center space-x-2 font-bold ${
                cloudMsg.success
                  ? 'bg-emerald-500/30 text-emerald-100 border border-emerald-400/40'
                  : 'bg-rose-500/30 text-rose-100 border border-rose-400/40'
              }`}>
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>{cloudMsg.message}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center gap-2 pt-1 border-t border-emerald-700/60">
              <button
                type="button"
                onClick={handleManualPushCloud}
                disabled={cloudSyncing}
                className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-extrabold px-4 py-2 rounded-xl text-xs flex items-center justify-center space-x-2 transition-all shadow-xs disabled:opacity-50"
              >
                <UploadCloud className="w-4 h-4" />
                <span>{cloudSyncing ? 'Menyimpan...' : 'Unggah / Paksa Simpan ke Cloud'}</span>
              </button>

              <button
                type="button"
                onClick={handleManualPullCloud}
                disabled={cloudSyncing}
                className="w-full sm:w-auto bg-emerald-950/80 hover:bg-emerald-950 text-emerald-200 border border-emerald-600/60 font-bold px-4 py-2 rounded-xl text-xs flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                <span>{cloudSyncing ? 'Memuat...' : 'Muat Data Terbaru dari Cloud'}</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl text-xs space-y-2 text-slate-700">
            <div className="flex items-start space-x-2.5">
              <Laptop className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-slate-900 text-xs">Cadangan Berkas Manual (.json)</p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Selain sinkronisasi otomatis Cloud Database, Anda juga dapat mengunduh berkas cadangan offline (.json) untuk disimpan secara fisik di Flashdisk, Google Drive, atau WhatsApp.
                </p>
              </div>
            </div>
          </div>

          {backupStatus && (
            <div
              className={`p-3 rounded-xl text-xs flex items-start space-x-2 font-medium ${
                backupStatus.success
                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                  : 'bg-rose-100 text-rose-900 border border-rose-300'
              }`}
            >
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{backupStatus.message}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Export Card */}
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2 text-emerald-700 font-bold text-xs">
                  <Download className="w-4 h-4" />
                  <span>1. Unduh Cadangan Data (.json)</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Unduh berkas cadangan ke HP/Komputer Anda. Berkas ini dapat disimpan di Flashdisk, Google Drive, atau WhatsApp.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadBackup}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-1.5 transition-all shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>Unduh Berkas Cadangan</span>
              </button>
            </div>

            {/* Import Card */}
            <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2 text-cyan-700 font-bold text-xs">
                  <Upload className="w-4 h-4" />
                  <span>2. Pulihkan / Impor Data</span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Pilih berkas .json yang telah diunduh dari perangkat lain untuk memulihkan seluruh data aplikasi secara otomatis.
                </p>
              </div>
              <label className="w-full cursor-pointer bg-white hover:bg-slate-100 text-cyan-800 border border-cyan-300 font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-1.5 transition-all text-center">
                <Upload className="w-4 h-4 text-cyan-600" />
                <span>Pilih Berkas Cadangan (.json)</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Tab Content 7: Favicon & Open Graph Link Preview & Dynamic Image Manager */}
      {activeTab === 'og' && (
        <div className="space-y-4 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs">
          <div className="flex flex-wrap items-center justify-between border-b border-slate-200 pb-3 gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <Share2 className="w-4 h-4 text-emerald-600" />
              <span>Pengaturan Dynamic Favicon & Gambar Open Graph Share Link</span>
            </h3>

            {/* Status Badge */}
            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
              customOgImage
                ? 'bg-amber-100 text-amber-800 border-amber-300'
                : 'bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}>
              {customOgImage ? 'Favicon & OG Custom Aktif' : 'Default Sistem (Bulat KBC)'}
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Gambar ini digunakan sebagai <strong>Favicon di Tab Browser</strong> sekaligus <strong>Gambar Open Graph (OG)</strong> saat link aplikasi dibagikan ke WhatsApp, Facebook, Telegram, atau Twitter. Anda dapat mengganti gambar secara dinamis kapan saja dengan mengunggah gambar custom baru. Gambar default buatan sistem tetap aman dan dapat dikembalikan kapan saja.
          </p>

          {/* Toast / Notification message */}
          {ogUploadMsg && (
            <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 animate-fade-in">
              <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>{ogUploadMsg}</span>
            </div>
          )}

          {/* Dynamic Image Customizer Controls */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 flex items-center space-x-1.5">
              <UploadCloud className="w-4 h-4 text-emerald-600" />
              <span>Ganti / Unggah Favicon & Gambar Share Link Custom:</span>
            </h4>

            <div className="flex flex-wrap items-center gap-2.5">
              <label className={`cursor-pointer bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3.5 rounded-xl text-xs flex items-center space-x-2 transition-all shadow-xs ${
                ogUploading ? 'opacity-50 pointer-events-none' : ''
              }`}>
                <UploadCloud className="w-4 h-4" />
                <span>{ogUploading ? 'Memproses Gambar...' : 'Unggah Favicon & Logo Custom Baru'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg"
                  onChange={handleOgFileUpload}
                  disabled={ogUploading}
                  className="hidden"
                />
              </label>

              {customOgImage && (
                <button
                  type="button"
                  onClick={handleResetOgImage}
                  disabled={ogUploading}
                  className="bg-white hover:bg-slate-100 text-slate-700 font-bold py-2 px-3.5 rounded-xl text-xs flex items-center space-x-2 transition-all border border-slate-300"
                >
                  <RotateCcw className="w-4 h-4 text-slate-500" />
                  <span>Kembalikan ke Default Sistem</span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-slate-500 italic">
              *Rekomendasi gambar rasio 1:1 (persegi) atau bulat. Format yang didukung: JPG, PNG, WEBP (maksimal 5MB). Otomatis mengganti Favicon Tab Browser & Gambar Share Link secara bersamaan.
            </p>
          </div>

          {/* Live Simulated WhatsApp / Social Media Card Preview */}
          <div className="space-y-2 pt-1">
            <span className="text-[11px] font-bold text-slate-700 block">
              Simulasi Pratinjau Tampilan Link saat Bagikan ke WhatsApp / Media Sosial:
            </span>
            <div className="bg-slate-100 p-4 rounded-2xl border border-slate-200 max-w-md mx-auto sm:mx-0 shadow-2xs">
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                {/* Round Image Emblem Box */}
                <div className="bg-gradient-to-br from-emerald-800 to-teal-900 p-6 flex flex-col items-center justify-center relative">
                  <div className="w-32 h-32 rounded-full border-4 border-amber-400 shadow-xl overflow-hidden bg-white p-0.5 flex items-center justify-center">
                    <img
                      key={ogCacheBuster}
                      src={customOgImage || defaultOgBadgeImage}
                      alt="Logo Open Graph Jaenal Maskun S.Pd.I."
                      className="w-full h-full object-cover rounded-full"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (target.src !== defaultOgBadgeImage) {
                          target.src = defaultOgBadgeImage;
                        }
                      }}
                    />
                  </div>
                </div>
                <div className="p-3.5 space-y-1 bg-white">
                  <div className="text-[10px] font-mono text-emerald-700 font-bold uppercase truncate">
                    {window.location.hostname || 'modulajar.kbc.sch.id'}
                  </div>
                  <h4 className="font-extrabold text-slate-900 text-xs leading-snug">
                    Modul Ajar Berbasis Cinta - MI Ma'arif NU 2 Sanggreman
                  </h4>
                  <p className="text-[11px] text-slate-600 leading-normal line-clamp-2">
                    Aplikasi Penyusun Modul Ajar Kurikulum Berbasis Cinta (KBC) Terintegrasi AI Gemini, Bank Materi, Media Digital & Kuis Interaktif.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                const shareUrl = window.location.href;
                if (navigator.clipboard) {
                  navigator.clipboard.writeText(shareUrl);
                  alert('Link Berhasil Disalin! Gambar Open Graph siap tampil saat Anda menempelkan link ini di WhatsApp/FB.');
                } else {
                  prompt('Salin link berikut:', shareUrl);
                }
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center space-x-1.5 transition-all shadow-xs"
            >
              <Copy className="w-4 h-4" />
              <span>Salin Link Share</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadOgImage}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center space-x-1.5 transition-all shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Unduh Gambar (.jpg)</span>
            </button>

            <a
              href={customOgImage || defaultOgBadgeImage}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-white hover:bg-slate-100 text-slate-700 font-bold py-2.5 px-3 rounded-xl text-xs flex items-center justify-center space-x-1.5 transition-all border border-slate-300"
            >
              <ExternalLink className="w-4 h-4 text-emerald-600" />
              <span>Buka di Tab Baru</span>
            </a>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl text-xs text-slate-700 space-y-1">
            <p className="font-bold text-emerald-900 flex items-center space-x-1.5">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              <span>Status Dikelola Server Backend & Lokal</span>
            </p>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Server backend Express secara otomatis menyajikan gambar Open Graph dari route <code className="bg-emerald-100 text-emerald-900 font-mono px-1 rounded">/og-image-round.jpg</code>. Jika Anda mengunggah gambar custom, server menyajikan gambar custom tersebut. Saat di-reset, server otomatis mengembalikan ke gambar default sistem berbentuk bulat secara instan.
            </p>
          </div>
        </div>
      )}
        </div>
      </div>

      {/* Developer Credit Box */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
        <div className="flex items-center space-x-2.5 text-emerald-600">
          <div className="bg-emerald-50 p-1.5 rounded-lg border border-emerald-200">
            <Sparkles className="w-4 h-4 text-emerald-600" />
          </div>
          <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
            Informasi Pengembang Aplikasi
          </h4>
        </div>
        <div className="text-xs text-slate-700 space-y-1 pl-8">
          <p className="font-extrabold text-emerald-700 text-sm">
            Jaenal Maskun, S.Pd.I.
          </p>
          <p className="text-[11px] font-medium text-slate-700">
            Guru Kelas & Pengembang Sistem Kurikulum Berbasis Cinta (KBC)
          </p>
          <p className="text-[11px] font-medium text-slate-500">
            MI Ma'arif NU 2 Sanggreman & Kelompok Kerja Guru (KKG) MI Kabupaten Banyumas
          </p>
        </div>
      </div>
    </div>
  );
};
