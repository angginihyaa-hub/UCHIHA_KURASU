import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Edit3,
  Eye,
  Factory,
  FileUp,
  Flame,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  Lock,
  LogOut,
  MessageCircle,
  MonitorCheck,
  Moon,
  Play,
  RotateCcw,
  Search,
  Share2,
  ShieldCheck,
  Star,
  Sun,
  Target,
  Unlock,
  User,
  Zap,
} from 'lucide-react';
import { api, type AdminOverviewResponse, type StudentDashboardResponse } from '../lib/api';
import { downloadCertificatePng, shareCertificateCard } from '../lib/certificate';
import { buildWhatsappUrl, formatDurationIndo } from '../lib/whatsapp';
import { toAppRole, type AppRole } from '../types/curriculum';
import type { CommunityOverviewResponse, ExamAttempt, StudentBadge } from '../types/jft';
import {
  CURRICULUM_STORAGE_KEY,
  CURRICULUM_UPDATED_EVENT,
  IRODORI_PROGRESS_STORAGE_KEY,
  computeAllIrodoriLevelsProgress,
  type IrodoriTrackLevelId,
} from '../data/curriculumBuckets';
import { IRODORI_A1_STORAGE_KEY } from '../data/irodoriA1Curriculum';
import { useAppTheme } from '../utils/theme';
import { AdminStepPreview } from './AdminStepPreview';
import { CurriculumImportPanel } from './CurriculumImportPanel';
import {
  ClassLeaderboardAndDirectory,
  MemberAvatarCircle,
} from './ClassLeaderboardAndDirectory';
import { HostClassControlPanel } from './HostClassControlPanel';
import { IrodoriHubMenu } from './irodori/IrodoriHubMenu';
import { ManufactureHubView } from './manufacture/ManufactureHubView';
import { MenuLockButton } from './MenuLockButton';
import { MultiTrackAnalyticsPanel } from './MultiTrackAnalyticsPanel';
import { PracticeHubView } from './PracticeHubView';
import { ProfileAvatarEditor } from './ProfileAvatarEditor';
import { RangkumanBunpou } from './RangkumanBunpou';
import { StudentInsightsPanel } from './StudentInsightsPanel';

interface StudentDashboardProps {
  data: StudentDashboardResponse;
  role?: AppRole;
  hostOverview?: AdminOverviewResponse | null;
  hostLoading?: boolean;
  onRefreshHostOverview?: () => Promise<void> | void;
  onOpenHostStudio?: (initialTab?: 'questions' | 'steps') => void;
  startingStep: number | null;
  error: string | null;
  onStartStep: (stepNumber: number) => void;
  onRestartStep: (stepNumber: number) => void;
  onViewAttempt: (attempt: ExamAttempt) => void;
  onLogout: () => void;
}

const BUNPOU_MASTERED_KEY = 'to_uchiha_bunpou_mastered_v1';
const BUNPOU_BOOKMARKS_KEY = 'to_uchiha_bunpou_bookmarks_v1';
const BUNPOU_TOTAL_PATTERNS = 64;
const WEEKLY_TARGET_ATTEMPTS = 5;

function readLocalCount(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is number => typeof v === 'number' && Number.isInteger(v)).length
      : 0;
  } catch {
    return 0;
  }
}

function formatMmSs(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function BadgeIcon({ icon }: { icon: StudentBadge['icon'] }) {
  switch (icon) {
    case 'flame':
      return <Flame className="w-5 h-5" />;
    case 'zap':
      return <Zap className="w-5 h-5" />;
    case 'book':
      return <BookOpen className="w-5 h-5" />;
    case 'headphones':
      return <Headphones className="w-5 h-5" />;
    case 'message':
      return <MessageCircle className="w-5 h-5" />;
    case 'crown':
      return <Crown className="w-5 h-5" />;
    case 'star':
      return <Star className="w-5 h-5" />;
    default:
      return <Award className="w-5 h-5" />;
  }
}

type DashboardTab = 'beranda' | 'progres' | 'notifikasi' | 'profil';
type HomeSubView = 'root' | 'irodori' | 'to-junbi' | 'to-materi' | 'to-import' | 'to-steps' | 'to-bunpou' | 'manufacture';
type StepFilterMode = 'all' | 'open' | 'crucial' | 'passed' | 'locked';

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  data,
  role,
  hostOverview = null,
  hostLoading = false,
  onRefreshHostOverview,
  onOpenHostStudio,
  startingStep,
  error,
  onStartStep,
  onRestartStep,
  onViewAttempt,
  onLogout,
}) => {
  const { user, activeExam, gamification } = data;
  const appRole: AppRole = role ?? toAppRole(user.role);
  const isHost = appRole === 'host';
  const steps = Array.isArray(data.steps) ? data.steps : [];
  const attempts = Array.isArray(data.attempts) ? data.attempts : [];

  const [confirmRestartStep, setConfirmRestartStep] = useState<number | null>(null);
  const [hostPreviewStep, setHostPreviewStep] = useState<number | null>(null);
  const [showIrodoriLockedModal, setShowIrodoriLockedModal] = useState(false);
  const [showManufactureLockedModal, setShowManufactureLockedModal] = useState(false);
  const [showToJunbiLockedModal, setShowToJunbiLockedModal] = useState(false);
  const [lockedNoticeMessage, setLockedNoticeMessage] = useState<string | null>(null);
  const [menuLocks, setMenuLocks] = useState<Record<string, boolean>>({});
  const [lockBusyKey, setLockBusyKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>('beranda');
  const [homeSubView, setHomeSubView] = useState<HomeSubView>('root');
  const [irodoriInitialLevel, setIrodoriInitialLevel] = useState<IrodoriTrackLevelId | null>(null);
  const [toMateriTab, setToMateriTab] = useState<'cbt' | 'error-review' | 'flashcards'>('cbt');
  const [_practiceInitMode, setPracticeInitMode] = useState<'wrong' | 'flashcards'>('wrong');
  const [practiceInitStep, setPracticeInitStep] = useState<number | undefined>(undefined);
  const [certBusyId, setCertBusyId] = useState<string | null>(null);
  const [stepFilter, setStepFilter] = useState<StepFilterMode>('all');
  const [stepSearch, setStepSearch] = useState('');
  const { isDark, toggleTheme } = useAppTheme();

  const [bunpouStats, setBunpouStats] = useState<{ mastered: number; bookmarks: number }>(() => ({
    mastered: typeof window !== 'undefined' ? readLocalCount(BUNPOU_MASTERED_KEY) : 0,
    bookmarks: typeof window !== 'undefined' ? readLocalCount(BUNPOU_BOOKMARKS_KEY) : 0,
  }));
  const [irodoriLevelsProgress, setIrodoriLevelsProgress] = useState(() =>
    computeAllIrodoriLevelsProgress(),
  );

  // Refresh Bunpou & Irodori progress whenever returning to Home/Progres or storage changes
  useEffect(() => {
    const syncLocal = () => {
      setBunpouStats({
        mastered: readLocalCount(BUNPOU_MASTERED_KEY),
        bookmarks: readLocalCount(BUNPOU_BOOKMARKS_KEY),
      });
      setIrodoriLevelsProgress(computeAllIrodoriLevelsProgress());
    };
    const onStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === BUNPOU_MASTERED_KEY ||
        e.key === BUNPOU_BOOKMARKS_KEY ||
        e.key === IRODORI_A1_STORAGE_KEY ||
        e.key === CURRICULUM_STORAGE_KEY ||
        e.key === IRODORI_PROGRESS_STORAGE_KEY
      ) {
        syncLocal();
      }
    };
    syncLocal();
    window.addEventListener('storage', onStorage);
    window.addEventListener(CURRICULUM_UPDATED_EVENT, syncLocal);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CURRICULUM_UPDATED_EVENT, syncLocal);
    };
  }, [activeTab, homeSubView]);

  const [liveUserAccess, setLiveUserAccess] = useState<{
    irodoriApproved: boolean;
    manufactureApproved: boolean;
    toJunbiApproved: boolean;
  }>(() => ({
    irodoriApproved: Boolean(user.irodoriApproved),
    manufactureApproved: Boolean(user.manufactureApproved),
    toJunbiApproved: user.toJunbiApproved !== false,
  }));

  const [community, setCommunity] = useState<CommunityOverviewResponse | null>(null);
  const [communityLoading, setCommunityLoading] = useState(false);
  const [liveAvatarUrl, setLiveAvatarUrl] = useState<string | undefined>(user.avatarUrl);
  const [liveBio, setLiveBio] = useState<string | undefined>(user.bio);

  useEffect(() => {
    setLiveAvatarUrl(user.avatarUrl);
    setLiveBio(user.bio);
  }, [user.username, user.avatarUrl, user.bio]);

  const refreshCommunity = () => {
    setCommunityLoading(true);
    api
      .getCommunityOverview()
      .then((res) => {
        setCommunity(res);
        if (res?.currentUserProfile) {
          setLiveAvatarUrl(res.currentUserProfile.avatarUrl);
          setLiveBio(res.currentUserProfile.bio);
        }
      })
      .catch(() => {
        // ignore transient network error
      })
      .finally(() => {
        setCommunityLoading(false);
      });
  };

  useEffect(() => {
    refreshCommunity();
    const intervalId = window.setInterval(refreshCommunity, 25000);
    return () => window.clearInterval(intervalId);
  }, [activeTab]);

  useEffect(() => {
    setLiveUserAccess({
      irodoriApproved: Boolean(user.irodoriApproved),
      manufactureApproved: Boolean(user.manufactureApproved),
      toJunbiApproved: user.toJunbiApproved !== false,
    });
  }, [user.username, user.irodoriApproved, user.manufactureApproved, user.toJunbiApproved]);

  const isIrodoriApproved = Boolean(isHost || liveUserAccess.irodoriApproved || user.role === 'admin');
  const isManufactureApproved = Boolean(isHost || liveUserAccess.manufactureApproved || user.role === 'admin');
  const isToJunbiApproved = Boolean(isHost || user.role === 'admin' || liveUserAccess.toJunbiApproved !== false);

  useEffect(() => {
    let active = true;
    const syncMenuLocks = () => {
      api
        .getMenuLocks()
        .then((res) => {
          if (!active) return;
          if (res?.locks) setMenuLocks(res.locks);
          if (res?.userAccess) setLiveUserAccess(res.userAccess);
        })
        .catch(() => {
          // ignore transient network error
        });
    };

    syncMenuLocks();

    const onFocus = () => syncMenuLocks();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncMenuLocks();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    const intervalId = window.setInterval(syncMenuLocks, 15000);

    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [activeTab, homeSubView]);

  const handleToggleMenuLock = async (key: string) => {
    if (!isHost) return;
    const defaultLocked = key === 'manufacture:tryout';
    const currentLocked = menuLocks[key] ?? defaultLocked;
    const nextLocked = !currentLocked;
    setLockBusyKey(key);
    setMenuLocks((prev) => {
      const next = { ...prev };
      if (nextLocked) next[key] = true;
      else delete next[key];
      return next;
    });
    try {
      const res = await api.setMenuLock(key, nextLocked);
      if (res?.locks) setMenuLocks(res.locks);
    } catch (err) {
      // revert on error
      setMenuLocks((prev) => {
        const next = { ...prev };
        if (!nextLocked) next[key] = true;
        else delete next[key];
        return next;
      });
      setLockedNoticeMessage(
        err instanceof Error ? err.message : 'Gagal memperbarui status kunci menu.',
      );
    } finally {
      setLockBusyKey(null);
    }
  };

  const handleToggleRootMenuLock = async (menu: 'irodori' | 'to-junbi' | 'manufacture') => {
    if (!isHost) return;
    const key = `root:${menu}`;
    const defaultLocked = menu !== 'to-junbi';
    const currentLocked = menuLocks[key] ?? defaultLocked;
    const nextLocked = !currentLocked;
    const approveAll = !nextLocked;
    setLockBusyKey(key);
    setMenuLocks((prev) => ({ ...prev, [key]: nextLocked }));
    try {
      if (menu === 'irodori') {
        await api.updateStudentIrodoriAccess('__all__', approveAll);
      } else if (menu === 'manufacture') {
        await api.updateStudentManufactureAccess('__all__', approveAll);
      } else {
        await api.updateStudentToJunbiAccess('__all__', approveAll);
      }
      const lockRes = await api.getMenuLocks();
      if (lockRes?.locks) setMenuLocks(lockRes.locks);
      if (lockRes?.userAccess) setLiveUserAccess(lockRes.userAccess);
      if (onRefreshHostOverview) void onRefreshHostOverview();
    } catch (err) {
      setMenuLocks((prev) => ({ ...prev, [key]: currentLocked }));
      setLockedNoticeMessage(
        err instanceof Error ? err.message : 'Gagal mengubah status kunci menu utama.',
      );
    } finally {
      setLockBusyKey(null);
    }
  };

  useEffect(() => {
    if (!isIrodoriApproved && homeSubView === 'irodori') {
      setHomeSubView('root');
    }
    if (!isManufactureApproved && homeSubView === 'manufacture') {
      setHomeSubView('root');
    }
    if (
      !isToJunbiApproved &&
      (homeSubView === 'to-junbi' ||
        homeSubView === 'to-materi' ||
        homeSubView === 'to-import' ||
        homeSubView === 'to-steps' ||
        homeSubView === 'to-bunpou')
    ) {
      setHomeSubView('root');
    }
  }, [isIrodoriApproved, isManufactureApproved, isToJunbiApproved, homeSubView]);

  const earnedBadgesCount = useMemo(
    () => (gamification ? gamification.badges.filter((b) => b.earned).length : 0),
    [gamification],
  );
  const totalBadgesCount = gamification ? gamification.badges.length : 10;

  const passedCertificates = useMemo(() => {
    const bestByStep = new Map<number, ExamAttempt>();
    for (const a of attempts) {
      if (!a.passed) continue;
      const cur = bestByStep.get(a.stepNumber);
      if (!cur || a.score > cur.score) bestByStep.set(a.stepNumber, a);
    }
    return Array.from(bestByStep.values()).sort((a, b) => b.stepNumber - a.stepNumber);
  }, [attempts]);

  const openPracticeTab = (mode: 'wrong' | 'flashcards', stepNumber?: number) => {
    setPracticeInitMode(mode);
    setPracticeInitStep(stepNumber);
    setToMateriTab(mode === 'wrong' ? 'error-review' : 'flashcards');
    setActiveTab('beranda');
    setHomeSubView('to-materi');
  };

  const scrollToStepsSection = () => {
    setActiveTab('beranda');
    setHomeSubView('to-steps');
    setTimeout(() => {
      document.getElementById('steps-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const inProgressSteps = useMemo(() => steps.filter((s) => Boolean(s.inProgress)), [steps]);

  const passedStepsCount = useMemo(() => steps.filter((s) => s.passed).length, [steps]);
  const crucialStepsCount = useMemo(
    () => steps.filter((s) => s.stepNumber >= 25 && s.stepNumber <= 34).length,
    [steps],
  );
  const openReadyCount = useMemo(
    () => steps.filter((s) => s.unlocked && !s.passed && s.questionCount > 0).length,
    [steps],
  );

  // Pick the primary active step for the Bento Hero CTA
  const heroTargetStep = useMemo(() => {
    if (activeExam) {
      return steps.find((s) => s.stepNumber === activeExam.stepNumber) || null;
    }
    const nextToPass = steps.find(
      (s) => s.unlocked && !s.passed && s.questionCount > 0 && s.stepNumber <= 24,
    );
    if (nextToPass) return nextToPass;
    const nextOpenAny = steps.find((s) => s.unlocked && !s.passed && s.questionCount > 0);
    if (nextOpenAny) return nextOpenAny;
    return steps.find((s) => s.unlocked && s.questionCount > 0) || steps[0] || null;
  }, [activeExam, steps]);

  const weeklySummary = useMemo(() => {
    const now = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const recent = attempts.filter((a) => {
      const ts = new Date(a.submittedAt).getTime();
      return Number.isFinite(ts) && now - ts <= sevenDaysMs;
    });
    const avgScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / attempts.length)
        : 0;
    const weeklyCount = recent.length;
    const ringPct = Math.min(100, Math.round((weeklyCount / WEEKLY_TARGET_ATTEMPTS) * 100));
    return { weeklyCount, avgScore, ringPct };
  }, [attempts]);

  const filteredSteps = useMemo(() => {
    const q = stepSearch.trim().toLowerCase();
    return steps.filter((step) => {
      const isCrucial = step.stepNumber >= 25 && step.stepNumber <= 34;
      if (stepFilter === 'open' && (!step.unlocked || step.passed)) return false;
      if (stepFilter === 'crucial' && !isCrucial) return false;
      if (stepFilter === 'passed' && !step.passed) return false;
      if (stepFilter === 'locked' && step.unlocked) return false;
      if (q) {
        const hay = `step ${step.stepNumber} ${step.title} ${step.subtitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [steps, stepFilter, stepSearch]);

  const attemptOrdinalById = useMemo(() => {
    const map: Record<string, number> = {};
    const countsByStep: Record<number, number> = {};
    for (let i = attempts.length - 1; i >= 0; i -= 1) {
      const a = attempts[i];
      countsByStep[a.stepNumber] = (countsByStep[a.stepNumber] || 0) + 1;
      map[a.id] = countsByStep[a.stepNumber];
    }
    return map;
  }, [attempts]);

  const unlockedStepSet = useMemo(
    () => new Set(steps.filter((s) => s.unlocked && s.questionCount > 0).map((s) => s.stepNumber)),
    [steps],
  );

  const overallCompletionPct =
    steps.length > 0 ? Math.min(100, Math.round((passedStepsCount / steps.length) * 100)) : 0;

  const greetingName = isHost ? 'Anggi Sensei' : user.fullName;
  const streakDays = gamification ? gamification.currentStreakDays : 0;
  const hostInExamCount = useMemo(
    () => (hostOverview?.students || []).filter((s) => s.status === 'IN_EXAM').length,
    [hostOverview?.students],
  );
  const unreadNotifCount = isHost
    ? hostInExamCount + Math.min(3, (hostOverview?.activityLog || []).length)
    : (activeExam ? 1 : 0) + (openReadyCount > 0 ? 1 : 0);

  // Weekly progress ring geometry (SVG r=18, C=113.1)
  const ringCircumference = 2 * Math.PI * 18;
  const ringOffset = ringCircumference * (1 - weeklySummary.ringPct / 100);

  if (isHost && hostPreviewStep !== null) {
    return (
      <AdminStepPreview
        steps={hostOverview?.steps || steps}
        questions={hostOverview?.questions || []}
        initialStepNumber={hostPreviewStep}
        onChangeStep={(next) => setHostPreviewStep(next)}
        onEditQuestion={() => {
          setHostPreviewStep(null);
          onOpenHostStudio?.('questions');
        }}
        onClose={() => setHostPreviewStep(null)}
      />
    );
  }

  return (
    <div className="bento-shell flex flex-col pb-24 md:pb-10">
      {/* Global Header: Role-Based (`host` vs `member`) */}
      <header className="sticky top-0 z-30 bento-header">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-3">
          {/* Left: Avatar + Role-Based Greeting + Subtitle */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('profil');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              title="Lihat / Ubah Profil"
              className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-[#6366F1]"
            >
              <MemberAvatarCircle
                avatarUrl={liveAvatarUrl}
                fullName={isHost ? 'Anggi Sensei' : user.fullName}
                sizeClass="w-11 h-11"
                textClass="text-xs"
                online={true}
              />
            </button>
            <div className="min-w-0 leading-tight space-y-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white truncate">
                  Halo, {greetingName}!
                </h1>
                {isHost && (
                  <span className="px-2 py-0.5 rounded-full bg-[#1E2238] dark:bg-[#6366F1] text-white text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                    Host
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs font-medium text-[#64748B] dark:text-zinc-400 truncate font-jp">
                Selamat Belajar, アンギ先生
              </p>
            </div>
          </div>

          {/* Right: Notification Bell + Theme Switch + Logout */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setActiveTab('notifikasi');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              aria-label="Notifikasi"
              className={`relative w-10 h-10 rounded-full border flex items-center justify-center transition-colors ${
                activeTab === 'notifikasi'
                  ? 'bg-[#1E2238] dark:bg-[#6366F1] border-transparent text-white'
                  : 'bg-white dark:bg-[#1A1F2E] border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 hover:bg-[#EEF0F4] dark:hover:bg-white/10'
              }`}
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF4F38]" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              title={isDark ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
              className="w-10 h-10 sm:w-auto sm:px-3 rounded-full bg-white dark:bg-[#1A1F2E] hover:bg-[#EEF0F4] dark:hover:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-amber-300 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#64748B]" />}
              <span className="hidden md:inline text-[#1E2238] dark:text-zinc-200">
                {isDark ? 'Terang' : 'Gelap'}
              </span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              aria-label="Keluar"
              className="w-10 h-10 sm:w-auto sm:px-3.5 rounded-full bg-white dark:bg-[#1A1F2E] hover:bg-[#EEF0F4] dark:hover:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-semibold text-[#1E2238] dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <LogOut className="w-4 h-4 text-[#64748B] dark:text-zinc-400" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6 animate-fade-up">
        {/* Desktop 4-Tab Navigation Strip */}
        <nav
          aria-label="Menu navigasi utama"
          className="hidden md:flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/10 shadow-2xs"
        >
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'beranda', label: 'Beranda', icon: Home },
                { id: 'progres', label: 'Progres', icon: BarChart3 },
                { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
                { id: 'profil', label: 'Profil', icon: User },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    if (t.id === 'beranda') setHomeSubView('root');
                  }}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#1E2238] dark:bg-[#6366F1] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white hover:bg-[#F6F7F9] dark:hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="px-3 text-xs font-mono-tabular text-[#64748B] dark:text-zinc-400 whitespace-nowrap">
            {isHost ? (
              <>
                Host · <span className="font-bold text-[#1E2238] dark:text-white">{hostOverview?.students?.length ?? 0}</span> Peserta ·{' '}
                <span className="font-bold text-[#1E2238] dark:text-white">{hostOverview?.questions?.length ?? 0}</span> Soal
              </>
            ) : (
              <>
                Step {user.unlockedStep} · <span className="font-bold text-[#1E2238] dark:text-white">{passedStepsCount}</span>/{steps.length || 34} Lulus
              </>
            )}
          </div>
        </nav>

        {error && (
          <div className="p-4 rounded-2xl bg-[#FEF2F2] dark:bg-red-950/60 border border-[#FECACA] dark:border-red-500/40 text-sm text-[#991B1B] dark:text-red-200 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[#FF4F38] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* TAB 1: BERANDA (2-Grid Bento Home + Submenu いろどり & TO 準備) */}
        {activeTab === 'beranda' && (
          <>
            {homeSubView === 'root' && (
              <section
                aria-label="Menu Utama Beranda"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 pt-1"
              >
                {/* Kontainer 1: いろどり (Locked by default unless approved by Admin) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!isIrodoriApproved) {
                      setShowIrodoriLockedModal(true);
                      return;
                    }
                    setIrodoriInitialLevel(null);
                    setHomeSubView('irodori');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isIrodoriApproved) {
                        setShowIrodoriLockedModal(true);
                        return;
                      }
                      setIrodoriInitialLevel(null);
                      setHomeSubView('irodori');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`group cursor-pointer bento-card-interactive rounded-3xl p-6 sm:p-7 text-left flex flex-col justify-between gap-6 min-h-[210px] ${
                    !isIrodoriApproved ? 'opacity-90' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isIrodoriApproved
                          ? 'bg-[#FFF1F5] dark:bg-pink-500/20 border-[#FBCFE8] dark:border-pink-400/30 text-[#DB2777] dark:text-pink-300'
                          : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/15 text-[#64748B] dark:text-zinc-400'
                      }`}
                    >
                      {isIrodoriApproved ? (
                        <GraduationCap className="w-6 h-6" />
                      ) : (
                        <Lock className="w-5 h-5" />
                      )}
                    </div>
                    {isHost ? (
                      <div className="flex items-center gap-1.5">
                        <MenuLockButton
                          isHost={isHost}
                          locked={menuLocks['root:irodori'] ?? true}
                          busy={lockBusyKey === 'root:irodori'}
                          onToggle={() => void handleToggleRootMenuLock('irodori')}
                          lockedLabel="Terkunci"
                          unlockedLabel="Terbuka"
                        />
                        <span className="px-2.5 py-1 rounded-full bg-[#FFF1F5] dark:bg-pink-500/15 border border-[#FBCFE8] dark:border-pink-400/25 text-[#BE185D] dark:text-pink-200 text-xs font-extrabold font-mono-tabular">
                          A1 • A2
                        </span>
                      </div>
                    ) : isIrodoriApproved ? (
                      <span className="px-3 py-1 rounded-full bg-[#FFF1F5] dark:bg-pink-500/15 border border-[#FBCFE8] dark:border-pink-400/25 text-[#BE185D] dark:text-pink-200 text-xs font-extrabold font-mono-tabular">
                        A1 • A2
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/15 border border-[#FDE68A] dark:border-amber-400/30 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                        <Lock className="w-3 h-3" />
                        <span>Terkunci</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="font-jp text-2xl sm:text-3xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                      いろどり
                    </h2>
                    <p className="text-sm font-medium text-[#64748B] dark:text-zinc-400">
                      Japanese for Life in Japan
                    </p>
                  </div>

                  <div
                    className={`flex items-center justify-between pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10 text-xs font-bold ${
                      isIrodoriApproved
                        ? 'text-[#DB2777] dark:text-pink-300'
                        : 'text-[#64748B] dark:text-zinc-400'
                    }`}
                  >
                    <span>
                      {isIrodoriApproved
                        ? '3 Level · 第1課〜第18課'
                        : 'Perlu Persetujuan Admin'}
                    </span>
                    {isIrodoriApproved ? (
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                </div>

                {/* Kontainer 2: TO 準備 */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!isToJunbiApproved) {
                      setShowToJunbiLockedModal(true);
                      return;
                    }
                    setHomeSubView('to-junbi');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isToJunbiApproved) {
                        setShowToJunbiLockedModal(true);
                        return;
                      }
                      setHomeSubView('to-junbi');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`group cursor-pointer bento-card-interactive rounded-3xl p-6 sm:p-7 text-left flex flex-col justify-between gap-6 min-h-[210px] ${
                    !isToJunbiApproved ? 'opacity-90' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isToJunbiApproved
                          ? 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 border-[#C7D2FE] dark:border-[#6366F1]/35 text-[#4F46E5] dark:text-indigo-300'
                          : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/15 text-[#64748B] dark:text-zinc-400'
                      }`}
                    >
                      {isToJunbiApproved ? (
                        <Target className="w-6 h-6" />
                      ) : (
                        <Lock className="w-5 h-5" />
                      )}
                    </div>
                    {isHost ? (
                      <div className="flex items-center gap-1.5">
                        <MenuLockButton
                          isHost={isHost}
                          locked={menuLocks['root:to-junbi'] ?? false}
                          busy={lockBusyKey === 'root:to-junbi'}
                          onToggle={() => void handleToggleRootMenuLock('to-junbi')}
                          lockedLabel="Terkunci"
                          unlockedLabel="Terbuka"
                        />
                        <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-xs font-bold font-mono-tabular">
                          {steps.length || 34} Step
                        </span>
                      </div>
                    ) : isToJunbiApproved ? (
                      <span className="px-3 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[#1E2238] dark:text-zinc-200 text-xs font-bold font-mono-tabular">
                        {steps.length || 34} Step
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/15 border border-[#FDE68A] dark:border-amber-400/30 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                        <Lock className="w-3 h-3" />
                        <span>Terkunci</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="font-jp text-2xl sm:text-3xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                      TO 準備
                    </h2>
                    <p className="text-sm font-medium text-[#64748B] dark:text-zinc-400">
                      Persiapan TO &amp; Ujian
                    </p>
                  </div>

                  <div
                    className={`flex items-center justify-between pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10 text-xs font-bold ${
                      isToJunbiApproved
                        ? 'text-[#4F46E5] dark:text-indigo-300'
                        : 'text-[#64748B] dark:text-zinc-400'
                    }`}
                  >
                    <span>
                      {isToJunbiApproved
                        ? activeExam
                          ? `Lanjutkan Step ${activeExam.stepNumber}`
                          : 'Simulasi CBT & Bunpou'
                        : 'Perlu Persetujuan Admin'}
                    </span>
                    {isToJunbiApproved ? (
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                </div>

                {/* Kontainer 3: Manufacture (SSW Manufaktur — Locked unless approved by Admin) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (!isManufactureApproved) {
                      setShowManufactureLockedModal(true);
                      return;
                    }
                    setHomeSubView('manufacture');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isManufactureApproved) {
                        setShowManufactureLockedModal(true);
                        return;
                      }
                      setHomeSubView('manufacture');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className={`sm:col-span-2 lg:col-span-1 group cursor-pointer bento-card-interactive rounded-3xl p-6 sm:p-7 text-left flex flex-col justify-between gap-6 min-h-[210px] ${
                    !isManufactureApproved ? 'opacity-90' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                        isManufactureApproved
                          ? 'bg-[#FFF7ED] dark:bg-orange-500/20 border-[#FED7AA] dark:border-orange-400/35 text-[#EA580C] dark:text-orange-300'
                          : 'bg-[#F6F7F9] dark:bg-white/10 border-[#E5E7EB] dark:border-white/15 text-[#64748B] dark:text-zinc-400'
                      }`}
                    >
                      {isManufactureApproved ? (
                        <Factory className="w-6 h-6" />
                      ) : (
                        <Lock className="w-5 h-5" />
                      )}
                    </div>
                    {isHost ? (
                      <div className="flex items-center gap-1.5">
                        <MenuLockButton
                          isHost={isHost}
                          locked={menuLocks['root:manufacture'] ?? true}
                          busy={lockBusyKey === 'root:manufacture'}
                          onToggle={() => void handleToggleRootMenuLock('manufacture')}
                          lockedLabel="Terkunci"
                          unlockedLabel="Terbuka"
                        />
                        <span className="px-2.5 py-1 rounded-full bg-[#FFF7ED] dark:bg-orange-500/15 border border-[#FED7AA] dark:border-orange-400/25 text-[#C2410C] dark:text-orange-200 text-xs font-extrabold font-mono-tabular">
                          4 Menu
                        </span>
                      </div>
                    ) : isManufactureApproved ? (
                      <span className="px-3 py-1 rounded-full bg-[#FFF7ED] dark:bg-orange-500/15 border border-[#FED7AA] dark:border-orange-400/25 text-[#C2410C] dark:text-orange-200 text-xs font-extrabold font-mono-tabular">
                        4 Menu
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/15 border border-[#FDE68A] dark:border-amber-400/30 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                        <Lock className="w-3 h-3" />
                        <span>Terkunci</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1E2238] dark:text-white tracking-tight">
                      Manufacture
                    </h2>
                    <p className="text-sm font-medium text-[#64748B] dark:text-zinc-400">
                      SSW Manufaktur · 工業製品製造業
                    </p>
                  </div>

                  <div
                    className={`flex items-center justify-between pt-2 border-t border-[#E5E7EB]/80 dark:border-white/10 text-xs font-bold ${
                      isManufactureApproved
                        ? 'text-[#EA580C] dark:text-orange-300'
                        : 'text-[#64748B] dark:text-zinc-400'
                    }`}
                  >
                    <span>
                      {isManufactureApproved
                        ? 'Teori, Praktik & Bergambar'
                        : 'Perlu Persetujuan Admin'}
                    </span>
                    {isManufactureApproved ? (
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Submenu Manufacture: 4 Menu Grid + Kuis + Flashcard */}
            {homeSubView === 'manufacture' && isManufactureApproved && (
              <ManufactureHubView
                onBack={() => setHomeSubView('root')}
                studentName={user.fullName}
                studentUsername={user.username}
                isHost={isHost}
                menuLocks={menuLocks}
                lockBusyKey={lockBusyKey}
                onToggleMenuLock={handleToggleMenuLock}
              />
            )}

            {/* Submenu いろどり: 3 Level Pastel + Cover Masing-masing */}
            {homeSubView === 'irodori' && isIrodoriApproved && (
              <IrodoriHubMenu
                role={appRole}
                initialLevel={irodoriInitialLevel}
                menuLocks={menuLocks}
                lockBusyKey={lockBusyKey}
                onToggleMenuLock={handleToggleMenuLock}
                onBack={() => {
                  setIrodoriInitialLevel(null);
                  setHomeSubView('root');
                }}
              />
            )}

            {/* Submenu TO 準備: Grid 2x2 dalam satu kontainer */}
            {homeSubView === 'to-junbi' && isToJunbiApproved && (
              <section aria-label="Submenu TO 準備" className="space-y-4 animate-fade-up">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setHomeSubView('root')}
                    className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Beranda</span>
                  </button>

                  <div className="text-right">
                    <h2 className="font-jp text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                      TO 準備 · Persiapan TO &amp; Ujian
                    </h2>
                    <p className="text-[11px] text-[#64748B] dark:text-zinc-400">
                      Pilih modul persiapan ujian JFT-Basic A2
                    </p>
                  </div>
                </div>

                {/* Satu kontainer putih dengan Grid 2x2 */}
                <div className="bento-card rounded-3xl p-4 sm:p-6">
                  <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
                    {/* 1. Materi & Soal — Latihan & Kuis */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!isHost && menuLocks['to-junbi:materi']) {
                          setLockedNoticeMessage('Menu Materi & Soal (CBT) saat ini dikunci oleh Admin.');
                          return;
                        }
                        setToMateriTab('cbt');
                        setHomeSubView('to-materi');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (!isHost && menuLocks['to-junbi:materi']) {
                            setLockedNoticeMessage('Menu Materi & Soal (CBT) saat ini dikunci oleh Admin.');
                            return;
                          }
                          setToMateriTab('cbt');
                          setHomeSubView('to-materi');
                        }
                      }}
                      className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[152px] ${
                        !isHost && menuLocks['to-junbi:materi'] ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] dark:bg-[#6366F1]/20 border border-[#C7D2FE] dark:border-[#6366F1]/35 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center">
                          <MonitorCheck className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MenuLockButton
                            isHost={isHost}
                            locked={Boolean(menuLocks['to-junbi:materi'])}
                            busy={lockBusyKey === 'to-junbi:materi'}
                            onToggle={() => void handleToggleMenuLock('to-junbi:materi')}
                          />
                          {!isHost && menuLocks['to-junbi:materi'] ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-[10px] font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Terkunci</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold font-mono-tabular text-[#FF4F38]">
                              {activeExam ? `Step ${activeExam.stepNumber} Aktif` : 'CBT 60m'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                          Materi &amp; Soal
                        </div>
                        <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400">
                          Latihan &amp; Kuis (CBT TO UCHIHA)
                        </p>
                      </div>
                    </div>

                    {/* 2. Impor JSON / CSV — Unggah data */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!isHost && menuLocks['to-junbi:import']) {
                          setLockedNoticeMessage('Menu Impor JSON / CSV saat ini dikunci oleh Admin.');
                          return;
                        }
                        setHomeSubView('to-import');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (!isHost && menuLocks['to-junbi:import']) {
                            setLockedNoticeMessage('Menu Impor JSON / CSV saat ini dikunci oleh Admin.');
                            return;
                          }
                          setHomeSubView('to-import');
                        }
                      }}
                      className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[152px] ${
                        !isHost && menuLocks['to-junbi:import'] ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] dark:bg-amber-500/20 border border-[#FED7AA] dark:border-amber-400/30 text-[#D97706] dark:text-amber-300 flex items-center justify-center">
                          <FileUp className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MenuLockButton
                            isHost={isHost}
                            locked={Boolean(menuLocks['to-junbi:import'])}
                            busy={lockBusyKey === 'to-junbi:import'}
                            onToggle={() => void handleToggleMenuLock('to-junbi:import')}
                          />
                          {!isHost && (
                            <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold text-[#64748B] dark:text-zinc-400 inline-flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>{menuLocks['to-junbi:import'] ? 'Terkunci' : 'Baca Saja'}</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                          Impor JSON / CSV
                        </div>
                        <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400">
                          {isHost ? 'Unggah data' : 'Unggah data (Khusus Host)'}
                        </p>
                      </div>
                    </div>

                    {/* 3. Paket Step — Langkah belajar */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!isHost && menuLocks['to-junbi:steps']) {
                          setLockedNoticeMessage('Menu Paket Step saat ini dikunci oleh Admin.');
                          return;
                        }
                        setHomeSubView('to-steps');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (!isHost && menuLocks['to-junbi:steps']) {
                            setLockedNoticeMessage('Menu Paket Step saat ini dikunci oleh Admin.');
                            return;
                          }
                          setHomeSubView('to-steps');
                        }
                      }}
                      className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[152px] ${
                        !isHost && menuLocks['to-junbi:steps'] ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="w-10 h-10 rounded-xl bg-[#FFF1F2] dark:bg-red-500/20 border border-[#FECDD3] dark:border-red-400/30 text-[#FF4F38] dark:text-red-300 flex items-center justify-center">
                          <Layers className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MenuLockButton
                            isHost={isHost}
                            locked={Boolean(menuLocks['to-junbi:steps'])}
                            busy={lockBusyKey === 'to-junbi:steps'}
                            onToggle={() => void handleToggleMenuLock('to-junbi:steps')}
                          />
                          {!isHost && menuLocks['to-junbi:steps'] ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-[10px] font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Terkunci</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                              {steps.length || 34} Step
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                          Paket Step
                        </div>
                        <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400">
                          Langkah belajar
                        </p>
                      </div>
                    </div>

                    {/* 4. Rangkuman Bunpou — Tata bahasa */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        if (!isHost && menuLocks['to-junbi:bunpou']) {
                          setLockedNoticeMessage('Menu Rangkuman Bunpou saat ini dikunci oleh Admin.');
                          return;
                        }
                        setHomeSubView('to-bunpou');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (!isHost && menuLocks['to-junbi:bunpou']) {
                            setLockedNoticeMessage('Menu Rangkuman Bunpou saat ini dikunci oleh Admin.');
                            return;
                          }
                          setHomeSubView('to-bunpou');
                        }
                      }}
                      className={`group cursor-pointer rounded-2xl p-4 sm:p-5 text-left bg-[#F6F7F9] dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-[#E5E7EB] dark:border-white/10 hover:border-[#CBD5E1] transition-all flex flex-col justify-between gap-4 min-h-[152px] ${
                        !isHost && menuLocks['to-junbi:bunpou'] ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="w-10 h-10 rounded-xl bg-[#EEF2FF] dark:bg-[#6366F1]/20 border border-[#C7D2FE] dark:border-[#6366F1]/30 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center">
                          <BookMarked className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <MenuLockButton
                            isHost={isHost}
                            locked={Boolean(menuLocks['to-junbi:bunpou'])}
                            busy={lockBusyKey === 'to-junbi:bunpou'}
                            onToggle={() => void handleToggleMenuLock('to-junbi:bunpou')}
                          />
                          {!isHost && menuLocks['to-junbi:bunpou'] ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 text-[10px] font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                              <Lock className="w-2.5 h-2.5" />
                              <span>Terkunci</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[10px] font-bold font-mono-tabular text-[#4F46E5] dark:text-indigo-300">
                              {bunpouStats.mastered}/{BUNPOU_TOTAL_PATTERNS}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                          Rangkuman Bunpou
                        </div>
                        <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-zinc-400">
                          Tata bahasa
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Submenu TO 準備 -> Materi & Soal (Connected to CBT TO UCHIHA 60m, KKM 220/250, Media & Error Review) */}
            {homeSubView === 'to-materi' && (
              <div className="space-y-4 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setHomeSubView('to-junbi')}
                    className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke TO 準備</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12">
                    {(
                      [
                        { id: 'cbt', label: 'Mode CBT (60m)' },
                        { id: 'error-review', label: 'Pembahasan Error' },
                        { id: 'flashcards', label: 'Materi Kilat' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setToMateriTab(m.id);
                          if (m.id === 'error-review') setPracticeInitMode('wrong');
                          if (m.id === 'flashcards') setPracticeInitMode('flashcards');
                        }}
                        className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold transition-colors ${
                          toMateriTab === m.id
                            ? 'bg-[#1E2238] dark:bg-[#6366F1] text-white'
                            : 'text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {toMateriTab === 'cbt' && (
                  <div className="space-y-4">
                    {/* Hero CBT TO UCHIHA Card */}
                    <div className="bento-card-navy rounded-3xl p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-extrabold font-mono-tabular text-white">
                          <MonitorCheck className="w-3.5 h-3.5 text-[#FF4F38]" />
                          TO UCHIHA · MODE CBT RESMI
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-bold text-emerald-200">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Kontrol Admin &amp; Autosave Aktif
                        </span>
                      </div>

                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                        <div className="space-y-2 flex-1">
                          <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                            {activeExam
                              ? `Ujian Aktif: Step ${activeExam.stepNumber} (${activeExam.answeredCount}/${activeExam.totalQuestions} Soal)`
                              : heroTargetStep
                                ? `Siap Mulai: Step ${heroTargetStep.stepNumber} — ${heroTargetStep.title}`
                                : 'Simulasi CBT JFT-Basic A2'}
                          </h3>
                          <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                            {activeExam
                              ? `Sisa waktu ${formatMmSs(activeExam.remainingSeconds)} · Draft jawaban & jumlah putar audio Chōkai tersimpan otomatis di perangkat dan server.`
                              : 'Ujian penuh 60 menit dengan ambang lulus KKM 220/250, mencakup soal gambar HD, audio Chōkai, serta evaluasi pembahasan error per opsi.'}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono-tabular text-white/85">
                            <span className="px-2.5 py-1 rounded-lg bg-white/10">⏱ 60 Menit</span>
                            <span className="px-2.5 py-1 rounded-lg bg-white/10">🎯 KKM 220 / 250</span>
                            <span className="px-2.5 py-1 rounded-lg bg-white/10">🎧 Audio &amp; Gambar</span>
                            <span className="px-2.5 py-1 rounded-lg bg-white/10">📊 Pembahasan Error</span>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={startingStep !== null || (!activeExam && !heroTargetStep)}
                            onClick={() => {
                              if (isHost) {
                                setHostPreviewStep(heroTargetStep?.stepNumber || 1);
                                return;
                              }
                              if (activeExam) {
                                onStartStep(activeExam.stepNumber);
                              } else if (heroTargetStep) {
                                onStartStep(heroTargetStep.stepNumber);
                              }
                            }}
                            className="bento-cta min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                          >
                            {isHost ? (
                              <>
                                <Eye className="w-4 h-4" />
                                <span>
                                  Pratinjau CBT Step {heroTargetStep?.stepNumber || 1}
                                </span>
                              </>
                            ) : (
                              <>
                                <Play className="w-4 h-4 fill-current" />
                                <span>
                                  {startingStep !== null
                                    ? 'Memuat CBT...'
                                    : activeExam
                                      ? `Lanjutkan Step ${activeExam.stepNumber}`
                                      : heroTargetStep
                                        ? `Mulai CBT Step ${heroTargetStep.stepNumber}`
                                        : 'Pilih Paket Step'}
                                </span>
                              </>
                            )}
                          </button>

                          {isHost && onOpenHostStudio ? (
                            <button
                              type="button"
                              onClick={() => onOpenHostStudio('questions')}
                              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Tambah / Edit Bank Soal</span>
                            </button>
                          ) : activeExam ? (
                            <button
                              type="button"
                              onClick={() => setConfirmRestartStep(activeExam.stepNumber)}
                              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white"
                            >
                              Ulangi dari Soal #1
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setHomeSubView('to-steps')}
                              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white"
                            >
                              Lihat Semua {steps.length || 34} Step →
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Daftar Cepat Step CBT Terbuka & Krusial */}
                    <div className="bento-card rounded-3xl p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
                            Pilih Soal Simulasi CBT (Terbuka &amp; Krusial)
                          </h4>
                          <p className="text-xs text-[#64748B] dark:text-zinc-400">
                            Akses diatur oleh sistem KKM ≥ 220 &amp; kontrol Anggi Sensei (Step Terbuka: 1–{user.unlockedStep} + Krusial 25–34).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setHomeSubView('to-steps')}
                          className="text-xs font-bold text-[#4F46E5] dark:text-indigo-300"
                        >
                          Semua Step ({steps.length}) →
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {steps
                          .filter((s) => s.unlocked && s.questionCount > 0)
                          .slice(0, 8)
                          .map((st) => {
                            const isCrucial = st.stepNumber >= 25 && st.stepNumber <= 34;
                            const lastAttemptForStep = attempts.find(
                              (a) => a.stepNumber === st.stepNumber,
                            );
                            return (
                              <div
                                key={st.stepNumber}
                                className="rounded-2xl p-4 bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 flex flex-col justify-between gap-3"
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                                      Step {st.stepNumber} {isCrucial ? '· KRUSIAL' : ''}
                                    </span>
                                    <span className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                                      {st.durationMinutes}m · KKM {st.passingScore}/{st.maxScore}
                                    </span>
                                  </div>
                                  <div className="text-xs font-bold text-[#1E2238] dark:text-zinc-200 line-clamp-1">
                                    {st.title}
                                  </div>
                                  {st.bestScore !== null && (
                                    <div className="text-[11px] font-mono-tabular text-[#059669] dark:text-emerald-300">
                                      Skor Terbaik: {st.bestScore}/{st.maxScore}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={startingStep !== null}
                                    onClick={() => {
                                      if (isHost) {
                                        setHostPreviewStep(st.stepNumber);
                                        return;
                                      }
                                      if (st.inProgress) {
                                        onStartStep(st.stepNumber);
                                      } else if (st.attemptCount > 0) {
                                        onRestartStep(st.stepNumber);
                                      } else {
                                        onStartStep(st.stepNumber);
                                      }
                                    }}
                                    className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1E2238] dark:bg-[#FF4F38] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                                  >
                                    {isHost ? (
                                      <>
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>Pratinjau &amp; Kunci</span>
                                      </>
                                    ) : (
                                      <>
                                        <Play className="w-3.5 h-3.5" />
                                        <span>
                                          {startingStep === st.stepNumber
                                            ? 'Memuat...'
                                            : st.inProgress
                                              ? 'Lanjutkan CBT'
                                              : st.attemptCount > 0
                                                ? 'Ulangi CBT'
                                                : 'Mulai CBT'}
                                        </span>
                                      </>
                                    )}
                                  </button>

                                  {lastAttemptForStep && (
                                    <button
                                      type="button"
                                      onClick={() => onViewAttempt(lastAttemptForStep)}
                                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-zinc-200"
                                    >
                                      Pembahasan
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                )}

                {toMateriTab === 'error-review' && (
                  <div className="space-y-4">
                    {attempts.length > 0 && (
                      <div className="bento-card rounded-3xl p-5 space-y-3">
                        <div>
                          <h4 className="text-sm font-extrabold text-[#1E2238] dark:text-white">
                            Evaluasi &amp; Pembahasan Error Hasil CBT
                          </h4>
                          <p className="text-xs text-[#64748B] dark:text-zinc-400">
                            Buka pembahasan lengkap alasan jawaban salah per opsi beserta skrip audio Chōkai.
                          </p>
                        </div>
                        <div className="divide-y divide-[#E5E7EB] dark:divide-white/10">
                          {attempts.slice(0, 5).map((att) => (
                            <div
                              key={`err-rev-${att.id}`}
                              className="py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-[#1E2238] dark:text-white truncate">
                                  {att.stepTitle} · Skor {att.score}/{att.maxScore}
                                </div>
                                <div className="text-[11px] text-[#64748B] dark:text-zinc-400">
                                  Benar {att.correctCount}/{att.totalQuestions} soal ·{' '}
                                  {att.totalQuestions - att.correctCount} error dibahas
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onViewAttempt(att)}
                                className="min-h-[34px] px-3 py-1 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] text-white font-bold shrink-0"
                              >
                                Buka Pembahasan
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <PracticeHubView
                      maxUnlockedStep={user.unlockedStep}
                      initialMode="wrong"
                      initialStepFilter={practiceInitStep}
                    />
                  </div>
                )}

                {toMateriTab === 'flashcards' && (
                  <PracticeHubView
                    maxUnlockedStep={user.unlockedStep}
                    initialMode="flashcards"
                    initialStepFilter={practiceInitStep}
                  />
                )}
              </div>
            )}

            {/* Submenu TO 準備 -> Impor JSON / CSV (RBAC: Host Full Access vs Member Read-Only) */}
            {homeSubView === 'to-import' && (
              <CurriculumImportPanel
                role={appRole}
                onBack={() => setHomeSubView('to-junbi')}
                onSyncedCloud={onRefreshHostOverview}
                onOpenManageSteps={
                  isHost && onOpenHostStudio ? () => onOpenHostStudio('steps') : undefined
                }
              />
            )}

            {/* Submenu TO 準備 -> Rangkuman Bunpou */}
            {homeSubView === 'to-bunpou' && (
              <RangkumanBunpou onBack={() => setHomeSubView('to-junbi')} />
            )}

            {/* Submenu TO 準備 -> Paket Step (Simulasi CBT) */}
            {homeSubView === 'to-steps' && (
              <div className="space-y-5 animate-fade-up">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setHomeSubView('to-junbi')}
                    className="min-h-[40px] px-3.5 py-2 rounded-2xl bg-white dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5 hover:bg-[#EEF0F4] dark:hover:bg-white/10 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali ke TO 準備</span>
                  </button>
                  <div className="flex items-center gap-2">
                    {isHost && onOpenHostStudio && (
                      <button
                        type="button"
                        onClick={() => onOpenHostStudio('steps')}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Kelola Paket Step</span>
                      </button>
                    )}
                    <span className="text-xs font-mono-tabular text-[#64748B] dark:text-zinc-400">
                      {isHost ? `${steps.length} Paket Step` : `${passedStepsCount}/${steps.length || 34} Step Lulus`}
                    </span>
                  </div>
                </div>

            {/* Active Exam Resume Notice with Saved Progress */}
            {activeExam && (
              <section className="bento-card border-[#FDBA74] dark:border-amber-500/40 bg-[#FFFBEB] dark:bg-[#1E1B16] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2.5 flex-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FCD34D] dark:border-amber-400/35 text-[#B45309] dark:text-amber-300 text-xs font-bold">
                    <span className="w-2 h-2 rounded-full bg-[#FF4F38] animate-pulse" />
                    <span>Ujian Sedang Berjalan · Tersimpan Otomatis</span>
                  </div>
                  <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                    Step {activeExam.stepNumber} — Terjawab{' '}
                    <span className="font-mono-tabular text-[#10B981]">
                      {activeExam.answeredCount}/{activeExam.totalQuestions}
                    </span>{' '}
                    soal · Sisa waktu{' '}
                    <span className="font-mono-tabular text-[#FF4F38]">
                      {formatMmSs(activeExam.remainingSeconds)}
                    </span>
                  </h2>
                  <div className="w-full max-w-md h-2 rounded-full bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#10B981] transition-all"
                      style={{
                        width: `${
                          activeExam.totalQuestions > 0
                            ? Math.min(
                                100,
                                Math.round((activeExam.answeredCount / activeExam.totalQuestions) * 100),
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-zinc-300">
                    Terakhir di Soal #{activeExam.currentIndex + 1} · Disimpan{' '}
                    {new Date(activeExam.updatedAt).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    . Lanjutkan dari soal terakhir atau mulai ulang dari awal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartStep(activeExam.stepNumber)}
                    disabled={startingStep !== null}
                    className="bento-cta min-h-[44px] px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <Play className="w-4 h-4" />
                    <span>Lanjutkan Ujian</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRestartStep(activeExam.stepNumber)}
                    disabled={startingStep !== null}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-white font-semibold text-sm flex items-center justify-center gap-2"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Ulangi dari Awal</span>
                  </button>
                </div>
              </section>
            )}

            {/* Steps / Packages Grid with Filter & Search */}
            <section id="steps-section" className="space-y-4 scroll-mt-20">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">Daftar Step Simulasi JFT-Basic</h2>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                    Step 1–24 berjenjang (≥ 220) ·{' '}
                    <strong className="text-[#B45309] dark:text-amber-300">Step 25–34 Krusial terbuka untuk semua siswa</strong>
                  </p>
                </div>

                {/* Search Input */}
                <div className="relative w-full md:w-64">
                  <Search className="w-4 h-4 text-[#64748B] dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={stepSearch}
                    onChange={(e) => setStepSearch(e.target.value)}
                    placeholder="Cari nomor atau judul Step..."
                    aria-label="Cari nomor atau judul Step"
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-white dark:bg-[#131722] border border-[#E5E5E2] dark:border-white/12 text-xs text-[#1E2238] dark:text-white placeholder:text-[#94A3B8] dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/15"
                  />
                </div>
              </div>

              {/* Filter Chips */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {(
                  [
                    { id: 'all', label: `Semua (${steps.length})` },
                    { id: 'open', label: `Siap Dikerjakan (${openReadyCount})` },
                    { id: 'crucial', label: `Step Krusial 25–34 (${crucialStepsCount})` },
                    { id: 'passed', label: `Sudah Lulus (${passedStepsCount})` },
                    { id: 'locked', label: 'Terkunci' },
                  ] as const
                ).map((chip) => {
                  const active = stepFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setStepFilter(chip.id)}
                      className={`min-h-[34px] px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#1E2238] dark:bg-[#6366F1] border-[#1E2238] dark:border-[#6366F1] text-white'
                          : 'bg-white dark:bg-[#131722] border-[#E5E5E2] dark:border-white/12 text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white hover:border-[#D4D4CE]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {filteredSteps.length === 0 ? (
                <div className="bento-card p-8 text-center text-sm text-[#64748B] dark:text-zinc-400">
                  Tidak ada Step yang cocok dengan filter atau kata kunci Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredSteps.map((step) => {
                    const isCrucialOpen = step.stepNumber >= 25 && step.stepNumber <= 34;
                    const isLocked = !step.unlocked;
                    const draft = step.inProgress;
                    const hasDraft = Boolean(draft);
                    const needRetake = !isLocked && step.bestScore !== null && !step.passed;
                    const draftPct =
                      draft && draft.totalQuestions > 0
                        ? Math.min(100, Math.round((draft.answeredCount / draft.totalQuestions) * 100))
                        : 0;
                    const bestPct =
                      step.bestScore !== null && step.maxScore > 0
                        ? Math.min(100, Math.round((step.bestScore / step.maxScore) * 100))
                        : 0;

                    return (
                      <div
                        key={step.stepNumber}
                        className={`rounded-[20px] border p-5 flex flex-col justify-between gap-4 transition-all ${
                          isLocked
                            ? 'border-[#E5E5E2] dark:border-white/[0.07] opacity-70 bg-[#F8F8F6] dark:bg-[#10131C]'
                            : hasDraft
                              ? 'bg-white dark:bg-[#1A151B] border-[#FF4F38]/60 shadow-[0_6px_20px_-10px_rgba(255,79,56,0.28)]'
                              : isCrucialOpen
                                ? 'bg-white dark:bg-[#181612] border-[#F59E0B]/55 hover:border-[#F59E0B]'
                                : step.passed
                                  ? 'bg-white dark:bg-[#121C18] border-[#10B981]/45 hover:border-[#10B981]'
                                  : 'bg-white dark:bg-[#131722] border-[#E5E5E2] dark:border-white/10 hover:border-[#D4D4CE] dark:hover:border-white/25 shadow-[0_2px_10px_-4px_rgba(30,34,56,0.06)]'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="inline-flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-md font-mono-tabular font-bold text-[11px] ${
                                  isLocked
                                    ? 'bg-[#F5F5F4] dark:bg-white/10 text-[#64748B] dark:text-zinc-400'
                                    : isCrucialOpen
                                      ? 'bg-[#FEF3C7] dark:bg-amber-500/20 text-[#B45309] dark:text-amber-300'
                                      : step.passed
                                        ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 text-[#059669] dark:text-emerald-300'
                                        : 'bg-[#EEF2FF] dark:bg-[#6366F1]/20 text-[#6366F1] dark:text-indigo-300'
                                }`}
                              >
                                STEP {String(step.stepNumber).padStart(2, '0')}
                              </span>
                              <span className="text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                                {step.questionCount} Soal · {step.durationMinutes}m
                              </span>
                            </div>

                            {isLocked ? (
                              <span className="inline-flex items-center gap-1 text-[#64748B] dark:text-zinc-400 font-semibold">
                                <Lock className="w-3.5 h-3.5" />
                                Terkunci
                              </span>
                            ) : hasDraft ? (
                              <span className="inline-flex items-center gap-1 text-[#FF4F38] dark:text-red-300 font-semibold">
                                <Clock className="w-3.5 h-3.5" />
                                Berjalan
                              </span>
                            ) : step.passed ? (
                              <span className="inline-flex items-center gap-1 text-[#10B981] font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Lulus
                              </span>
                            ) : isCrucialOpen ? (
                              <span className="inline-flex items-center gap-1 text-[#F59E0B] font-semibold">
                                <Star className="w-3.5 h-3.5 fill-[#F59E0B]" />
                                Krusial
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#6366F1] dark:text-indigo-300 font-semibold">
                                <Unlock className="w-3.5 h-3.5" />
                                Terbuka
                              </span>
                            )}
                          </div>

                          <div>
                            <h3 className="text-base font-bold text-[#1E2238] dark:text-white leading-snug">{step.title}</h3>
                            <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1.5 leading-relaxed line-clamp-2">
                              {step.subtitle}
                            </p>
                          </div>

                          {draft && (
                            <div className="pt-2.5 border-t border-[#E5E5E2] dark:border-white/10 space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#1E2238] dark:text-amber-200 font-medium">
                                  Progres: {draft.answeredCount}/{draft.totalQuestions} (Soal #{draft.currentIndex + 1})
                                </span>
                                <span className="font-mono-tabular text-[#FF4F38] dark:text-red-300 font-semibold">
                                  {formatMmSs(draft.remainingSeconds)}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#F1F1EE] dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#10B981]"
                                  style={{ width: `${draftPct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          {step.attemptCount > 0 && step.bestScore !== null && (
                            <div className="pt-2.5 border-t border-[#E5E5E2] dark:border-white/10 space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="text-[#64748B] dark:text-zinc-400">
                                  Skor Terbaik ({step.attemptCount}x)
                                </span>
                                <span
                                  className={`font-bold font-mono-tabular ${
                                    step.passed ? 'text-[#10B981]' : 'text-[#F59E0B]'
                                  }`}
                                >
                                  {step.bestScore} / {step.maxScore}
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#F1F1EE] dark:bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    step.passed ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                                  }`}
                                  style={{ width: `${bestPct}%` }}
                                />
                              </div>
                              {step.attemptCount > 1 && step.latestScore !== null && (
                                <div className="flex items-center justify-between text-[#64748B] dark:text-zinc-400">
                                  <span>Percobaan Terakhir</span>
                                  <span className="font-mono-tabular text-[#1E2238] dark:text-zinc-200 font-semibold">
                                    {step.latestScore} / {step.maxScore}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2 pt-1">
                          {isHost ? (
                            <button
                              type="button"
                              disabled={step.questionCount === 0}
                              onClick={() => setHostPreviewStep(step.stepNumber)}
                              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] hover:opacity-95 text-white font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                              <Eye className="w-4 h-4" />
                              <span>
                                {step.questionCount > 0
                                  ? `Pratinjau Step ${step.stepNumber} (${step.questionCount} Soal)`
                                  : 'Belum Ada Soal'}
                              </span>
                            </button>
                          ) : isLocked ? (
                            <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5F5F4] dark:bg-white/[0.04] border border-[#E5E5E2] dark:border-white/10 text-xs text-[#64748B] dark:text-zinc-400 flex items-center justify-center gap-2 text-center">
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                              <span>Lulus Step {step.stepNumber - 1} (≥ 220) untuk membuka</span>
                            </div>
                          ) : step.questionCount === 0 ? (
                            <div className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F5F5F4] dark:bg-white/[0.04] border border-[#E5E5E2] dark:border-white/10 text-xs text-[#64748B] dark:text-zinc-400 flex items-center justify-center text-center">
                              Soal belum diunggah Anggi Sensei
                            </div>
                          ) : hasDraft ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={startingStep !== null}
                                onClick={() => onStartStep(step.stepNumber)}
                                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bento-cta font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-60"
                              >
                                <Play className="w-4 h-4" />
                                <span>
                                  {startingStep === step.stepNumber ? 'Memuat...' : 'Lanjutkan'}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={startingStep !== null}
                                onClick={() => setConfirmRestartStep(step.stepNumber)}
                                title="Ulangi dari Soal #1"
                                className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-white font-semibold text-xs flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Ulangi</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={startingStep !== null}
                              onClick={() =>
                                step.attemptCount > 0
                                  ? onRestartStep(step.stepNumber)
                                  : onStartStep(step.stepNumber)
                              }
                              className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60 ${
                                needRetake
                                  ? 'bg-[#F59E0B] hover:bg-[#D97706] text-white'
                                  : step.passed
                                    ? 'bg-[#ECFDF5] dark:bg-emerald-500/20 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/30 border border-[#10B981]/35 text-[#059669] dark:text-emerald-200'
                                    : 'bg-[#1E2238] dark:bg-[#FF4F38] hover:bg-[#2B3150] dark:hover:bg-[#F0422B] text-white'
                              }`}
                            >
                              {startingStep === step.stepNumber ? (
                                <span>Memuat Soal...</span>
                              ) : needRetake ? (
                                <>
                                  <RotateCcw className="w-4 h-4" />
                                  <span>Ulangi Step {step.stepNumber} (Wajib ≥ 220)</span>
                                </>
                              ) : step.passed ? (
                                <>
                                  <RotateCcw className="w-4 h-4" />
                                  <span>Ulangi Lagi Step {step.stepNumber}</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-4 h-4" />
                                  <span>Mulai Simulasi Step {step.stepNumber}</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
              </div>
            )}
          </>
        )}

        {/* TAB 2: PROGRES (RBAC: Host Rekap Kelas & Kontrol Admin vs Member Progres Pribadi) */}
        {activeTab === 'progres' && (
          <section className="space-y-6 animate-fade-up">
            {isHost ? (
              <>
                <HostClassControlPanel
                  overview={hostOverview}
                  loading={hostLoading}
                  onRefresh={() => {
                    void onRefreshHostOverview?.();
                    refreshCommunity();
                  }}
                  onViewAttempt={onViewAttempt}
                />

                <MultiTrackAnalyticsPanel
                  community={community}
                  loading={communityLoading}
                  onRefresh={refreshCommunity}
                  isHost={true}
                  currentUsername={user.username}
                />

                <ClassLeaderboardAndDirectory
                  community={community}
                  currentUsername={user.username}
                />

                {/* Ringkasan Ketersediaan Materi Irodori (A1 / A2-1 / A2-2) untuk Host */}
                <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                        Ketersediaan Materi Kurikulum いろどり (A1 · A2-1 · A2-2)
                      </h2>
                      <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                        Jumlah item aktif pada bucket 言葉 (Kotoba), 文法 (Bunpou), MATERI, dan 練習 (Renshuu).
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {(['A1', 'A2-1', 'A2-2'] as const).map((lvlId) => {
                      const summary = irodoriLevelsProgress[lvlId];
                      return (
                        <button
                          key={lvlId}
                          type="button"
                          onClick={() => {
                            setIrodoriInitialLevel(lvlId);
                            setActiveTab('beranda');
                            setHomeSubView('irodori');
                          }}
                          className="rounded-2xl p-4 bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 text-left space-y-2 hover:border-[#6366F1] transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                              Level {lvlId}
                            </span>
                            <span className="text-xs font-mono-tabular font-bold text-[#4F46E5] dark:text-indigo-300">
                              {summary.totalItems} item
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                            <span>Kotoba: {summary.kotoba.total}</span>
                            <span>Bunpou: {summary.bunpou.total}</span>
                            <span>Materi: {summary.materi.total}</span>
                            <span>Renshuu: {summary.renshuu.total}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              <>
            {/* A. Progres Per Level Irodori Milik Member Sendiri */}
            <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                    Progres Kurikulum いろどり per Level
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                    Dihitung dari akumulasi item selesai pada 言葉 (Kotoba), 文法 (Bunpou), MATERI, dan 練習 (Renshuu).
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-[11px] font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                  A1 • A2-1 • A2-2
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {(
                  [
                    {
                      id: 'A1' as const,
                      title: 'いろどり 入門 (A1)',
                      borderCls: 'border-[#FBCFE8] dark:border-pink-400/25',
                      bgCls: 'bg-[#FFF9FB] dark:bg-pink-950/15',
                      barCls: 'bg-[#DB2777]',
                      pillCls: 'bg-[#FCE7F3] text-[#BE185D] dark:bg-pink-500/25 dark:text-pink-200',
                    },
                    {
                      id: 'A2-1' as const,
                      title: 'いろどり 初級１ (A2-1)',
                      borderCls: 'border-[#A7F3D0] dark:border-emerald-400/25',
                      bgCls: 'bg-[#F6FEF9] dark:bg-emerald-950/15',
                      barCls: 'bg-[#10B981]',
                      pillCls: 'bg-[#D1FAE5] text-[#047857] dark:bg-emerald-500/25 dark:text-emerald-200',
                    },
                    {
                      id: 'A2-2' as const,
                      title: 'いろどり 初級２ (A2-2)',
                      borderCls: 'border-[#BFDBFE] dark:border-sky-400/25',
                      bgCls: 'bg-[#F7FAFF] dark:bg-sky-950/15',
                      barCls: 'bg-[#3B82F6]',
                      pillCls: 'bg-[#DBEAFE] text-[#1D4ED8] dark:bg-sky-500/25 dark:text-sky-200',
                    },
                  ] as const
                ).map((lvlCfg) => {
                  const summary = irodoriLevelsProgress[lvlCfg.id];
                  return (
                    <div
                      key={lvlCfg.id}
                      className={`rounded-2xl p-4 border ${lvlCfg.borderCls} ${lvlCfg.bgCls} flex flex-col justify-between gap-3.5`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold font-mono-tabular ${lvlCfg.pillCls}`}>
                            {lvlCfg.id}
                          </span>
                          <span className="text-xs font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                            {summary.overallPercent}% ({summary.totalCompleted}/{summary.totalItems})
                          </span>
                        </div>

                        <div className="font-jp text-sm font-extrabold text-[#1E2238] dark:text-white">
                          {lvlCfg.title}
                        </div>

                        <div className="w-full h-2 rounded-full bg-white dark:bg-white/10 border border-[#E5E7EB]/60 dark:border-white/5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${lvlCfg.barCls} transition-all duration-500`}
                            style={{
                              width: `${Math.max(
                                summary.overallPercent,
                                summary.totalCompleted > 0 ? 6 : 0,
                              )}%`,
                            }}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 pt-0.5 text-[11px] font-mono-tabular">
                          <div className="px-2 py-1 rounded-lg bg-white/85 dark:bg-white/[0.04] border border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between">
                            <span className="text-[#64748B] dark:text-zinc-400">Kotoba</span>
                            <span className="font-bold text-[#1E2238] dark:text-white">
                              {summary.kotoba.completed}/{summary.kotoba.total}
                            </span>
                          </div>
                          <div className="px-2 py-1 rounded-lg bg-white/85 dark:bg-white/[0.04] border border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between">
                            <span className="text-[#64748B] dark:text-zinc-400">Bunpou</span>
                            <span className="font-bold text-[#1E2238] dark:text-white">
                              {summary.bunpou.completed}/{summary.bunpou.total}
                            </span>
                          </div>
                          <div className="px-2 py-1 rounded-lg bg-white/85 dark:bg-white/[0.04] border border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between">
                            <span className="text-[#64748B] dark:text-zinc-400">Materi</span>
                            <span className="font-bold text-[#1E2238] dark:text-white">
                              {summary.materi.completed}/{summary.materi.total}
                            </span>
                          </div>
                          <div className="px-2 py-1 rounded-lg bg-white/85 dark:bg-white/[0.04] border border-[#E5E7EB]/80 dark:border-white/10 flex items-center justify-between">
                            <span className="text-[#64748B] dark:text-zinc-400">Renshuu</span>
                            <span className="font-bold text-[#1E2238] dark:text-white">
                              {summary.renshuu.completed}/{summary.renshuu.total}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isIrodoriApproved) {
                            setShowIrodoriLockedModal(true);
                            return;
                          }
                          setIrodoriInitialLevel(lvlCfg.id);
                          setActiveTab('beranda');
                          setHomeSubView('irodori');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white hover:bg-[#F6F7F9] dark:hover:bg-white/15 inline-flex items-center justify-between transition-colors"
                      >
                        <span>
                          {isIrodoriApproved
                            ? `Buka Level ${lvlCfg.id}`
                            : `Terkunci (Perlu Izin Admin)`}
                        </span>
                        {isIrodoriApproved ? (
                          <ArrowRight className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-[#64748B]" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* B. Ringkasan Skor Simulasi TO UCHIHA & Target Mingguan */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bento-card rounded-3xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                    Progres Simulasi TO UCHIHA
                  </span>
                  <span className="text-xs font-mono-tabular font-bold text-[#1E2238] dark:text-white">
                    {passedStepsCount}/{steps.length || 34} Step Lulus
                  </span>
                </div>
                <div className="text-2xl font-extrabold text-[#1E2238] dark:text-white font-mono-tabular">
                  {overallCompletionPct}% Selesai
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#EEF0F4] dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E2238] dark:bg-[#6366F1] transition-all duration-500"
                    style={{ width: `${Math.max(overallCompletionPct, passedStepsCount > 0 ? 6 : 3)}%` }}
                  />
                </div>
                <p className="text-xs text-[#64748B] dark:text-zinc-400">
                  Step terbuka: <strong className="text-[#1E2238] dark:text-white">Step {user.unlockedStep}</strong> · Rangkuman Bunpou:{' '}
                  <strong className="text-[#1E2238] dark:text-white font-mono-tabular">
                    {bunpouStats.mastered}/{BUNPOU_TOTAL_PATTERNS}
                  </strong>{' '}
                  pola
                </p>
              </div>

              <div className="bento-card rounded-3xl p-5 flex items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-zinc-400">
                    Target Mingguan
                  </span>
                  <div className="text-2xl font-extrabold text-[#1E2238] dark:text-white font-mono-tabular">
                    {weeklySummary.weeklyCount}/{WEEKLY_TARGET_ATTEMPTS} Latihan
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                    Rata-rata skor: {weeklySummary.avgScore}/250
                  </p>
                </div>
                <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                  <svg className="w-14 h-14 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke={isDark ? 'rgba(255,255,255,0.12)' : '#EEF0F4'}
                      strokeWidth="4"
                    />
                    <circle
                      cx="22"
                      cy="22"
                      r="18"
                      fill="none"
                      stroke="#FF4F38"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <span className="absolute text-xs font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                    {weeklySummary.ringPct}%
                  </span>
                </div>
              </div>
            </div>

            {gamification && (
              <StudentInsightsPanel attempts={attempts} gamification={gamification} />
            )}

            <MultiTrackAnalyticsPanel
              community={community}
              loading={communityLoading}
              onRefresh={refreshCommunity}
              isHost={false}
              currentUsername={user.username}
            />

            <ClassLeaderboardAndDirectory
              community={community}
              currentUsername={user.username}
            />

            {/* Saved In-Progress & Completed Attempt History */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">Riwayat Progres &amp; Hasil Simulasi Anda</h2>
                <span className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                  {inProgressSteps.length > 0 && `${inProgressSteps.length} sedang dikerjakan · `}
                  {attempts.length} selesai
                </span>
              </div>

              {inProgressSteps.length === 0 && attempts.length === 0 ? (
                <div className="bento-card p-6 text-sm text-[#64748B] dark:text-zinc-400">
                  Belum ada progres atau riwayat latihan. Pilih Step 1 di atas untuk mulai mengerjakan
                  simulasi JFT-Basic pertama Anda.
                </div>
              ) : (
                <div className="bento-card divide-y divide-[#E5E5E2] dark:divide-white/10 overflow-hidden">
                  {/* Saved In-Progress Sessions */}
                  {inProgressSteps.map((step) => {
                    const draft = step.inProgress!;
                    return (
                      <div
                        key={`draft-${step.stepNumber}`}
                        className="p-4 sm:p-5 bg-[#FFFBEB] dark:bg-amber-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-zinc-400">
                            <span className="font-semibold text-[#1E2238] dark:text-white">{step.title}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B45309] dark:text-amber-300 font-semibold">Sedang Dikerjakan</span>
                            <span aria-hidden="true">·</span>
                            <span>Disimpan {new Date(draft.updatedAt).toLocaleString('id-ID')}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-sm">
                            <span className="font-bold font-mono-tabular text-[#059669] dark:text-emerald-300">
                              Terjawab {draft.answeredCount} / {draft.totalQuestions} soal
                            </span>
                            <span className="text-xs text-[#64748B] dark:text-zinc-400">
                              Terakhir di Soal #{draft.currentIndex + 1} · Sisa waktu{' '}
                              <strong className="font-mono-tabular text-[#FF4F38] dark:text-red-300">
                                {formatMmSs(draft.remainingSeconds)}
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            disabled={startingStep !== null}
                            onClick={() => onStartStep(step.stepNumber)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bento-cta text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Lanjutkan</span>
                          </button>
                          <button
                            type="button"
                            disabled={startingStep !== null}
                            onClick={() => setConfirmRestartStep(step.stepNumber)}
                            className="min-h-[40px] px-4 py-2 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Ulangi dari Awal</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Completed Attempts */}
                  {attempts.map((attempt) => {
                    const tryNum = attemptOrdinalById[attempt.id] || 1;
                    const canRetake = unlockedStepSet.has(attempt.stepNumber);
                    return (
                      <div
                        key={attempt.id}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAFAF9] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] dark:text-zinc-400">
                            <span className="font-semibold text-[#1E2238] dark:text-white">{attempt.stepTitle}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1E2238] dark:text-zinc-300 font-medium">Percobaan ke-{tryNum}</span>
                            <span aria-hidden="true">·</span>
                            <span>{new Date(attempt.submittedAt).toLocaleString('id-ID')}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDurationIndo(attempt.durationSecondsUsed)}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-lg font-extrabold font-mono-tabular text-[#1E2238] dark:text-white">
                              {attempt.score} / {attempt.maxScore}
                            </span>
                            <span className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                              ({attempt.correctCount}/{attempt.totalQuestions} benar)
                            </span>
                            {attempt.passed ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#10B981]/30 text-xs font-semibold text-[#059669] dark:text-emerald-300">
                                <Award className="w-3.5 h-3.5" />
                                LULUS
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] dark:bg-red-500/15 border border-[#FECACA] dark:border-red-400/25 text-xs font-semibold text-[#DC2626] dark:text-red-300">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                WAJIB MENGULANG
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {canRetake && (
                            <button
                              type="button"
                              disabled={startingStep !== null}
                              onClick={() => {
                                const hasStepDraft = inProgressSteps.some(
                                  (s) => s.stepNumber === attempt.stepNumber,
                                );
                                if (hasStepDraft) {
                                  setConfirmRestartStep(attempt.stepNumber);
                                } else {
                                  onRestartStep(attempt.stepNumber);
                                }
                              }}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Ulangi Lagi</span>
                            </button>
                          )}
                          {attempt.passed && (
                            <button
                              type="button"
                              disabled={certBusyId === attempt.id}
                              onClick={async () => {
                                setCertBusyId(attempt.id);
                                try {
                                  await downloadCertificatePng(attempt);
                                } finally {
                                  setCertBusyId(null);
                                }
                              }}
                              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#FFFBEB] dark:bg-amber-500/15 border border-[#FCD34D] dark:border-amber-400/35 text-[#B45309] dark:text-amber-300 hover:bg-[#FEF3C7] dark:hover:bg-amber-500/25 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Sertifikat</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onViewAttempt(attempt)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1E2238] dark:bg-white/10 hover:bg-[#2B3150] dark:hover:bg-white/15 text-white text-xs font-semibold whitespace-nowrap"
                          >
                            Lihat Evaluasi
                          </button>
                          <a
                            href={buildWhatsappUrl(attempt)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#ECFDF5] dark:bg-emerald-500/15 border border-[#10B981]/35 text-[#059669] dark:text-emerald-300 hover:bg-[#D1FAE5] dark:hover:bg-emerald-500/25 text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap"
                          >
                            WhatsApp
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
              </>
            )}
          </section>
        )}

        {/* TAB 3: NOTIFIKASI (RBAC: Host Aktivitas Kelas vs Member Pengingat Pribadi) */}
        {activeTab === 'notifikasi' && (
          <section className="space-y-4 animate-fade-up">
            <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                    {isHost ? 'Notifikasi & Aktivitas Kelas (Host)' : 'Notifikasi & Pengingat Belajar'}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                    {isHost
                      ? 'Aktivitas masuk, pengerjaan simulasi CBT, dan pengumpulan skor peserta kelas.'
                      : 'Status ujian aktif, Step baru yang terbuka, dan riwayat hasil simulasi Anda.'}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold font-mono-tabular text-[#1E2238] dark:text-zinc-200">
                  {unreadNotifCount} Aktif
                </span>
              </div>

              {isHost ? (
                <div className="space-y-2.5">
                  {(hostOverview?.activityLog || []).length === 0 ? (
                    <div className="p-6 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 text-center text-xs text-[#64748B] dark:text-zinc-400">
                      Belum ada log aktivitas kelas terbaru.
                    </div>
                  ) : (
                    (hostOverview?.activityLog || []).slice(0, 20).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-xs font-extrabold text-[#1E2238] dark:text-white truncate">
                            {ev.fullName}{' '}
                            <span className="font-mono-tabular font-normal text-[#64748B]">
                              (@{ev.username})
                            </span>
                          </div>
                          <div className="text-xs text-[#64748B] dark:text-zinc-300">
                            {ev.detail || ev.type}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400 shrink-0">
                          {new Date(ev.timestamp).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ) : (
              <div className="space-y-3">
                {activeExam && (
                  <div className="p-4 rounded-2xl bg-[#FFFBEB] dark:bg-amber-950/25 border border-[#FCD34D] dark:border-amber-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-[#B45309] dark:text-amber-300">
                        Simulasi Sedang Berjalan · Step {activeExam.stepNumber}
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-zinc-300">
                        {activeExam.answeredCount}/{activeExam.totalQuestions} terjawab · Sisa waktu {formatMmSs(activeExam.remainingSeconds)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartStep(activeExam.stepNumber)}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bento-cta text-xs font-bold shrink-0"
                    >
                      Lanjutkan Ujian
                    </button>
                  </div>
                )}

                <div className="p-4 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[#1E2238] dark:text-white">
                      {openReadyCount > 0
                        ? `${openReadyCount} Paket Step Siap Dikerjakan`
                        : 'Semua Step Terbuka Sudah Dikerjakan'}
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-zinc-400">
                      Step Krusial (25–34) juga dapat diakses langsung melalui menu TO 準備 → Paket Step.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={scrollToStepsSection}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-white dark:bg-white/10 border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white shrink-0"
                  >
                    Buka Paket Step
                  </button>
                </div>

                {attempts.slice(0, 3).map((a) => (
                  <div
                    key={`notif-${a.id}`}
                    className="p-4 rounded-2xl bg-white dark:bg-white/[0.03] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs font-bold text-[#1E2238] dark:text-white truncate">
                        Hasil {a.stepTitle}: {a.score}/{a.maxScore} ({a.passed ? 'Lulus' : 'Perlu Ulang'})
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-zinc-400">
                        {new Date(a.submittedAt).toLocaleString('id-ID')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewAttempt(a)}
                      className="text-xs font-bold text-[#4F46E5] dark:text-indigo-300 shrink-0"
                    >
                      Evaluasi →
                    </button>
                  </div>
                ))}
              </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: PROFIL (RBAC: Host Kontrol Admin vs Member Profil Pribadi) */}
        {activeTab === 'profil' && (
          <section className="space-y-6 animate-fade-up">
            <div className="bento-card rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <MemberAvatarCircle
                  avatarUrl={liveAvatarUrl}
                  fullName={isHost ? 'Anggi Sensei' : user.fullName}
                  sizeClass="w-14 h-14"
                  textClass="text-base"
                  online={true}
                />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                      {isHost ? 'Anggi Sensei' : user.fullName}
                    </h2>
                    {isHost && (
                      <span className="px-2 py-0.5 rounded-full bg-[#1E2238] dark:bg-[#6366F1] text-white text-[10px] font-extrabold uppercase tracking-wider">
                        Host
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 font-mono-tabular">
                    @{user.username} · {isHost ? 'Pengajar & Administrator Kelas' : `Step Terbuka: ${user.unlockedStep}`}
                  </p>
                  {liveBio && (
                    <p className="text-xs text-[#334155] dark:text-zinc-300 pt-0.5">
                      “{liveBio}”
                    </p>
                  )}
                  {!isHost && (
                    <div className="inline-flex items-center gap-1.5 pt-1 text-xs font-bold text-[#D97706] dark:text-amber-300 font-mono-tabular">
                      <Flame className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                      <span>{streakDays} Hari Streak</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/12 text-xs font-bold text-[#1E2238] dark:text-white inline-flex items-center gap-1.5"
                >
                  {isDark ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-[#64748B]" />}
                  <span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FEF2F2] dark:bg-red-500/20 border border-[#FECACA] dark:border-red-400/30 text-xs font-bold text-[#B91C1C] dark:text-red-200 inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>

            <ProfileAvatarEditor
              fullName={user.fullName}
              username={user.username}
              isHost={isHost}
              avatarUrl={liveAvatarUrl}
              bio={liveBio}
              onUpdated={(next) => {
                setLiveAvatarUrl(next.avatarUrl);
                setLiveBio(next.bio);
                refreshCommunity();
              }}
            />

            <ClassLeaderboardAndDirectory
              community={community}
              currentUsername={user.username}
            />

            {isHost ? (
              <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#1E2238] dark:text-white">
                    Panel Kontrol Admin &amp; Studio Bank Soal (Host)
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                    Kelola peserta kelas di tab Progres, unggah dataset di Impor JSON / CSV, atau buka Studio Bank Soal untuk mengedit butir soal &amp; Paket Step secara rinci.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-4 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10">
                    <div className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
                      Total Peserta Terdaftar
                    </div>
                    <div className="text-xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white mt-0.5">
                      {hostOverview?.students?.length ?? 0} Siswa
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10">
                    <div className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
                      Total Paket Step CBT
                    </div>
                    <div className="text-xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white mt-0.5">
                      {hostOverview?.steps?.length ?? steps.length} Step
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10">
                    <div className="text-[11px] font-bold text-[#64748B] dark:text-zinc-400">
                      Total Bank Soal CBT
                    </div>
                    <div className="text-xl font-extrabold font-mono-tabular text-[#1E2238] dark:text-white mt-0.5">
                      {hostOverview?.questions?.length ?? 0} Soal
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('progres')}
                    className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-bold"
                  >
                    Kelola Peserta &amp; Rekap Skor Kelas
                  </button>
                  {onOpenHostStudio && (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenHostStudio('questions')}
                        className="min-h-[42px] px-4 py-2 rounded-2xl bento-cta text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>Studio Editor Bank Soal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenHostStudio('steps')}
                        className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#F6F7F9] dark:bg-white/10 border border-[#E5E7EB] dark:border-white/15 text-xs font-bold text-[#1E2238] dark:text-white"
                      >
                        Kelola Konfigurasi Paket Step
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              gamification && (
              <>
            {/* Streak & Achievement Badges */}
            <div className="bento-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                    Lencana Pencapaian &amp; Streak Harian
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-1">
                    Streak aktif:{' '}
                    <strong className="text-[#F59E0B]">{gamification.currentStreakDays} hari</strong>{' '}
                    · Rekor terpanjang:{' '}
                    <strong className="text-[#1E2238] dark:text-white">{gamification.bestStreakDays} hari</strong> ·{' '}
                    {gamification.activeToday
                      ? 'Sudah latihan hari ini!'
                      : 'Kerjakan 1 TO hari ini untuk menjaga streak.'}
                  </p>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-[#F5F5F4] dark:bg-white/10 border border-[#E5E5E2] dark:border-white/10 text-xs font-bold text-[#1E2238] dark:text-zinc-200 font-mono-tabular">
                  {earnedBadgesCount} / {totalBadgesCount} Terbuka
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {gamification.badges.map((b) => (
                  <div
                    key={b.id}
                    className={`rounded-2xl border p-4 flex items-start gap-3.5 transition-all ${
                      b.earned
                        ? b.tier === 'gold'
                          ? 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FCD34D] dark:border-amber-400/50'
                          : 'bg-[#ECFDF5] dark:bg-emerald-500/15 border-[#A7F3D0] dark:border-emerald-500/40'
                        : 'bg-[#FAFAF9] dark:bg-white/[0.03] border-[#E5E5E2] dark:border-white/10 opacity-65'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        b.earned
                          ? b.tier === 'gold'
                            ? 'bg-[#FEF3C7] dark:bg-amber-500/20 text-[#F59E0B] dark:text-amber-300'
                            : 'bg-[#D1FAE5] dark:bg-emerald-500/20 text-[#10B981] dark:text-emerald-300'
                          : 'bg-[#F5F5F4] dark:bg-white/5 text-[#94A3B8] dark:text-zinc-500'
                      }`}
                    >
                      <BadgeIcon icon={b.icon} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-bold text-[#1E2238] dark:text-white">{b.title}</div>
                      <p className="text-xs text-[#64748B] dark:text-zinc-400 leading-relaxed">{b.description}</p>
                      {b.earned && b.earnedDetail && (
                        <div className="text-[11px] font-semibold text-[#059669] dark:text-emerald-300">
                          ✓ {b.earnedDetail}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Digital Certificates Showcase */}
            <div className="bento-card p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-[#1E2238] dark:text-white">
                  Kartu Kelulusan Digital (&ldquo;Siap JFT-Basic&rdquo;)
                </h3>
                <p className="text-xs text-[#64748B] dark:text-zinc-400 mt-0.5">
                  Setiap Step yang lulus (≥ 220/250) menghasilkan kartu kelulusan resmi bertanda tangan Anggi Sensei. Skor ≥ 235 mendapat Predikat Emas!
                </p>
              </div>

              {passedCertificates.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E5E2] dark:border-white/10 bg-[#FAFAF9] dark:bg-[#0B0D13]/70 p-6 text-sm text-[#64748B] dark:text-zinc-400 text-center">
                  Lulus minimal 1 Step (skor ≥ 220/250) untuk membuka Sertifikat Kelulusan Digital Anda.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {passedCertificates.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between gap-4 ${
                        a.score >= 235
                          ? 'bg-[#FFFBEB] dark:bg-amber-500/15 border-[#FCD34D] dark:border-amber-400/50'
                          : 'bg-[#FAFAF9] dark:bg-white/[0.04] border-[#E5E5E2] dark:border-white/15'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`font-bold ${
                              a.score >= 235 ? 'text-[#B45309] dark:text-amber-300' : 'text-[#059669] dark:text-emerald-300'
                            }`}
                          >
                            {a.score >= 235 ? '★ PREDIKAT EMAS' : '✓ LULUS STANDAR'}
                          </span>
                          <span className="text-[#64748B] dark:text-zinc-400">
                            {new Date(a.submittedAt).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                        <div className="text-base font-bold text-[#1E2238] dark:text-white">{a.stepTitle}</div>
                        <div className="text-xs text-[#64748B] dark:text-zinc-300 font-mono-tabular">
                          Skor Terbaik: <strong className="text-[#1E2238] dark:text-white">{a.score} / {a.maxScore}</strong> ({a.correctCount}/
                          {a.totalQuestions} benar)
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={certBusyId === a.id}
                          onClick={async () => {
                            setCertBusyId(a.id);
                            try {
                              await downloadCertificatePng(a);
                            } finally {
                              setCertBusyId(null);
                            }
                          }}
                          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bento-cta text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh PNG</span>
                        </button>
                        <button
                          type="button"
                          disabled={certBusyId === a.id}
                          onClick={async () => {
                            setCertBusyId(a.id);
                            try {
                              await shareCertificateCard(a);
                            } finally {
                              setCertBusyId(null);
                            }
                          }}
                          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-white/10 border border-[#E5E5E2] dark:border-white/15 hover:bg-[#F5F5F4] dark:hover:bg-white/15 text-[#1E2238] dark:text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>Bagikan</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
              </>
              )
            )}
          </section>
        )}
      </main>

      {/* Fixed 4-Tab Mobile Bottom Navigation: Beranda, Progres, Notifikasi, Profil */}
      <nav
        aria-label="Navigasi bawah 4 tab"
        className="md:hidden fixed bottom-3 inset-x-3 z-40 bento-bottom-nav rounded-2xl px-2 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              { id: 'beranda', label: 'Beranda', icon: Home },
              { id: 'progres', label: 'Progres', icon: BarChart3 },
              { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
              { id: 'profil', label: 'Profil', icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'beranda') setHomeSubView('root');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`relative min-h-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'bg-[#EEF2FF] dark:bg-[#6366F1]/25 text-[#4F46E5] dark:text-indigo-300'
                    : 'text-[#64748B] dark:text-zinc-400 hover:text-[#1E2238] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.id === 'notifikasi' && unreadNotifCount > 0 && (
                  <span className="absolute top-2 right-6 w-2 h-2 rounded-full bg-[#FF4F38]" />
                )}
                <span className="text-[11px] font-bold leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Confirm Restart In-Progress Draft Modal */}
      {confirmRestartStep !== null && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card p-6 space-y-4">
            <div className="flex items-start gap-3">
              <RotateCcw className="w-6 h-6 text-[#F59E0B] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-[#1E2238] dark:text-white">
                  Ulangi Step {confirmRestartStep} dari Awal?
                </h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  Progres yang sedang dikerjakan pada Step {confirmRestartStep} akan diganti dengan
                  percobaan baru mulai dari Soal #1 (waktu 60 menit penuh). Semua riwayat nilai yang
                  sudah selesai tetap tersimpan.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRestartStep(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-[#1A1F2E] border border-[#E5E5E2] dark:border-white/15 text-sm font-semibold text-[#1E2238] dark:text-zinc-200 hover:bg-[#F5F5F4] dark:hover:bg-white/10"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={startingStep !== null}
                onClick={() => {
                  const target = confirmRestartStep;
                  setConfirmRestartStep(null);
                  onRestartStep(target);
                }}
                className="min-h-[44px] px-5 py-2 rounded-xl bento-cta text-sm font-semibold"
              >
                Ya, Ulangi dari Awal
              </button>
            </div>
          </div>
        </div>
      )}

      {showManufactureLockedModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FDE68A] dark:border-amber-400/35 text-[#D97706] dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                  Menu Manufacture Masih Dikunci
                </h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  Akses ke materi latihan <strong>SSW Manufaktur (Manufacture)</strong> saat ini
                  dikunci dan hanya dapat dibuka setelah mendapatkan persetujuan dari{' '}
                  <strong className="text-[#1E2238] dark:text-white">Anggi Sensei (Admin)</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowManufactureLockedModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F6F7F9] dark:bg-[#1A1F2E] border border-[#E5E7EB] dark:border-white/15 text-xs sm:text-sm font-bold text-[#1E2238] dark:text-zinc-200 hover:bg-[#EEF0F4] dark:hover:bg-white/10"
              >
                Mengerti
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowManufactureLockedModal(false);
                  setActiveTab('beranda');
                  setHomeSubView('to-junbi');
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bento-cta text-xs sm:text-sm font-bold"
              >
                Buka TO 準備
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Locked Irodori Notice Modal (Requires Admin Approval) */}
      {showIrodoriLockedModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FDE68A] dark:border-amber-400/35 text-[#D97706] dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-jp text-lg font-extrabold text-[#1E2238] dark:text-white">
                  Menu いろどり Masih Dikunci
                </h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  Akses ke materi kelas <strong>いろどり (A1 · A2-1 · A2-2)</strong> saat ini dikunci dan
                  hanya dapat dibuka setelah mendapatkan persetujuan dari{' '}
                  <strong className="text-[#1E2238] dark:text-white">Anggi Sensei (Admin)</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowIrodoriLockedModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#F6F7F9] dark:bg-[#1A1F2E] border border-[#E5E7EB] dark:border-white/15 text-xs sm:text-sm font-bold text-[#1E2238] dark:text-zinc-200 hover:bg-[#EEF0F4] dark:hover:bg-white/10"
              >
                Mengerti
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowIrodoriLockedModal(false);
                  setActiveTab('beranda');
                  setHomeSubView('to-junbi');
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl bento-cta text-xs sm:text-sm font-bold"
              >
                Buka TO 準備
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Locked TO 準備 Notice Modal */}
      {showToJunbiLockedModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FDE68A] dark:border-amber-400/35 text-[#D97706] dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-jp text-lg font-extrabold text-[#1E2238] dark:text-white">
                  Menu TO 準備 Masih Dikunci
                </h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  Akses ke menu <strong>TO 準備 (Simulasi CBT, Paket Step &amp; Bunpou)</strong> saat ini
                  dikunci dan hanya dapat dibuka setelah mendapatkan persetujuan dari{' '}
                  <strong className="text-[#1E2238] dark:text-white">Anggi Sensei (Admin)</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowToJunbiLockedModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl bento-cta text-xs sm:text-sm font-bold"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Generic Locked Sub-menu Notice Modal */}
      {lockedNoticeMessage && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="w-full max-w-md bento-card rounded-3xl p-6 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] dark:bg-amber-500/20 border border-[#FDE68A] dark:border-amber-400/35 text-[#D97706] dark:text-amber-300 flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                  Menu / Materi Dikunci
                </h3>
                <p className="text-sm text-[#64748B] dark:text-zinc-300 leading-relaxed">
                  {lockedNoticeMessage}
                </p>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLockedNoticeMessage(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl bento-cta text-xs sm:text-sm font-bold"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
