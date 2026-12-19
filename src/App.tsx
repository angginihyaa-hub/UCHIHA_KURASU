import { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { CbtExamView } from './components/CbtExamView';
import { DojoLogoCrest } from './components/DojoBrand';
import { EvaluationView } from './components/EvaluationView';
import { LoginView } from './components/LoginView';
import { StudentDashboard } from './components/StudentDashboard';
import {
  api,
  ApiError,
  setAuthToken,
  setOnKickedHandler,
  type ExamStartResponse,
  type StudentDashboardResponse,
} from './lib/api';
import type { AuthUser, ExamAttempt } from './types/jft';
import { useAppTheme } from './utils/theme';

type AppScreen = 'login' | 'student-dashboard' | 'cbt-exam' | 'evaluation' | 'admin-dashboard';

export default function App() {
  useAppTheme();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [screen, setScreen] = useState<AppScreen>('login');
  const [kickNotice, setKickNotice] = useState<string | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);

  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [startingStep, setStartingStep] = useState<number | null>(null);

  const [activeExamSession, setActiveExamSession] = useState<ExamStartResponse | null>(null);
  const [evaluationAttempt, setEvaluationAttempt] = useState<ExamAttempt | null>(null);
  const [autoSendAttemptId, setAutoSendAttemptId] = useState<string | null>(null);

  // Register global kick listener so Admin Kick immediately boots active student on any device
  useEffect(() => {
    setOnKickedHandler((reason) => {
      setAuthToken(null);
      setUser(null);
      setActiveExamSession(null);
      setDashboardData(null);
      setEvaluationAttempt(null);
      setAutoSendAttemptId(null);
      setKickNotice(reason);
      setScreen('login');
    });
    return () => setOnKickedHandler(null);
  }, []);

  // Maintain live student presence heartbeat on dashboard (every 45s while tab visible)
  useEffect(() => {
    if (!user || user.role !== 'student' || screen !== 'student-dashboard') return;
    const hb = window.setInterval(() => {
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
    }, 45000);
    return () => window.clearInterval(hb);
  }, [user, screen]);

  const loadStudentDashboard = useCallback(async () => {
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
        setScreen('student-dashboard');
      }
    } catch (err) {
      if (err instanceof ApiError && !err.kicked) {
        setDashboardError(err.message);
      }
    }
  }, []);

  const handleAuthenticated = useCallback(
    async (authUser: AuthUser) => {
      setKickNotice(null);
      setUser(authUser);
      if (authUser.role === 'admin') {
        setScreen('admin-dashboard');
        return;
      }
      await loadStudentDashboard();
    },
    [loadStudentDashboard],
  );

  // Restore permanent active session on reload/reopen until user logs out or Admin kicks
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

  const handleStartStep = async (stepNumber: number, restart = false) => {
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

  if (screen === 'admin-dashboard' && user?.role === 'admin') {
    return <AdminDashboard adminName={user.fullName} onLogout={handleLogout} />;
  }

  if (screen === 'cbt-exam' && activeExamSession && user) {
    return (
      <CbtExamView
        examSession={activeExamSession}
        studentName={user.fullName}
        onFinished={handleExamFinished}
        onExitToDashboard={loadStudentDashboard}
        onRestartStep={(stepNum) => handleStartStep(stepNum, true)}
      />
    );
  }

  if (screen === 'evaluation' && evaluationAttempt) {
    const nextStepNum = evaluationAttempt.stepNumber + 1;
    const hasNextStep = Boolean(
      evaluationAttempt.passed &&
        dashboardData?.steps.some((s) => s.stepNumber === nextStepNum && s.questionCount > 0),
    );
    return (
      <EvaluationView
        attempt={evaluationAttempt}
        autoSendWhatsapp={evaluationAttempt.id === autoSendAttemptId}
        nextStepNumber={hasNextStep ? nextStepNum : null}
        onBackToDashboard={loadStudentDashboard}
        onRetakeStep={(stepNum) => handleStartStep(stepNum, true)}
        onStartNextStep={(stepNum) => handleStartStep(stepNum, false)}
      />
    );
  }

  if (screen === 'student-dashboard' && dashboardData) {
    return (
      <StudentDashboard
        data={dashboardData}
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
            <p className="text-xs text-[#64748B] dark:text-zinc-400">Memulihkan sesi simulasi Anda...</p>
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
