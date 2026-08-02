import React, { useState, useEffect } from 'react';
import { School, CheckCircle2, Plus, Edit2, Trash2, X, Building2, MapPin, Hash, Phone, ShieldCheck, Crown, Lock, Unlock, KeyRound, ShieldAlert } from 'lucide-react';
import { MadrasahItem } from '../types';
import {
  loadMadrasahList,
  saveMadrasahList,
  saveActiveMadrasahId,
  loadKopSurat,
  saveKopSurat,
  saveTeachers,
  saveTeacherPin,
  loadSuperAdminMode,
  saveSuperAdminMode,
  verifySuperAdminPin
} from '../utils/storage';
import { isSuperAdminUser, loadUserSession } from '../utils/auth';
import { DEFAULT_TEACHERS } from '../data/sampleModules';

interface MadrasahModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeMadrasahId: string;
  onSelectMadrasah: (madrasahId: string) => void;
}

export const MadrasahModal: React.FC<MadrasahModalProps> = ({
  isOpen,
  onClose,
  activeMadrasahId,
  onSelectMadrasah
}) => {
  const [madrasahList, setMadrasahList] = useState<MadrasahItem[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Super Admin State
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [showSuperLogin, setShowSuperLogin] = useState<boolean>(false);
  const [inputSuperPin, setInputSuperPin] = useState<string>('');
  const [superPinError, setSuperPinError] = useState<string>('');

  // Form State
  const [nama, setNama] = useState('');
  const [kodeMadrasah, setKodeMadrasah] = useState('');
  const [nsmOrNpsn, setNsmOrNpsn] = useState('');
  const [alamat, setAlamat] = useState('');
  const [kontak, setKontak] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Delete Confirm State
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<MadrasahItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      refreshList();
      setIsAdding(false);
      setEditingId(null);
      setErrorMsg('');
      const superUser = isSuperAdminUser();
      setIsSuperAdmin(superUser || loadSuperAdminMode());
      setShowSuperLogin(false);
      setInputSuperPin('');
      setSuperPinError('');
    }
  }, [isOpen]);

  const refreshList = () => {
    setMadrasahList(loadMadrasahList());
  };

  const handleUnlockSuperAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifySuperAdminPin(inputSuperPin)) {
      saveSuperAdminMode(true);
      setIsSuperAdmin(true);
      setShowSuperLogin(false);
      setInputSuperPin('');
      setSuperPinError('');
    } else {
      setSuperPinError('PIN Super Admin salah! (Default: 9999)');
    }
  };

  const handleLockSuperAdmin = () => {
    saveSuperAdminMode(false);
    setIsSuperAdmin(false);
    setIsAdding(false);
  };

  if (!isOpen) return null;

  const handleOpenAdd = () => {
    setNama('');
    setKodeMadrasah('');
    setNsmOrNpsn('');
    setAlamat('');
    setKontak('');
    setErrorMsg('');
    setEditingId(null);
    setIsAdding(true);
  };

  const handleOpenEdit = (m: MadrasahItem) => {
    setNama(m.nama);
    setKodeMadrasah(m.kodeMadrasah);
    setNsmOrNpsn(m.nsmOrNpsn || '');
    setAlamat(m.alamat || '');
    setKontak(m.kontak || '');
    setErrorMsg('');
    setEditingId(m.id);
    setIsAdding(true);
  };

  const handleSaveMadrasah = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      setErrorMsg('Nama Madrasah wajib diisi!');
      return;
    }

    const currentList = loadMadrasahList();

    if (editingId) {
      // Edit mode
      const updated = currentList.map(item => {
        if (item.id === editingId) {
          return {
            ...item,
            nama: nama.trim(),
            kodeMadrasah: kodeMadrasah.trim() || nama.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
            nsmOrNpsn: nsmOrNpsn.trim(),
            alamat: alamat.trim(),
            kontak: kontak.trim()
          };
        }
        return item;
      });
      saveMadrasahList(updated);
      setMadrasahList(updated);
      setIsAdding(false);
      setEditingId(null);
    } else {
      // Add mode
      const slugId = 'mi-' + nama.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString().slice(-4);
      const newMadrasah: MadrasahItem = {
        id: slugId,
        nama: nama.trim(),
        kodeMadrasah: kodeMadrasah.trim() || nama.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''),
        nsmOrNpsn: nsmOrNpsn.trim(),
        alamat: alamat.trim(),
        kontak: kontak.trim(),
        createdAt: new Date().toISOString()
      };

      const updated = [...currentList, newMadrasah];
      saveMadrasahList(updated);
      setMadrasahList(updated);

      // Auto initialize Kop Surat & Teachers for new Madrasah
      saveActiveMadrasahId(newMadrasah.id);
      saveKopSurat({
        namaInstansiAtas: "LEMBAGA PENDIDIKAN MA'ARIF NU BANYUMAS",
        namaKantor: "LEMBAGA PENDIDIKAN MA'ARIF NU BANYUMAS",
        namaMadrasah: newMadrasah.nama,
        alamatMadrasah: newMadrasah.alamat || 'Jl. Pendidikan No. 1',
        kontakMadrasah: newMadrasah.kontak || 'Telp. (0281) 123456',
        website: 'https://maarifnubanyumas.or.id',
        logoUrl: null,
        logoPosisi: 'kiri'
      });
      saveTeachers(DEFAULT_TEACHERS);
      saveTeacherPin('1234');

      onSelectMadrasah(newMadrasah.id);
      setIsAdding(false);
    }
  };

  const handleRequestDelete = (m: MadrasahItem) => {
    setDeleteError(null);
    if (m.id === activeMadrasahId) {
      setDeleteError('Tidak dapat menghapus madrasah yang sedang aktif digunakan! Silakan beralih ke madrasah lain terlebih dahulu.');
      return;
    }
    const currentList = loadMadrasahList();
    if (currentList.length <= 1) {
      setDeleteError('Aplikasi harus memiliki minimal 1 madrasah terdaftar!');
      return;
    }
    setDeleteConfirmItem(m);
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirmItem) return;
    const currentList = loadMadrasahList();
    const filtered = currentList.filter(item => item.id !== deleteConfirmItem.id);
    saveMadrasahList(filtered);
    setMadrasahList(filtered);
    setDeleteConfirmItem(null);
    setDeleteError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 px-6 py-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
              <Building2 className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight flex items-center space-x-2">
                <span>Kelola & Pilih Madrasah</span>
                <span className="bg-emerald-500/30 text-emerald-200 text-xs px-2.5 py-0.5 rounded-full border border-emerald-400/30 font-bold">
                  Multi-Tenant
                </span>
              </h2>
              <p className="text-xs text-emerald-100/80">
                Pilih profil madrasah aktif. Data guru & modul terisolasi penuh antar madrasah.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-emerald-100/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Status Banner Role */}
          {isSuperAdmin ? (
            <div className="p-3.5 bg-amber-50 border border-amber-300/90 rounded-2xl flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-amber-900 flex items-center space-x-1.5">
                    <span>Mode Super Admin Otomatis (jaenalmaskun@gmail.com)</span>
                    <span className="bg-amber-200 text-amber-900 text-[10px] px-2 py-0.5 rounded-full font-extrabold">Super Admin</span>
                  </h4>
                  <p className="text-[11px] text-amber-800">
                    Akses penuh melihat, menambah, dan beralih ke seluruh {madrasahList.length} madrasah terdaftar.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3.5 bg-slate-100 border border-slate-200/90 rounded-2xl flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-slate-700 text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-xs font-black text-slate-800">Mode Admin Madrasah (Terisolasi)</h4>
                  <p className="text-[11px] text-slate-600">
                    Hanya menampilkan profil madrasah Anda sendiri.
                  </p>
                </div>
              </div>
            </div>
          )}

          {isAdding ? (
            /* Form Tambah/Edit Madrasah */
            <form onSubmit={handleSaveMadrasah} className="bg-slate-50 border border-slate-200/90 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-sm font-bold text-slate-800 flex items-center space-x-2">
                  <School className="w-4 h-4 text-emerald-600" />
                  <span>{editingId ? 'Edit Profile Madrasah' : 'Tambah Madrasah Baru'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                >
                  Batal
                </button>
              </div>

              {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Madrasah <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={nama}
                  onChange={(e) => {
                    setNama(e.target.value);
                    if (!kodeMadrasah) {
                      setKodeMadrasah(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    }
                  }}
                  placeholder="Contoh: MI Atas Angin"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Kode Singkat / Identitas
                  </label>
                  <input
                    type="text"
                    value={kodeMadrasah}
                    onChange={(e) => setKodeMadrasah(e.target.value)}
                    placeholder="Contoh: MIATASANGIN"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    NSM / NPSN
                  </label>
                  <input
                    type="text"
                    value={nsmOrNpsn}
                    onChange={(e) => setNsmOrNpsn(e.target.value)}
                    placeholder="Contoh: 111233020053"
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Alamat Lengkap Madrasah
                </label>
                <input
                  type="text"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Contoh: Jl. Pendidikan No. 12, Sanggreman, Rawalo, Banyumas"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-4 py-2 bg-slate-200 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-300 transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center space-x-1.5"
                >
                  <span>{editingId ? 'Simpan Perubahan' : 'Daftarkan Madrasah'}</span>
                </button>
              </div>
            </form>
          ) : (
            /* Multi Madrasah List */
            <div>
              {deleteError && (
                <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium flex items-center justify-between">
                  <span>{deleteError}</span>
                  <button onClick={() => setDeleteError(null)} className="font-bold text-rose-800 ml-2">✕</button>
                </div>
              )}

              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>
                    {isSuperAdmin
                      ? `Seluruh Madrasah Terdaftar (${madrasahList.length})`
                      : 'Profil Madrasah Anda'}
                  </span>
                </h3>
                {isSuperAdmin && (
                  <button
                    onClick={handleOpenAdd}
                    className="px-3 py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold rounded-xl hover:bg-emerald-100 transition-colors flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Madrasah Baru</span>
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {(isSuperAdmin ? madrasahList : madrasahList.filter(m => m.id === activeMadrasahId)).map((m) => {
                  const isActive = m.id === activeMadrasahId;
                  return (
                    <div
                      key={m.id}
                      className={`relative p-4 rounded-2xl border transition-all ${
                        isActive
                          ? 'bg-emerald-50/80 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="space-y-1 pr-4">
                          <div className="flex items-center space-x-2 flex-wrap">
                            <h4 className="text-sm font-black text-slate-900">{m.nama}</h4>
                            {isActive && (
                              <span className="bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center space-x-1 shadow-2xs">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Madrasah Aktif</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center space-x-3 text-[11px] text-slate-500 flex-wrap">
                            {m.kodeMadrasah && (
                              <span className="flex items-center space-x-1 font-semibold text-slate-700">
                                <Hash className="w-3 h-3 text-slate-400" />
                                <span>Kode: {m.kodeMadrasah}</span>
                              </span>
                            )}
                            {m.nsmOrNpsn && (
                              <span>NSM/NPSN: {m.nsmOrNpsn}</span>
                            )}
                          </div>

                          {m.alamat && (
                            <p className="text-xs text-slate-600 flex items-center space-x-1 pt-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{m.alamat}</span>
                            </p>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center space-x-1.5 shrink-0">
                          {isSuperAdmin && !isActive && (
                            <button
                              onClick={() => onSelectMadrasah(m.id)}
                              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                            >
                              Gunakan
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenEdit(m)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors"
                            title="Edit Info Madrasah"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {isSuperAdmin && (
                            <button
                              onClick={() => handleRequestDelete(m)}
                              className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors disabled:opacity-40"
                              title={isActive ? 'Tidak dapat menghapus madrasah aktif' : 'Hapus Madrasah'}
                              disabled={isActive}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Unlock Super Admin */}
        {showSuperLogin && (
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-xs z-50 flex items-center justify-center p-6 animate-fade-in">
            <form onSubmit={handleUnlockSuperAdmin} className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 space-y-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Akses Pemilik / Super Admin</h3>
                  <p className="text-xs text-slate-500">Masukkan PIN Super Admin untuk melihat seluruh madrasah</p>
                </div>
              </div>

              {superPinError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                  {superPinError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  PIN Keamanan Super Admin
                </label>
                <input
                  type="password"
                  value={inputSuperPin}
                  onChange={(e) => setInputSuperPin(e.target.value)}
                  placeholder="Masukkan PIN Super Admin"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-center text-base tracking-widest font-black text-slate-900 focus:outline-none focus:border-amber-500"
                  autoFocus
                />
                <span className="block text-[10px] text-slate-400 mt-1 text-center">
                  *PIN Default Super Admin Pemilik: <strong>9999</strong> atau PIN Guru
                </span>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowSuperLogin(false); setSuperPinError(''); setInputSuperPin(''); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                >
                  Buka Mode Super Admin
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Delete Confirmation Sub-Modal */}
        {deleteConfirmItem && (
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-xs z-50 flex items-center justify-center p-6 animate-fade-in">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-black text-slate-900">Konfirmasi Hapus Madrasah</h3>
                <p className="text-xs text-slate-600 mt-1">
                  Apakah Anda yakin ingin menghapus profile <strong className="text-slate-900 font-bold">"{deleteConfirmItem.nama}"</strong>?
                  <br />Tindakan ini tidak dapat dibatalkan.
                </p>
              </div>
              <div className="flex items-center justify-center space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmItem(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                >
                  Ya, Hapus Sekarang
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 text-xs text-slate-500 flex items-center justify-between shrink-0">
          <span className="font-medium">
            🔒 Setiap madrasah memiliki database guru, modul, dan PIN keamanan terisolasi.
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
