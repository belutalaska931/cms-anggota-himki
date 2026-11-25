import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Terjadi gangguan tak terduga saat memuat halaman.',
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error boundary menangani recovery UI secara bersih di produksi
  }

  handleReload = () => {
    window.location.reload()
  }

  handleGoHome = () => {
    window.location.assign('/dashboard')
  }

  render() {
    if (!this.state.hasError) return this.props.children

    const isChunkError =
      this.state.message.toLowerCase().includes('dynamically imported module') ||
      this.state.message.toLowerCase().includes('failed to fetch')

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] p-6 dark:bg-[#0D1917]">
        <div className="card w-full max-w-md p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-[#08473F] dark:text-[#2DD4BF]">
            Terjadi Gangguan Saat Memuat Aplikasi
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {isChunkError
              ? 'Koneksi jaringan terputus atau versi aplikasi baru saja diperbarui. Silakan muat ulang halaman.'
              : 'Sistem mengalami kendala sementara saat menampilkan halaman ini. Data Anda tetap aman.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button type="button" onClick={this.handleReload} className="btn-primary">
              <RefreshCw className="h-4 w-4" />
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-[#1F3834] dark:text-slate-200 dark:hover:bg-[#1F3834]"
            >
              Ke Dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }
}
