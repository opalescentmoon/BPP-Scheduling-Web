import { useState } from 'react'
import { ChangePasswordForm } from '../components/IdentityForms'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { getDefaultRouteForRole } from '../context/authStore'
import { useScheduling } from '../context/schedulingStore'

export function SettingsPage() {
  const {
    currentUser,
    darkMode,
    setDarkMode,
  } = useScheduling()

  const homePath = currentUser
    ? getDefaultRouteForRole(currentUser.role)
    : '/dashboard'

  const [activeModal, setActiveModal] = useState<
    'password' | 'terms' | 'version' | null
  >(null)

  return (
    <MobileShell>
      <MobileHeader
        title="Pengaturan"
        backTo={homePath}
        centered={false}
      />

      <main className="flex-1 px-6 py-5 overflow-y-auto">
        {/* Toggle Settings */}
        <div className="space-y-4 pb-5 border-b border-slate-200/70 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Mode Gelap
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              onClick={() => setDarkMode(!darkMode)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                darkMode ? 'bg-[#1D74F5]' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                  darkMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Action Links */}
        <div className="pt-4 space-y-1">
          <button
            type="button"
            onClick={() => {
              setActiveModal('password')
            }}
            className="w-full py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#1D74F5] transition"
          >
            Ubah Password
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('terms')}
            className="w-full py-2.5 text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#1D74F5] transition"
          >
            Syarat &amp; Ketentuan
          </button>

          <button
            type="button"
            onClick={() => setActiveModal('version')}
            className="w-full py-2.5 flex items-center justify-between text-left text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-[#1D74F5] transition"
          >
            <span>Versi Aplikasi</span>
            <span className="text-[11px] text-slate-400">v1.0.0</span>
          </button>
        </div>
      </main>

      {/* Lightweight Mobile Sheet Dialog for Settings Items */}
      {activeModal && (
        <div className="absolute inset-0 z-40 flex items-end bg-slate-900/40 p-4">
          <div className="w-full rounded-2xl bg-white dark:bg-slate-800 p-5 shadow-xl space-y-3">
            {activeModal === 'password' && (
              <>
                <ChangePasswordForm />
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Tutup
                </button>
              </>
            )}

            {activeModal === 'terms' && (
              <>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Syarat &amp; Ketentuan
                </h3>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Aplikasi internal BPP Consultant (Bahana Psikologi Pelangi)
                  digunakan khusus untuk penjadwalan layanan konseling, asesmen,
                  dan terapi psikologi dengan menjaga kerahasiaan data klien.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="w-full h-9 rounded-lg bg-[#1D74F5] text-xs font-semibold text-white"
                >
                  Mengerti
                </button>
              </>
            )}

            {activeModal === 'version' && (
              <>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Versi Aplikasi
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  BPP Consultant Scheduling Web â€” Mobile Edition v1.0.0
                </p>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="w-full h-9 rounded-lg bg-[#1D74F5] text-xs font-semibold text-white"
                >
                  Tutup
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </MobileShell>
  )
}

