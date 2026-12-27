import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { CbtExamView } from './components/CbtExamView';
import { DojoLogoCrest } from './components/DojoBrand';
import { EvaluationView } from './components/EvaluationView';
import { LoginView } from './components/LoginView';
import { StudentDashboard } from './components/StudentDashboard';
import { hydrateToJunbiBuckets } from './data/curriculumBuckets';
import {
  api,
  ApiError,
  setAuthToken,
  setOnKickedHandler,
  type AdminOverviewResponse,
  type ExamStartResponse,
  type StudentDashboardResponse,
  type StudentStepItem,
} from './lib/api';
import { toAppRole } from './types/curriculum';
import type { AuthUser, ExamAttempt } from './types/jft';
import { useAppTheme } from './utils/theme';

type AppScreen = 'login' | 'unified-dashboard' | 'cbt-exam' | 'evaluation' | 'host-studio';

export default function App() {
  useAppTheme();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [screen, setScreen] = useState<AppScreen>('login');
  const [hostStudioTab, setHostStudioTab] = useState<'questions' | 'steps'>('questions');
  const [kickNotice, setKickNotice] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);

  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [hostOverview, setHostOverview] = useState<AdminOverviewResponse | null>(null);
  const [hostLoading, setHostLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [startingStep, setStartingStep] = useState<number | null>(null);

  const [activeExamSession, setActiveExamSession] = useState<ExamStartResponse | null>(null);
  const [evaluationAttempt, setEvaluationAttempt] = useState<ExamAttempt | null>(null);
  const [autoSendAttemptId, setAutoSendAttemptId] = useState<string | null>(null);

  // Register global kick listener so Host Kick immediately boots active member on any device
  useEffect(() => {
    setOnKickedHandler((reason) => {
      setAuthToken(null);
      setUser(null);
      setActiveExamSession(null);
      setDashboardData(null);
      setHostOverview(null);
      setEvaluationAttempt(null);
      setAutoSendAttemptId(null);
      setKickNotice(reason);
      setScreen('login');
    });
    return () => setOnKickedHandler(null);
  }, []);

  // Sync member state when returning to tab (no background interval polling)
  useEffect(() => {
    if (!user || user.role !== 'student' || screen !== 'unified-dashboard') return;
    const syncMe = () => {
      if (document.visibilityState === 'hidden') return;
      api
        .getMe()
        .then((res) => {
          setUser(res.user);
          setDashboardData((prev) => (prev ? { ...prev, user: res.user } : prev));
        })
        .catch(() => {
          // Kick error is handled globally via api.ts onKickedHandler
        });
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') syncMe();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [user, screen]);

  // Sync host state when returning to tab (no background interval polling)
  useEffect(() => {
    if (!user || user.role !== 'admin' || screen !== 'unified-dashboard') return;
    const syncHost = () => {
      if (document.visibilityState === 'hidden') return;
      api
        .getAdminLiveSync()
        .then((live) => {
          setHostOverview((prev) =>
            prev
              ? {
                  ...prev,
                  students: live.students,
                  activityLog: live.activityLog,
                }
              : prev,
          );
        })
        .catch(() => {
          // Ignore transient sync errors
        });
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') syncHost();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [user, screen]);

  const loadMemberDashboard = useCallback(async () => {
    try {
      setDashboardError(null);
      const data = await api.getStudentDashboard();
      setDashboardData(data);
      setUser(data.user);
      if (data.autoSubmittedAttempt) {
        setAutoSendAttemptId(data.autoSubmittedAttempt.id);
        setEvaluationAttempt(data.autoSubmittedAttempt);
        setScreen('evaluation');
      } else {
        setAutoSendAttemptId(null);
        setScreen('unified-dashboard');
      }
    } catch (err) {
      if (err instanceof ApiError && !err.kicked) {
        setDashboardError(err.message);
      }
    }
  }, []);

  const loadHostUnifiedShell = useCallback(async (authUser?: AuthUser) => {
    setHostLoading(true);
    setDashboardError(null);
    try {
      const overview = await api.getAdminOverview();
      hydrateToJunbiBuckets(overview.steps || [], overview.questions || []);
      setHostOverview(overview);
      if (authUser) {
        setUser(authUser);
      }
      setScreen('unified-dashboard');
    } catch (err) {
      setDashboardError(
        err instanceof ApiError ? err.message : 'Gagal memuat data kelas Host.',
      );
      setScreen('unified-dashboard');
    } finally {
      setHostLoading(false);
    }
  }, []);

  const loadActiveRoleDashboard = useCallback(async () => {
    if (user?.role === 'admin') {
      await loadHostUnifiedShell(user);
      return;
    }
    await loadMemberDashboard();
  }, [user, loadHostUnifiedShell, loadMemberDashboard]);

  const handleAuthenticated = useCallback(
    async (authUser: AuthUser) => {
      setKickNotice(null);
      setUser(authUser);
      if (authUser.role === 'admin') {
        await loadHostUnifiedShell(authUser);
        return;
      }
      await loadMemberDashboard();
    },
    [loadHostUnifiedShell, loadMemberDashboard],
  );

  // Restore permanent active session on reload/reopen until user logs out or Host kicks
  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then(async (res) => {
        if (!active) return;
        setAuthToken(res.token);
        await handleAuthenticated(res.user);
      })
      .catch(() => {
        // Not authenticated or kicked (global handler sets kickNotice if kicked)
      })
      .finally(() => {
        if (active) setRestoringSession(false);
      });
    return () => {
      active = false;
    };
  }, [handleAuthenticated]);

  const hostSynthesizedDashboard = useMemo<StudentDashboardResponse | null>(() => {
    if (!user || user.role !== 'admin') return null;
    const countByStep = new Map<number, number>();
    for (const q of hostOverview?.questions || []) {
      countByStep.set(q.stepNumber, (countByStep.get(q.stepNumber) ?? 0) + 1);
    }
    const hostSteps: StudentStepItem[] = (hostOverview?.steps || []).map((s) => ({
      ...s,
      questionCount: countByStep.get(s.stepNumber) ?? 0,
      unlocked: true,
      bestScore: null,
      latestScore: null,
      latestPassed: null,
      latestAttemptAt: null,
      attemptCount: 0,
      passed: false,
      inProgress: null,
    }));
    return {
      user: {
        ...user,
        unlockedStep: 99,
        irodoriApproved: true,
      },
      steps: hostSteps,
      attempts: hostOverview?.recentAttempts || [],
      activeExam: null,
      autoSubmittedAttempt: null,
    };
  }, [user, hostOverview]);

  const handleStartStep = async (stepNumber: number, restart = false) => {
    if (user?.role === 'admin') return;
    setDashboardError(null);
    setStartingStep(stepNumber);
    try {
      const session = await api.startExam(stepNumber, restart);
      setActiveExamSession(session);
      setAutoSendAttemptId(null);
      setScreen('cbt-exam');
    } catch (err) {
      setDashboardError(err instanceof ApiError ? err.message : 'Gagal memulai ujian.');
    } finally {
      setStartingStep(null);
    }
  };

  const handleExamFinished = (attempt: ExamAttempt) => {
    setActiveExamSession(null);
    setAutoSendAttemptId(attempt.id);
    setEvaluationAttempt(attempt);
    setScreen('evaluation');
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    setAuthToken(null);
    setUser(null);
    setDashboardData(null);
    setHostOverview(null);
    setActiveExamSession(null);
    setEvaluationAttempt(null);
    setAutoSendAttemptId(null);
    setScreen('login');
  };

  const handleViewAttempt = useCallback(async (attempt: ExamAttempt) => {
    setAutoSendAttemptId(null);
    if (Array.isArray(attempt.evaluations) && attempt.evaluations.length > 0) {
      setEvaluationAttempt(attempt);
      setScreen('evaluation');
      return;
    }
    try {
      const res = await api.getAttemptDetail(attempt.id);
      setEvaluationAttempt(res.attempt);
      setScreen('evaluation');
    } catch (err) {
      if (err instanceof ApiError && !err.kicked) {
        setDashboardError(err.message);
      }
    }
  }, []);

  if (screen === 'host-studio' && user?.role === 'admin') {
    return (
      <AdminDashboard
        adminName={user.fullName}
        initialTab={hostStudioTab}
        onBackToHome={() => {
          void loadHostUnifiedShell(user);
        }}
        onLogout={handleLogout}
      />
    );
  }

  if (screen === 'cbt-exam' && activeExamSession && user) {
    return (
      <CbtExamView
        examSession={activeExamSession}
        studentName={user.fullName}
        onFinished={handleExamFinished}
        onExitToDashboard={loadMemberDashboard}
        onRestartStep={(stepNum) => handleStartStep(stepNum, true)}
      />
    );
  }

  if (screen === 'evaluation' && evaluationAttempt) {
    const isMember = user?.role === 'student';
    const nextStepNum = evaluationAttempt.stepNumber + 1;
    const hasNextStep = Boolean(
      isMember &&
        evaluationAttempt.passed &&
        dashboardData?.steps.some((s) => s.stepNumber === nextStepNum && s.questionCount > 0),
    );
    return (
      <EvaluationView
        attempt={evaluationAttempt}
        autoSendWhatsapp={isMember && evaluationAttempt.id === autoSendAttemptId}
        nextStepNumber={hasNextStep ? nextStepNum : null}
        onBackToDashboard={loadActiveRoleDashboard}
        onRetakeStep={(stepNum) => handleStartStep(stepNum, true)}
        onStartNextStep={(stepNum) => handleStartStep(stepNum, false)}
      />
    );
  }

  const effectiveDashboardData =
    user?.role === 'admin' ? hostSynthesizedDashboard : dashboardData;

  if (screen === 'unified-dashboard' && user && effectiveDashboardData) {
    const appRole = toAppRole(user.role);
    return (
      <StudentDashboard
        data={effectiveDashboardData}
        role={appRole}
        hostOverview={hostOverview}
        hostLoading={hostLoading}
        onRefreshHostOverview={() => loadHostUnifiedShell(user)}
        onOpenHostStudio={(tab) => {
          setHostStudioTab(tab || 'questions');
          setScreen('host-studio');
        }}
        startingStep={startingStep}
        error={dashboardError}
        onStartStep={(stepNum) => handleStartStep(stepNum, false)}
        onRestartStep={(stepNum) => handleStartStep(stepNum, true)}
        onViewAttempt={handleViewAttempt}
        onLogout={handleLogout}
      />
    );
  }

  if (restoringSession) {
    return (
      <div className="bento-shell flex items-center justify-center p-6">
        <div className="bento-card px-8 py-9 text-center space-y-4 max-w-xs w-full animate-fade-up">
          <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
            <div className="absolute inset-0 rounded-2xl bg-[#FF4F38]/15 blur-lg animate-pulse" />
            <DojoLogoCrest className="relative w-12 h-12" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-extrabold tracking-tight text-[#1E2238] dark:text-white">TO UCHIHA</p>
            <p className="text-xs text-[#64748B] dark:text-zinc-400">Memulihkan sesi belajar Anda...</p>
          </div>
          <div className="w-32 h-1.5 mx-auto rounded-full bg-[#E5E5E2] dark:bg-white/10 overflow-hidden">
            <div className="h-full w-1/2 rounded-full bg-[#FF4F38] animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <LoginView
      onAuthenticated={handleAuthenticated}
      kickNotice={kickNotice}
      onDismissKickNotice={() => setKickNotice(null)}
    />
  );
}
