import type { StudentActivityEvent, StudentSummary } from '../types/jft';

export type RealtimeServerMessage =
  | {
      type: 'snapshot';
      students: StudentSummary[];
      activityLog: StudentActivityEvent[];
    }
  | {
      type: 'student:upsert';
      student: StudentSummary;
    }
  | {
      type: 'student:deleted';
      username: string;
    }
  | {
      type: 'activity:created';
      event: StudentActivityEvent;
      student?: StudentSummary;
    }
  | {
      type: 'presence:ready';
    }
  | {
      type: 'kicked';
      reason?: string;
    }
  | {
      type: 'pong';
    };

export interface RealtimeConnectionOptions {
  onMessage?: (msg: RealtimeServerMessage) => void;
  onKicked?: (reason: string) => void;
}

// Live presence & admin feed are synchronized directly over HTTPS polling with Supabase + Cloudflare Workers.
export function connectRealtimeSocket(_options: RealtimeConnectionOptions): { disconnect: () => void } {
  return { disconnect: () => {} };
}

export function connectAdminSseStream(_options: {
  onMessage: (msg: RealtimeServerMessage) => void;
}): { disconnect: () => void } {
  return { disconnect: () => {} };
}
