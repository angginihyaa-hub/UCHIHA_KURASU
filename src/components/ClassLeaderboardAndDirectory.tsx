import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Crown,
  Factory,
  Medal,
  Search,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type {
  CommunityOverviewResponse,
  LearningTrackId,
  MemberCommunityProfile,
  TrackLeaderboardItem,
} from '../types/jft';

export interface ClassLeaderboardAndDirectoryProps {
  community: CommunityOverviewResponse | null;
  currentUsername: string;
}

type ActiveBoardTab = LearningTrackId | 'directory';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'UK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const MemberAvatarCircle: React.FC<{
  avatarUrl?: string;
  fullName: string;
  sizeClass?: string;
  textClass?: string;
  online?: boolean;
}> = ({
  avatarUrl,
  fullName,
  sizeClass = 'w-11 h-11',
  textClass = 'text-xs',
  online,
}) => (
  <div className="relative shrink-0">
    {avatarUrl ? (
      <img
        src={avatarUrl}
        alt={fullName}
        className={`${sizeClass} rounded-full object-cover border-2 border-white dark:border-white/15 shadow-xs`}
      />
    ) : (
      <div
        className={`${sizeClass} rounded-full bg-[#1E2238] dark:bg-[#6366F1] text-white font-extrabold ${textClass} flex items-center justify-center border-2 border-white dark:border-white/15 shadow-xs`}
      >
        {getInitials(fullName)}
      </div>
    )}
    {typeof online === 'boolean' && (
      <span
        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-[#131722] ${
          online ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-zinc-600'
        }`}
      />
    )}
  </div>
);

export const ClassLeaderboardAndDirectory: React.FC<ClassLeaderboardAndDirectoryProps> = ({
  community,
  currentUsername,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveBoardTab>('manufacture');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<MemberCommunityProfile | null>(null);

  const membersByUsername = useMemo(() => {
    const map = new Map<string, MemberCommunityProfile>();
    for (const m of community?.members || []) {
      map.set(m.username, m);
    }
    return map;
  }, [community]);

  const activeLeaderboard: TrackLeaderboardItem[] = useMemo(() => {
    if (!community || activeTab === 'directory') return [];
    const list =
      activeTab === 'irodori'
        ? community.leaderboards.irodori
        : activeTab === 'to-junbi'
        ? community.leaderboards.toJunbi
        : community.leaderboards.manufacture;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.fullName.toLowerCase().includes(q) ||
        item.username.toLowerCase().includes(q),
    );
  }, [community, activeTab, searchQuery]);

  const filteredDirectory = useMemo(() => {
    const list = community?.members || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        (m.bio || '').toLowerCase().includes(q),
    );
  }, [community, searchQuery]);

  const openMemberModal = (username: string) => {
    const found = membersByUsername.get(username);
    if (found) {
      setSelectedProfile(found);
    }
  };

  const trackLabel =
    activeTab === 'irodori'
      ? 'いろどり (Irodori)'
      : activeTab === 'to-junbi'
      ? 'TO 準備 (Simulasi CBT)'
      : 'Manufacture (SSW Manufaktur)';

  const topThree = activeLeaderboard.slice(0, 3);

  return (
    <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-400/30 text-amber-700 dark:text-amber-300 text-[11px] font-extrabold">
            <Trophy className="w-3.5 h-3.5" />
            <span>LEADERBOARD &amp; PROFIL MEMBER</span>
          </div>
          <h2 className="text-base sm:text-xl font-extrabold text-[#1E2238] dark:text-white">
            Peringkat Progres Kelas &amp; Direktori Member
          </h2>
          <p className="text-xs text-[#64748B] dark:text-zinc-400">
            Pantau peringkat teman sekelas di setiap menu dan ketuk nama/foto member untuk melihat profil lengkapnya.
          </p>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama / @username..."
            className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-[#F6F7F9] dark:bg-[#131722] border border-[#E5E7EB] dark:border-white/12 text-xs text-[#1E2238] dark:text-white outline-none focus:border-[#6366F1]"
          />
        </div>
      </div>

      {/* 4 Tabs: Manufacture, TO Junbi, Irodori, Member Directory */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'irodori', label: 'Leaderboard いろどり', Icon: BookOpen },
            { id: 'to-junbi', label: 'Leaderboard TO 準備', Icon: Target },
            { id: 'manufacture', label: 'Leaderboard Manufacture', Icon: Factory },
            {
              id: 'directory',
              label: `Profil Member (${community?.members.length ?? 0})`,
              Icon: Users,
            },
          ] as const
        ).map((tab) => {
          const TabIcon = tab.Icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold border inline-flex items-center gap-1.5 transition-all ${
                active
                  ? 'bg-[#1E2238] dark:bg-[#6366F1] border-transparent text-white shadow-xs'
                  : 'bg-[#F6F7F9] dark:bg-white/5 border-[#E5E7EB] dark:border-white/10 text-[#64748B] dark:text-zinc-300 hover:bg-[#EEF0F4] dark:hover:bg-white/10'
              }`}
            >
              <TabIcon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* VIEW A: MEMBER DIRECTORY */}
      {activeTab === 'directory' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredDirectory.map((member) => {
            const isMe = member.username === currentUsername;
            return (
              <button
                key={`${member.role}-${member.username}`}
                type="button"
                onClick={() => setSelectedProfile(member)}
                className={`rounded-2xl p-4 text-left border transition-all flex items-start gap-3.5 hover:border-[#6366F1] ${
                  isMe
                    ? 'bg-indigo-50/50 dark:bg-indigo-500/10 border-indigo-300 dark:border-indigo-400/40'
                    : 'bg-[#F6F7F9] dark:bg-white/[0.04] border-[#E5E7EB] dark:border-white/10'
                }`}
              >
                <MemberAvatarCircle
                  avatarUrl={member.avatarUrl}
                  fullName={member.fullName}
                  sizeClass="w-12 h-12"
                  textClass="text-sm"
                  online={member.online}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-[#1E2238] dark:text-white truncate">
                      {member.fullName}
                    </span>
                    {member.role === 'admin' && (
                      <span className="px-2 py-0.5 rounded-full bg-[#1E2238] dark:bg-[#6366F1] text-white text-[10px] font-extrabold uppercase">
                        Host
                      </span>
                    )}
                    {isMe && member.role !== 'admin' && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                        Anda
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                    @{member.username}
                  </div>
                  {member.bio && (
                    <p className="text-xs text-[#475569] dark:text-zinc-300 line-clamp-1">
                      “{member.bio}”
                    </p>
                  )}
                  {member.role === 'student' && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-mono-tabular font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-pink-50 dark:bg-pink-500/15 text-pink-700 dark:text-pink-300">
                        いろどり {member.tracks.irodori.avgPercentage}%
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                        TO {member.tracks.toJunbi.avgPercentage}%
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300">
                        Mfg {member.tracks.manufacture.avgPercentage}%
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        /* VIEW B: PER-MENU LEADERBOARD */
        <div className="space-y-4">
          {/* Top 3 Podium */}
          {topThree.length > 0 && !searchQuery.trim() && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {topThree.map((entry) => {
                const memberObj = membersByUsername.get(entry.username);
                const podiumStyle =
                  entry.rank === 1
                    ? 'bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-500/15 dark:to-orange-500/10 border-amber-300 dark:border-amber-400/40'
                    : entry.rank === 2
                    ? 'bg-gradient-to-br from-slate-50 to-zinc-100 dark:from-slate-500/15 dark:to-zinc-500/10 border-slate-300 dark:border-slate-400/35'
                    : 'bg-gradient-to-br from-orange-50/70 to-amber-50/50 dark:from-orange-500/10 dark:to-amber-500/5 border-orange-200 dark:border-orange-400/30';

                return (
                  <button
                    key={entry.username}
                    type="button"
                    onClick={() => openMemberModal(entry.username)}
                    className={`rounded-2xl border p-4 text-left flex items-center gap-3.5 transition-transform hover:-translate-y-0.5 ${podiumStyle}`}
                  >
                    <div className="relative">
                      <MemberAvatarCircle
                        avatarUrl={entry.avatarUrl}
                        fullName={entry.fullName}
                        sizeClass="w-13 h-13"
                        textClass="text-sm"
                        online={memberObj?.online}
                      />
                      <span
                        className={`absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full text-[11px] font-extrabold font-mono-tabular flex items-center justify-center shadow-xs ${
                          entry.rank === 1
                            ? 'bg-amber-400 text-amber-950'
                            : entry.rank === 2
                            ? 'bg-slate-300 text-slate-900'
                            : 'bg-orange-400 text-white'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        {entry.rank === 1 ? (
                          <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                        ) : (
                          <Medal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <span className="text-sm font-extrabold text-[#1E2238] dark:text-white truncate">
                          {entry.fullName}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                        @{entry.username}
                      </div>
                      <div className="flex items-center gap-2 pt-1 text-xs font-extrabold font-mono-tabular">
                        <span className="text-[#1E2238] dark:text-white">
                          {entry.uniqueUnitsPassed} Lulus
                        </span>
                        <span className="text-[#64748B]">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          Rata-rata {entry.avgPercentage}%
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Full Ranking List */}
          <div className="rounded-2xl border border-[#E5E7EB] dark:border-white/10 overflow-hidden divide-y divide-[#E5E7EB] dark:divide-white/10 bg-white dark:bg-[#0B0D13]/60">
            <div className="px-4 py-2.5 bg-[#F6F7F9] dark:bg-white/[0.04] flex items-center justify-between text-[11px] font-extrabold text-[#64748B] dark:text-zinc-400">
              <span>PERINGKAT · {trackLabel.toUpperCase()}</span>
              <span>MODUL LULUS · RATA-RATA NILAI</span>
            </div>

            {activeLeaderboard.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B] dark:text-zinc-400">
                Tidak ada member yang cocok dengan pencarian.
              </div>
            ) : (
              activeLeaderboard.map((entry) => {
                const isMe = entry.username === currentUsername;
                const memberObj = membersByUsername.get(entry.username);
                return (
                  <button
                    key={entry.username}
                    type="button"
                    onClick={() => openMemberModal(entry.username)}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                      isMe
                        ? 'bg-indigo-50/70 dark:bg-indigo-500/15'
                        : 'hover:bg-[#F6F7F9]/70 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl text-xs font-extrabold font-mono-tabular flex items-center justify-center shrink-0 ${
                          entry.rank === 1
                            ? 'bg-amber-400 text-amber-950'
                            : entry.rank === 2
                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white'
                            : entry.rank === 3
                            ? 'bg-orange-300 text-orange-950'
                            : 'bg-[#F6F7F9] dark:bg-white/10 text-[#64748B] dark:text-zinc-300'
                        }`}
                      >
                        {entry.rank}
                      </span>

                      <MemberAvatarCircle
                        avatarUrl={entry.avatarUrl}
                        fullName={entry.fullName}
                        sizeClass="w-10 h-10"
                        textClass="text-xs"
                        online={memberObj?.online}
                      />

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-extrabold text-[#1E2238] dark:text-white truncate">
                            {entry.fullName}
                          </span>
                          {isMe && (
                            <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold">
                              Anda
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-[#64748B] dark:text-zinc-400">
                          @{entry.username} · {entry.totalAttempts}x latihan
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {entry.totalAttempts >= 2 && entry.trendDelta !== 0 && (
                        <span
                          className={`hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-extrabold font-mono-tabular ${
                            entry.trendDelta > 0
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {entry.trendDelta > 0 ? (
                            <TrendingUp className="w-3 h-3" />
                          ) : (
                            <TrendingDown className="w-3 h-3" />
                          )}
                          <span>
                            {entry.trendDelta > 0 ? `+${entry.trendDelta}%` : `${entry.trendDelta}%`}
                          </span>
                        </span>
                      )}

                      <div className="text-right font-mono-tabular">
                        <div className="text-xs sm:text-sm font-extrabold text-[#1E2238] dark:text-white">
                          {entry.uniqueUnitsPassed} Lulus · {entry.avgPercentage}%
                        </div>
                        <div className="text-[10px] text-[#64748B] dark:text-zinc-400">
                          Terbaik {entry.bestPercentage}%
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* MODAL: VIEW MEMBER PROFILE */}
      {selectedProfile && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm p-4 flex items-center justify-center"
          onClick={() => setSelectedProfile(null)}
        >
          <div
            className="w-full max-w-md bento-card rounded-3xl p-6 space-y-5 animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <MemberAvatarCircle
                  avatarUrl={selectedProfile.avatarUrl}
                  fullName={selectedProfile.fullName}
                  sizeClass="w-16 h-16"
                  textClass="text-lg"
                  online={selectedProfile.online}
                />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-extrabold text-[#1E2238] dark:text-white">
                      {selectedProfile.fullName}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        selectedProfile.role === 'admin'
                          ? 'bg-[#1E2238] dark:bg-[#6366F1] text-white'
                          : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {selectedProfile.role === 'admin' ? 'Host' : 'Member'}
                    </span>
                  </div>
                  <div className="text-xs font-mono-tabular text-[#64748B] dark:text-zinc-400">
                    @{selectedProfile.username} ·{' '}
                    {selectedProfile.online ? 'Sedang Online' : 'Offline'}
                  </div>
                  {selectedProfile.bio && (
                    <p className="text-xs text-[#334155] dark:text-zinc-300 pt-1">
                      “{selectedProfile.bio}”
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="p-1.5 rounded-xl bg-[#F6F7F9] dark:bg-white/10 text-[#64748B] hover:text-[#1E2238] dark:hover:text-white"
                aria-label="Tutup profil member"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedProfile.role === 'student' && (
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-[#64748B] dark:text-zinc-400 uppercase tracking-wider">
                  Ringkasan Progres Belajar di 3 Menu
                </div>

                {(
                  [
                    {
                      label: 'いろどり (Irodori)',
                      stats: selectedProfile.tracks.irodori,
                      pill: 'bg-pink-50 dark:bg-pink-500/15 border-pink-200 dark:border-pink-400/30 text-pink-700 dark:text-pink-300',
                    },
                    {
                      label: 'TO 準備 (Step Terbuka: Step ' + selectedProfile.unlockedStep + ')',
                      stats: selectedProfile.tracks.toJunbi,
                      pill: 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-400/30 text-indigo-700 dark:text-indigo-300',
                    },
                    {
                      label: 'Manufacture (SSW Manufaktur)',
                      stats: selectedProfile.tracks.manufacture,
                      pill: 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-400/30 text-orange-700 dark:text-orange-300',
                    },
                  ] as const
                ).map((row) => (
                  <div
                    key={row.label}
                    className="rounded-2xl bg-[#F6F7F9] dark:bg-white/[0.04] border border-[#E5E7EB] dark:border-white/10 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${row.pill}`}
                      >
                        {row.label}
                      </span>
                      <div className="text-[11px] text-[#64748B] dark:text-zinc-400 font-mono-tabular pt-0.5">
                        {row.stats.uniqueUnitsPassed} modul lulus · {row.stats.totalAttempts}x latihan
                      </div>
                    </div>

                    <div className="text-right font-mono-tabular">
                      <div className="text-sm font-extrabold text-[#1E2238] dark:text-white">
                        Rata-rata {row.stats.avgPercentage}%
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-zinc-400">
                        Terbaik {row.stats.bestPercentage}%
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
