import { Eye, EyeOff, SquareUserRound } from 'lucide-react'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import bppLogo from '../assets/BPP Consultant Logo.png'
import { MobileShell } from '../components/MobileShell'
import { useScheduling } from '../context/schedulingStore'

export function LoginPage() {
  const navigate = useNavigate()
  const { login } = useScheduling()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = (e: SubmitEvent) => {
    e.preventDefault()
    if (!username.trim()) {
      setError('Masukkan username atau email terlebih dahulu.')
      return
    }
    if (!password.trim()) {
      setError('Masukkan password / kata sandi.')
      return
    }
    setError('')
    login(username, password)
    navigate('/dashboard')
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
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username / Email"
                className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 transition"
              />
            </div>

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password / Kata sandi"
                className="w-full h-11 px-3.5 pr-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 transition"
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
              className="w-full h-11 mt-1 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white font-semibold text-sm shadow-sm transition"
            >
              Masuk Sekarang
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
