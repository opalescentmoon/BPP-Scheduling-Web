import { AlertCircle, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'

export function DashboardCardSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat data"
      className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_14px_rgba(15,23,42,0.04)] animate-pulse space-y-3"
    >
      <div className="flex items-center justify-between">
        <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="h-5 w-20 rounded-full bg-slate-200 dark:bg-slate-700" />
      </div>
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 shrink-0" />
        <div className="flex-1 space-y-2 pt-0.5">
          <div className="h-3.5 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-700/70" />
          <div className="h-2.5 w-2/3 rounded bg-slate-100 dark:bg-slate-700/70" />
        </div>
      </div>
    </div>
  )
}

export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-busy="true" aria-label="Memuat daftar" className="space-y-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-slate-800/90 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)] animate-pulse space-y-2.5"
        >
          <div className="h-3.5 w-40 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-3 w-56 rounded bg-slate-100 dark:bg-slate-700/70" />
          <div className="h-3 w-48 rounded bg-slate-100 dark:bg-slate-700/70" />
          <div className="h-7 w-full rounded-lg bg-slate-100 dark:bg-slate-700/60 mt-2" />
        </div>
      ))}
    </div>
  )
}

interface EmptyStateCardProps {
  icon?: ReactNode
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyStateCard({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateCardProps) {
  return (
    <div className="bg-white dark:bg-slate-800/90 rounded-2xl p-6 text-center border border-slate-100 dark:border-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.03)]">
      {icon && (
        <div className="w-10 h-10 mx-auto mb-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center">
          {icon}
        </div>
      )}
      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
        {title}
      </p>
      <p className="text-[11px] text-slate-400 dark:text-slate-400 mt-1 leading-relaxed max-w-65 mx-auto">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-3.5 px-4 py-2 rounded-lg bg-[#EEF4FF] dark:bg-blue-950/60 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 text-[#1D74F5] dark:text-blue-400 text-xs font-semibold transition"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}

interface ErrorBannerProps {
  message: string
  onRetry?: () => void
}

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200/80 dark:border-red-900/70 px-4 py-3 flex items-center gap-3">
      <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
      <p className="text-xs text-red-600 dark:text-red-300 flex-1 leading-snug">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-[11px] font-semibold text-red-600 dark:text-red-300 hover:underline flex items-center gap-1 shrink-0"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Muat Ulang</span>
        </button>
      )}
    </div>
  )
}
