import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Terjadi kesalahan tampilan.',
    };
  }

  componentDidCatch(error: unknown): void {
    console.error('TO UCHIHA ErrorBoundary:', error);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#141519] text-[#F3F4F6] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#1C1E24] border border-red-500/35 p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-950/70 border border-red-500/40 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>
            <h1 className="text-lg font-bold text-white">Tampilan Mengalami Gangguan</h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              {this.state.message.includes('permission-denied') ||
              this.state.message.includes('Missing or insufficient permissions')
                ? 'Akses ke database Cloud ditolak. Pastikan Anda masuk dengan akun yang memiliki izin sesuai.'
                : 'Koneksi atau data sempat terputus. Muat ulang halaman untuk melanjutkan sesi Anda.'}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Muat Ulang Halaman</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
