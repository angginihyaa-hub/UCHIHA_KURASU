import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError, type AdminOverviewResponse } from '../lib/api';
import { buildWhatsappUrl, formatDurationIndo } from '../lib/whatsapp';
import type { ExamAttempt, StudentSummary } from '../types/jft';

export interface HostClassControlPanelProps {
  overview: AdminOverviewResponse | null;
  loading?: boolean;
  onRefresh: () => Promise<void> | void;
  onViewAttempt: (attempt: ExamAttempt) => void;
}

type HostStudentFilter = 'all' | 'active' | 'in_exam' | 'irodori_open' | 'offline';

export const HostClassControlPanel: React.FC<HostClassControlPanelProps> = ({
  overview,
  loading = false,
  onRefresh,
  onViewAttempt,
}) => {
  const students = overview?.students || [];
  const steps = overview?.steps || [];
  const recentAttempts = overview?.recentAttempts || [];

  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<HostStudentFilter>('all');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add Student Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newUnlockedStep, setNewUnlockedStep] = useState(1);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<StudentSummary | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<StudentSummary | null>(null);

  const metrics = useMemo(() => {
    const total = students.length;
    const online = students.filter((s) => s.status === 'ONLINE' || s.status === 'IN_EXAM').length;
    const inExam = students.filter((s) => s.status === 'IN_EXAM').length;
    const irodoriApprovedCount = students.filter((s) => Boolean(s.irodoriApproved)).length;
    const avgClassScore =
      recentAttempts.length > 0
        ? Math.round(
            recentAttempts.reduce((acc, a) => acc + a.score, 0) / recentAttempts.length,
          )
        : 0;
    return { total, online, inExam, irodoriApprovedCount, avgClassScore };
  }, [students, recentAttempts]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (filter === 'active' && s.status !== 'ONLINE' && s.status !== 'IN_EXAM') return false;
      if (filter === 'in_exam' && s.status !== 'IN_EXAM') return false;
      if (filter === 'irodori_open' && !s.irodoriApproved) return false;
      if (filter === 'offline' && (s.status === 'ONLINE' || s.status === 'IN_EXAM')) return false;
      if (q) {
        const hay = `${s.fullName} ${s.username}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, filter, searchQuery]);

  const maxStepChoice = useMemo(() => {
    if (steps.length === 0) return 34;
    return Math.max(34, ...steps.map((s) => s.stepNumber));
  }, [steps]);

  const handleToggleIrodori = async (username: string, approved: boolean) => {
    setBusyKey(`irodori-${username}`);
    setNotice(null);
    try {
      const res = await api.updateStudentIrodoriAccess(username, approved);
      setNotice({ type: 'ok', text: res.message });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal memperbarui akses Irodori.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleManufacture = async (username: string, approved: boolean) => {
    setBusyKey(`manufacture-${username}`);
    setNotice(null);
    try {
      const res = await api.updateStudentManufactureAccess(username, approved);
      setNotice({ type: 'ok', text: res.message });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal memperbarui akses Manufacture.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleToJunbi = async (username: string, approved: boolean) => {
    setBusyKey(`tojunbi-${username}`);
    setNotice(null);
    try {
      const res = await api.updateStudentToJunbiAccess(username, approved);
      setNotice({ type: 'ok', text: res.message });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal memperbarui akses TO 準備.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleChangeStep = async (username: string, unlockedStep: number) => {
    setBusyKey(`step-${username}`);
    setNotice(null);
    try {
      const res = await api.updateStudentStep(username, unlockedStep);
      setNotice({ type: 'ok', text: res.message });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengubah Step siswa.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleKickStudent = async (student: StudentSummary) => {
    setBusyKey(`kick-${student.username}`);
    setNotice(null);
    try {
      const res = await api.kickStudent(student.username);
      setNotice({ type: 'ok', text: res.message });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal menghentikan sesi peserta.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim() || !newUsername.trim() || !newPassword.trim()) return;
    setBusyKey('create-student');
    setNotice(null);
    try {
      await api.createStudent({
        fullName: newFullName.trim(),
        username: newUsername.trim().toLowerCase(),
        password: newPassword.trim(),
        unlockedStep: newUnlockedStep,
      });
      setShowAddModal(false);
      setNewFullName('');
      setNewUsername('');
      setNewPassword('');
      setNewUnlockedStep(1);
      setNotice({ type: 'ok', text: 'Akun peserta baru berhasil ditambahkan.' });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal membuat akun peserta.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !resetPasswordVal.trim()) return;
    setBusyKey(`reset-${resetTarget.username}`);
    setNotice(null);
    try {
      const res = await api.resetStudentPassword(resetTarget.username, resetPasswordVal.trim());
      setResetTarget(null);
      setResetPasswordVal('');
      setNotice({ type: 'ok', text: res.message });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mereset password peserta.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteStudent = async () => {
    if (!deleteTarget) return;
    setBusyKey(`del-${deleteTarget.username}`);
    setNotice(null);
    try {
      await api.deleteStudent(deleteTarget.username);
      const deletedName = deleteTarget.fullName;
      setDeleteTarget(null);
      setNotice({ type: 'ok', text: `Akun ${deletedName} telah dihapus.` });
      await onRefresh();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal menghapus akun peserta.',
      });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Ringkasan Rekap Progres Kelas */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bento-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
            Total Peserta
          </span>
          <div className="text-2xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
            {metrics.total}
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-zinc-400">
            {metrics.irodoriApprovedCount} disetujui いろどり
          </p>
        </div>

        <div className="bento-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
            Aktif Sekarang
          </span>
          <div className="text-2xl font-extrabold font-mono-tabular text-[#10B981]">
            {metrics.online}
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-zinc-400">
            Sedang masuk aplikasi
          </p>
        </div>

        <div className="bento-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
            Sedang Ujian CBT
          </span>
          <div className="text-2xl font-extrabold font-mono-tabular text-[#F59E0B]">
            {metrics.inExam}
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-zinc-400">
            Simulasi TO UCHIHA aktif
          </p>
        </div>

        <div className="bento-card rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
            Rata-rata Skor Kelas
          </span>
          <div className="text-2xl font-extrabold font-mono-tabular text-[#4F46E5] dark:text-indigo-300">
            {metrics.avgClassScore}
            <span className="text-sm font-semibold text-[#64748B]">/250</span>
          </div>
          <p className="text-[11px] text-[#64748B] dark:text-zinc-400">
            Dari {recentAttempts.length} riwayat TO
          </p>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold ${
            notice.type === 'ok'
              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46] dark:bg-emerald-950/40 dark:border-emerald-500/30 dark:text-emerald-200'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] dark:bg-red-950/40 dark:border-red-500/30 dark:text-red-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* 2. Kontrol Admin Peserta Kelas (Irodori Approval, Step, Live Kick, Reset, Tambah) */}
      <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#EEF2FF] dark:bg-[#6366F1]/20 border border-[#C7D2FE] dark:border-[#6366F1]/30 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                Kontrol Kelas &amp; Akses Peserta (Host)
              </h2>
              <p className="text-xs text-[#64748B] dark:text-zinc-400">
                Kelola persetujuan menu いろどり, Step terbuka, reset sandi, dan Live Kick.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onRefresh()}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="min-h-[38px] px-3.5 py-1.5 rounded-xl bento-cta text-xs font-bold inline-flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Tambah Peserta</span>
            </button>
          </div>
        </div>

        {/* Search + Bulk Irodori Access */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau username peserta..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-xs text-[#1E2238] dark:text-white focus:outline-none focus:border-[#6366F1]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyKey === 'irodori-__all__'}
              onClick={() => void handleToggleIrodori('__all__', false)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFFBEB] dark:bg-amber-500/15 border border-[#FDE68A] dark:border-amber-400/30 text-xs font-bold text-[#B45309] dark:text-amber-300 inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Kunci Semua Irodori</span>
            </button>
            <button
              type="button"
              disabled={busyKey === 'irodori-__all__'}
              onClick={() => void handleToggleIrodori('__all__', true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-400/30 text-xs font-bold text-[#059669] dark:text-emerald-300 inline-flex items-center gap-1.5"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Setujui Semua Irodori</span>
            </button>
            <button
              type="button"
              disabled={busyKey === 'manufacture-__all__'}
              onClick={() => void handleToggleManufacture('__all__', false)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FFF7ED] dark:bg-orange-500/15 border border-[#FED7AA] dark:border-orange-400/30 text-xs font-bold text-[#C2410C] dark:text-orange-300 inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Kunci Semua Manufacture</span>
            </button>
            <button
              type="button"
              disabled={busyKey === 'manufacture-__all__'}
              onClick={() => void handleToggleManufacture('__all__', true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-400/30 text-xs font-bold text-[#059669] dark:text-emerald-300 inline-flex items-center gap-1.5"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Setujui Semua Manufacture</span>
            </button>
            <button
              type="button"
              disabled={busyKey === 'tojunbi-__all__'}
              onClick={() => void handleToggleToJunbi('__all__', false)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#EEF2FF] dark:bg-indigo-500/15 border border-[#C7D2FE] dark:border-indigo-400/30 text-xs font-bold text-[#4338CA] dark:text-indigo-300 inline-flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Kunci Semua TO 準備</span>
            </button>
            <button
              type="button"
              disabled={busyKey === 'tojunbi-__all__'}
              onClick={() => void handleToggleToJunbi('__all__', true)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#A7F3D0] dark:border-emerald-400/30 text-xs font-bold text-[#059669] dark:text-emerald-300 inline-flex items-center gap-1.5"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Buka Semua TO 準備</span>
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: `Semua (${students.length})` },
              { id: 'active', label: `Aktif (${metrics.online})` },
              { id: 'in_exam', label: `Sedang Ujian (${metrics.inExam})` },
              { id: 'irodori_open', label: `Irodori Disetujui (${metrics.irodoriApprovedCount})` },
              { id: 'offline', label: 'Offline' },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`min-h-[32px] px-3 py-1 rounded-full text-xs font-bold border whitespace-nowrap transition-colors ${
                filter === chip.id
                  ? 'bg-[#1E2238] dark:bg-[#6366F1] border-transparent text-white'
                  : 'bg-[#F6F7F9] dark:bg-white/[0.04] border-[#E5E7EB] dark:border-white/10 text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238]'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Student List */}
        {filteredStudents.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#64748B] dark:text-zinc-400 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.03] border border-[#E5E7EB] dark:border-white/10">
            {loading ? 'Memuat daftar peserta kelas...' : 'Tidak ada peserta yang sesuai dengan filter.'}
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB] dark:divide-white/10 rounded-2xl border border-[#E5E7EB] dark:border-white/10 overflow-hidden bg-white dark:bg-[#0B0D13]/60">
            {filteredStudents.map((st) => {
              const isOnline = st.status === 'ONLINE' || st.status === 'IN_EXAM';
              return (
                <div
                  key={st.username}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#F6F7F9]/60 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-[#1E2238] dark:text-white truncate">
                        {st.fullName}
                      </span>
                      <span className="text-xs font-mono-tabular text-[#64748B] dark:text-zinc-400">
                        @{st.username}
                      </span>
                      {st.status === 'IN_EXAM' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300 text-[10px] font-bold">
                          <Clock className="w-3 h-3" />
                          Ujian Step {st.activeStep} ({st.activeAnsweredCount}/{st.activeTotalQuestions})
                        </span>
                      ) : st.status === 'ONLINE' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          Online
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[#F6F7F9] dark:bg-white/10 text-[#64748B] dark:text-zinc-400 text-[10px] font-semibold">
                          {st.needsSetup ? 'Belum Aktivasi' : 'Offline'}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                      {st.lastScore !== null ? (
                        <>
                          Skor Terakhir:{' '}
                          <strong
                            className={
                              st.lastPassed ? 'text-[#059669] dark:text-emerald-300' : 'text-[#DC2626] dark:text-red-300'
                            }
                          >
                            {st.lastScore}/250 ({st.lastPassed ? 'LULUS' : 'ULANG'})
                          </strong>{' '}
                          · {st.totalAttempts}x TO
                        </>
                      ) : (
                        'Belum ada riwayat TO'
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Toggle Akses Irodori */}
                    <button
                      type="button"
                      disabled={busyKey === `irodori-${st.username}`}
                      onClick={() => void handleToggleIrodori(st.username, !st.irodoriApproved)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                        st.irodoriApproved
                          ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#10B981]/50 text-[#059669] dark:text-emerald-300'
                          : 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FDE68A] dark:border-amber-400/35 text-[#B45309] dark:text-amber-300'
                      }`}
                    >
                      {st.irodoriApproved ? (
                        <Unlock className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      <span>{st.irodoriApproved ? 'Irodori: Buka' : 'Irodori: Terkunci'}</span>
                    </button>

                    {/* Toggle Akses TO 準備 */}
                    <button
                      type="button"
                      disabled={busyKey === `tojunbi-${st.username}`}
                      onClick={() => void handleToggleToJunbi(st.username, st.toJunbiApproved === false)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                        st.toJunbiApproved !== false
                          ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 border-[#C7D2FE] dark:border-indigo-400/35 text-[#4338CA] dark:text-indigo-300'
                          : 'bg-[#FEF2F2] dark:bg-red-500/15 border-[#FECACA] dark:border-red-400/35 text-[#B91C1C] dark:text-red-300'
                      }`}
                    >
                      {st.toJunbiApproved !== false ? (
                        <Unlock className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      <span>{st.toJunbiApproved !== false ? 'TO 準備: Buka' : 'TO 準備: Terkunci'}</span>
                    </button>

                    {/* Toggle Akses Manufacture */}
                    <button
                      type="button"
                      disabled={busyKey === `manufacture-${st.username}`}
                      onClick={() => void handleToggleManufacture(st.username, !st.manufactureApproved)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                        st.manufactureApproved
                          ? 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#10B981]/50 text-[#059669] dark:text-emerald-300'
                          : 'bg-[#FFF7ED] dark:bg-orange-500/15 border-[#FED7AA] dark:border-orange-400/35 text-[#C2410C] dark:text-orange-300'
                      }`}
                    >
                      {st.manufactureApproved ? (
                        <Unlock className="w-3.5 h-3.5" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      <span>{st.manufactureApproved ? 'Manufacture: Buka' : 'Manufacture: Terkunci'}</span>
                    </button>

                    {/* Step Terbuka Selector */}
                    <select
                      aria-label={`Step terbuka ${st.fullName}`}
                      value={st.unlockedStep}
                      disabled={busyKey === `step-${st.username}`}
                      onChange={(e) => void handleChangeStep(st.username, Number(e.target.value))}
                      className="min-h-[34px] px-2.5 rounded-xl bg-[#F6F7F9] dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/15 text-xs font-bold font-mono-tabular text-[#1E2238] dark:text-white"
                    >
                      {Array.from({ length: maxStepChoice }, (_, idx) => idx + 1).map((num) => (
                        <option key={num} value={num}>
                          Step {num}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(st);
                        setResetPasswordVal('');
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[11px] font-bold text-[#1E2238] dark:text-zinc-200 inline-flex items-center gap-1"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>

                    {isOnline && (
                      <button
                        type="button"
                        disabled={busyKey === `kick-${st.username}`}
                        onClick={() => void handleKickStudent(st)}
                        className="min-h-[34px] px-2.5 py-1 rounded-xl bg-[#FEF2F2] dark:bg-red-500/20 border border-[#FECACA] dark:border-red-400/35 text-[11px] font-bold text-[#B91C1C] dark:text-red-200 inline-flex items-center gap-1"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>Kick</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(st)}
                      title={`Hapus peserta ${st.fullName}`}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-white/5 border border-[#E5E7EB] dark:border-white/12 text-[#64748B] hover:text-[#DC2626] flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Rekap Riwayat Skor Kelas Terbaru */}
      <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
              Rekap Riwayat Skor TO Kelas
            </h3>
            <p className="text-xs text-[#64748B] dark:text-zinc-400">
              Hasil pengerjaan simulasi CBT seluruh peserta kelas terbaru.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-mono-tabular font-bold text-[#1E2238] dark:text-zinc-200">
            {recentAttempts.length} Hasil
          </span>
        </div>

        {recentAttempts.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#64748B] dark:text-zinc-400 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.03] border border-[#E5E7EB] dark:border-white/10">
            Belum ada hasil simulasi TO kelas yang masuk.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB] dark:divide-white/10 rounded-2xl border border-[#E5E7EB] dark:border-white/10 overflow-hidden bg-white dark:bg-[#0B0D13]/60">
            {recentAttempts.slice(0, 25).map((attempt) => (
              <div
                key={attempt.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F6F7F9]/60 dark:hover:bg-white/[0.03] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-extrabold text-[#1E2238] dark:text-white">
                      {attempt.fullName}
                    </span>
                    <span className="font-mono-tabular text-[#64748B] dark:text-zinc-400">
                      @{attempt.username}
                    </span>
                    <span>·</span>
                    <span className="font-semibold text-[#1E2238] dark:text-zinc-200">
                      {attempt.stepTitle}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="text-base font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                      {attempt.score} / {attempt.maxScore}
                    </span>
                    {attempt.passed ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300 text-[11px] font-bold">
                        <Award className="w-3 h-3" />
                        LULUS
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF2F2] dark:bg-red-500/15 text-[#DC2626] dark:text-red-300 text-[11px] font-bold">
                        <AlertTriangle className="w-3 h-3" />
                        ULANG
                      </span>
                    )}
                    <span className="text-[11px] text-[#64748B] dark:text-zinc-400">
                      {new Date(attempt.submittedAt).toLocaleString('id-ID')} ·{' '}
                      {formatDurationIndo(attempt.durationSecondsUsed)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onViewAttempt(attempt)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-bold"
                  >
                    Lihat Evaluasi
                  </button>
                  <a
                    href={buildWhatsappUrl(attempt)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#10B981]/35 text-[#059669] dark:text-emerald-300 text-xs font-bold inline-flex items-center"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: Tambah Peserta */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <form
            onSubmit={handleCreateStudent}
            className="w-full max-w-md bento-card rounded-3xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                Tambah Peserta Kelas Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-[#64748B] hover:text-[#1E2238]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-bold text-[#1E2238] dark:text-zinc-200">Nama Lengkap</span>
                <input
                  type="text"
                  required
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Contoh: Rizki Pratama"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-[#1E2238] dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1E2238] dark:text-zinc-200">Username Login</span>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="rizki01"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-[#1E2238] dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1E2238] dark:text-zinc-200">Password Awal</span>
                <input
                  type="text"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 4 karakter"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-[#1E2238] dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-bold text-[#1E2238] dark:text-zinc-200">Step Awal Terbuka</span>
                <input
                  type="number"
                  min={1}
                  max={maxStepChoice}
                  value={newUnlockedStep}
                  onChange={(e) => setNewUnlockedStep(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 font-mono-tabular text-[#1E2238] dark:text-white"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[40px] px-4 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-zinc-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyKey === 'create-student'}
                className="min-h-[40px] px-4 rounded-xl bento-cta text-xs font-bold"
              >
                Simpan Peserta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Reset Password */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md bento-card rounded-3xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                Reset Password · {resetTarget.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="text-[#64748B] hover:text-[#1E2238]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-bold text-[#1E2238] dark:text-zinc-200">
                Password Baru (@{resetTarget.username})
              </span>
              <input
                type="text"
                required
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                placeholder="Masukkan password baru..."
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/15 text-[#1E2238] dark:text-white"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-zinc-200"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busyKey === `reset-${resetTarget.username}`}
                className="min-h-[40px] px-4 rounded-xl bento-cta text-xs font-bold"
              >
                Simpan Password Baru
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Hapus Peserta */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
              Hapus Akun {deleteTarget.fullName}?
            </h3>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
              Akun <strong>@{deleteTarget.username}</strong> beserta sesi login aktifnya akan dihapus
              secara permanen oleh Host.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[40px] px-4 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-zinc-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyKey === `del-${deleteTarget.username}`}
                onClick={() => void handleDeleteStudent()}
                className="min-h-[40px] px-4 rounded-xl bg-[#DC2626] text-white text-xs font-bold"
              >
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
