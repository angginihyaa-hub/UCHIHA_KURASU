import React, { useRef, useState } from 'react';
import { Camera, Check, Loader2, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { MemberAvatarCircle } from './ClassLeaderboardAndDirectory';

export interface ProfileAvatarEditorProps {
  fullName: string;
  username: string;
  isHost?: boolean;
  avatarUrl?: string;
  bio?: string;
  onUpdated: (next: { avatarUrl?: string; bio?: string }) => void;
}

async function compressImageToSquareDataUrl(file: File, size = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileAvatarEditor: React.FC<ProfileAvatarEditorProps> = ({
  fullName,
  username,
  isHost,
  avatarUrl,
  bio,
  onUpdated,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bioInput, setBioInput] = useState(bio || '');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const compressed = await compressImageToSquareDataUrl(file, 160);
      const res = await api.updateProfile({ avatarUrl: compressed });
      onUpdated({ avatarUrl: res.avatarUrl, bio: res.bio ?? bio });
      setStatusMsg({
        type: 'ok',
        text: 'Foto profil berhasil diperbarui dan terlihat oleh semua member!',
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengunggah foto profil.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await api.updateProfile({ avatarUrl: null });
      onUpdated({ avatarUrl: undefined, bio: res.bio ?? bio });
      setStatusMsg({ type: 'ok', text: 'Foto profil dihapus.' });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus foto profil.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBio = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await api.updateProfile({ bio: bioInput.trim() });
      onUpdated({ avatarUrl: res.avatarUrl ?? avatarUrl, bio: res.bio });
      setStatusMsg({ type: 'ok', text: 'Status / bio profil berhasil disimpan!' });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyimpan bio.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bento-card rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative">
            <MemberAvatarCircle
              avatarUrl={avatarUrl}
              fullName={isHost ? 'Anggi Sensei' : fullName}
              sizeClass="w-16 h-16"
              textClass="text-lg"
              online={true}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              title="Ubah Foto Profil"
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#FF4F38] hover:bg-[#E03D27] text-white flex items-center justify-center shadow-sm border-2 border-white dark:border-[#131722]"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-[#1E2238] dark:text-white">
              Foto &amp; Identitas Profil Publik
            </h3>
            <p className="text-xs text-[#64748B] dark:text-zinc-400">
              Foto profil dan motto belajar @{username} dapat dilihat oleh seluruh member kelas di Leaderboard &amp; Direktori.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePickFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#1E2238] dark:bg-[#6366F1] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{avatarUrl ? 'Ganti Foto' : 'Unggah Foto Profil'}</span>
          </button>

          {avatarUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={handleRemoveAvatar}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 text-xs font-bold inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus</span>
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSaveBio} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          maxLength={140}
          value={bioInput}
          onChange={(e) => setBioInput(e.target.value)}
          placeholder="Tulis motto / target belajar singkat (mis. Target Lulus JFT & SSW Manufaktur 2027!)"
          className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#F6F7F9] dark:bg-[#0B0D13] border border-[#E5E7EB] dark:border-white/12 text-xs text-[#1E2238] dark:text-white outline-none focus:border-[#6366F1]"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shrink-0"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Simpan Bio</span>
        </button>
      </form>

      {statusMsg && (
        <p
          className={`text-xs font-bold ${
            statusMsg.type === 'ok'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {statusMsg.text}
        </p>
      )}
    </div>
  );
};
