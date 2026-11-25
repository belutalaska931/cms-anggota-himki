import { useState } from 'react'
import { AlertTriangle, Loader2 } from 'lucide-react'
import Modal from '../Modal'

interface Props {
  count: number
  busy: boolean
  onConfirm: () => void
  onClose: () => void
}

export default function BulkDeleteModal({ count, busy, onConfirm, onClose }: Props) {
  const [typed, setTyped] = useState('')
  const confirmed = typed.trim() === 'HAPUS'

  return (
    <Modal
      title="Konfirmasi Hapus Massal"
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-[#1F3834]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!confirmed || busy}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Hapus {count} Anggota
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
          <p>
            Anda akan menghapus <strong>{count} data anggota</strong> beserta file logo dan dokumen legalitas terkait secara permanen. Tindakan ini tidak dapat dibatalkan.
          </p>
        </div>

        <div>
          <label htmlFor="confirm-bulk-delete" className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Ketik kata <strong className="font-mono text-red-600 dark:text-red-400">HAPUS</strong> untuk melanjutkan:
          </label>
          <input
            id="confirm-bulk-delete"
            type="text"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Ketik HAPUS"
            className="input-base font-mono uppercase tracking-wider"
          />
        </div>
      </div>
    </Modal>
  )
}
