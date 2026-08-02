import React, { useState, useEffect, useMemo } from 'react';
import { MateriBankItem, MAPEL_MI_OPTIONS, PANCA_CINTA_OPTIONS, DEFAULT_TAHUN_AJARAN_OPTIONS } from '../types';
import { loadCustomMapel, saveCustomMapel, loadCustomTahunAjaran, saveCustomTahunAjaran, loadActiveTahunAjaran } from '../utils/storage';
import { safeFetchJson } from '../utils/apiHelper';
import { 
  BookMarked, 
  Search, 
  Plus, 
  Trash2, 
  Edit3, 
  Sparkles, 
  Check, 
  X, 
  Layers, 
  Wand2, 
  PenTool, 
  RotateCcw,
  BookOpen,
  Loader2,
  AlertCircle,
  PlusCircle
} from 'lucide-react';

interface MateriBankManagerProps {
  materiList: MateriBankItem[];
  apiKey?: string;
  customMapelList?: string[];
  onAddCustomMapel?: (mapel: string) => void;
  onDeleteCustomMapel?: (mapel: string) => void;
  onSaveMateriList: (list: MateriBankItem[]) => void;
  onSelectMateriForModule?: (materi: MateriBankItem, mode: 'AI' | 'MANUAL') => void;
  onCloseModal?: () => void;
  isPickerMode?: boolean;
  onPickMateri?: (materi: MateriBankItem) => void;
}

export const MateriBankManager: React.FC<MateriBankManagerProps> = ({
  materiList,
  apiKey,
  customMapelList: propCustomMapel,
  onAddCustomMapel,
  onDeleteCustomMapel,
  onSaveMateriList,
  onSelectMateriForModule,
  onCloseModal,
  isPickerMode = false,
  onPickMateri
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMapelFilter, setSelectedMapelFilter] = useState('Semua');
  const [selectedSemesterFilter, setSelectedSemesterFilter] = useState('Semua');
  const [selectedTahunFilter, setSelectedTahunFilter] = useState('Semua');
  const [selectedFaseFilter, setSelectedFaseFilter] = useState('Semua');
  const [groupingMode, setGroupingMode] = useState<'grouped' | 'grid'>('grouped');

  // Delete Modals & Multi-Select State
  const [itemToDelete, setItemToDelete] = useState<MateriBankItem | null>(null);
  const [mapelToDelete, setMapelToDelete] = useState<string | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  // Custom Mapel state
  const [localCustomMapel, setLocalCustomMapel] = useState<string[]>([]);
  const [showAddMapelModal, setShowAddMapelModal] = useState(false);
  const [newMapelInput, setNewMapelInput] = useState('');

  // Custom Tahun Ajaran State
  const [localCustomTahunAjaran, setLocalCustomTahunAjaran] = useState<string[]>([]);

  useEffect(() => {
    if (propCustomMapel) {
      setLocalCustomMapel(propCustomMapel);
    } else {
      setLocalCustomMapel(loadCustomMapel());
    }
    setLocalCustomTahunAjaran(loadCustomTahunAjaran());
  }, [propCustomMapel]);

  const allMapelOptions = Array.from(new Set([...MAPEL_MI_OPTIONS, ...localCustomMapel]));
  const allTahunAjaranOptions = Array.from(new Set([loadActiveTahunAjaran(), ...localCustomTahunAjaran, ...DEFAULT_TAHUN_AJARAN_OPTIONS]));

  const handleAddNewCustomMapel = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMapelInput.trim();
    if (!trimmed) return;

    if (allMapelOptions.includes(trimmed)) {
      alert('Mata pelajaran ini sudah ada dalam daftar.');
      return;
    }

    const updated = [...localCustomMapel, trimmed];
    setLocalCustomMapel(updated);
    saveCustomMapel(updated);
    if (onAddCustomMapel) {
      onAddCustomMapel(trimmed);
    }
    setFormMapel(trimmed);
    setNewMapelInput('');
    setShowAddMapelModal(false);
  };

  // Form State for Add / Edit
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Compact View & Expansion State
  const [viewMode, setViewMode] = useState<'compact' | 'detailed'>('compact');
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const toggleExpandCard = (id: string) => {
    setExpandedCards(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const [formMapel, setFormMapel] = useState('Akidah Akhlak');
  const [formFase, setFormFase] = useState('Fase B (Kelas III MI)');
  const [formSemester, setFormSemester] = useState<'Ganjil (1)' | 'Genap (2)'>('Ganjil (1)');
  const [formTahunAjaran, setFormTahunAjaran] = useState(() => loadActiveTahunAjaran());
  const [formJudul, setFormJudul] = useState('');
  const [formUraian, setFormUraian] = useState('');
  const [formPancaCinta, setFormPancaCinta] = useState<string[]>([]);
  const [formCapaian, setFormCapaian] = useState('');

  const [isGeneratingUraian, setIsGeneratingUraian] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const filteredItems = materiList.filter(item => {
    const matchesMapel = selectedMapelFilter === 'Semua' || item.mataPelajaran === selectedMapelFilter;
    const matchesSemester = selectedSemesterFilter === 'Semua' || item.semester === selectedSemesterFilter;
    const matchesTahun = selectedTahunFilter === 'Semua' || item.tahunAjaran === selectedTahunFilter;
    const matchesFase = selectedFaseFilter === 'Semua' || (item.faseKelas && item.faseKelas.includes(selectedFaseFilter));
    const q = searchQuery.toLowerCase();
    const matchesSearch = item.judulMateri.toLowerCase().includes(q) || 
                          item.uraianMateri.toLowerCase().includes(q) ||
                          item.mataPelajaran.toLowerCase().includes(q) ||
                          item.faseKelas.toLowerCase().includes(q) ||
                          (item.semester && item.semester.toLowerCase().includes(q)) ||
                          (item.tahunAjaran && item.tahunAjaran.toLowerCase().includes(q));
    return matchesMapel && matchesSemester && matchesTahun && matchesFase && matchesSearch;
  });

  const groupedMapelMap = useMemo(() => {
    const groups: Record<string, MateriBankItem[]> = {};
    filteredItems.forEach(item => {
      const mapel = item.mataPelajaran || 'Mata Pelajaran Lainnya';
      if (!groups[mapel]) groups[mapel] = [];
      groups[mapel].push(item);
    });
    return groups;
  }, [filteredItems]);

  const handleOpenAddModal = () => {
    setEditingId(null);
    setFormMapel('Akidah Akhlak');
    setFormFase('Fase B (Kelas III MI)');
    setFormSemester('Ganjil (1)');
    setFormTahunAjaran(loadActiveTahunAjaran());
    setFormJudul('');
    setFormUraian('1. \n2. \n3. ');
    setFormPancaCinta([]);
    setFormCapaian('');
    setGenError(null);
    setShowFormModal(true);
  };

  const handleOpenEditModal = (item: MateriBankItem) => {
    setEditingId(item.id);
    setFormMapel(item.mataPelajaran);
    setFormFase(item.faseKelas);
    setFormSemester(item.semester || 'Ganjil (1)');
    setFormTahunAjaran(item.tahunAjaran || '2025/2026');
    setFormJudul(item.judulMateri);
    setFormUraian(item.uraianMateri);
    setFormPancaCinta(item.topikPancaCintaDefault || []);
    setFormCapaian(item.capaianPembelajaranDefault || '');
    setGenError(null);
    setShowFormModal(true);
  };

  const handleGenerateUraianAI = async () => {
    if (!formJudul.trim()) {
      alert('Silakan isi Judul / Pokok Bahasan Materi terlebih dahulu sebelum memicu pembuatan AI.');
      return;
    }

    setIsGeneratingUraian(true);
    setGenError(null);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (apiKey) {
        headers['x-gemini-api-key'] = apiKey;
      }

      const data = await safeFetchJson('/api/generate-materi-uraian', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mataPelajaran: formMapel,
          faseKelas: formFase,
          judulMateri: formJudul,
          topikPancaCinta: formPancaCinta,
          userApiKey: apiKey
        })
      });

      if (!data || !data.success) {
        throw new Error(data?.error || 'Gagal menghasilkan uraian materi dengan AI.');
      }

      if (data.uraianMateri) {
        setFormUraian(data.uraianMateri.replace(/\*\*/g, '').replace(/__/g, ''));
      }
      if (data.capaianPembelajaranDefault && (!formCapaian || formCapaian.trim().length === 0)) {
        setFormCapaian(data.capaianPembelajaranDefault);
      }
    } catch (err: any) {
      console.error('Error generating AI uraian:', err);
      setGenError(err.message || 'Terjadi kesalahan saat membuat Uraian AI.');
    } finally {
      setIsGeneratingUraian(false);
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formJudul.trim()) return;

    if (editingId) {
      const updated = materiList.map(item => item.id === editingId ? {
        ...item,
        mataPelajaran: formMapel,
        faseKelas: formFase,
        semester: formSemester,
        tahunAjaran: formTahunAjaran,
        judulMateri: formJudul,
        uraianMateri: formUraian,
        topikPancaCintaDefault: formPancaCinta,
        capaianPembelajaranDefault: formCapaian
      } : item);
      onSaveMateriList(updated);
    } else {
      const newItem: MateriBankItem = {
        id: 'mb-custom-' + Date.now(),
        mataPelajaran: formMapel,
        faseKelas: formFase,
        semester: formSemester,
        tahunAjaran: formTahunAjaran,
        judulMateri: formJudul,
        uraianMateri: formUraian,
        topikPancaCintaDefault: formPancaCinta,
        capaianPembelajaranDefault: formCapaian,
        isDefault: false
      };
      onSaveMateriList([newItem, ...materiList]);
    }
    setShowFormModal(false);
  };

  const handleDelete = (item: MateriBankItem) => {
    setItemToDelete(item);
  };

  const handleConfirmDeleteItem = () => {
    if (!itemToDelete) return;
    const updated = materiList.filter(item => item.id !== itemToDelete.id);
    onSaveMateriList(updated);
    setSelectedItemIds(prev => prev.filter(id => id !== itemToDelete.id));
    setItemToDelete(null);
  };

  const handleConfirmDeleteMapel = () => {
    if (!mapelToDelete) return;
    const updated = localCustomMapel.filter(m => m !== mapelToDelete);
    setLocalCustomMapel(updated);
    saveCustomMapel(updated);
    if (onDeleteCustomMapel) {
      onDeleteCustomMapel(mapelToDelete);
    }
    if (selectedMapelFilter === mapelToDelete) {
      setSelectedMapelFilter('Semua');
    }
    setMapelToDelete(null);
  };

  const handleConfirmBulkDelete = () => {
    if (selectedItemIds.length === 0) return;
    const updated = materiList.filter(item => !selectedItemIds.includes(item.id));
    onSaveMateriList(updated);
    setSelectedItemIds([]);
    setShowBulkDeleteModal(false);
  };

  const toggleSelectItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedItemIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    const visibleIds = filteredItems.map(i => i.id);
    const allSelected = visibleIds.every(id => selectedItemIds.includes(id));
    if (allSelected) {
      setSelectedItemIds(prev => prev.filter(id => !visibleIds.includes(id)));
    } else {
      setSelectedItemIds(prev => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const togglePancaCintaInForm = (opt: string) => {
    if (formPancaCinta.includes(opt)) {
      setFormPancaCinta(formPancaCinta.filter(x => x !== opt));
    } else {
      setFormPancaCinta([...formPancaCinta, opt]);
    }
  };

  const renderItemCard = (item: MateriBankItem) => {
    const isExpanded = expandedCards[item.id] || viewMode === 'detailed';
    return (
      <div
        key={item.id}
        className="bg-white border border-slate-200 hover:border-emerald-500 rounded-2xl p-3.5 flex flex-col justify-between space-y-2 transition-all shadow-xs hover:shadow-md group"
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[9px] font-extrabold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                {item.mataPelajaran}
              </span>
              <span className="text-[9px] font-bold text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded-md border border-indigo-200">
                Sem: {item.semester || 'Ganjil (1)'}
              </span>
              <span className="text-[9px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded-md border border-amber-200">
                TA: {item.tahunAjaran || '2025/2026'}
              </span>
              <span className="text-[9px] text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded-md border border-slate-200 font-bold">
                {item.faseKelas.replace('Fase B (', '').replace(')', '')}
              </span>
            </div>

            {!isPickerMode && (
              <div className="flex items-center space-x-1 shrink-0">
                <button
                  onClick={() => handleOpenEditModal(item)}
                  className="p-1 text-slate-500 hover:text-amber-700 hover:bg-slate-100 rounded-md transition-colors"
                  title="Edit Materi"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(item)}
                  className="p-1 text-slate-500 hover:text-rose-700 hover:bg-slate-100 rounded-md transition-colors"
                  title="Hapus Materi Ini"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <h3 className="text-xs font-black text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug line-clamp-2">
            {item.judulMateri}
          </h3>

          {/* Uraian Materi Section */}
          <div className="text-[10px] text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-2.5 leading-snug">
            <div className={isExpanded ? 'whitespace-pre-line' : 'line-clamp-2'}>
              {item.uraianMateri}
            </div>
            {item.uraianMateri.length > 80 && (
              <button
                type="button"
                onClick={() => toggleExpandCard(item.id)}
                className="mt-1 text-[9px] text-emerald-700 font-extrabold hover:underline block"
              >
                {isExpanded ? '▲ Ringkaskan' : '▼ Selengkapnya...'}
              </button>
            )}
          </div>

          {item.topikPancaCintaDefault && item.topikPancaCintaDefault.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {item.topikPancaCintaDefault.map((pc, idx) => (
                <span key={idx} className="text-[8px] bg-rose-50 text-rose-800 px-1.5 py-0.5 rounded-md border border-rose-200 font-bold">
                  ♥ {pc}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-1.5">
          {isPickerMode && onPickMateri && (
            <button
              onClick={() => onPickMateri(item)}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-1.5 rounded-xl text-xs flex items-center justify-center space-x-1 transition-all shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Pilih Materi Ini</span>
            </button>
          )}

          {!isPickerMode && onSelectMateriForModule && (
            <div className="flex items-center space-x-1.5 w-full">
              <button
                onClick={() => onSelectMateriForModule(item, 'AI')}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-1.5 rounded-xl text-[10px] flex items-center justify-center space-x-1 shadow-xs transition-all"
              >
                <Wand2 className="w-3 h-3" />
                <span>Buat via AI</span>
              </button>
              <button
                onClick={() => onSelectMateriForModule(item, 'MANUAL')}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold py-1.5 rounded-xl text-[10px] flex items-center justify-center space-x-1 transition-all"
              >
                <PenTool className="w-3 h-3 text-emerald-700" />
                <span>Input Manual</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className={`space-y-4 ${isPickerMode ? 'p-1' : 'p-4 sm:p-6 max-w-6xl mx-auto'}`}>
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-4 sm:p-5 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0">
              <BookMarked className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight flex items-center space-x-2">
                <span>Modul Kelola Materi (Bank Materi KBC)</span>
                <span className="text-[10px] bg-white/20 text-white font-extrabold px-2 py-0.5 rounded-full border border-white/30">
                  {materiList.length} Materi Terdaftar
                </span>
              </h2>
              <p className="text-xs text-emerald-100 leading-relaxed font-medium">
                {isPickerMode 
                  ? 'Pilih salah satu materi di bawah ini untuk mengisi otomatis field Modul Ajar KBC.' 
                  : 'Kelola repository materi pelajaran MI Ma\'arif NU 2 Sanggreman secara terstruktur, runtut & komprehensif.'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {!isPickerMode && (
              <button
                onClick={handleOpenAddModal}
                className="bg-white hover:bg-emerald-50 text-emerald-900 font-extrabold px-3.5 py-2 rounded-xl text-xs flex items-center space-x-1.5 transition-all shadow-md border border-emerald-200"
              >
                <Plus className="w-4 h-4 text-emerald-700" />
                <span>Tambah Materi Baru</span>
              </button>
            )}

            {isPickerMode && onCloseModal && (
              <button
                onClick={onCloseModal}
                className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-xl border border-white/30 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="space-y-2.5 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari judul materi, uraian, mapel, semester, atau tahun ajaran..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:bg-white transition-all shadow-xs"
            />
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {/* Layout Mode Toggle */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setGroupingMode('grouped')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all flex items-center space-x-1 ${
                  groupingMode === 'grouped'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Kelompokkan materi berdasarkan Mata Pelajaran, Semester & Tahun Ajaran"
              >
                <span>Kelompok Rapi</span>
              </button>
              <button
                type="button"
                onClick={() => setGroupingMode('grid')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all ${
                  groupingMode === 'grid'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Tampilan Grid Semua"
              >
                <span>Grid Semua</span>
              </button>
            </div>

            {/* View Mode (Compact vs Detailed) */}
            <div className="flex items-center bg-slate-950 p-0.5 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('compact')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all ${
                  viewMode === 'compact'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Ringkas
              </button>
              <button
                type="button"
                onClick={() => setViewMode('detailed')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-all ${
                  viewMode === 'detailed'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Detail
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Level Filters: Semester, Tahun Ajaran, Fase */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-slate-800 text-xs">
          <div>
            <label className="text-[10px] font-bold text-slate-400 block mb-0.5 uppercase tracking-wider">
              📅 Semester
            </label>
            <select
              value={selectedSemesterFilter}
              onChange={e => setSelectedSemesterFilter(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 font-extrabold focus:outline-none focus:border-emerald-500"
            >
              <option value="Semua" className="bg-slate-900 text-slate-100">Semua Semester</option>
              <option value="Ganjil (1)" className="bg-slate-900 text-slate-100">Semester Ganjil (1)</option>
              <option value="Genap (2)" className="bg-slate-900 text-slate-100">Semester Genap (2)</option>
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 block mb-0.5 uppercase tracking-wider">
              🎓 Tahun Ajaran
            </label>
            <select
              value={selectedTahunFilter}
              onChange={e => setSelectedTahunFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-extrabold focus:outline-none focus:border-emerald-500"
            >
              <option value="Semua">Semua Tahun Ajaran</option>
              {allTahunAjaranOptions.map((t, idx) => (
                <option key={idx} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-500 block mb-0.5 uppercase tracking-wider">
              🏫 Fase / Kelas
            </label>
            <select
              value={selectedFaseFilter}
              onChange={e => setSelectedFaseFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-extrabold focus:outline-none focus:border-emerald-500"
            >
              <option value="Semua">Semua Fase Target</option>
              <option value="Fase A">Fase A (Kelas I - II)</option>
              <option value="Fase B">Fase B (Kelas III - IV)</option>
              <option value="Fase C">Fase C (Kelas V - VI)</option>
            </select>
          </div>
        </div>

        {/* Mapel Filters Pill Bar */}
        <div className="pt-1 border-t border-slate-100">
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
            {['Semua', ...allMapelOptions].map((m, idx) => {
              const isCustom = localCustomMapel.includes(m);
              return (
                <div key={idx} className="inline-flex items-center group/pill">
                  <button
                    onClick={() => setSelectedMapelFilter(m)}
                    className={`px-3 py-1 rounded-lg whitespace-nowrap border transition-all font-semibold flex items-center space-x-1 ${
                      selectedMapelFilter === m
                        ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs font-bold'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <span>{m}</span>
                  </button>
                  {isCustom && (
                    <button
                      onClick={e => {
                        e.stopPropagation();
                        setMapelToDelete(m);
                      }}
                      className="ml-0.5 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                      title={`Hapus mapel custom "${m}"`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              onClick={() => setShowAddMapelModal(true)}
              className="px-3 py-1 rounded-lg whitespace-nowrap border border-dashed border-emerald-400 bg-emerald-50 text-emerald-800 font-extrabold flex items-center space-x-1 hover:bg-emerald-100 transition-all shrink-0"
              title="Tambah Mata Pelajaran Manual Baru"
            >
              <PlusCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span>+ Mapel Manual</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cards List Display (Grouped Rapi vs Grid) */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-2 shadow-xs">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-xs text-slate-600 font-medium">Tidak ada materi yang cocok dengan pencarian / filter.</p>
        </div>
      ) : groupingMode === 'grouped' ? (
        <div className="space-y-4">
          {(Object.entries(groupedMapelMap) as [string, MateriBankItem[]][]).map(([mapel, items]) => (
            <div key={mapel} className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 bg-emerald-100 rounded-xl text-emerald-800 font-bold border border-emerald-200">
                    <BookMarked className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-slate-900">{mapel}</h3>
                    <p className="text-[10px] text-slate-500 font-medium">
                      Tersedia {items.length} pokok bahasan materi
                    </p>
                  </div>
                </div>
                <span className="text-[10px] bg-emerald-100 text-emerald-900 font-extrabold px-3 py-1 rounded-full border border-emerald-300">
                  {items.length} Materi
                </span>
              </div>

              <div className={`grid gap-2.5 ${viewMode === 'compact' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
                {items.map(item => renderItemCard(item))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`grid gap-2.5 ${viewMode === 'compact' ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'}`}>
          {filteredItems.map(item => renderItemCard(item))}
        </div>
      )}

      {/* Modal Form Add / Edit */}
      {showFormModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden text-xs text-slate-800">
            <div className="bg-slate-900 p-4 border-b border-slate-800 flex items-center justify-between text-white">
              <h3 className="font-extrabold text-sm text-white flex items-center space-x-2">
                <BookMarked className="w-4 h-4 text-emerald-400" />
                <span>{editingId ? 'Edit Data Materi' : 'Tambah Materi Baru ke Bank'}</span>
              </h3>
              <button
                onClick={() => setShowFormModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-4 space-y-3 max-h-[80vh] overflow-y-auto">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-800 font-bold block">Mata Pelajaran</label>
                  <button
                    type="button"
                    onClick={() => setShowAddMapelModal(true)}
                    className="text-[10px] bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded-lg border border-emerald-300 flex items-center space-x-1"
                  >
                    <PlusCircle className="w-3 h-3 text-emerald-600" />
                    <span>+ Mapel Manual</span>
                  </button>
                </div>
                <select
                  value={formMapel}
                  onChange={e => setFormMapel(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  {allMapelOptions.map((m, idx) => (
                    <option key={idx} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Semester & Tahun Ajaran */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-800 font-bold block mb-1">Semester</label>
                  <select
                    value={formSemester}
                    onChange={e => setFormSemester(e.target.value as 'Ganjil (1)' | 'Genap (2)')}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
                  >
                    <option value="Ganjil (1)">Ganjil (1)</option>
                    <option value="Genap (2)">Genap (2)</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-800 font-bold block mb-1">Tahun Ajaran</label>
                  <select
                    value={formTahunAjaran}
                    onChange={e => setFormTahunAjaran(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  >
                    {allTahunAjaranOptions.map((t, idx) => (
                      <option key={idx} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-800 font-bold block mb-1">Fase / Kelas Target</label>
                <select
                  value={formFase}
                  onChange={e => setFormFase(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium"
                >
                  <option value="Fase A (Kelas I MI)">Fase A (Kelas I MI)</option>
                  <option value="Fase A (Kelas II MI)">Fase A (Kelas II MI)</option>
                  <option value="Fase B (Kelas III MI)">Fase B (Kelas III MI)</option>
                  <option value="Fase B (Kelas IV MI)">Fase B (Kelas IV MI)</option>
                  <option value="Fase C (Kelas V MI)">Fase C (Kelas V MI)</option>
                  <option value="Fase C (Kelas VI MI)">Fase C (Kelas VI MI)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-800 font-bold block mb-1">Judul / Pokok Bahasa Materi</label>
                <input
                  type="text"
                  value={formJudul}
                  onChange={e => setFormJudul(e.target.value)}
                  placeholder="misal: Mengenal Sifat Allah Ar-Rahman (Maha Pengasih)"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-800 font-bold">Uraian Materi Pelajaran (Runtut, Detail, & Komprehensif)</label>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        const template = `1. Pengertian, Etimologi, & Konsep Utama: Uraikan definisi mendalam dan batasan konsep dari materi ${formJudul || 'pelajaran'}.\n\n2. Landasan Syariat & Dalil Al-Qur'an / Hadis / Keilmuan Relevan: Tuliskan lafaz Latin/terjemahan ayat/hadis atau landasan teori yang relevan.\n\n3. Ketentuan, Syarat, Rukun, & Komponen Pokok: Jelaskan kriteria teknis, syarat sah/wajib, rukun, atau elemen penting yang wajib dikuasai.\n\n4. Tata Cara, Urutan Langkah, & Adab Pembiasaan: Jabarkan tahapan pelaksanaan secara runtut dari awal hingga akhir beserta adab-adab terpuji.\n\n5. Integrasi Nilai Panca Cinta KBC & Hikmah: Hubungkan materi dengan pilar Panca Cinta KBC, kehangatan empati, serta hikmah emosional/sosial.\n\n6. Penerapan Praktis & Pembiasaan Akhlak Sehari-hari: Berikan contoh-contoh tindakan nyata murid di madrasah, rumah, dan lingkungan masyarakat.`;
                        setFormUraian(template);
                      }}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1 rounded-lg text-[10px] border border-slate-300 transition-all"
                      title="Sisipkan template 6 poin sub-bab"
                    >
                      ✨ Template 6 Sub-Bab
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateUraianAI}
                      disabled={isGeneratingUraian}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-2.5 py-1 rounded-lg text-[10px] flex items-center space-x-1.5 transition-all shadow-xs disabled:opacity-50"
                      title="Otomatisasi penyusunan 6 sub-bab uraian materi secara runtut & komprehensif via Gemini AI"
                    >
                      {isGeneratingUraian ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                          <span>Menyusun AI...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                          <span>Generate AI 6-Poin ⚡</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {genError && (
                  <div className="mb-2 p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-[11px] flex items-center space-x-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>{genError}</span>
                  </div>
                )}

                <textarea
                  rows={8}
                  value={formUraian}
                  onChange={e => setFormUraian(e.target.value)}
                  placeholder="1. Pengertian, Etimologi, & Konsep Utama...&#10;2. Landasan Syariat & Dalil...&#10;3. Ketentuan, Syarat, & Rukun...&#10;4. Tata Cara & Adab Pembiasaan...&#10;5. Integrasi Panca Cinta KBC & Hikmah...&#10;6. Penerapan Praktis Sehari-hari..."
                  className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 text-xs leading-relaxed focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-normal"
                  required
                />
              </div>

              <div>
                <label className="text-slate-800 font-bold block mb-1">Integrasi Panca Cinta Default (Opsional)</label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {PANCA_CINTA_OPTIONS.map((opt, idx) => {
                    const isSelected = formPancaCinta.includes(opt);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => togglePancaCintaInForm(opt)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] border transition-all ${
                          isSelected
                            ? 'bg-rose-50 border-rose-400 text-rose-800 font-extrabold'
                            : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                        }`}
                      >
                        ♥ {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-slate-800 font-bold block mb-1">Draf Capaian Pembelajaran (Opsional)</label>
                <textarea
                  rows={2}
                  value={formCapaian}
                  onChange={e => setFormCapaian(e.target.value)}
                  placeholder="Catatan draf CP atau tujuan pembelajaran untuk materi ini..."
                  className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-normal"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-5 py-2 rounded-xl text-xs shadow-xs"
                >
                  Simpan Materi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add Custom Mapel */}
      {showAddMapelModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center space-x-2">
                <PlusCircle className="w-4 h-4 text-emerald-600" />
                <span>Tambah Mata Pelajaran Manual</span>
              </h3>
              <button
                onClick={() => setShowAddMapelModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddNewCustomMapel} className="space-y-3">
              <div>
                <label className="text-slate-800 font-bold block mb-1 text-xs">Nama Mata Pelajaran Baru *</label>
                <input
                  type="text"
                  value={newMapelInput}
                  onChange={e => setNewMapelInput(e.target.value)}
                  placeholder="misal: Bahasa Jawa, Prakarya Khas, Koding & AI"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  autoFocus
                  required
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Mata pelajaran baru akan langsung disimpan dan muncul di filter serta pilihan dropdown.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddMapelModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold border border-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-4 py-2 rounded-xl text-xs shadow-xs"
                >
                  Tambah Mapel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirm Delete Single Materi */}
      {itemToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Konfirmasi Hapus Materi</h3>
                <p className="text-[11px] text-slate-500 font-medium">Tindakan ini tidak dapat dibatalkan.</p>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1 text-xs">
              <span className="text-[10px] font-extrabold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-md">
                {itemToDelete.mataPelajaran}
              </span>
              <p className="font-extrabold text-slate-900 leading-snug pt-1">
                {itemToDelete.judulMateri}
              </p>
              <p className="text-[11px] text-slate-600 line-clamp-2">
                {itemToDelete.uraianMateri}
              </p>
            </div>

            <div className="pt-2 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 transition-all"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteItem}
                className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-4 py-2 rounded-xl text-xs shadow-md transition-all flex items-center space-x-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Ya, Hapus Materi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirm Delete Custom Mapel */}
      {mapelToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 overflow-y-auto flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 border border-rose-200 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm">Hapus Mata Pelajaran Custom</h3>
                <p className="text-[11px] text-slate-500 font-medium">Hapus mapel dari daftar filter & pilihan</p>
              </div>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              Apakah Anda yakin ingin menghapus mata pelajaran <span className="font-extrabold text-slate-900">"{mapelToDelete}"</span>?
            </p>

            <div className="pt-2 flex items-center justify-end space-x-2">
              <button
                type="button"
                onClick={() => setMapelToDelete(null)}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 transition-all"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteMapel}
                className="bg-rose-600 hover:bg-rose-700 text-white font-extrabold px-4 py-2 rounded-xl text-xs shadow-md transition-all flex items-center space-x-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Mapel</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
