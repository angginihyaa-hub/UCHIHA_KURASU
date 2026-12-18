import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  Eye,
  EyeOff,
  Headphones,
  KeyRound,
  Lock,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { api, ApiError, setAuthToken } from '../lib/api';
import { clearSavedStudentCredential } from '../lib/savedCredentials';
import type { AuthUser, PendingMemberItem } from '../types/jft';
import { useAppTheme } from '../utils/theme';
import { DojoBrandLockup } from './DojoBrand';

interface LoginViewProps {
  onAuthenticated: (user: AuthUser) => void;
  kickNotice?: string | null;
  onDismissKickNotice?: () => void;
}

type AuthTab = 'student-login' | 'student-register' | 'admin-login';

const DOJO_SLIDESHOW_PHOTOS: Array<{ src: string; portrait?: boolean }> = [
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.41_621f4291.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.41__2__9224abe9.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.43_bb712169.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.44_3e393d90.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.45__1__9e427c00.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.45_d6adc8bc.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.46__1__994b2812.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.46_26139525.jpeg' },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.41__1__645302cf.jpeg', portrait: true },
  { src: '/assets/aistudio/WhatsApp_Image_2026-12-08_at_20.08.42_f847211a.jpeg', portrait: true },
];

const SLIDE_INTERVAL_MS = 4500;

export const LoginView: React.FC<LoginViewProps> = ({
  onAuthenticated,
  kickNotice,
  onDismissKickNotice,
}) => {
  const [tab, setTab] = useState<AuthTab>('student-login');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [pendingMembers, setPendingMembers] = useState<PendingMemberItem[]>([]);
  const [registerMode, setRegisterMode] = useState<'member' | 'new'>('member');
  const [selectedMemberId, setSelectedMemberId] = useState('');

  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminClaimed, setAdminClaimed] = useState(true);

  const [slideIndex, setSlideIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isDark, toggleTheme } = useAppTheme();

  const loadPendingMembers = () => {
    api
      .getPendingMembers()
      .then((res) => {
        const list = Array.isArray(res.members) ? res.members : [];
        setPendingMembers(list);
        if (list.length === 0) {
          setRegisterMode('new');
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    clearSavedStudentCredential();
    let active = true;
    api
      .getAuthStatus()
      .then((status) => {
        if (!active) return;
        setAdminClaimed(status.adminClaimed);
      })
      .catch(() => {});
    api
      .getPendingMembers()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.members) ? res.members : [];
        setPendingMembers(list);
        if (list.length === 0) {
          setRegisterMode('new');
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Auto-advance Dojo photo slideshow every 4.5 seconds
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % DOJO_SLIDESHOW_PHOTOS.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const handleStudentLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.loginStudent(username, password);
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  const handleStudentRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedUsername = username.trim();
    const usernameLower = trimmedUsername.toLowerCase();
    const useMemberList = registerMode === 'member' && pendingMembers.length > 0;
    const selectedMember = useMemberList
      ? pendingMembers.find((m) => m.memberId === selectedMemberId)
      : null;

    if (useMemberList && !selectedMember) {
      setError('Silakan pilih nama Anda dari daftar member terlebih dahulu.');
      return;
    }
    const finalFullName = selectedMember ? selectedMember.fullName : fullName.trim();
    if (finalFullName.length < 2 || finalFullName.length > 60) {
      setError('Isi nama lengkap Anda (2–60 karakter).');
      return;
    }
    if (usernameLower.length < 3 || usernameLower.length > 32 || !/^[a-z0-9_.-]+$/.test(usernameLower)) {
      setError('Username harus 3–32 karakter (huruf, angka, titik, atau garis bawah).');
      return;
    }
    if (password.length < 4 || password.length > 64) {
      setError('Password minimal 4 karakter.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.registerStudent(
        usernameLower,
        finalFullName,
        password,
        selectedMember ? selectedMember.memberId : undefined,
      );

      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal mendaftarkan akun siswa.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = adminClaimed
        ? await api.loginAdmin(adminUsername, adminPassword)
        : await api.claimAdmin(adminUsername, adminPassword);
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal masuk sebagai Host Admin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dojo-shell dojo-grid-bg text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract: 3-zone sleek glass header */}
      <header className="sticky top-0 z-30 w-full dojo-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <DojoBrandLockup size="md" subtitle="Anggi Sensei · JFT-Basic" />

          <nav className="hidden lg:flex items-center gap-2 text-xs text-zinc-300">
            <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] whitespace-nowrap">
              34 Paket Step
            </span>
            <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] whitespace-nowrap">
              Durasi 60 Menit
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 font-semibold whitespace-nowrap">
              Lulus ≥ 220/250
            </span>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              className="min-h-[40px] px-3 py-2 text-xs font-semibold rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-amber-300 inline-flex items-center gap-1.5 transition-all"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline text-zinc-200">
                {isDark ? 'Terang' : 'Gelap'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setTab(tab === 'admin-login' ? 'student-login' : 'admin-login');
              }}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-zinc-100 inline-flex items-center gap-2 transition-all whitespace-nowrap shrink-0"
            >
              {tab === 'admin-login' ? (
                <>
                  <UserCheck className="w-3.5 h-3.5 text-red-400" />
                  <span>Portal Siswa</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Host Admin</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch animate-fade-up">
          {/* Left Dojo Photo Slideshow Showcase */}
          <section className="lg:col-span-6 rounded-3xl overflow-hidden dojo-card flex flex-col">
            <div className="relative aspect-[16/10] lg:aspect-auto lg:h-84 overflow-hidden bg-[#0B0D13] group">
              {DOJO_SLIDESHOW_PHOTOS.map((photo, idx) => {
                const isActive = idx === slideIndex;
                return (
                  <div
                    key={photo.src}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 transition-all duration-700 ease-out ${
                      isActive ? 'opacity-100 scale-100 z-10' : 'opacity-0 scale-[1.03] z-0 pointer-events-none'
                    }`}
                  >
                    {photo.portrait ? (
                      <>
                        <img
                          src={photo.src}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover blur-xl scale-110 opacity-45"
                        />
                        <img
                          src={photo.src}
                          alt={`Kegiatan Dojo TO UCHIHA ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="relative w-full h-full object-contain"
                        />
                      </>
                    ) : (
                      <img
                        src={photo.src}
                        alt={`Kegiatan Dojo TO UCHIHA ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    )}
                  </div>
                );
              })}

              <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#11141D] via-[#11141D]/35 to-black/25 pointer-events-none" />

              {/* Top Left Frosted Dojo Pill */}
              <div className="absolute top-3.5 left-3.5 z-30 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Kelas Aktif · Anggi Sensei</span>
              </div>

              {/* Subtle Previous / Next Controls */}
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={() =>
                  setSlideIndex(
                    (prev) => (prev - 1 + DOJO_SLIDESHOW_PHOTOS.length) % DOJO_SLIDESHOW_PHOTOS.length,
                  )
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 z-30 min-h-[38px] min-w-[38px] rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-all backdrop-blur-sm"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={() => setSlideIndex((prev) => (prev + 1) % DOJO_SLIDESHOW_PHOTOS.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-30 min-h-[38px] min-w-[38px] rounded-full bg-black/55 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-all backdrop-blur-sm"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Slide Progress Dots */}
              <div className="absolute top-3.5 right-3.5 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/50 border border-white/10 backdrop-blur-md">
                {DOJO_SLIDESHOW_PHOTOS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Tampilkan foto ${idx + 1}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIndex ? 'w-5 bg-red-500' : 'w-1.5 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>

              <div className="absolute bottom-4 left-5 right-5 z-30 pointer-events-none">
                <p className="text-[11px] font-bold uppercase tracking-wider text-red-300">
                  Program Persiapan JFT-Basic
                </p>
                <h1 className="mt-1 text-2xl sm:text-[26px] font-extrabold text-white leading-tight [text-wrap:balance]">
                  Dojo Simulasi Ujian JFT-Basic Berbasis CBT
                </h1>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Platform try-out interaktif resmi kelas <strong className="text-white">TO UCHIHA</strong>.
                  Akses langsung lewat Safari (iOS), Chrome (Android), maupun laptop dengan soal HD,
                  audio Chōkai jernih, flashcard, serta evaluasi pembahasan otomatis.
                </p>

                <div className="grid grid-cols-3 gap-2.5 pt-1">
                  <div className="p-3 rounded-2xl dojo-subcard">
                    <div className="text-[11px] text-zinc-400">Batas Waktu</div>
                    <div className="mt-1 text-base sm:text-lg font-extrabold text-white font-mono-tabular">
                      60 Min
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Auto-submit</div>
                  </div>
                  <div className="p-3 rounded-2xl dojo-subcard">
                    <div className="text-[11px] text-zinc-400">Standar Lulus</div>
                    <div className="mt-1 text-base sm:text-lg font-extrabold text-red-400 font-mono-tabular">
                      220/250
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Buka Step</div>
                  </div>
                  <div className="p-3 rounded-2xl dojo-subcard">
                    <div className="text-[11px] text-zinc-400">Bank Materi</div>
                    <div className="mt-1 text-base sm:text-lg font-extrabold text-amber-400 font-mono-tabular">
                      34 Step
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">Step 25–34 Open</div>
                  </div>
                </div>
              </div>

              <div className="pt-3.5 border-t border-white/[0.08] flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06] font-jp">
                  <BookOpen className="w-3 h-3 text-red-400" />
                  文字と語彙
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06] font-jp">
                  <MessageSquare className="w-3 h-3 text-amber-400" />
                  会話と表現
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06] font-jp">
                  <Headphones className="w-3 h-3 text-sky-400" />
                  聴解 Audio
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.06] font-jp">
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  読解
                </span>
              </div>
            </div>
          </section>

          {/* Right Auth Form Card */}
          <section className="lg:col-span-6 rounded-3xl dojo-card p-5 sm:p-7 flex flex-col justify-center">
            {kickNotice && (
              <div className="mb-5 p-4 rounded-2xl bg-red-950/70 border border-red-500/40 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="flex-1 text-sm text-red-100">
                  <p className="font-semibold">Sesi Dihentikan</p>
                  <p className="text-red-200/90 mt-0.5">{kickNotice}</p>
                </div>
                {onDismissKickNotice && (
                  <button
                    type="button"
                    onClick={onDismissKickNotice}
                    className="text-xs text-red-300 hover:text-white px-2 py-1"
                  >
                    Tutup
                  </button>
                )}
              </div>
            )}

            {/* Mode Segmented Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-[#0B0D13]/90 rounded-2xl border border-white/[0.08] mb-6">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setTab('student-login');
                }}
                className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  tab === 'student-login'
                    ? 'dojo-btn-primary text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                Masuk Siswa
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setTab('student-register');
                  loadPendingMembers();
                }}
                className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  tab === 'student-register'
                    ? 'dojo-btn-primary text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                Aktivasi / Daftar
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setTab('admin-login');
                }}
                className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  tab === 'admin-login'
                    ? 'dojo-btn-primary text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                Admin Host
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3.5 rounded-2xl bg-red-950/60 border border-red-500/40 text-sm text-red-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {tab === 'student-login' && (
              <form onSubmit={handleStudentLogin} autoComplete="off" className="space-y-4">
                <div>
                  <h2 className="text-xl font-extrabold text-white">Login Peserta Simulasi</h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    Masukkan username dan password Anda. Demi keamanan akun, kredensial tidak ditampilkan atau diisi otomatis.
                  </p>
                </div>

                <div>
                  <label htmlFor="student-account-input" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Username Siswa
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="student-account-input"
                      name="login_account_entry"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-form-type="other"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username Anda"
                      className="w-full min-h-[48px] pl-10 pr-4 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="student-secret-input" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="student-secret-input"
                      name="login_secret_entry"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      data-lpignore="true"
                      data-form-type="other"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className="w-full min-h-[48px] pl-10 pr-12 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base transition-all"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-400 hover:text-white rounded-lg"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] px-5 py-3 rounded-xl dojo-btn-primary text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{loading ? 'Memverifikasi...' : 'Masuk ke Simulasi'}</span>
                </button>

                {pendingMembers.length > 0 && (
                  <p className="text-xs text-zinc-400 text-center pt-1">
                    Member baru yang belum membuat username &amp; password?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRegisterMode('member');
                        setTab('student-register');
                        loadPendingMembers();
                      }}
                      className="text-red-400 hover:text-red-300 font-semibold underline"
                    >
                      Aktivasi di sini
                    </button>
                  </p>
                )}
              </form>
            )}

            {tab === 'student-register' && (
              <form onSubmit={handleStudentRegister} autoComplete="off" className="space-y-4">
                <div>
                  <h2 className="text-xl font-extrabold text-white">
                    {registerMode === 'member' && pendingMembers.length > 0
                      ? 'Aktivasi Akun Member'
                      : 'Pendaftaran Peserta Baru'}
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    {registerMode === 'member' && pendingMembers.length > 0
                      ? 'Pilih nama Anda dari daftar member, lalu buat Username dan Password terlebih dahulu sebelum masuk ke Step 1.'
                      : 'Peserta baru memulai dari Step 1 dan membuka Step berikutnya setelah lulus skor minimal 220/250.'}
                  </p>
                </div>

                {pendingMembers.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0B0D13]/90 border border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRegisterMode('member');
                      }}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-all ${
                        registerMode === 'member'
                          ? 'bg-white/12 text-white border border-white/10'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Daftar Member ({pendingMembers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRegisterMode('new');
                      }}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-all ${
                        registerMode === 'new'
                          ? 'bg-white/12 text-white border border-white/10'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Peserta Lainnya
                    </button>
                  </div>
                )}

                {registerMode === 'member' && pendingMembers.length > 0 ? (
                  <div>
                    <label htmlFor="reg-member-select" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Pilih Nama Member
                    </label>
                    <select
                      id="reg-member-select"
                      required
                      value={selectedMemberId}
                      onChange={(e) => setSelectedMemberId(e.target.value)}
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base"
                    >
                      <option value="">-- Pilih Nama Anda --</option>
                      {pendingMembers.map((m) => (
                        <option key={m.memberId} value={m.memberId}>
                          {m.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="reg-fullname" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Nama Lengkap
                    </label>
                    <input
                      id="reg-fullname"
                      name="reg_fullname_entry"
                      type="text"
                      autoComplete="off"
                      data-lpignore="true"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Masukkan nama lengkap Anda"
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="reg-username" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Buat Username (wajib, tanpa spasi)
                  </label>
                  <input
                    id="reg-username"
                    name="reg_account_entry"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    data-lpignore="true"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: alya_mutia"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base"
                  />
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Buat Password (min. 4 karakter)
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      name="reg_secret_entry"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      data-lpignore="true"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password pilihan Anda"
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] px-5 py-3 rounded-xl dojo-btn-primary text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {loading
                      ? 'Menyimpan akun permanen...'
                      : registerMode === 'member' && pendingMembers.length > 0
                        ? 'Aktivasi & Simpan Permanen'
                        : 'Daftar Akun Permanen (Mulai Step 1)'}
                  </span>
                </button>

                <p className="text-[11px] text-zinc-400 leading-relaxed flex items-start gap-2 pt-0.5">
                  <CloudCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    Akun tersimpan permanen di Supabase Cloud, tetap aman saat aplikasi diperbarui, dan hanya dapat dihapus oleh Admin.
                  </span>
                </p>
              </form>
            )}

            {tab === 'admin-login' && (
              <form onSubmit={handleAdminSubmit} autoComplete="off" className="space-y-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-400/25 text-red-300 text-xs font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Panel Host · Anggi Sensei</span>
                  </div>
                  <h2 className="text-xl font-extrabold text-white mt-2">
                    {adminClaimed ? 'Login Host Admin' : 'Aktivasi Perdana Host Admin'}
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    {adminClaimed
                      ? 'Masuk untuk mengelola peserta, mengatur akses Step, mengeluarkan anggota, dan mengelola soal.'
                      : 'Pengaturan awal pertama kali: masukkan Username dan Password Host Anda untuk mengaktifkan Panel Anggi Sensei.'}
                  </p>
                </div>

                <div>
                  <label htmlFor="admin-user" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Username Admin
                  </label>
                  <input
                    id="admin-user"
                    name="admin_account_entry"
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    data-lpignore="true"
                    required
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    placeholder="Masukkan username Host"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base"
                  />
                </div>

                <div>
                  <label htmlFor="admin-pass" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Password Admin
                  </label>
                  <div className="relative">
                    <input
                      id="admin-pass"
                      name="admin_secret_entry"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      data-lpignore="true"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Masukkan password Host"
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/25 text-base"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-400 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[50px] px-5 py-3 rounded-xl dojo-btn-primary text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {adminClaimed ? <KeyRound className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>
                    {loading
                      ? 'Memproses...'
                      : adminClaimed
                        ? 'Masuk Panel Anggi Sensei'
                        : 'Aktifkan & Masuk Panel Admin'}
                  </span>
                </button>
              </form>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

