import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  BookMarked,
  CheckCircle2,
  Clock,
  CloudCheck,
  Download,
  Edit3,
  Eye,
  FileUp,
  GraduationCap,
  ImagePlus,
  KeyRound,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Music,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import { api, ApiError, type AdminOverviewResponse } from '../lib/api';
import {
  buildCurriculumImportTemplate,
  parseAndValidateCurriculumImport,
  type CurriculumParseResult,
} from '../lib/curriculumImporter';
import {
  getCurriculumSummaryStats,
  hydrateToJunbiBuckets,
  upsertCurriculumItems,
} from '../data/curriculumBuckets';
import {
  CATEGORY_LABELS,
  LEVEL_LABELS,
  TRACK_LABELS,
  VALID_CATEGORIES_BY_TRACK,
  VALID_LEVELS_BY_TRACK,
  type CurriculumCategory,
  type CurriculumLevelId,
  type CurriculumTrack,
} from '../types/curriculum';
import {
  connectAdminSseStream,
  connectRealtimeSocket,
  type RealtimeServerMessage,
} from '../lib/realtimeClient';
import {
  SECTION_LABELS,
  type JftSection,
  type Question,
  type StudentActivityEvent,
  type StudentActivityType,
  type StudentSummary,
} from '../types/jft';
import { AdminStepPreview } from './AdminStepPreview';
import { DojoBrandLockup } from './DojoBrand';
import { HighlightedJapaneseText } from './HighlightedJapaneseText';
import { IrodoriA1Menu } from './irodori/IrodoriA1Menu';
import { RangkumanBunpou } from './RangkumanBunpou';

interface AdminDashboardProps {
  adminName: string;
  onLogout: () => void;
  initialTab?: AdminTab;
  onBackToHome?: () => void;
}

type AdminTab = 'students' | 'questions' | 'import' | 'steps' | 'bunpou' | 'irodori';
type StudentFilter = 'all' | 'active' | 'in_exam' | 'new' | 'pending' | 'offline';

const NEW_MEMBER_WINDOW_MS = 24 * 60 * 60 * 1000;

const ACTIVITY_META: Record<StudentActivityType, { label: string; accent: string }> = {
  REGISTERED: { label: 'Peserta Baru Daftar', accent: 'text-emerald-400' },
  CREATED_BY_ADMIN: { label: 'Akun Dibuat Host', accent: 'text-sky-400' },
  LOGGED_IN: { label: 'Masuk Aplikasi', accent: 'text-emerald-300' },
  EXAM_STARTED: { label: 'Mulai Ujian', accent: 'text-amber-300' },
  EXAM_SUBMITTED: { label: 'Selesai Ujian', accent: 'text-indigo-300' },
  LOGGED_OUT: { label: 'Keluar Aplikasi', accent: 'text-zinc-400' },
  KICKED: { label: 'Dikeluarkan Host', accent: 'text-red-400' },
};

function isNewMember(createdAt?: string | null, nowMs = Date.now()): boolean {
  if (!createdAt) return false;
  const ts = Date.parse(createdAt);
  if (Number.isNaN(ts)) return false;
  return nowMs - ts <= NEW_MEMBER_WINDOW_MS;
}

function formatClockTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  if (sameDay) {
    return `Hari ini, ${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;
  }
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeTime(iso?: string | null, nowMs = Date.now()): string {
  if (!iso) return '-';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '-';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 45) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  return formatDateTimeShort(iso);
}

function sortStudentsByActivity(list: StudentSummary[]): StudentSummary[] {
  const rank = (s: StudentSummary): number => {
    if (s.status === 'IN_EXAM') return 3;
    if (s.status === 'ONLINE') return 2;
    if (s.status === 'PENDING_SETUP' || s.needsSetup) return 0;
    return 1;
  };
  return [...list].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return rb - ra;
    if (ra === 0) {
      return (a.fullName || '').localeCompare(b.fullName || '', 'id');
    }
    const aTime = Date.parse(a.lastActiveAt || a.lastLoginAt || a.createdAt || '') || 0;
    const bTime = Date.parse(b.lastActiveAt || b.lastLoginAt || b.createdAt || '') || 0;
    return bTime - aTime;
  });
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  adminName,
  onLogout,
  initialTab = 'questions',
  onBackToHome,
}) => {
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all');
  const [recentArrival, setRecentArrival] = useState<StudentActivityEvent | null>(null);
  const [highlightedUsers, setHighlightedUsers] = useState<Record<string, number>>({});
  const [clockTick, setClockTick] = useState<number>(() => Date.now());

  // Add Student Modal
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newUnlockedStep, setNewUnlockedStep] = useState(1);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<{ username: string; fullName: string } | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  // Admin-Only Permanent Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<StudentSummary | null>(null);
  const [deletingStudent, setDeletingStudent] = useState(false);

  // Preview & Edit Question Modals
  const [previewStep, setPreviewStep] = useState<number | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [editStepNumber, setEditStepNumber] = useState(1);
  const [editSection, setEditSection] = useState<JftSection>('MOJI_GOI');
  const [editPromptJp, setEditPromptJp] = useState('');
  const [editHighlightTargets, setEditHighlightTargets] = useState('');
  const [editOpts, setEditOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [editCorrectIndex, setEditCorrectIndex] = useState(0);
  const [editExplanation, setEditExplanation] = useState('');
  const [editWrongReasons, setEditWrongReasons] = useState<Record<string, string>>({
    A: '',
    B: '',
    C: '',
    D: '',
  });
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editAudioUrl, setEditAudioUrl] = useState('');
  const [editAudioScriptJp, setEditAudioScriptJp] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Question Builder State
  const [filterStep, setFilterStep] = useState<number>(1);
  const [qSection, setQSection] = useState<JftSection>('MOJI_GOI');
  const [qPromptJp, setQPromptJp] = useState('');
  const [qHighlightTargets, setQHighlightTargets] = useState('');
  const [qOpt0, setQOpt0] = useState('');
  const [qOpt1, setQOpt1] = useState('');
  const [qOpt2, setQOpt2] = useState('');
  const [qOpt3, setQOpt3] = useState('');
  const [qCorrectIndex, setQCorrectIndex] = useState(0);
  const [qExplanation, setQExplanation] = useState('');
  const [qWrongReasons, setQWrongReasons] = useState<Record<string, string>>({
    A: '',
    B: '',
    C: '',
    D: '',
  });
  const [qImageUrl, setQImageUrl] = useState('');
  const [qAudioUrl, setQAudioUrl] = useState('');
  const [qAudioScriptJp, setQAudioScriptJp] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);

  // Unified Curriculum Bulk Import State
  const [importTrack, setImportTrack] = useState<CurriculumTrack>('to-junbi');
  const [importLevelId, setImportLevelId] = useState<CurriculumLevelId>('TO');
  const [importCategory, setImportCategory] = useState<CurriculumCategory>('to-bank');
  const [importStep, setImportStep] = useState(1);
  const [importRawText, setImportRawText] = useState('');
  const [importPreview, setImportPreview] = useState<CurriculumParseResult | null>(null);
  const [importingBusy, setImportingBusy] = useState(false);
  const [bucketStats, setBucketStats] = useState(() => getCurriculumSummaryStats());

  // Step Builder State
  const [stepNumberInput, setStepNumberInput] = useState(13);
  const [stepTitleInput, setStepTitleInput] = useState('');
  const [stepSubtitleInput, setStepSubtitleInput] = useState('');
  const [stepDurationInput, setStepDurationInput] = useState(60);
  const [stepPassingInput, setStepPassingInput] = useState(220);

  const seenActivityIdsRef = useRef<Set<string>>(new Set());
  const initializedLogRef = useRef(false);
  const pendingLiveRef = useRef<{
    students: StudentSummary[];
    activityLog: StudentActivityEvent[];
  } | null>(null);

  const announceUnseenEvents = useCallback((events: StudentActivityEvent[]) => {
    if (!Array.isArray(events)) return;

    if (!initializedLogRef.current) {
      for (const ev of events) {
        if (ev?.id) seenActivityIdsRef.current.add(ev.id);
      }
      initializedLogRef.current = true;
      return;
    }

    if (events.length === 0) return;

    const newlyArrived: StudentActivityEvent[] = [];
    for (const ev of events) {
      if (!ev?.id || seenActivityIdsRef.current.has(ev.id)) continue;
      seenActivityIdsRef.current.add(ev.id);
      if (ev.type === 'REGISTERED' || ev.type === 'LOGGED_IN') {
        newlyArrived.push(ev);
      }
    }

    if (newlyArrived.length > 0) {
      const latest = newlyArrived[0];
      setRecentArrival(latest);
      const expiresAt = Date.now() + 12000;
      setHighlightedUsers((prev) => {
        const next = { ...prev };
        for (const ev of newlyArrived) {
          next[ev.username] = expiresAt;
        }
        return next;
      });
    }
  }, []);

  const applyLiveSnapshot = useCallback(
    (students: StudentSummary[], activityLog: StudentActivityEvent[]) => {
      const sortedStudents = sortStudentsByActivity(students || []);
      const safeLog = Array.isArray(activityLog) ? activityLog : [];
      announceUnseenEvents(safeLog);
      setData((prev) => {
        if (!prev) {
          pendingLiveRef.current = { students: sortedStudents, activityLog: safeLog };
          return prev;
        }
        return {
          ...prev,
          students: sortedStudents,
          activityLog: safeLog,
        };
      });
    },
    [announceUnseenEvents],
  );

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await api.getAdminOverview();
        hydrateToJunbiBuckets(res.steps || [], res.questions || []);
        setBucketStats(getCurriculumSummaryStats());
        const pending = pendingLiveRef.current;
        pendingLiveRef.current = null;
        const students = sortStudentsByActivity(pending?.students ?? res.students ?? []);
        const activityLog = pending?.activityLog ?? res.activityLog ?? [];
        announceUnseenEvents(activityLog);
        setData({
          ...res,
          students,
          activityLog,
        });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof ApiError ? err.message : 'Gagal memuat data dashboard admin.',
        });
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [announceUnseenEvents],
  );

  const handleRealtimeMessage = useCallback(
    (msg: RealtimeServerMessage) => {
      if (msg.type === 'snapshot') {
        applyLiveSnapshot(msg.students || [], msg.activityLog || []);
        return;
      }

      if (msg.type === 'student:upsert') {
        const incoming = msg.student;
        setData((prev) => {
          if (!prev) return prev;
          const exists = prev.students.some((s) => s.username === incoming.username);
          const nextStudents = exists
            ? prev.students.map((s) => (s.username === incoming.username ? incoming : s))
            : [incoming, ...prev.students];
          return {
            ...prev,
            students: sortStudentsByActivity(nextStudents),
          };
        });
        return;
      }

      if (msg.type === 'student:deleted') {
        setData((prev) =>
          prev
            ? {
                ...prev,
                students: prev.students.filter((s) => s.username !== msg.username),
              }
            : prev,
        );
        return;
      }

      if (msg.type === 'activity:created') {
        const incomingEvent = msg.event;
        const incomingStudent = msg.student;
        announceUnseenEvents([incomingEvent]);
        setData((prev) => {
          if (!prev) return prev;
          const existingLog = prev.activityLog || [];
          const dedupedLog = existingLog.some((e) => e.id === incomingEvent.id)
            ? existingLog
            : [incomingEvent, ...existingLog].slice(0, 40);

          let nextStudents = prev.students;
          if (incomingStudent) {
            const exists = prev.students.some((s) => s.username === incomingStudent.username);
            nextStudents = sortStudentsByActivity(
              exists
                ? prev.students.map((s) =>
                    s.username === incomingStudent.username ? incomingStudent : s,
                  )
                : [incomingStudent, ...prev.students],
            );
          }

          return {
            ...prev,
            students: nextStudents,
            activityLog: dedupedLog,
          };
        });
      }
    },
    [announceUnseenEvents, applyLiveSnapshot],
  );

  useEffect(() => {
    let active = true;
    loadOverview(false);

    // Layer 1: WebSocket real-time push
    const wsConn = connectRealtimeSocket({
      onMessage: handleRealtimeMessage,
    });

    // Layer 2: Authenticated HTTPS SSE real-time push (works through proxies & same-browser multi-tab)
    const sseConn = connectAdminSseStream({
      onMessage: handleRealtimeMessage,
    });

    // Layer 3: Lightweight live-sync fallback (every 15s when visible + instant on tab focus)
    let syncing = false;
    const syncLiveNow = async () => {
      if (!active || syncing || document.visibilityState === 'hidden') return;
      syncing = true;
      try {
        const live = await api.getAdminLiveSync();
        if (!active) return;
        applyLiveSnapshot(live.students, live.activityLog);
      } catch {
        // Ignore transient network hiccups; next sync/stream will recover
      } finally {
        syncing = false;
      }
    };

    const syncTimer = window.setInterval(syncLiveNow, 15000);
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncLiveNow();
      }
    };
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    const clockTimer = window.setInterval(() => {
      const now = Date.now();
      setClockTick(now);
      setHighlightedUsers((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [k, exp] of Object.entries(prev)) {
          if (exp > now) {
            next[k] = exp;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 15000);

    return () => {
      active = false;
      wsConn.disconnect();
      sseConn.disconnect();
      window.clearInterval(syncTimer);
      window.clearInterval(clockTimer);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    };
  }, [loadOverview, handleRealtimeMessage, applyLiveSnapshot]);

  useEffect(() => {
    if (!recentArrival) return;
    const timer = window.setTimeout(() => {
      setRecentArrival((curr) => (curr?.id === recentArrival.id ? null : curr));
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [recentArrival]);

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createStudent({
        username: newUsername,
        fullName: newFullName,
        password: newPassword,
        unlockedStep: newUnlockedStep,
      });
      setShowAddStudent(false);
      setNewUsername('');
      setNewFullName('');
      setNewPassword('');
      setNewUnlockedStep(1);
      setFeedback({ type: 'ok', text: 'Akun peserta berhasil ditambahkan.' });
      await loadOverview(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal menambah siswa.' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      const res = await api.resetStudentPassword(resetTarget.username, resetPasswordValue);
      setResetTarget(null);
      setResetPasswordValue('');
      setFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal mereset password.' });
    }
  };

  const handleKickStudent = async (username: string) => {
    try {
      const res = await api.kickStudent(username);
      setFeedback({ type: 'ok', text: res.message });
      await loadOverview(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal mengeluarkan peserta.' });
    }
  };

  const handleUpdateStudentStep = async (username: string, unlockedStep: number) => {
    try {
      const res = await api.updateStudentStep(username, unlockedStep);
      setFeedback({ type: 'ok', text: res.message });
      await loadOverview(true);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengubah akses Step peserta.',
      });
    }
  };

  const handleToggleStudentIrodori = async (username: string, approved: boolean) => {
    try {
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          students: prev.students.map((s) =>
            username === '__all__' || s.username === username
              ? { ...s, irodoriApproved: approved }
              : s,
          ),
        };
      });
      const res = await api.updateStudentIrodoriAccess(username, approved);
      setFeedback({ type: 'ok', text: res.message });
      await loadOverview(true);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengubah persetujuan akses Irodori.',
      });
      await loadOverview(true);
    }
  };

  const handleToggleStudentManufacture = async (username: string, approved: boolean) => {
    try {
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          students: prev.students.map((s) =>
            username === '__all__' || s.username === username
              ? { ...s, manufactureApproved: approved }
              : s,
          ),
        };
      });
      const res = await api.updateStudentManufactureAccess(username, approved);
      setFeedback({ type: 'ok', text: res.message });
      await loadOverview(true);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengubah persetujuan akses Manufacture.',
      });
      await loadOverview(true);
    }
  };

  const handleToggleStudentToJunbi = async (username: string, approved: boolean) => {
    try {
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          students: prev.students.map((s) =>
            username === '__all__' || s.username === username
              ? { ...s, toJunbiApproved: approved }
              : s,
          ),
        };
      });
      const res = await api.updateStudentToJunbiAccess(username, approved);
      setFeedback({ type: 'ok', text: res.message });
      await loadOverview(true);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal mengubah akses menu TO 準備.',
      });
      await loadOverview(true);
    }
  };

  const confirmDeleteStudent = async () => {
    if (!deleteTarget || deletingStudent) return;
    setDeletingStudent(true);
    try {
      const target = deleteTarget;
      await api.deleteStudent(target.username);
      setDeleteTarget(null);
      setFeedback({
        type: 'ok',
        text: `Akun ${target.fullName} (@${target.username}) telah dihapus permanen dari Supabase Cloud.`,
      });
      await loadOverview(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal menghapus akun.' });
    } finally {
      setDeletingStudent(false);
    }
  };

  const handleUploadMediaFile = async (
    file: File,
    target: 'image' | 'audio' | 'edit-image' | 'edit-audio',
  ) => {
    setUploadingMedia(true);
    try {
      const base64 = await fileToBase64(file);
      const res = await api.uploadMedia(file.name, base64);
      if (target === 'image') {
        setQImageUrl(res.url);
        setFeedback({ type: 'ok', text: 'Foto asli resolusi tinggi berhasil diunggah.' });
      } else if (target === 'audio') {
        setQAudioUrl(res.url);
        setFeedback({ type: 'ok', text: 'File audio berhasil diunggah.' });
      } else if (target === 'edit-image') {
        setEditImageUrl(res.url);
        setFeedback({ type: 'ok', text: 'Foto soal diperbarui.' });
      } else {
        setEditAudioUrl(res.url);
        setFeedback({ type: 'ok', text: 'File audio soal diperbarui.' });
      }
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal mengunggah media.' });
    } finally {
      setUploadingMedia(false);
    }
  };

  const openEditQuestion = (q: Question) => {
    const opts = Array.isArray(q.options) ? q.options : [];
    setEditingQuestion(q);
    setEditStepNumber(q.stepNumber || 1);
    setEditSection(q.section || 'MOJI_GOI');
    setEditPromptJp(q.promptJp || '');
    setEditHighlightTargets((q.highlightTargets || []).join(', '));
    setEditOpts([opts[0] || '', opts[1] || '', opts[2] || '', opts[3] || '']);
    setEditCorrectIndex(typeof q.correctIndex === 'number' ? q.correctIndex : 0);
    setEditExplanation(q.explanation || '');
    setEditWrongReasons({
      A: q.wrongReasons?.A || '',
      B: q.wrongReasons?.B || '',
      C: q.wrongReasons?.C || '',
      D: q.wrongReasons?.D || '',
    });
    setEditImageUrl(q.imageUrl || '');
    setEditAudioUrl(q.audioUrl || '');
    setEditAudioScriptJp(q.audioScriptJp || '');
  };

  const handleSaveEditedQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingQuestion) return;
    setSavingEdit(true);
    try {
      const rawOpts = [editOpts[0], editOpts[1], editOpts[2], editOpts[3]];
      const options = editOpts[3].trim() ? rawOpts : [editOpts[0], editOpts[1], editOpts[2]];
      const finalCorrectIndex = editCorrectIndex >= options.length ? 0 : editCorrectIndex;

      const cleanedWrongReasons: Record<string, string> = {};
      (['A', 'B', 'C', 'D'] as const).slice(0, options.length).forEach((key, idx) => {
        if (idx !== finalCorrectIndex && editWrongReasons[key]?.trim()) {
          cleanedWrongReasons[key] = editWrongReasons[key].trim();
        }
      });

      const targets = editHighlightTargets
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await api.updateQuestion(editingQuestion.id, {
        stepNumber: editStepNumber,
        section: editSection,
        promptJp: editPromptJp,
        highlightTargets: targets,
        options,
        correctIndex: finalCorrectIndex,
        explanation: editExplanation,
        wrongReasons: cleanedWrongReasons,
        imageUrl: editImageUrl || '',
        audioUrl: editAudioUrl || '',
        audioScriptJp: editAudioScriptJp || '',
      });
      setEditingQuestion(null);
      setFeedback({ type: 'ok', text: `Soal ${editingQuestion.id} berhasil diperbarui.` });
      await loadOverview(true);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof ApiError ? err.message : 'Gagal memperbarui soal.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCreateQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const rawOpts = [qOpt0, qOpt1, qOpt2, qOpt3];
      const options = qOpt3.trim() ? rawOpts : [qOpt0, qOpt1, qOpt2];
      const finalCorrectIndex = qCorrectIndex >= options.length ? 0 : qCorrectIndex;

      const cleanedWrongReasons: Record<string, string> = {};
      (['A', 'B', 'C', 'D'] as const).slice(0, options.length).forEach((key, idx) => {
        if (idx !== finalCorrectIndex && qWrongReasons[key]?.trim()) {
          cleanedWrongReasons[key] = qWrongReasons[key].trim();
        }
      });

      const targets = qHighlightTargets
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await api.createQuestion({
        stepNumber: filterStep,
        section: qSection,
        promptJp: qPromptJp,
        highlightTargets: targets.length > 0 ? targets : undefined,
        options,
        correctIndex: finalCorrectIndex,
        explanation: qExplanation,
        wrongReasons: Object.keys(cleanedWrongReasons).length > 0 ? cleanedWrongReasons : undefined,
        imageUrl: qImageUrl || undefined,
        audioUrl: qAudioUrl || undefined,
        audioScriptJp: qAudioScriptJp || undefined,
      });
      setQPromptJp('');
      setQHighlightTargets('');
      setQOpt0('');
      setQOpt1('');
      setQOpt2('');
      setQOpt3('');
      setQCorrectIndex(0);
      setQExplanation('');
      setQWrongReasons({ A: '', B: '', C: '', D: '' });
      setQImageUrl('');
      setQAudioUrl('');
      setQAudioScriptJp('');
      setFeedback({ type: 'ok', text: `Soal baru berhasil disimpan ke Step ${filterStep}.` });
      await loadOverview(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal menyimpan soal.' });
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    try {
      await api.deleteQuestion(id);
      setFeedback({ type: 'ok', text: 'Soal dihapus.' });
      await loadOverview(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal menghapus soal.' });
    }
  };

  const handleImportTrackChange = (nextTrack: CurriculumTrack) => {
    setImportTrack(nextTrack);
    const allowedLevels = VALID_LEVELS_BY_TRACK[nextTrack];
    const nextLevel = allowedLevels.includes(importLevelId) ? importLevelId : allowedLevels[0];
    setImportLevelId(nextLevel);
    const allowedCats = VALID_CATEGORIES_BY_TRACK[nextTrack];
    const nextCat = allowedCats.includes(importCategory) ? importCategory : allowedCats[0];
    setImportCategory(nextCat);
    if (nextTrack === 'irodori' && (importStep < 1 || importStep > 18)) {
      setImportStep(1);
    }
    setImportPreview(null);
  };

  const handleValidateImport = (): CurriculumParseResult => {
    const parsed = parseAndValidateCurriculumImport(importRawText, {
      track: importTrack,
      levelId: importLevelId,
      category: importCategory,
      chapter: importStep,
    });
    setImportPreview(parsed);
    if (!parsed.ok) {
      setFeedback({
        type: 'err',
        text: `Validasi menemukan ${parsed.errors.length} error pada data impor. Periksa detail baris di bawah.`,
      });
    } else {
      const routeText = parsed.bucketSummary
        .map((b) => `${b.track}/${b.levelId}/${b.category} (${b.count})`)
        .join(', ');
      setFeedback({
        type: 'ok',
        text: `Validasi lolos (${parsed.items.length} item siap diarahkan ke: ${routeText}).`,
      });
    }
    return parsed;
  };

  const handleBulkImport = async () => {
    const parsed = parseAndValidateCurriculumImport(importRawText, {
      track: importTrack,
      levelId: importLevelId,
      category: importCategory,
      chapter: importStep,
    });
    setImportPreview(parsed);

    if (!parsed.ok) {
      setFeedback({
        type: 'err',
        text:
          parsed.errors[0]?.message ||
          `Impor dibatalkan: ditemukan ${parsed.errors.length} field tidak valid.`,
      });
      return;
    }

    setImportingBusy(true);
    try {
      let supabaseImportedQuestions = 0;

      // 1. Sinkronkan konfigurasi Step Pack ke Supabase bila ada
      for (const stepCfg of parsed.supabaseSync.stepsToUpsert) {
        await api.upsertStep(stepCfg);
      }

      // 2. Sinkronkan Bank Soal TO ke Supabase bila ada batch `to-bank`
      for (const batch of parsed.supabaseSync.questionBatches) {
        const res = await api.importQuestions(batch);
        supabaseImportedQuestions += res.importedCount;
      }

      // 3. Simpan seluruh item tervalidasi ke bucket kurikulum masing-masing
      const storeRes = upsertCurriculumItems(parsed.items);
      setBucketStats(getCurriculumSummaryStats());

      const routeSummaryLabel = parsed.bucketSummary
        .map(
          (b) =>
            `${b.track} · ${b.levelId} · ${b.category} (${b.count} item, bab/step: ${b.chapters.join(',')})`,
        )
        .join(' | ');

      setImportRawText('');
      setFeedback({
        type: 'ok',
        text: `Berhasil mengimpor ${storeRes.upsertedCount} item ke [${routeSummaryLabel}]${
          supabaseImportedQuestions > 0
            ? ` serta menyinkronkan ${supabaseImportedQuestions} soal ke database TO.`
            : '.'
        }`,
      });

      if (
        parsed.supabaseSync.stepsToUpsert.length > 0 ||
        parsed.supabaseSync.questionBatches.length > 0
      ) {
        await loadOverview(true);
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan hasil impor.',
      });
    } finally {
      setImportingBusy(false);
    }
  };

  const downloadTemplate = (format: 'json' | 'csv') => {
    const tpl = buildCurriculumImportTemplate(
      {
        track: importTrack,
        levelId: importLevelId,
        category: importCategory,
        chapter: importStep,
      },
      format,
    );
    const blob = new Blob([tpl.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = tpl.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveStep = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.upsertStep({
        stepNumber: stepNumberInput,
        title: stepTitleInput,
        subtitle: stepSubtitleInput,
        durationMinutes: stepDurationInput,
        passingScore: stepPassingInput,
      });
      setStepTitleInput('');
      setStepSubtitleInput('');
      setFeedback({ type: 'ok', text: `Konfigurasi Step ${stepNumberInput} disimpan.` });
      await loadOverview(true);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof ApiError ? err.message : 'Gagal menyimpan Step.' });
    }
  };

  const studentStats = useMemo(() => {
    const all = data?.students || [];
    let active = 0;
    let inExam = 0;
    let newlyJoined = 0;
    let pending = 0;
    let offline = 0;
    for (const s of all) {
      if (s.status === 'PENDING_SETUP' || s.needsSetup) {
        pending++;
      } else if (s.status === 'IN_EXAM') {
        active++;
        inExam++;
      } else if (s.status === 'ONLINE') {
        active++;
      } else {
        offline++;
      }
      if (!s.needsSetup && isNewMember(s.createdAt, clockTick)) {
        newlyJoined++;
      }
    }
    return {
      total: all.length,
      active,
      inExam,
      newlyJoined,
      pending,
      offline,
    };
  }, [data?.students, clockTick]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (data?.students || []).filter((s) => {
      const matchesQuery =
        !q ||
        (s.fullName || '').toLowerCase().includes(q) ||
        (!s.needsSetup && (s.username || '').toLowerCase().includes(q));
      if (!matchesQuery) return false;
      if (studentFilter === 'active') return s.status === 'ONLINE' || s.status === 'IN_EXAM';
      if (studentFilter === 'in_exam') return s.status === 'IN_EXAM';
      if (studentFilter === 'new') return !s.needsSetup && isNewMember(s.createdAt, clockTick);
      if (studentFilter === 'pending') return s.status === 'PENDING_SETUP' || Boolean(s.needsSetup);
      if (studentFilter === 'offline') return s.status === 'OFFLINE' || s.status === 'KICKED';
      return true;
    });
  }, [data?.students, searchQuery, studentFilter, clockTick]);

  const activityLog = data?.activityLog || [];

  const stepQuestions = (data?.questions || []).filter((q) => q.stepNumber === filterStep);

  return (
    <div className="dojo-shell dojo-grid-bg text-[#F3F4F6] flex flex-col">
      {previewStep !== null ? (
        <AdminStepPreview
          steps={data?.steps || []}
          questions={data?.questions || []}
          initialStepNumber={previewStep}
          onChangeStep={(nextStep) => setPreviewStep(nextStep)}
          onEditQuestion={(q) => openEditQuestion(q)}
          onClose={() => setPreviewStep(null)}
        />
      ) : (
        <>
      {/* Top Bar Contract */}
      <header className="md:sticky md:top-0 z-30 dojo-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-6">
          <DojoBrandLockup size="md" subtitle={`Host · ${adminName}`} />

          <div className="hidden md:flex items-center gap-2 text-xs">
            <span className="px-3 py-1 rounded-full bg-red-500/15 border border-red-400/25 text-red-300 font-semibold">
              Panel Host Anggi Sensei
            </span>
            <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300 font-mono-tabular">
              {data?.students?.length ?? 0} Peserta
            </span>
            <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-zinc-300 font-mono-tabular">
              {data?.questions?.length ?? 0} Soal
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/35 text-xs font-bold text-indigo-100 flex items-center gap-1.5 whitespace-nowrap transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Beranda Utama</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-xs font-semibold text-zinc-100 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all"
            >
              <LogOut className="w-3.5 h-3.5 text-zinc-400" />
              <span>Keluar Host</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 animate-fade-up">
        {/* Sub-Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl dojo-subcard">
            <button
              type="button"
              onClick={() => setTab('students')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                tab === 'students' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Peserta & Live Kick</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('questions')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                tab === 'questions' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>Materi & Soal</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                tab === 'import' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <FileUp className="w-4 h-4" />
              <span>Impor JSON / CSV</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('steps')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                tab === 'steps' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Paket Step</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('bunpou')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                tab === 'bunpou' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <BookMarked className="w-4 h-4" />
              <span>Rangkuman Bunpou</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('irodori')}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all whitespace-nowrap ${
                tab === 'irodori' ? 'dojo-btn-primary text-white' : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>いろどり入門</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadOverview(false)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
        </div>

        {feedback && (
          <div
            className={`p-4 rounded-xl border text-sm flex items-center justify-between gap-3 ${
              feedback.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/60 border-red-500/40 text-red-200'
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {feedback.text}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs underline opacity-80 hover:opacity-100"
            >
              Tutup
            </button>
          </div>
        )}

        {/* TAB 1: STUDENTS MANAGEMENT & REAL-TIME MONITOR */}
        {tab === 'students' && (
          <section className="space-y-5">
            {/* Live Arrival Alert */}
            {recentArrival && (
              <div className="p-4 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                      {recentArrival.type === 'REGISTERED'
                        ? 'Peserta Baru Mendaftar'
                        : 'Peserta Baru Masuk'}
                    </div>
                    <div className="text-sm font-semibold text-white truncate">
                      {recentArrival.fullName}{' '}
                      <span className="text-emerald-200/80 font-normal">
                        (@{recentArrival.username})
                      </span>
                      {recentArrival.detail ? (
                        <span className="text-zinc-300 font-normal"> · {recentArrival.detail}</span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-emerald-200/80 font-mono-tabular">
                    {formatClockTime(recentArrival.timestamp)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRecentArrival(null)}
                    className="text-xs font-semibold text-emerald-200 hover:text-white underline"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}

            {/* Real-Time Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <button
                type="button"
                onClick={() => setStudentFilter('all')}
                className={`text-left p-4 rounded-2xl dojo-card transition-all ${
                  studentFilter === 'all'
                    ? 'border-red-500/70'
                    : 'hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Total Peserta</span>
                  <Users className="w-4 h-4 text-zinc-400" />
                </div>
                <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-white">
                  {studentStats.total}
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">Semua akun terdaftar</div>
              </button>

              <button
                type="button"
                onClick={() => setStudentFilter('active')}
                className={`text-left p-4 rounded-2xl dojo-card transition-all ${
                  studentFilter === 'active'
                    ? 'border-emerald-500/70'
                    : 'hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Aktif Sekarang</span>
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-emerald-400">
                  {studentStats.active}
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">Sedang masuk di website</div>
              </button>

              <button
                type="button"
                onClick={() => setStudentFilter('in_exam')}
                className={`text-left p-4 rounded-2xl dojo-card transition-all ${
                  studentFilter === 'in_exam'
                    ? 'border-amber-500/70'
                    : 'hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Sedang Ujian</span>
                  <Clock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-amber-300">
                  {studentStats.inExam}
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">Mengerjakan simulasi CBT</div>
              </button>

              <button
                type="button"
                onClick={() => setStudentFilter('new')}
                className={`text-left p-4 rounded-2xl dojo-card transition-all ${
                  studentFilter === 'new'
                    ? 'border-sky-500/70'
                    : 'hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>Baru Daftar (24 Jam)</span>
                  <LogIn className="w-4 h-4 text-sky-400" />
                </div>
                <div className="mt-2 text-2xl font-extrabold font-mono-tabular text-sky-300">
                  {studentStats.newlyJoined}
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">Member baru bergabung</div>
              </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left Column: Filter, Search & Students Table */}
              <div className="xl:col-span-8 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama atau username peserta..."
                      className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#0B0D13]/90 border border-white/15 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-red-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <div className="min-h-[44px] px-3.5 py-2.5 rounded-xl border bg-emerald-950/60 border-emerald-500/40 text-emerald-200 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2">
                      <CloudCheck className="w-4 h-4 text-emerald-400" />
                      <span>Supabase Cloud Aktif</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAddStudent(true)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl dojo-btn-primary text-white text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Tambah Peserta</span>
                    </button>
                  </div>
                </div>

                {/* Segmented Filter Bar */}
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#1C1E24] border border-white/10 w-fit max-w-full">
                  {(
                    [
                      { id: 'all', label: 'Semua', count: studentStats.total },
                      { id: 'active', label: 'Aktif', count: studentStats.active },
                      { id: 'in_exam', label: 'Ujian', count: studentStats.inExam },
                      { id: 'new', label: 'Baru Aktif', count: studentStats.newlyJoined },
                      { id: 'pending', label: 'Belum Aktivasi', count: studentStats.pending },
                      { id: 'offline', label: 'Offline', count: studentStats.offline },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStudentFilter(item.id)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        studentFilter === item.id
                          ? 'bg-white/10 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {item.label}{' '}
                      <span className="font-mono-tabular text-zinc-400">({item.count})</span>
                    </button>
                  ))}

                  <div className="ml-auto flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleStudentIrodori('__all__', false)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/10 hover:border-amber-500/40 text-xs font-semibold text-amber-300 inline-flex items-center gap-1.5"
                      title="Kunci akses menu いろどり untuk seluruh siswa"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Kunci Semua Irodori</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStudentIrodori('__all__', true)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/30 hover:bg-emerald-900/50 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5"
                      title="Setujui akses menu いろどり untuk seluruh siswa"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Setujui Semua Irodori</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStudentManufacture('__all__', false)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/10 hover:border-orange-500/40 text-xs font-semibold text-orange-300 inline-flex items-center gap-1.5"
                      title="Kunci akses menu Manufacture untuk seluruh siswa"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Kunci Semua Manufacture</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStudentManufacture('__all__', true)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/30 hover:bg-emerald-900/50 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5"
                      title="Setujui akses menu Manufacture untuk seluruh siswa"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Setujui Semua Manufacture</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStudentToJunbi('__all__', false)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-zinc-900 border border-white/10 hover:border-indigo-500/40 text-xs font-semibold text-indigo-300 inline-flex items-center gap-1.5"
                      title="Kunci akses menu TO 準備 untuk seluruh siswa"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>Kunci Semua TO 準備</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStudentToJunbi('__all__', true)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/30 hover:bg-emerald-900/50 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5"
                      title="Buka akses menu TO 準備 untuk seluruh siswa"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>Buka Semua TO 準備</span>
                    </button>
                  </div>
                </div>

                {(data?.students?.length ?? 0) === 0 ? (
                  <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-8 text-center space-y-3">
                    <p className="text-sm text-zinc-300">
                      Belum ada peserta terdaftar. Tambahkan akun siswa di sini atau minta siswa mendaftar dari halaman Login.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAddStudent(true)}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#B91C1C] text-white text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Buat Akun Siswa Pertama</span>
                    </button>
                  </div>
                ) : filteredStudents.length === 0 ? (
                  <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-8 text-center space-y-2">
                    <p className="text-sm text-zinc-300">
                      Tidak ada peserta yang sesuai dengan filter atau pencarian saat ini.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStudentFilter('all');
                        setSearchQuery('');
                      }}
                      className="text-xs font-semibold text-red-400 hover:text-red-300 underline"
                    >
                      Tampilkan semua peserta
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#1C1E24] border border-white/10 overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-xs text-zinc-400">
                          <th className="py-3.5 px-4 font-semibold">Peserta</th>
                          <th className="py-3.5 px-4 font-semibold">Status Sesi</th>
                          <th className="py-3.5 px-4 font-semibold">Masuk / Daftar</th>
                          <th className="py-3.5 px-4 font-semibold text-right">Akses Menu</th>
                          <th className="py-3.5 px-4 font-semibold text-right">Step Terbuka</th>
                          <th className="py-3.5 px-4 font-semibold text-right">Skor Terakhir</th>
                          <th className="py-3.5 px-4 font-semibold text-right">Kontrol Host</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 text-sm">
                        {filteredStudents.map((s) => {
                          const freshArrival = (highlightedUsers[s.username] || 0) > clockTick;
                          const isPending = s.status === 'PENDING_SETUP' || Boolean(s.needsSetup);
                          const newlyJoined = !isPending && isNewMember(s.createdAt, clockTick);
                          return (
                            <tr
                              key={s.username}
                              className={`transition-colors ${
                                freshArrival
                                  ? 'bg-emerald-950/35 hover:bg-emerald-950/45'
                                  : 'hover:bg-white/[0.02]'
                              }`}
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-white">{s.fullName}</span>
                                  {newlyJoined && (
                                    <span className="text-[10px] font-bold uppercase tracking-wide text-sky-300 border-l-2 border-sky-400 pl-1.5">
                                      Baru
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-zinc-400">
                                  {isPending ? 'Belum buat username & password' : `@${s.username}`}
                                </div>
                              </td>
                              <td className="py-3.5 px-4">
                                {isPending ? (
                                  <span className="text-xs font-semibold text-zinc-400">
                                    Belum Aktivasi
                                  </span>
                                ) : s.status === 'IN_EXAM' ? (
                                  <div className="text-xs font-semibold text-amber-300">
                                    Sedang Ujian Step {s.activeStep} ({s.activeAnsweredCount}/
                                    {s.activeTotalQuestions})
                                  </div>
                                ) : s.status === 'ONLINE' ? (
                                  <span className="text-xs font-semibold text-emerald-400">
                                    Online
                                  </span>
                                ) : s.status === 'KICKED' ? (
                                  <span className="text-xs font-semibold text-red-400">
                                    Dikeluarkan (Kick)
                                  </span>
                                ) : (
                                  <span className="text-xs text-zinc-500">Offline</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                {isPending ? (
                                  <div className="text-xs text-zinc-500">Menunggu aktivasi</div>
                                ) : (
                                  <>
                                    <div className="text-xs text-zinc-200">
                                      Masuk: {formatRelativeTime(s.lastLoginAt || s.lastActiveAt, clockTick)}
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      Daftar: {formatDateTimeShort(s.createdAt)}
                                    </div>
                                  </>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleStudentIrodori(s.username, !s.irodoriApproved)
                                  }
                                  title={
                                    s.irodoriApproved
                                      ? `Klik untuk mengunci kembali akses いろどり bagi ${s.fullName}`
                                      : `Klik untuk menyetujui akses いろどり bagi ${s.fullName}`
                                  }
                                  className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                    s.irodoriApproved
                                      ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/70'
                                      : 'bg-[#141519] border-white/15 text-amber-300 hover:bg-white/10'
                                  }`}
                                >
                                  {s.irodoriApproved ? (
                                    <>
                                      <Unlock className="w-3.5 h-3.5" />
                                      <span>Disetujui</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>Terkunci</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleStudentManufacture(s.username, !s.manufactureApproved)
                                  }
                                  title={
                                    s.manufactureApproved
                                      ? `Klik untuk mengunci kembali akses Manufacture bagi ${s.fullName}`
                                      : `Klik untuk menyetujui akses Manufacture bagi ${s.fullName}`
                                  }
                                  className={`ml-1.5 min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                    s.manufactureApproved
                                      ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/70'
                                      : 'bg-[#141519] border-white/15 text-orange-300 hover:bg-white/10'
                                  }`}
                                >
                                  {s.manufactureApproved ? (
                                    <>
                                      <Unlock className="w-3.5 h-3.5" />
                                      <span>Mfg: Buka</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>Mfg: Terkunci</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleStudentToJunbi(s.username, s.toJunbiApproved === false)
                                  }
                                  title={
                                    s.toJunbiApproved !== false
                                      ? `Klik untuk mengunci akses TO 準備 bagi ${s.fullName}`
                                      : `Klik untuk membuka akses TO 準備 bagi ${s.fullName}`
                                  }
                                  className={`ml-1.5 min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                    s.toJunbiApproved !== false
                                      ? 'bg-indigo-950/70 border-indigo-500/40 text-indigo-300 hover:bg-indigo-900/70'
                                      : 'bg-[#141519] border-white/15 text-red-300 hover:bg-white/10'
                                  }`}
                                >
                                  {s.toJunbiApproved !== false ? (
                                    <>
                                      <Unlock className="w-3.5 h-3.5" />
                                      <span>TO: Buka</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock className="w-3.5 h-3.5" />
                                      <span>TO: Terkunci</span>
                                    </>
                                  )}
                                </button>
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-white">
                                <select
                                  aria-label={`Atur akses Step untuk ${s.fullName}`}
                                  value={s.unlockedStep}
                                  onChange={(e) =>
                                    handleUpdateStudentStep(s.username, Number(e.target.value))
                                  }
                                  className="min-h-[36px] px-2.5 rounded-lg bg-[#141519] border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-red-500"
                                >
                                  {Array.from(
                                    {
                                      length: Math.max(
                                        9,
                                        s.unlockedStep,
                                        ...(data?.steps || []).map((st) => st.stepNumber),
                                      ),
                                    },
                                    (_, idx) => idx + 1,
                                  ).map((stepNum) => (
                                    <option key={stepNum} value={stepNum}>
                                      Step {stepNum}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono-tabular">
                                {s.lastScore !== null ? (
                                  <span
                                    className={
                                      s.lastPassed
                                        ? 'text-emerald-400 font-bold'
                                        : 'text-red-400 font-bold'
                                    }
                                  >
                                    {s.lastScore} / 250 {s.lastPassed ? '· LULUS' : '· ULANG'}
                                  </span>
                                ) : (
                                  <span className="text-zinc-500">-</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center justify-end gap-2">
                                  {!isPending && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setResetTarget({
                                            username: s.username,
                                            fullName: s.fullName,
                                          });
                                          setResetPasswordValue('');
                                        }}
                                        className="min-h-[38px] px-3 rounded-lg border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap"
                                      >
                                        <KeyRound className="w-3.5 h-3.5" />
                                        <span>Reset</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleKickStudent(s.username)}
                                        className="min-h-[38px] px-3 rounded-lg bg-red-950/70 border border-red-500/40 text-xs font-semibold text-red-200 hover:bg-red-900 inline-flex items-center gap-1.5 whitespace-nowrap"
                                      >
                                        <UserX className="w-3.5 h-3.5" />
                                        <span>Kick</span>
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    title="Hapus akun peserta permanen (Khusus Admin)"
                                    onClick={() => setDeleteTarget(s)}
                                    className="min-h-[38px] min-w-[38px] rounded-lg border border-white/10 text-zinc-400 hover:text-red-400 hover:border-red-500/40 inline-flex items-center justify-center"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Right Column: Live Activity Feed */}
              <aside className="xl:col-span-4 rounded-2xl bg-[#1C1E24] border border-white/10 overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white flex items-center gap-2">
                      <Activity className="w-4 h-4 text-red-400" />
                      <span>Aktivitas Peserta Terbaru</span>
                    </h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Pendaftaran baru, login, dan progres ujian langsung
                    </p>
                  </div>
                </div>

                {activityLog.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500">
                    Belum ada aktivitas peserta. Aktivitas pendaftaran dan login peserta akan muncul langsung di sini.
                  </div>
                ) : (
                  <ul className="max-h-[540px] overflow-y-auto divide-y divide-white/10">
                    {activityLog.map((ev) => {
                      const meta = ACTIVITY_META[ev.type] || {
                        label: ev.type,
                        accent: 'text-zinc-300',
                      };
                      return (
                        <li key={ev.id} className="px-4 py-3 hover:bg-white/[0.02]">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-bold ${meta.accent}`}>
                              {meta.label}
                            </span>
                            <span
                              className="text-[11px] text-zinc-500 font-mono-tabular shrink-0"
                              title={formatDateTimeShort(ev.timestamp)}
                            >
                              {formatRelativeTime(ev.timestamp, clockTick)} ·{' '}
                              {formatClockTime(ev.timestamp)}
                            </span>
                          </div>
                          <div className="mt-1 text-sm font-semibold text-white">
                            {ev.fullName}{' '}
                            <span className="text-xs font-normal text-zinc-400">
                              (@{ev.username})
                            </span>
                          </div>
                          {ev.detail && (
                            <div className="mt-0.5 text-xs text-zinc-400">{ev.detail}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>
            </div>
          </section>
        )}

        {/* TAB 2: QUESTIONS & MEDIA UPLOAD */}
        {tab === 'questions' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Add Question Form */}
            <form
              onSubmit={handleCreateQuestion}
              className="lg:col-span-6 rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-6 space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold text-white">Tambah Soal JFT-Basic</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Mendukung teks Jepang, foto asli berketajaman tinggi, dan audio MP3/WAV/M4A.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">Paket Step</label>
                  <select
                    value={filterStep}
                    onChange={(e) => setFilterStep(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                  >
                    {(data?.steps || []).map((st) => (
                      <option key={st.stepNumber} value={st.stepNumber}>
                        Step {st.stepNumber}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">Bagian Ujian</label>
                  <select
                    value={qSection}
                    onChange={(e) => setQSection(e.target.value as JftSection)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                  >
                    {Object.entries(SECTION_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.jp} ({v.short})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Teks Soal (Bahasa Jepang — gunakan [[kata]] atau kolom di bawah untuk menandai merah)
                </label>
                <textarea
                  rows={3}
                  required
                  value={qPromptJp}
                  onChange={(e) => setQPromptJp(e.target.value)}
                  placeholder="Contoh: あした 会社へ 行きます。"
                  className="w-full p-3 rounded-xl bg-[#141519] border border-white/15 text-sm font-jp text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Tandai Warna Merah (Kanji / Kotoba target - opsional)
                </label>
                <input
                  type="text"
                  value={qHighlightTargets}
                  onChange={(e) => setQHighlightTargets(e.target.value)}
                  placeholder="Contoh: 行きます (pisahkan koma jika lebih dari satu)"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm font-jp text-white"
                />
              </div>

              {/* High-res Image & Audio Uploaders */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[#141519] border border-white/10 space-y-2">
                  <div className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4 text-red-400" />
                    <span>Foto / Gambar Asli (Tanpa Distorsi)</span>
                  </div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingMedia}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadMediaFile(f, 'image');
                    }}
                    className="w-full text-xs text-zinc-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-white"
                  />
                  {qImageUrl && (
                    <img
                      src={qImageUrl}
                      alt="Pratinjau gambar soal"
                      className="h-24 w-full object-contain rounded border border-white/10 bg-white"
                    />
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#141519] border border-white/10 space-y-2">
                  <div className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <Music className="w-4 h-4 text-red-400" />
                    <span>File Audio Chōkai (MP3/WAV/M4A)</span>
                  </div>
                  <input
                    type="file"
                    accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/webm,.mp3,.wav,.m4a"
                    disabled={uploadingMedia}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadMediaFile(f, 'audio');
                    }}
                    className="w-full text-xs text-zinc-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-white"
                  />
                  {qAudioUrl && (
                    <audio controls src={qAudioUrl} className="w-full h-8" />
                  )}
                  <input
                    type="text"
                    value={qAudioScriptJp}
                    onChange={(e) => setQAudioScriptJp(e.target.value)}
                    placeholder="Transkrip audio untuk evaluasi (opsional)"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#1C1E24] border border-white/10 text-xs font-jp text-white"
                  />
                </div>
              </div>

              {/* 4 Options + Correct Key */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  Pilihan Jawaban & Kunci Benar
                </label>
                {[
                  { label: 'A', val: qOpt0, set: setQOpt0, idx: 0, required: true },
                  { label: 'B', val: qOpt1, set: setQOpt1, idx: 1, required: true },
                  { label: 'C', val: qOpt2, set: setQOpt2, idx: 2, required: true },
                  { label: 'D', val: qOpt3, set: setQOpt3, idx: 3, required: false },
                ].map((opt) => (
                  <div key={opt.label} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQCorrectIndex(opt.idx)}
                      className={`min-h-[42px] px-3 rounded-xl border text-xs font-bold shrink-0 ${
                        qCorrectIndex === opt.idx
                          ? 'bg-emerald-600 border-emerald-500 text-white'
                          : 'bg-[#141519] border-white/15 text-zinc-400'
                      }`}
                    >
                      {opt.label} {qCorrectIndex === opt.idx ? '✓' : ''}
                    </button>
                    <input
                      type="text"
                      required={opt.required}
                      value={opt.val}
                      onChange={(e) => opt.set(e.target.value)}
                      placeholder={opt.required ? `Opsi ${opt.label}` : `Opsi ${opt.label} (opsional jika 3 pilihan)`}
                      className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm font-jp text-white"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Penjelasan Kunci Jawaban Benar (Wajib untuk Evaluasi Siswa)
                </label>
                <textarea
                  rows={3}
                  required
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="Jelaskan secara spesifik partikel, kosakata, konteks percakapan, atau detail gambar/audio mengapa jawaban benar tepat..."
                  className="w-full p-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-zinc-300">
                  Alasan Spesifik Opsi Salah (wrongReasons — opsional)
                </label>
                {(['A', 'B', 'C', 'D'] as const).map((key, idx) =>
                  idx === qCorrectIndex ? null : (
                    <input
                      key={key}
                      type="text"
                      value={qWrongReasons[key] || ''}
                      onChange={(e) =>
                        setQWrongReasons((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      placeholder={`Alasan mengapa opsi ${key} salah...`}
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#141519] border border-white/15 text-xs text-white"
                    />
                  ),
                )}
              </div>

              <button
                type="submit"
                disabled={uploadingMedia}
                className="w-full min-h-[46px] rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold"
              >
                {uploadingMedia ? 'Mengunggah Media...' : `Simpan Soal ke Step ${filterStep}`}
              </button>
            </form>

            {/* Existing Questions List */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-white">
                  Daftar Soal Step {filterStep} ({stepQuestions.length})
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewStep(filterStep)}
                    className="min-h-[40px] px-3 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Pratinjau CBT</span>
                  </button>
                  <select
                    value={filterStep}
                    onChange={(e) => setFilterStep(Number(e.target.value))}
                    className="min-h-[40px] px-3 rounded-xl bg-[#1C1E24] border border-white/15 text-xs font-semibold text-white"
                  >
                    {(data?.steps || []).map((st) => (
                      <option key={st.stepNumber} value={st.stepNumber}>
                        Step {st.stepNumber}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {stepQuestions.length === 0 ? (
                  <div className="rounded-2xl bg-[#1C1E24] border border-white/10 p-6 text-sm text-zinc-400">
                    Belum ada soal pada Step {filterStep}. Gunakan formulir di samping atau tab Impor JSON / CSV.
                  </div>
                ) : (
                  stepQuestions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                        <span>
                          #{idx + 1} · {SECTION_LABELS[q.section]?.jp || q.section} (
                          {SECTION_LABELS[q.section]?.short || q.section})
                          {q.imageUrl ? ' · Gambar' : ''}
                          {q.optionImages?.some(Boolean) ? ' · Opsi Gambar' : ''}
                          {q.audioUrl ? ' · Audio' : ''}
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEditQuestion(q)}
                            className="text-zinc-200 hover:text-white inline-flex items-center gap-1 font-semibold"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="text-red-400 hover:text-red-300 inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>

                      {q.imageUrl && (
                        <img
                          src={q.imageUrl}
                          alt={`Gambar soal #${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="max-h-36 rounded-lg border border-white/10 bg-white object-contain"
                        />
                      )}

                      {q.audioUrl && (
                        <audio controls preload="none" src={q.audioUrl} className="w-full h-9" />
                      )}

                      <p className="text-sm font-jp text-white whitespace-pre-line leading-relaxed">
                        <HighlightedJapaneseText
                          text={q.promptJp || ''}
                          highlightTargets={q.highlightTargets}
                          darkSurface
                        />
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs font-jp">
                        {(q.options || []).map((opt, optIdx) => {
                          const letter = ['A', 'B', 'C', 'D'][optIdx] || String(optIdx + 1);
                          const isKey = optIdx === q.correctIndex;
                          return (
                            <div
                              key={optIdx}
                              className={`px-2.5 py-1.5 rounded-lg border ${
                                isKey
                                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 font-semibold'
                                  : 'bg-[#141519] border-white/10 text-zinc-300'
                              }`}
                            >
                              {letter}. {opt || (q.optionImages?.[optIdx] ? '(Gambar)' : '')}
                            </div>
                          );
                        })}
                      </div>

                      <div className="text-xs text-zinc-400 leading-relaxed">
                        <span className="font-semibold text-zinc-300">Pembahasan: </span>
                        {q.explanation}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: UNIFIED CURRICULUM BULK JSON/CSV IMPORT */}
        {tab === 'import' && (
          <section className="rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-7 space-y-5 max-w-5xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Impor Kurikulum &amp; Bank Soal Terpadu (JSON / CSV)
                </h2>
                <p className="text-sm text-zinc-400 mt-1">
                  Validasi otomatis field wajib (<code className="text-zinc-200">track</code>,{' '}
                  <code className="text-zinc-200">levelId</code>,{' '}
                  <code className="text-zinc-200">category</code>,{' '}
                  <code className="text-zinc-200">chapter</code>,{' '}
                  <code className="text-zinc-200">furigana</code>,{' '}
                  <code className="text-zinc-200">romaji</code>,{' '}
                  <code className="text-zinc-200">meaningId</code>,{' '}
                  <code className="text-zinc-200">audioUrl</code>,{' '}
                  <code className="text-zinc-200">examples</code>,{' '}
                  <code className="text-zinc-200">explanation</code>) dan arahkan ke bucket yang tepat.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadTemplate('json')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Template JSON ({importCategory})</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTemplate('csv')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Template CSV ({importCategory})</span>
                </button>
              </div>
            </div>

            {/* Target Routing Selectors (Default fallback when JSON/CSV omits track/levelId/category) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Target Track (Default)
                </label>
                <select
                  value={importTrack}
                  onChange={(e) => handleImportTrackChange(e.target.value as CurriculumTrack)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                >
                  {(['irodori', 'to-junbi'] as CurriculumTrack[]).map((tr) => (
                    <option key={tr} value={tr}>
                      {TRACK_LABELS[tr]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Target Level (Default)
                </label>
                <select
                  value={importLevelId}
                  onChange={(e) => {
                    setImportLevelId(e.target.value as CurriculumLevelId);
                    setImportPreview(null);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                >
                  {VALID_LEVELS_BY_TRACK[importTrack].map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {LEVEL_LABELS[lvl]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  Target Kategori (Default)
                </label>
                <select
                  value={importCategory}
                  onChange={(e) => {
                    setImportCategory(e.target.value as CurriculumCategory);
                    setImportPreview(null);
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                >
                  {VALID_CATEGORIES_BY_TRACK[importTrack].map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  {importTrack === 'irodori' ? 'Bab Default (第1課–第18課)' : 'Target Step / Nomor'}
                </label>
                {importTrack === 'irodori' ? (
                  <select
                    value={Math.min(18, Math.max(1, importStep))}
                    onChange={(e) => {
                      setImportStep(Number(e.target.value));
                      setImportPreview(null);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                  >
                    {Array.from({ length: 18 }, (_, i) => i + 1).map((kai) => (
                      <option key={kai} value={kai}>
                        第{kai}課 (Bab {kai})
                      </option>
                    ))}
                  </select>
                ) : importCategory === 'to-bank' && (data?.steps || []).length > 0 ? (
                  <select
                    value={importStep}
                    onChange={(e) => {
                      setImportStep(Number(e.target.value));
                      setImportPreview(null);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                  >
                    {(data?.steps || []).map((st) => (
                      <option key={st.stepNumber} value={st.stepNumber}>
                        Step {st.stepNumber} — {st.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="number"
                    min={1}
                    value={importStep}
                    onChange={(e) => {
                      setImportStep(Math.max(1, Number(e.target.value) || 1));
                      setImportPreview(null);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white font-mono-tabular"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Pilih File (.json / .csv)
              </label>
              <input
                type="file"
                accept=".json,.csv,application/json,text/csv"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    const txt = await f.text();
                    setImportRawText(txt);
                    setImportPreview(
                      parseAndValidateCurriculumImport(txt, {
                        track: importTrack,
                        levelId: importLevelId,
                        category: importCategory,
                        chapter: importStep,
                      }),
                    );
                  }
                }}
                className="w-full min-h-[44px] pt-2 text-xs text-zinc-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#B91C1C] file:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                Isi Data JSON atau CSV
              </label>
              <textarea
                rows={10}
                value={importRawText}
                onChange={(e) => {
                  setImportRawText(e.target.value);
                  if (importPreview) setImportPreview(null);
                }}
                placeholder="Tempel isi file JSON atau CSV kurikulum / soal JFT di sini..."
                className="w-full p-3.5 rounded-xl bg-[#141519] border border-white/15 text-xs font-mono text-zinc-200"
              />
            </div>

            {/* Validation & Routing Preview Box */}
            {importPreview && (
              <div className="rounded-xl bg-[#141519] border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Hasil Validasi &amp; Routing ({importPreview.format.toUpperCase()})
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      importPreview.ok
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-red-500/20 text-red-300 border border-red-500/30'
                    }`}
                  >
                    {importPreview.ok
                      ? `VALID · ${importPreview.items.length} Item Siap Impor`
                      : `${importPreview.errors.length} Error Ditemukan`}
                  </span>
                </div>

                {importPreview.bucketSummary.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {importPreview.bucketSummary.map((b) => (
                      <div
                        key={b.key}
                        className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-zinc-200"
                      >
                        <span className="font-bold text-white">
                          {b.track} / {b.levelId} / {b.category}
                        </span>{' '}
                        · {b.count} item (Bab/Step: {b.chapters.join(', ')})
                      </div>
                    ))}
                  </div>
                )}

                {importPreview.errors.length > 0 && (
                  <div className="space-y-1 max-h-40 overflow-y-auto text-xs text-red-300 bg-red-950/30 border border-red-500/20 rounded-lg p-3">
                    {importPreview.errors.slice(0, 15).map((iss, idx) => (
                      <div key={idx}>
                        • Baris {iss.row} [{iss.field}]: {iss.message}
                      </div>
                    ))}
                    {importPreview.errors.length > 15 && (
                      <div className="text-red-400 font-semibold">
                        ...dan {importPreview.errors.length - 15} error lainnya.
                      </div>
                    )}
                  </div>
                )}

                {importPreview.warnings.length > 0 && (
                  <div className="space-y-1 max-h-32 overflow-y-auto text-xs text-amber-300 bg-amber-950/20 border border-amber-500/20 rounded-lg p-3">
                    {importPreview.warnings.slice(0, 8).map((iss, idx) => (
                      <div key={idx}>
                        • Catatan Baris {iss.row} [{iss.field}]: {iss.message}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleValidateImport}
                disabled={importingBusy}
                className="min-h-[46px] px-5 py-2.5 rounded-xl border border-white/15 hover:bg-white/5 text-zinc-100 text-sm font-semibold inline-flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Validasi &amp; Cek Routing</span>
              </button>

              <button
                type="button"
                onClick={handleBulkImport}
                disabled={importingBusy}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <FileUp className="w-4 h-4" />
                <span>{importingBusy ? 'Menyimpan...' : 'Impor ke Bucket Sekarang'}</span>
              </button>
            </div>

            {/* Ringkasan Isi Bucket Kurikulum Saat Ini */}
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                Status Bucket Kurikulum Terpadu (Lama + Impor)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {bucketStats.map((st) => (
                  <div
                    key={st.key}
                    className="px-3 py-2 rounded-xl bg-[#141519] border border-white/10 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-zinc-300 truncate">
                      <strong className="text-white">{st.levelId}</strong> · {st.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/10 text-zinc-100 font-mono-tabular font-semibold">
                      {st.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: STEPS CONFIGURATION */}
        {tab === 'steps' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handleSaveStep}
              className="lg:col-span-5 rounded-2xl bg-[#1C1E24] border border-white/10 p-5 sm:p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-white">Tambah / Ubah Paket Step</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">Nomor Step</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={stepNumberInput}
                    onChange={(e) => setStepNumberInput(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">Durasi (Menit)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    required
                    value={stepDurationInput}
                    onChange={(e) => setStepDurationInput(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white font-mono-tabular"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Judul Paket</label>
                <input
                  type="text"
                  required
                  value={stepTitleInput}
                  onChange={(e) => setStepTitleInput(e.target.value)}
                  placeholder="Contoh: Step 4 — Simulasi Lengkap JFT"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={stepSubtitleInput}
                  onChange={(e) => setStepSubtitleInput(e.target.value)}
                  placeholder="Keterangan materi di paket ini"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Nilai Minimal Lulus (dari 250)
                </label>
                <input
                  type="number"
                  min={220}
                  max={250}
                  required
                  value={stepPassingInput}
                  onChange={(e) => setStepPassingInput(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white font-mono-tabular"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold"
              >
                Simpan Paket Step
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-lg font-bold text-white">Daftar Step Terkonfigurasi</h2>
              {(data?.steps || []).map((st) => {
                const count = (data?.questions || []).filter((q) => q.stepNumber === st.stepNumber).length;
                return (
                  <div
                    key={st.stepNumber}
                    className="rounded-2xl bg-[#1C1E24] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs text-red-400 font-semibold">
                        Step {st.stepNumber} · {count} Soal · {st.durationMinutes} Menit · Lulus ≥{' '}
                        {st.passingScore}
                      </div>
                      <h3 className="text-base font-bold text-white mt-0.5">{st.title}</h3>
                      <p className="text-xs text-zinc-400 mt-0.5">{st.subtitle}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setFilterStep(st.stepNumber);
                          setTab('questions');
                        }}
                        className="min-h-[40px] px-3 rounded-xl border border-white/15 text-xs font-semibold text-zinc-200 hover:bg-white/5 whitespace-nowrap"
                      >
                        Kelola Soal
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewStep(st.stepNumber)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Pratinjau CBT</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 5: RANGKUMAN BUNPOU (64 POLA A2) */}
        {tab === 'bunpou' && <RangkumanBunpou />}

        {/* TAB 6: いろどり入門の授業 (18 BAB A1 STARTER) */}
        {tab === 'irodori' && <IrodoriA1Menu defaultSenseiMode={true} />}
      </main>

      {/* Add Student Modal */}
      {showAddStudent && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center">
          <form
            onSubmit={handleCreateStudent}
            className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-white/15 p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-white">Tambah Akun Peserta Baru</h3>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                placeholder="Nama lengkap siswa"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Username</label>
              <input
                type="text"
                required
                autoCapitalize="none"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="Contoh: rudi_jft"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Password Awal</label>
              <input
                type="text"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 4 karakter"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Akses Step Awal</label>
              <input
                type="number"
                min={1}
                value={newUnlockedStep}
                onChange={(e) => setNewUnlockedStep(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#141519] border border-white/15 text-sm text-white font-mono-tabular"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold"
              >
                Simpan Peserta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-white/15 p-6 space-y-4"
          >
            <div>
              <h3 className="text-lg font-bold text-white">Reset Password Peserta</h3>
              <p className="text-xs text-zinc-400 mt-1">
                Peserta: <strong className="text-white">{resetTarget.fullName}</strong> (@
                {resetTarget.username})
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Password Baru</label>
              <input
                type="text"
                required
                minLength={4}
                value={resetPasswordValue}
                onChange={(e) => setResetPasswordValue(e.target.value)}
                placeholder="Masukkan password baru (min. 4 karakter)"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-5 rounded-xl bg-[#B91C1C] text-white text-xs font-semibold"
              >
                Simpan Password Baru
              </button>
            </div>
          </form>
        </div>
      )}
        </>
      )}

      {/* Edit Question Modal (accessible from Daftar Soal & Pratinjau CBT) */}
      {editingQuestion && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 overflow-y-auto flex items-start justify-center">
          <form
            onSubmit={handleSaveEditedQuestion}
            className="w-full max-w-2xl my-6 rounded-2xl bg-[#1C1E24] border border-white/15 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">Edit Soal</h3>
                <p className="text-xs text-zinc-400 font-mono-tabular">ID: {editingQuestion.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/10 text-white flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Paket Step</label>
                <select
                  value={editStepNumber}
                  onChange={(e) => setEditStepNumber(Number(e.target.value))}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                >
                  {(data?.steps || []).map((st) => (
                    <option key={st.stepNumber} value={st.stepNumber}>
                      Step {st.stepNumber}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Bagian Ujian</label>
                <select
                  value={editSection}
                  onChange={(e) => setEditSection(e.target.value as JftSection)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
                >
                  {Object.entries(SECTION_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.jp} ({v.short})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Teks Soal (Bahasa Jepang)
              </label>
              <textarea
                rows={4}
                required
                value={editPromptJp}
                onChange={(e) => setEditPromptJp(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#141519] border border-white/15 text-sm font-jp text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Kata Target Warna Merah (Kanji / Kotoba - pisahkan koma jika lebih dari satu)
              </label>
              <input
                type="text"
                value={editHighlightTargets}
                onChange={(e) => setEditHighlightTargets(e.target.value)}
                placeholder="Contoh: 出発"
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm font-jp text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-[#141519] border border-white/10 space-y-2">
                <label className="block text-xs font-semibold text-zinc-300">Gambar Soal</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploadingMedia}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadMediaFile(f, 'edit-image');
                  }}
                  className="w-full text-xs text-zinc-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-white/10 file:text-white"
                />
                {editImageUrl && (
                  <div className="space-y-1">
                    <img
                      src={editImageUrl}
                      alt="Pratinjau edit gambar"
                      className="h-20 w-full object-contain rounded bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setEditImageUrl('')}
                      className="text-[11px] text-red-400 hover:underline"
                    >
                      Hapus gambar
                    </button>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-[#141519] border border-white/10 space-y-2">
                <label className="block text-xs font-semibold text-zinc-300">Audio Soal</label>
                <input
                  type="file"
                  accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/webm,.mp3,.wav,.m4a"
                  disabled={uploadingMedia}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadMediaFile(f, 'edit-audio');
                  }}
                  className="w-full text-xs text-zinc-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-white/10 file:text-white"
                />
                {editAudioUrl && (
                  <div className="space-y-1">
                    <audio controls src={editAudioUrl} className="w-full h-8" />
                    <button
                      type="button"
                      onClick={() => setEditAudioUrl('')}
                      className="text-[11px] text-red-400 hover:underline"
                    >
                      Hapus audio
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-300">
                Pilihan Jawaban & Kunci Benar
              </label>
              {(['A', 'B', 'C', 'D'] as const).map((label, idx) => (
                <div key={label} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditCorrectIndex(idx)}
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-bold shrink-0 ${
                      editCorrectIndex === idx
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-[#141519] border-white/15 text-zinc-400'
                    }`}
                  >
                    {label} {editCorrectIndex === idx ? '✓' : ''}
                  </button>
                  <input
                    type="text"
                    required={idx < 3}
                    value={editOpts[idx]}
                    onChange={(e) => {
                      const next: [string, string, string, string] = [...editOpts];
                      next[idx] = e.target.value;
                      setEditOpts(next);
                    }}
                    placeholder={idx < 3 ? `Opsi ${label}` : `Opsi ${label} (opsional)`}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#141519] border border-white/15 text-sm font-jp text-white"
                  />
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Penjelasan Kunci Benar (Evaluasi)
              </label>
              <textarea
                rows={3}
                required
                value={editExplanation}
                onChange={(e) => setEditExplanation(e.target.value)}
                className="w-full p-3 rounded-xl bg-[#141519] border border-white/15 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Transkrip Audio Chōkai (opsional)
              </label>
              <textarea
                rows={2}
                value={editAudioScriptJp}
                onChange={(e) => setEditAudioScriptJp(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#141519] border border-white/15 text-xs font-jp text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingQuestion(null)}
                className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-zinc-300"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit || uploadingMedia}
                className="min-h-[42px] px-5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold"
              >
                {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Admin-Only Permanent Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-red-500/40 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-950/80 border border-red-500/40 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-red-400" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-white">Hapus Akun Peserta Permanen?</h3>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                  Hanya Admin (Anggi Sensei) yang dapat menghapus akun peserta. Menghapus{' '}
                  <strong className="text-white">{deleteTarget.fullName}</strong>{' '}
                  {!deleteTarget.needsSetup && (
                    <span className="text-zinc-300">(@{deleteTarget.username})</span>
                  )}{' '}
                  akan menghapus akun dan riwayat ujiannya secara permanen.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingStudent}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 rounded-xl border border-white/15 text-xs font-semibold text-zinc-300 hover:bg-white/5"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingStudent}
                onClick={() => void confirmDeleteStudent()}
                className="min-h-[42px] px-5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold"
              >
                {deletingStudent ? 'Menghapus Permanen...' : 'Ya, Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
