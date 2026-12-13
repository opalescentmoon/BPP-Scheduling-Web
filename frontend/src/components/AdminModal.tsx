import { AlertTriangle, X } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactNode } from 'react'

interface AdminModalProps {
  open: boolean
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
}

export function AdminModal({
  open,
  title,
  subtitle,
  onClose,
  children,
}: AdminModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <button
        type="button"
        aria-label="Tutup dialog"
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[1px]"
      />

      <div className="relative z-10 w-full max-w-107.5 bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 -mr-1 -mt-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

interface ConfirmDeleteModalProps {
  open: boolean
  title: string
  itemName: string
  description?: string
  warningNote?: string
  errorMessage?: string
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => void
  fallbackActionLabel?: string
  onFallbackAction?: () => void
  isFallbackPending?: boolean
}

export function ConfirmDeleteModal({
  open,
  title,
  itemName,
  description,
  warningNote,
  errorMessage,
  isDeleting,
  onClose,
  onConfirm,
  fallbackActionLabel,
  onFallbackAction,
  isFallbackPending = false,
}: ConfirmDeleteModalProps) {
  return (
    <AdminModal open={open} title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-500 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              Hapus “{itemName}”?
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {description ??
                'Data yang dihapus secara permanen tidak dapat dikembalikan.'}
            </p>
          </div>
        </div>

        {warningNote && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 px-3.5 py-2.5 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
            {warningNote}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300 leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        <div className="space-y-2 pt-1">
          {fallbackActionLabel && onFallbackAction && (
            <button
              type="button"
              disabled={isDeleting || isFallbackPending}
              onClick={onFallbackAction}
              className="w-full h-10 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {isFallbackPending ? 'Memproses...' : fallbackActionLabel}
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isDeleting || isFallbackPending}
              onClick={onClose}
              className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isDeleting || isFallbackPending}
              onClick={onConfirm}
              className="flex-1 h-10 rounded-lg bg-[#EA4335] hover:bg-red-600 text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
            >
              {isDeleting ? 'Menghapus...' : 'Hapus Permanen'}
            </button>
          </div>
        </div>
      </div>
    </AdminModal>
  )
}
