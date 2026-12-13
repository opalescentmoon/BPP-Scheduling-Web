import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { SENSITIVE_FIELD_LABELS } from '../services/sudoService'
import { AdminModal } from './AdminModal'

interface SudoPasswordModalProps {
  open: boolean
  staffName: string
  sensitiveFields: string[]
  isSubmitting: boolean
  errorMessage: string
  onClose: () => void
  onConfirm: (password: string) => Promise<void>
}

export function SudoPasswordModal({
  open,
  staffName,
  sensitiveFields,
  isSubmitting,
  errorMessage,
  onClose,
  onConfirm,
}: SudoPasswordModalProps) {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState('')

  const handleClose = () => {
    if (isSubmitting) return
    setPassword('')
    setShowPassword(false)
    setLocalError('')
    onClose()
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!password) {
      setLocalError('Masukkan password Admin saat ini untuk melanjutkan.')
      return
    }
    setLocalError('')
    await onConfirm(password)
  }

  const displayError = localError || errorMessage

  return (
    <AdminModal
      open={open}
      title="Konfirmasi Password Admin"
      subtitle="Aksi sensitif membutuhkan verifikasi ulang (Sudo Mode)."
      onClose={handleClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-900/80 px-3.5 py-3">
          <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
              Perubahan data sensitif pada “{staffName}”
            </p>
            <div className="flex flex-wrap gap-1">
              {sensitiveFields.map((field) => (
                <span
                  key={field}
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-200/70 dark:bg-amber-900 text-amber-900 dark:text-amber-200"
                >
                  {SENSITIVE_FIELD_LABELS[field] ?? field}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Setelah terverifikasi, sesi Sudo Mode akan aktif selama{' '}
              <span className="font-semibold">15 menit</span> untuk perubahan
              sensitif berikutnya tanpa meminta password ulang.
            </p>
          </div>
        </div>

        {displayError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300"
          >
            {displayError}
          </div>
        )}

        <div>
          <label
            htmlFor="sudo-admin-password"
            className="block text-[11px] font-medium text-slate-400 mb-1"
          >
            Password Admin Saat Ini
          </label>
          <div className="relative">
            <input
              id="sudo-admin-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                if (localError) setLocalError('')
              }}
              placeholder="Masukkan password Anda"
              autoComplete="current-password"
              autoFocus
              disabled={isSubmitting}
              className="w-full h-10 pl-3 pr-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={
                showPassword ? 'Sembunyikan password' : 'Tampilkan password'
              }
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 h-10 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] text-white text-xs font-semibold shadow-sm transition disabled:opacity-60"
          >
            {isSubmitting ? 'Memverifikasi...' : 'Verifikasi & Simpan'}
          </button>
        </div>
      </form>
    </AdminModal>
  )
}
