import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  CloudCheck,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { api, ApiError, setAuthToken } from '../lib/api';
import { clearSavedStudentCredential } from '../lib/savedCredentials';
import type { AuthUser, PendingMemberItem } from '../types/jft';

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
    <div className="min-h-dvh bg-[#141519] text-[#F3F4F6] flex flex-col">
      {/* Top Bar Contract: 3-zone single line */}
      <header className="w-full border-b border-white/10 bg-[#141519]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
            TO UCHIHA
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm text-zinc-400">
            <span className="whitespace-nowrap shrink-0">Simulasi JFT-Basic</span>
            <span className="text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="whitespace-nowrap shrink-0">Durasi 60 Menit</span>
            <span className="text-zinc-600" aria-hidden="true">
              ·
            </span>
            <span className="whitespace-nowrap shrink-0">Lulus ≥ 220/250</span>
          </nav>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setTab(tab === 'admin-login' ? 'student-login' : 'admin-login');
            }}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
          >
            {tab === 'admin-login' ? 'Portal Siswa' : 'Host Admin'}
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Dojo Photo Slideshow Showcase */}
          <section className="lg:col-span-6 rounded-2xl overflow-hidden bg-[#1C1E24] border border-white/10 flex flex-col">
            <div className="relative aspect-[16/10] lg:aspect-auto lg:h-80 overflow-hidden bg-[#141519] group">
              {DOJO_SLIDESHOW_PHOTOS.map((photo, idx) => {
                const isActive = idx === slideIndex;
                return (
                  <div
                    key={photo.src}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                      isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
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

              <div className="absolute inset-0 z-20 bg-gradient-to-t from-[#1C1E24] via-black/30 to-transparent pointer-events-none" />

              {/* Subtle Previous / Next Controls */}
              <button
                type="button"
                aria-label="Foto sebelumnya"
                onClick={() =>
                  setSlideIndex(
                    (prev) => (prev - 1 + DOJO_SLIDESHOW_PHOTOS.length) % DOJO_SLIDESHOW_PHOTOS.length,
                  )
                }
                className="absolute left-3 top-1/2 -translate-y-1/2 z-30 min-h-[36px] min-w-[36px] rounded-full bg-black/45 hover:bg-black/75 text-white/90 flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Foto berikutnya"
                onClick={() => setSlideIndex((prev) => (prev + 1) % DOJO_SLIDESHOW_PHOTOS.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-30 min-h-[36px] min-w-[36px] rounded-full bg-black/45 hover:bg-black/75 text-white/90 flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              {/* Slide Progress Dots */}
              <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/45 backdrop-blur-sm">
                {DOJO_SLIDESHOW_PHOTOS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Tampilkan foto ${idx + 1}`}
                    onClick={() => setSlideIndex(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === slideIndex ? 'w-4 bg-[#EF4444]' : 'w-1.5 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>

              <div className="absolute bottom-4 left-5 right-5 z-30 pointer-events-none">
                <p className="text-xs font-medium text-red-300 tracking-wide">
                  Anggi Sensei · Program Persiapan JFT-Basic
                </p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-white leading-tight [text-wrap:balance]">
                  Dojo Simulasi Ujian JFT-Basic Berbasis CBT
                </h1>
              </div>
            </div>

            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Website ujian simulasi resmi kelas <strong className="text-white">TO UCHIHA</strong>.
                  Dapat langsung diakses lewat browser Safari (iOS), Chrome (Android), maupun laptop
                  tanpa perlu mengunduh aplikasi, dengan kartu soal terang dan pemutar audio yang lancar.
                </p>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-xl bg-[#141519] border border-white/10">
                    <div className="text-xs text-zinc-400">Batas Waktu</div>
                    <div className="mt-1 text-lg font-bold text-white font-mono-tabular">60 Menit</div>
                    <div className="text-xs text-zinc-500 mt-0.5">Auto-submit otomatis</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#141519] border border-white/10">
                    <div className="text-xs text-zinc-400">Standar Kelulusan</div>
                    <div className="mt-1 text-lg font-bold text-red-400 font-mono-tabular">220 / 250</div>
                    <div className="text-xs text-zinc-500 mt-0.5">Kunci step otomatis</div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                <span>文字と語彙</span>
                <span aria-hidden="true">·</span>
                <span>会話と表現</span>
                <span aria-hidden="true">·</span>
                <span>聴解 (Audio)</span>
                <span aria-hidden="true">·</span>
                <span>読解</span>
              </div>
            </div>
          </section>

          {/* Right Auth Form Card */}
          <section className="lg:col-span-6 rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-7 flex flex-col justify-center">
            {kickNotice && (
              <div className="mb-5 p-4 rounded-xl bg-red-950/70 border border-red-500/40 flex items-start gap-3">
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
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#141519] rounded-xl border border-white/10 mb-6">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setTab('student-login');
                }}
                className={`min-h-[44px] px-2.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  tab === 'student-login'
                    ? 'bg-[#B91C1C] text-white'
                    : 'text-zinc-400 hover:text-white'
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
                className={`min-h-[44px] px-2.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  tab === 'student-register'
                    ? 'bg-[#B91C1C] text-white'
                    : 'text-zinc-400 hover:text-white'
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
                className={`min-h-[44px] px-2.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  tab === 'admin-login'
                    ? 'bg-[#B91C1C] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Admin Host
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-sm text-red-200 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {tab === 'student-login' && (
              <form onSubmit={handleStudentLogin} autoComplete="off" className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-white">Login Peserta Simulasi</h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    Masukkan username dan password Anda. Demi keamanan akun, kredensial tidak ditampilkan atau diisi otomatis.
                  </p>
                </div>

                <div>
                  <label htmlFor="student-account-input" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Username Siswa
                  </label>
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
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#141519] border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
                  />
                </div>

                <div>
                  <label htmlFor="student-secret-input" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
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
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-[#141519] border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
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
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60"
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
                  <h2 className="text-xl font-bold text-white">
                    {registerMode === 'member' && pendingMembers.length > 0
                      ? 'Aktivasi Akun Member'
                      : 'Pendaftaran Peserta Baru'}
                  </h2>
                  <p className="text-sm text-zinc-400 mt-1">
                    {registerMode === 'member' && pendingMembers.length > 0
                      ? 'Pilih nama Anda dari daftar member, lalu wajib buat Username dan Password terlebih dahulu sebelum masuk ke Step 1.'
                      : 'Peserta baru memulai dari Step 1 dan membuka Step berikutnya setelah lulus skor minimal 220/250.'}
                  </p>
                </div>

                {pendingMembers.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#141519] border border-white/10">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        setRegisterMode('member');
                      }}
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                        registerMode === 'member'
                          ? 'bg-white/10 text-white'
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
                      className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                        registerMode === 'new'
                          ? 'bg-white/10 text-white'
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
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[#141519] border border-white/15 text-white focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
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
                      className="w-full min-h-[48px] px-4 rounded-xl bg-[#141519] border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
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
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#141519] border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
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
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-[#141519] border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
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
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60"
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
                  <div className="flex items-center gap-2 text-red-400 text-xs font-semibold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Panel Host · Anggi Sensei</span>
                  </div>
                  <h2 className="text-xl font-bold text-white mt-1">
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
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#141519] border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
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
                      className="w-full min-h-[48px] pl-4 pr-12 rounded-xl bg-[#141519] border border-white/15 text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/30 text-base"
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
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60"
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

