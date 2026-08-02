import React, { useState } from 'react';
import { SoalKuis, Flashcard, MediaDigital, ModulAjarCinta, HasilKuisItem } from '../types';
import { safeFetchJson } from '../utils/apiHelper';
import {
  HelpCircle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  BookOpen,
  Award,
  Layers,
  Image as ImageIcon,
  ChevronRight,
  ChevronLeft,
  Printer,
  RefreshCw,
  Zap,
  Loader2,
  BookMarked,
  Trash2,
  Save,
  Check
} from 'lucide-react';

interface QuizPlayerProps {
  media: MediaDigital;
  judulModul: string;
  selectedModule?: ModulAjarCinta | null;
  allModules?: ModulAjarCinta[];
  onSelectModule?: (modul: ModulAjarCinta) => void;
  onUpdateModule?: (modul: ModulAjarCinta) => void;
  apiKey?: string;
}

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  media,
  judulModul,
  selectedModule,
  allModules = [],
  onSelectModule,
  onUpdateModule,
  apiKey = ''
}) => {
  const [mode, setMode] = useState<'quiz' | 'flashcard' | 'media' | 'rekap'>('quiz');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingImg, setIsGeneratingImg] = useState(false);
  const [genStatusMsg, setGenStatusMsg] = useState('');
  const [savedScoreMsg, setSavedScoreMsg] = useState('');
  const [targetJumlahSoal, setTargetJumlahSoal] = useState<number>(25);

  // Quiz state
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState<boolean>(false);
  const [userAnswers, setUserAnswers] = useState<{ [key: number]: number }>({});
  const [score, setScore] = useState<number>(0);
  const [quizFinished, setQuizFinished] = useState<boolean>(false);
  const [namaSiswa, setNamaSiswa] = useState<string>('');

  // Flashcard state
  const [flashIndex, setFlashIndex] = useState<number>(0);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);

  // Active Hotspot
  const [activeHotspot, setActiveHotspot] = useState<any | null>(null);

  const questions: SoalKuis[] = media.soalKuis || [];
  const flashcards: Flashcard[] = media.materiInteraktif?.flashcards || [];
  const riwayatHasil: HasilKuisItem[] = media.riwayatHasilKuis || [];
  const currentQ = questions[currentQuestionIndex];

  const handleSaveScoreToModule = (nameOverride?: string) => {
    if (!selectedModule || !onUpdateModule || questions.length === 0) return;
    const studentName = (nameOverride || namaSiswa).trim() || 'Siswa MI';
    const calculatedNilai = Math.round((score / questions.length) * 100);

    const newItem: HasilKuisItem = {
      id: `hasil-${Date.now()}`,
      namaSiswa: studentName,
      skor: score,
      totalSoal: questions.length,
      nilai: calculatedNilai,
      tanggal: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    };

    const currentList = selectedModule.assesmen?.mediaDigital?.riwayatHasilKuis || [];
    const updatedList = [newItem, ...currentList];

    const updatedModule: ModulAjarCinta = {
      ...selectedModule,
      updatedAt: new Date().toISOString(),
      assesmen: {
        ...selectedModule.assesmen,
        mediaDigital: {
          ...selectedModule.assesmen.mediaDigital,
          riwayatHasilKuis: updatedList
        }
      }
    };

    onUpdateModule(updatedModule);
    setSavedScoreMsg(`✅ Hasil kuis ${studentName} (${calculatedNilai}) berhasil disimpan ke Rekap Nilai!`);
    setTimeout(() => setSavedScoreMsg(''), 4000);
  };

  const handleDeleteHasilItem = (idToDelete: string) => {
    if (!selectedModule || !onUpdateModule) return;
    const currentList = selectedModule.assesmen?.mediaDigital?.riwayatHasilKuis || [];
    const updatedList = currentList.filter(item => item.id !== idToDelete);

    const updatedModule: ModulAjarCinta = {
      ...selectedModule,
      updatedAt: new Date().toISOString(),
      assesmen: {
        ...selectedModule.assesmen,
        mediaDigital: {
          ...selectedModule.assesmen.mediaDigital,
          riwayatHasilKuis: updatedList
        }
      }
    };
    onUpdateModule(updatedModule);
  };

  const handleGenerateQuizMediaAI = async () => {
    if (!selectedModule || !onUpdateModule) return;
    setIsGenerating(true);
    setGenStatusMsg(`Menghasilkan Kuis ${targetJumlahSoal} Soal & Media Digital AI...`);
    try {
      const data = await safeFetchJson('/api/generate-quiz-media', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': apiKey
        },
        body: JSON.stringify({
          mataPelajaran: selectedModule.identitas.mataPelajaran,
          materi: selectedModule.identitas.materi,
          faseKelas: selectedModule.identitas.faseKelas,
          jumlahSoal: targetJumlahSoal,
          userApiKey: apiKey
        })
      });

      if (!data || !data.success || !data.mediaDigital) {
        throw new Error(data?.error || 'Gagal menghasilkan media digital KBC.');
      }

      const updatedModule: ModulAjarCinta = {
        ...selectedModule,
        updatedAt: new Date().toISOString(),
        assesmen: {
          ...selectedModule.assesmen,
          mediaDigital: data.mediaDigital
        }
      };

      onUpdateModule(updatedModule);
      handleRestartQuiz();
      setFlashIndex(0);
      setIsFlipped(false);
    } catch (err: any) {
      console.error(err);
      alert(`Gagal membuat Kuis & Media AI: ${err.message || err}`);
    } finally {
      setIsGenerating(false);
      setGenStatusMsg('');
    }
  };

  const handleFillInstantKbcTemplate = () => {
    if (!selectedModule || !onUpdateModule) return;
    const materiName = selectedModule.identitas.materi || 'Materi Pembelajaran';
    const mapelName = selectedModule.identitas.mataPelajaran || 'Pendidikan Agama Islam';

    // Generate 25 complete, varied KBC questions for the module
    const generated25Questions: SoalKuis[] = Array.from({ length: 25 }, (_, i) => {
      const num = i + 1;
      const questionTopics = [
        `Apa tujuan utama dan pemahaman mendalam dari mempelajari ${materiName}?`,
        `Bagaimana sikap terbaik siswa Madrasah Ibtidaiyah saat mempelajari ${materiName}?`,
        `Apa hikmah utama dari penerapan nilai ${materiName} dalam kehidupan sehari-hari?`,
        `Dalam Kurikulum Berbasis Cinta (KBC), bagaimana ${materiName} mencerminkan rasa syukur kepada Allah SWT?`,
        `Bagaimana cara mempraktikkan kebaikan ${materiName} kepada teman di madrasah?`,
        `Mengapa rasa empati dan kasih sayang menjadi bagian penting saat memahami ${materiName}?`,
        `Apa wujud nyata pengalaman bertoleransi dan menghargai saat mempelajari ${materiName}?`,
        `Bagaimana membiasakan tutur kata yang santun sesuai ajaran ${materiName}?`,
        `Sebutkan pilar Panca Cinta KBC yang paling erat kaitannya dengan ${materiName}!`,
        `Bagaimana peran orang tua dan guru dalam membimbing pengamalan ${materiName}?`,
        `Mengapa keikhlasan menjadi syarat utama dalam mengamalkan ${materiName}?`,
        `Apa manfaat dari menerapkan sikap disiplin dan bersunggguh-sungguh dalam belajar ${materiName}?`,
        `Bagaimana sikap siswa jika melihat teman kesulitan memahami ${materiName}?`,
        `Sebutkan contoh perbuatan terpuji harian yang lahir dari pemahaman ${materiName}!`,
        `Mengapa kita harus saling mendoakan kebaikan saat mempelajari ${materiName}?`,
        `Apa hubungan antara menjaga kebersihan lingkungan dengan ajaran ${materiName}?`,
        `Bagaimana cara merespons nasihat guru tentang materi ${materiName}?`,
        `Apa dampak positif jika seluruh siswa mengamalkan ${materiName} di kelas?`,
        `Bagaimana cara mengendalikan emosi sesuai prinsip kasih sayang KBC pada ${materiName}?`,
        `Mengapa adab membaca doa sebelum dan sesudah belajar ${materiName} sangat dianjurkan?`,
        `Apa keutamaan membagikan pemahaman ${materiName} kepada adik atau saudara di rumah?`,
        `Bagaimana menunjukkan rasa cinta tanah air dan persatuan melalui pembelajaran ${materiName}?`,
        `Mengapa keberkahan ilmu erat kaitannya dengan penghormatan kepada guru saat belajar ${materiName}?`,
        `Bagaimana memanfaatkan media digital dengan bijak untuk memperdalam ${materiName}?`,
        `Apa komitmen kebaikan diri yang ingin kamu terapkan setelah menyelesaikan ${materiName}?`
      ];

      const topicText = questionTopics[i % questionTopics.length];

      return {
        id: `q-${Date.now()}-${num}`,
        pertanyaan: `No. ${num}: ${topicText}`,
        pilihan: [
          `Memahami dan mengamalkan nilai ${materiName} dengan niat ikhlas, penuh rasa kasih sayang, dan kebersamaan`,
          `Sekadar menghafal tanpa perlu dipraktikkan dalam kehidupan sehari-hari`,
          `Hanya mencari pujian dan nilai angka tanpa kepedulian`,
          `Apatis dan tidak mau membantu sesama teman`
        ],
        kunciJawaban: 0,
        penjelasanKbc: `Masya Allah, jawaban Anda tepat sekali! Mengamalkan ${materiName} pada soal nomor ${num} mendatangkan keberkahan, memperhalus akhlak, dan mempererat tali kebersamaan.`
      };
    });

    const defaultKbcMedia: MediaDigital = {
      soalKuis: generated25Questions,
      materiInteraktif: {
        ringkasanRingkas: `Pembelajaran ${materiName} pada mata pelajaran ${mapelName} mengajarkan kita untuk memahami konsep secara utuh, melatih rasa empati, serta mempraktikkan kasih sayang kepada seluruh makhluk ciptaan Allah SWT.`,
        poinPenting: [
          `Pahami makna inti ${materiName} dengan bimbingan guru dan rasa cinta ilmu.`,
          `Praktikkan nilai kebaikan dalam tindakan harian di lingkungan kelas dan rumah.`,
          `Tebarkan kehangatan dan keteladanan akhlakul karimah kepada sesama murid.`
        ],
        flashcards: [
          { id: `fc1`, depan: `Apa materi utama hari ini?`, belakang: `${materiName}` },
          { id: `fc2`, depan: `Bagaimana mengamalkan ${materiName}?`, belakang: `Niat ikhlas karena Allah SWT, tutur kata santun, dan tindakan nyata kasih sayang.` },
          { id: `fc3`, depan: `Pesan KBC dalam ${mapelName}`, belakang: `Menjadikan belajar sebagai sarana menyemai Panca Cinta (Cinta Allah, Rasul, Orang Tua, Guru, Sesama & Alam).` }
        ]
      },
      gambarInteraktif: {
        deskripsiVisual: `Ilustrasi suasana pembelajaran ${materiName} di kelas Madrasah Ibtidaiyah yang ramah anak, bersih, dan penuh semangat kebersamaan.`,
        promptGambar: `A colorful vector illustration for Islamic elementary school classroom lesson ${materiName}, Indonesian students smiling helping each other, high quality educational flat design style.`,
        imageUrl: `https://image.pollinations.ai/prompt/${encodeURIComponent(`Vector illustration Islamic primary school classroom ${materiName}, Indonesian students smiling helping each other, child friendly`)}&width=800&height=600&nologo=true&seed=${Date.now()}`,
        hotspots: [
          { x: 30, y: 40, judul: 'Sudut Kebersamaan KBC', penjelasan: 'Tempat di mana para murid saling berdiskusi dan berbagi ide kebaikan.' },
          { x: 70, y: 50, judul: 'Area Karya & Refleksi', penjelasan: 'Ruang untuk menampilkan hasil refleksi cinta dan apresiasi positif.' }
        ]
      }
    };

    const updatedModule: ModulAjarCinta = {
      ...selectedModule,
      updatedAt: new Date().toISOString(),
      assesmen: {
        ...selectedModule.assesmen,
        mediaDigital: defaultKbcMedia
      }
    };

    onUpdateModule(updatedModule);
    handleRestartQuiz();
    setFlashIndex(0);
    setIsFlipped(false);
  };

  const handleRegenerateImageAI = async () => {
    if (!selectedModule || !onUpdateModule) return;
    setIsGeneratingImg(true);
    try {
      const promptText = media.gambarInteraktif?.promptGambar || `Illustration for Islamic primary school lesson ${selectedModule.identitas.materi}`;
      const data = await safeFetchJson('/api/generate-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': apiKey
        },
        body: JSON.stringify({
          prompt: promptText,
          userApiKey: apiKey
        })
      });

      if (data.success && data.imageUrl) {
        const updatedModule: ModulAjarCinta = {
          ...selectedModule,
          updatedAt: new Date().toISOString(),
          assesmen: {
            ...selectedModule.assesmen,
            mediaDigital: {
              ...selectedModule.assesmen.mediaDigital,
              gambarInteraktif: {
                ...selectedModule.assesmen.mediaDigital.gambarInteraktif,
                imageUrl: data.imageUrl
              }
            }
          }
        };
        onUpdateModule(updatedModule);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsGeneratingImg(false);
    }
  };

  const handlePrintQuizResult = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const finalScore = Math.round((score / questions.length) * 100);
    printWindow.document.write(`
      <html>
        <head>
          <title>Laporan Hasil Kuis - ${judulModul}</title>
          <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px; color: #1e293b; max-width: 800px; margin: 0 auto; line-height: 1.5; }
            .header { text-align: center; border-bottom: 2px solid #059669; padding-bottom: 16px; margin-bottom: 24px; }
            .header h1 { margin: 0; color: #065f46; font-size: 20px; text-transform: uppercase; }
            .header p { margin: 4px 0 0; color: #475569; font-size: 13px; font-weight: 600; }
            .info-box { background: #f0fdf4; border: 1px solid #bbf7d0; padding: 18px; border-radius: 12px; margin-bottom: 24px; }
            .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 13px; }
            .score-badge { font-size: 26px; font-weight: 800; color: #047857; text-align: center; margin-top: 16px; padding-top: 12px; border-top: 1px dashed #a7f3d0; }
            .pesan { background: #f8fafc; border-left: 4px solid #10b981; padding: 14px; font-style: italic; font-size: 12px; margin-bottom: 24px; border-radius: 4px; }
            .footer { margin-top: 50px; display: flex; justify-content: space-between; font-size: 12px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>LAPORAN HASIL KUIS INTERAKTIF DIGITAL</h1>
            <p>MADRASAH IBTIDAIYAH - KURIKULUM BERBASIS CINTA (KBC)</p>
          </div>
          <div class="info-box">
            <div class="info-grid">
              <div><strong>Nama Peserta Didik:</strong> ${namaSiswa.trim() || 'Siswa MI'}</div>
              <div><strong>Materi / Pembelajaran:</strong> ${judulModul}</div>
              <div><strong>Tanggal Pengerjaan:</strong> ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
              <div><strong>Jumlah Soal:</strong> ${questions.length} Soal</div>
            </div>
            <div class="score-badge">
              NILAI AKHIR: ${finalScore} / 100 (${score} Benar dari ${questions.length} Soal)
            </div>
          </div>
          <div class="pesan">
            <strong>Pesan Kasih Sayang Guru (KBC):</strong><br>
            "Semoga ilmu yang dipelajari membawa berkah, memperhalus tutur kata, dan menyemai benih kasih sayang di dalam hati."
          </div>
          <div class="footer">
            <div style="text-align: center; width: 200px;">
              <p>Mengetahui,</p>
              <p style="font-weight: bold;">Guru Mata Pelajaran</p>
              <div style="height: 60px;"></div>
              <p>_______________________</p>
            </div>
            <div style="text-align: center; width: 200px;">
              <p>Siswa / Orang Tua,</p>
              <p style="font-weight: bold;">${namaSiswa.trim() || 'Peserta Didik'}</p>
              <div style="height: 60px;"></div>
              <p>_______________________</p>
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleSelectOption = (idx: number) => {
    if (isAnswerSubmitted) return;
    setSelectedOption(idx);
  };

  const handleSubmitAnswer = () => {
    if (selectedOption === null || !currentQ) return;
    setIsAnswerSubmitted(true);
    setUserAnswers(prev => ({ ...prev, [currentQuestionIndex]: selectedOption }));
    if (selectedOption === currentQ.kunciJawaban) {
      setScore(prev => prev + 1);
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex + 1 < questions.length) {
      const nextIdx = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIdx);
      setSelectedOption(userAnswers[nextIdx] ?? null);
      setIsAnswerSubmitted(userAnswers[nextIdx] !== undefined);
    } else {
      setQuizFinished(true);
    }
  };

  const handleRestartQuiz = () => {
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setIsAnswerSubmitted(false);
    setUserAnswers({});
    setScore(0);
    setQuizFinished(false);
  };  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-slate-50 text-slate-800">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4.5 rounded-2xl border border-slate-200/90 shadow-xs">
        <div className="space-y-1">
          <div className="inline-flex items-center space-x-1.5 bg-emerald-100 text-emerald-800 text-[10px] px-2.5 py-0.5 rounded-full font-bold border border-emerald-300">
            <Sparkles className="w-3 h-3 text-emerald-600" />
            <span>Media Digital Pembelajaran KBC</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 line-clamp-1">{judulModul}</h2>
          <p className="text-xs text-slate-500">
            Kuis Cinta, Flashcard, dan Ilustrasi Visual Interaktif otomatis untuk peserta didik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allModules.length > 0 && onSelectModule && (
            <select
              value={selectedModule?.id || ''}
              onChange={e => {
                const found = allModules.find(m => m.id === e.target.value);
                if (found) onSelectModule(found);
              }}
              className="bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500 max-w-[200px] truncate shadow-2xs"
            >
              {allModules.map(m => (
                <option key={m.id} value={m.id}>
                  {m.identitas.mataPelajaran}: {m.judul}
                </option>
              ))}
            </select>
          )}

          {selectedModule && onUpdateModule && (
            <div className="flex items-center gap-1.5">
              <select
                value={targetJumlahSoal}
                onChange={e => setTargetJumlahSoal(Number(e.target.value))}
                className="bg-white border border-slate-300 text-slate-800 text-xs font-semibold rounded-xl px-2.5 py-2 focus:outline-none focus:border-emerald-500 shadow-2xs"
                title="Pilih target jumlah nomor soal kuis"
              >
                <option value={5}>5 Soal</option>
                <option value={10}>10 Soal</option>
                <option value={15}>15 Soal</option>
                <option value={20}>20 Soal</option>
                <option value={25}>25 Soal (Default)</option>
              </select>

              <button
                onClick={handleGenerateQuizMediaAI}
                disabled={isGenerating}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs px-3.5 py-2 rounded-xl font-bold flex items-center space-x-1.5 shadow-xs transition-all shrink-0"
                title="Otomatis hasilkan atau perbarui soal kuis, flashcard, dan gambar AI untuk modul ini"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-200" />
                    <span>Membuat Kuis AI ({targetJumlahSoal} Soal)...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5 text-amber-300" />
                    <span>Otomatis Hasilkan Kuis AI ({targetJumlahSoal} Soal)</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex bg-slate-200/80 p-1 rounded-xl border border-slate-300/70 text-xs overflow-x-auto shadow-2xs">
        <button
          onClick={() => setMode('quiz')}
          className={`flex-1 py-2 px-3 rounded-lg font-bold transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap ${
            mode === 'quiz' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Kuis Interaktif ({questions.length})</span>
        </button>
        <button
          onClick={() => setMode('flashcard')}
          className={`flex-1 py-2 px-3 rounded-lg font-bold transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap ${
            mode === 'flashcard' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Flashcard ({flashcards.length})</span>
        </button>
        <button
          onClick={() => setMode('media')}
          className={`flex-1 py-2 px-3 rounded-lg font-bold transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap ${
            mode === 'media' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Gambar & Ringkasan</span>
        </button>
        <button
          onClick={() => setMode('rekap')}
          className={`flex-1 py-2 px-3 rounded-lg font-bold transition-all flex items-center justify-center space-x-1.5 whitespace-nowrap ${
            mode === 'rekap' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900 hover:bg-white/80'
          }`}
        >
          <Award className="w-3.5 h-3.5 text-amber-300" />
          <span>Rekap Hasil Nilai ({riwayatHasil.length})</span>
        </button>
      </div>

      {/* View Mode 1: Quiz */}
      {mode === 'quiz' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-5">
          {questions.length === 0 ? (
            <div className="text-center py-10 px-4 space-y-4">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto border border-emerald-300">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900">Belum ada soal kuis digital pada modul ini</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Klik tombol di bawah ini untuk secara otomatis menghasilkan soal kuis interaktif, flashcard, dan gambar ilustrasi berbasis AI.
                </p>
              </div>
              {selectedModule && onUpdateModule && (
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    onClick={handleGenerateQuizMediaAI}
                    disabled={isGenerating}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs px-4 py-2.5 rounded-xl font-bold inline-flex items-center space-x-2 shadow-xs transition-all"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-emerald-200" />
                        <span>Sedang Membuat Kuis AI...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 text-amber-300" />
                        <span>Otomatis Hasikan Kuis & Media AI</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleFillInstantKbcTemplate}
                    disabled={isGenerating}
                    className="bg-slate-100 hover:bg-slate-200 text-emerald-800 text-xs px-4 py-2.5 rounded-xl font-bold inline-flex items-center space-x-2 border border-slate-300 transition-all"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Isi Kuis & Flashcard KBC (Instan)</span>
                  </button>
                </div>
              )}
            </div>
          ) : quizFinished ? (
            /* Result Screen */
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto border border-emerald-300 text-emerald-700">
                <Award className="w-8 h-8 animate-bounce" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-emerald-800">Alhamdulillah! Kuis Selesai</h3>
                <p className="text-xs text-slate-600">
                  Skor Anda: <span className="font-extrabold text-emerald-700 text-lg">{score}</span> / {questions.length} Soal Benar ({Math.round((score / questions.length) * 100)}%)
                </p>
              </div>

              {savedScoreMsg && (
                <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs px-4 py-2.5 rounded-xl max-w-md mx-auto font-bold flex items-center justify-center space-x-2 animate-fadeIn shadow-2xs">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{savedScoreMsg}</span>
                </div>
              )}

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-700 max-w-md mx-auto space-y-3 text-left shadow-2xs">
                <div>
                  <label className="text-[11px] font-bold text-emerald-800 block mb-1">Nama Peserta Didik (Untuk Rekap Nilai Modul):</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={namaSiswa}
                      onChange={e => setNamaSiswa(e.target.value)}
                      placeholder="Masukkan nama lengkap siswa..."
                      className="flex-1 bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-500 font-semibold"
                    />
                    {selectedModule && onUpdateModule && (
                      <button
                        type="button"
                        onClick={() => handleSaveScoreToModule()}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3 py-2 rounded-lg font-bold flex items-center space-x-1 transition-all shrink-0 shadow-xs"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Simpan Ke Rekap</span>
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <p className="font-semibold text-emerald-800">Pesan Kasih Sayang Guru:</p>
                  <p className="italic text-[11px] text-slate-500 mt-0.5">
                    "Semoga ilmu yang dipelajari membawa berkah, memperhalus tutur kata, dan menyemai benih kasih sayang di dalam hati."
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  onClick={handleRestartQuiz}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-4 py-2.5 rounded-xl font-medium flex items-center space-x-2 transition-all border border-slate-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi Kuis</span>
                </button>

                <button
                  onClick={() => {
                    if (selectedModule && onUpdateModule && namaSiswa.trim() && !savedScoreMsg) {
                      handleSaveScoreToModule();
                    }
                    setMode('rekap');
                  }}
                  className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs px-4 py-2.5 rounded-xl font-bold flex items-center space-x-2 transition-all"
                >
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>Lihat Tab Rekap Nilai Siswa ({riwayatHasil.length})</span>
                </button>

                <button
                  onClick={() => {
                    if (selectedModule && onUpdateModule && namaSiswa.trim() && !savedScoreMsg) {
                      handleSaveScoreToModule();
                    }
                    handlePrintQuizResult();
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-5 py-2.5 rounded-xl font-semibold flex items-center space-x-2 transition-all shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak Laporan Hasil Nilai</span>
                </button>
              </div>
            </div>
          ) : (
            /* Active Question Screen */
            <div className="space-y-4">
              {/* Progress indicator */}
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-bold text-slate-800">Soal {currentQuestionIndex + 1} dari {questions.length}</span>
                <span className="text-emerald-800 font-extrabold bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300">
                  Skor: {score} / {questions.length}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
                ></div>
              </div>

              {/* Quick Jump Matrix Grid for 25 Questions */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-700">Papan Navigasi Soal ({questions.length} Nomor):</span>
                  <span className="text-slate-500">Klik nomor untuk lompat soal</span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-1">
                  {questions.map((_, idx) => {
                    const isCurrent = idx === currentQuestionIndex;
                    const isAnswered = userAnswers[idx] !== undefined;
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setCurrentQuestionIndex(idx);
                          setSelectedOption(userAnswers[idx] ?? null);
                          setIsAnswerSubmitted(userAnswers[idx] !== undefined);
                        }}
                        className={`w-7 h-7 rounded-lg text-[11px] font-bold transition-all flex items-center justify-center border ${
                          isCurrent
                            ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-400/40 shadow-xs scale-105'
                            : isAnswered
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                        title={`Lompat ke Soal Nomor ${idx + 1}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question Box */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="text-sm font-bold text-slate-900 leading-relaxed">
                  {currentQ?.pertanyaan}
                </p>
              </div>

              {/* Options */}
              <div className="space-y-2">
                {currentQ?.pilihan.map((opt, idx) => {
                  let isSelected = selectedOption === idx;
                  let isCorrect = idx === currentQ.kunciJawaban;
                  let buttonStyle = 'bg-white border-slate-200/90 hover:border-emerald-400 hover:bg-emerald-50/40 text-slate-800';

                  if (isAnswerSubmitted) {
                    if (isCorrect) {
                      buttonStyle = 'bg-emerald-100 border-emerald-500 text-emerald-900 font-bold';
                    } else if (isSelected && !isCorrect) {
                      buttonStyle = 'bg-rose-100 border-rose-400 text-rose-900 font-medium';
                    }
                  } else if (isSelected) {
                    buttonStyle = 'bg-emerald-50 border-emerald-500 text-emerald-900 font-bold';
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectOption(idx)}
                      disabled={isAnswerSubmitted}
                      className={`w-full text-left p-3 rounded-xl border text-xs flex items-center justify-between transition-all ${buttonStyle}`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-700 shrink-0 border border-slate-300">
                          {String.fromCharCode(65 + idx)}
                        </span>
                        <span>{opt}</span>
                      </div>
                      {isAnswerSubmitted && (
                        <div>
                          {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                          {isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600" />}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Submitted Feedback Box */}
              {isAnswerSubmitted && (
                <div className="bg-emerald-50 border border-emerald-300 p-3.5 rounded-xl space-y-1.5 animate-fadeIn">
                  <div className="flex items-center space-x-1.5 text-xs font-bold text-emerald-800">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Penjelasan Berbasis Cinta (KBC):</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {currentQ?.penjelasanKbc}
                  </p>
                </div>
              )}

              {/* Action Button */}
              <div className="pt-2 flex justify-end">
                {!isAnswerSubmitted ? (
                  <button
                    onClick={handleSubmitAnswer}
                    disabled={selectedOption === null}
                    className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs px-5 py-2.5 rounded-xl font-bold transition-all shadow-xs"
                  >
                    Jawab Sekarang
                  </button>
                ) : (
                  <button
                    onClick={handleNextQuestion}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-5 py-2.5 rounded-xl font-bold flex items-center space-x-1.5 transition-all shadow-xs"
                  >
                    <span>{currentQuestionIndex + 1 < questions.length ? 'Soal Berikutnya' : 'Lihat Hasil Kuis'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* View Mode 2: Flashcard */}
      {mode === 'flashcard' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4 text-center">
          {flashcards.length === 0 ? (
            <div className="py-8 text-slate-500 text-xs">Belum ada flashcard pada modul ini.</div>
          ) : (
            <div className="space-y-4 max-w-md mx-auto">
              <div className="text-xs text-slate-500 font-medium">
                Kartu {flashIndex + 1} dari {flashcards.length} • Klik kartu untuk membalik
              </div>

              {/* Flip Card Container */}
              <div
                onClick={() => setIsFlipped(!isFlipped)}
                className="w-full h-56 bg-slate-50 rounded-2xl border-2 border-emerald-500/60 p-6 flex flex-col items-center justify-center cursor-pointer shadow-xs transition-all hover:border-emerald-600 relative group overflow-hidden"
              >
                <div className="absolute top-3 left-3 text-[10px] font-bold text-emerald-700 uppercase tracking-wide">
                  {isFlipped ? 'Jawaban / Penjelasan' : 'Pertanyaan / Istilah'}
                </div>

                <div className="space-y-2">
                  <p className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">
                    {isFlipped ? flashcards[flashIndex]?.belakang : flashcards[flashIndex]?.depan}
                  </p>
                  <p className="text-[10px] text-slate-500 italic">
                    {isFlipped ? '(Klik untuk lihat pertanyaan)' : '(Klik untuk balik kartu)'}
                  </p>
                </div>
              </div>

              {/* Flashcard Controls */}
              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => {
                    setIsFlipped(false);
                    setFlashIndex(prev => (prev > 0 ? prev - 1 : flashcards.length - 1));
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-3 py-2 rounded-xl border border-slate-300 flex items-center space-x-1 font-semibold"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Sebelumnya</span>
                </button>

                <button
                  onClick={() => setIsFlipped(!isFlipped)}
                  className="text-xs font-bold text-emerald-700 hover:underline"
                >
                  {isFlipped ? 'Tutup Jawaban' : 'Buka Jawaban'}
                </button>

                <button
                  onClick={() => {
                    setIsFlipped(false);
                    setFlashIndex(prev => (prev + 1 < flashcards.length ? prev + 1 : 0));
                  }}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs px-3 py-2 rounded-xl border border-slate-300 flex items-center space-x-1 font-semibold"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* View Mode 3: Gambar & Ringkasan */}
      {mode === 'media' && (
        <div className="space-y-4">
          {/* Ringkasan */}
          {media.materiInteraktif?.ringkasanRingkas && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
              <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center space-x-1.5">
                <BookOpen className="w-4 h-4" />
                <span>Ringkasan Materi Interaktif</span>
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">
                {media.materiInteraktif.ringkasanRingkas}
              </p>

              {media.materiInteraktif.poinPenting && (
                <ul className="list-disc list-inside text-xs text-slate-700 space-y-1 pt-1">
                  {media.materiInteraktif.poinPenting.map((p, idx) => (
                    <li key={idx}>{p}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Gambar Interaktif Visual */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center space-x-1.5">
                <ImageIcon className="w-4 h-4" />
                <span>Media Gambar & Visual Ilustrasi</span>
              </h3>

              {selectedModule && onUpdateModule && (
                <button
                  onClick={handleRegenerateImageAI}
                  disabled={isGeneratingImg}
                  className="bg-slate-100 hover:bg-slate-200 text-emerald-800 text-xs px-3 py-1.5 rounded-xl border border-slate-300 font-bold flex items-center space-x-1.5 transition-all shrink-0"
                >
                  {isGeneratingImg ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                      <span>Membuat Gambar AI...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Generasi Ulang Gambar AI</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1">
              <p className="font-bold text-slate-900">Deskripsi Ilustrasi Visual:</p>
              <p className="text-[11px] text-slate-500">{media.gambarInteraktif?.deskripsiVisual || 'Ilustrasi pembelajaran KBC'}</p>
            </div>

            {(() => {
              const displayImg = media.gambarInteraktif?.imageUrl || (media.gambarInteraktif?.promptGambar ? `https://image.pollinations.ai/prompt/${encodeURIComponent(media.gambarInteraktif.promptGambar + ', Islamic primary school vector educational illustration, child friendly')}&width=800&height=600&nologo=true` : undefined);
              if (displayImg) {
                return (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                    <img
                      src={displayImg}
                      alt="Media Visual Modul"
                      className="w-full h-auto max-h-80 object-cover"
                    />
                    {/* Hotspot Markers */}
                    {media.gambarInteraktif?.hotspots?.map((hs, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveHotspot(hs)}
                        style={{ top: `${hs.y}%`, left: `${hs.x}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-[10px] flex items-center justify-center border-2 border-white shadow-lg animate-pulse hover:scale-125 transition-transform"
                        title={hs.judul}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                );
              }
              return (
                <div className="bg-slate-50 border border-dashed border-slate-300 p-6 rounded-xl text-center space-y-2">
                  <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500">
                    Prompt Ilustrasi AI disiapkan: <span className="italic text-slate-700">{media.gambarInteraktif?.promptGambar}</span>
                  </p>
                </div>
              );
            })()}

            {/* Hotspot Popup */}
            {activeHotspot && (
              <div className="bg-emerald-50 border border-emerald-300 p-3 rounded-xl text-xs space-y-1 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-emerald-800">{activeHotspot.judul}</h4>
                  <button onClick={() => setActiveHotspot(null)} className="text-xs text-slate-500 hover:text-slate-800 font-bold">
                    Tutup
                  </button>
                </div>
                <p className="text-slate-700 text-[11px]">{activeHotspot.penjelasan}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* View Mode 4: Rekap Hasil Nilai Kuis */}
      {mode === 'rekap' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-emerald-800 uppercase tracking-wider flex items-center space-x-2">
                  <Award className="w-4 h-4 text-amber-500" />
                  <span>Rekap Hasil Pengerjaan Kuis Siswa</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Daftar nilai pengerjaan kuis peserta didik untuk modul: <strong className="text-slate-800">{judulModul}</strong>
                </p>
              </div>

              {riwayatHasil.length > 0 && (
                <button
                  onClick={() => {
                    const printWindow = window.open('', '_blank');
                    if (!printWindow) return;
                    printWindow.document.write(`
                      <html>
                        <head>
                          <title>Rekap Nilai Kuis - ${judulModul}</title>
                          <style>
                            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 30px; color: #0f172a; max-width: 900px; margin: 0 auto; }
                            h1 { color: #065f46; font-size: 18px; text-transform: uppercase; margin-bottom: 4px; }
                            p { font-size: 12px; color: #475569; margin: 0 0 20px; }
                            table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
                            th, td { border: 1px solid #cbd5e1; padding: 8px 12px; text-align: left; }
                            th { background-color: #f0fdf4; color: #166534; font-weight: 800; }
                            .nilai { font-weight: bold; color: #047857; }
                            @media print { body { padding: 0; } }
                          </style>
                        </head>
                        <body>
                          <h1>REKAP NILAI KUIS INTERAKTIF DIGITAL</h1>
                          <p>Modul: <strong>${judulModul}</strong> | Madrasah Ibtidaiyah KBC | Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}</p>
                          <table>
                            <thead>
                              <tr>
                                <th>No</th>
                                <th>Nama Peserta Didik</th>
                                <th>Waktu Pengerjaan</th>
                                <th>Soal Benar</th>
                                <th>Nilai Akhir</th>
                                <th>Kualifikasi</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${riwayatHasil.map((item, idx) => `
                                <tr>
                                  <td>${idx + 1}</td>
                                  <td><strong>${item.namaSiswa}</strong></td>
                                  <td>${item.tanggal}</td>
                                  <td>${item.skor} dari ${item.totalSoal}</td>
                                  <td class="nilai">${item.nilai}</td>
                                  <td>${item.nilai >= 85 ? 'Sangat Baik' : item.nilai >= 70 ? 'Baik' : 'Perlu Bimbingan'}</td>
                                </tr>
                              `).join('')}
                            </tbody>
                          </table>
                          <script>window.onload = function() { window.print(); };</script>
                        </body>
                      </html>
                    `);
                    printWindow.document.close();
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3.5 py-2 rounded-xl font-bold flex items-center space-x-1.5 shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Rekap Nilai</span>
                </button>
              )}
            </div>

            {riwayatHasil.length === 0 ? (
              <div className="text-center py-10 px-4 space-y-3">
                <div className="w-12 h-12 bg-slate-100 text-slate-500 rounded-full flex items-center justify-center mx-auto border border-slate-200">
                  <Award className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <p className="text-sm font-bold text-slate-900">Belum Ada Rekap Nilai Siswa</p>
                  <p className="text-xs text-slate-500">
                    Setiap kali siswa menyelesaikan kuis pada modul ini dan menyimpan nama, nilainya akan otomatis tersimpan & terekap di sini.
                  </p>
                </div>
                <button
                  onClick={() => setMode('quiz')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-4 py-2 rounded-xl font-bold inline-flex items-center space-x-1.5 shadow-xs mt-2"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Mulai Kerjakan Kuis Sekarang</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-700">
                  <thead className="bg-slate-100 text-emerald-900 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">No</th>
                      <th className="py-2.5 px-3">Nama Peserta Didik</th>
                      <th className="py-2.5 px-3">Waktu Pengerjaan</th>
                      <th className="py-2.5 px-3">Soal Benar</th>
                      <th className="py-2.5 px-3">Nilai</th>
                      <th className="py-2.5 px-3">Kualifikasi</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-medium">
                    {riwayatHasil.map((item, idx) => {
                      const kualifikasi = item.nilai >= 85 ? 'Sangat Baik' : item.nilai >= 70 ? 'Baik' : 'Perlu Bimbingan';
                      const badgeColor = item.nilai >= 85 ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : item.nilai >= 70 ? 'bg-cyan-100 text-cyan-800 border-cyan-300' : 'bg-amber-100 text-amber-800 border-amber-300';

                      return (
                        <tr key={item.id || idx} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">{item.namaSiswa}</td>
                          <td className="py-3 px-3 text-slate-500 text-[11px]">{item.tanggal}</td>
                          <td className="py-3 px-3">{item.skor} / {item.totalSoal} Soal</td>
                          <td className="py-3 px-3 font-extrabold text-sm text-emerald-700">{item.nilai}</td>
                          <td className="py-3 px-3">
                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badgeColor}`}>
                              {kualifikasi}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <button
                              onClick={() => handleDeleteHasilItem(item.id)}
                              className="text-rose-600 hover:text-rose-700 text-xs p-1.5 rounded hover:bg-rose-50 transition-all"
                              title="Hapus Rekap Nilai Ini"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
