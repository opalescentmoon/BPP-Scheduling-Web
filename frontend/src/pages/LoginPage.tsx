import { Eye, EyeOff, SquareUserRound } from 'lucide-react'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import bppLogo from '../assets/BPP Consultant Logo.png'
import { MobileShell } from '../components/MobileShell'
import {
  canRoleAccessPath,
  getDefaultRouteForRole,
  useAuth,
} from '../context/authStore'
import { getApiErrorMessage } from '../services/apiClient'

interface LocationState {
  from?: {
    pathname?: string
  }
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isLoggingIn } = useAuth()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!username.trim()) {
      setError('Masukkan username terlebih dahulu.')
      return
    }
    if (!password) {
      setError('Masukkan password / kata sandi.')
      return
    }
    setError('')

    try {
      const user = await login({ username, password })
      const fromPath = (location.state as LocationState | null)?.from?.pathname
      const targetPath =
        fromPath && canRoleAccessPath(user.role, fromPath)
          ? fromPath
          : getDefaultRouteForRole(user.role)
      navigate(targetPath, { replace: true })
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Username atau password tidak valid.'))
    }
  }

  return (
    <MobileShell bgWhite>
      <div className="flex-1 flex flex-col justify-between px-7 py-10">
        <div className="flex-1 flex flex-col justify-center">
          {/* Logo & Brand Copy */}
          <div className="flex flex-col items-center text-center mb-9">
            <img
              src={bppLogo}
              alt="BPP Consultant Logo"
              className="w-44 h-auto object-contain mb-4"
            />
            <h1 className="text-[22px] font-extrabold text-slate-900 dark:text-white tracking-tight">
              BPP Consultant
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400 max-w-65">
              Placeholder
              <br />
              Bahana Psikologi Pelangi.
            </p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="relative">
              <SquareUserRound className="w-4.5 h-4.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                disabled={isLoggingIn}
                className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
              />
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password / Kata sandi"
                disabled={isLoggingIn}
                className="w-full h-11 px-3.5 pr-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label="Tampilkan password"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full h-11 mt-1 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-sm transition"
            >
              {isLoggingIn ? 'Memproses...' : 'Masuk Sekarang'}
            </button>
          </form>
        </div>

        {/* Bottom Register Link */}
        <p className="text-center text-xs text-slate-400 dark:text-slate-500 pt-6">
          Belum punya akun?{' '}
          <Link
            to="/register"
            className="text-[#1D74F5] font-semibold hover:underline"
          >
            Daftar Akun
          </Link>
        </p>
      </div>
    </MobileShell>
  )
}
