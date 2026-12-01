import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import bppLogo from '../assets/BPP Consultant Logo.png'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { useScheduling } from '../context/schedulingStore'
import type { Role } from '../types/scheduling'

export function RegisterPage() {
  const navigate = useNavigate()
  const { register } = useScheduling()

  const [nik, setNik] = useState('')
  const [username, setUsername] = useState('')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('ADMIN')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = (e: SubmitEvent) => {
    e.preventDefault()
    if (!nama.trim() || !username.trim() || !password.trim()) {
      setError('Mohon lengkapi Username, Nama Lengkap, dan Password.')
      return
    }
    setError('')
    register({
      nik,
      username,
      nama,
      email,
      password,
      role,
    })
    navigate('/dashboard')
  }

  return (
    <MobileShell bgWhite>
      <MobileHeader title="Daftar Akun Admin" backTo="/login" />

      <div className="flex-1 flex flex-col justify-between px-6 pt-6 pb-8 overflow-y-auto">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
            Data Diri
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <input
              type="text"
              inputMode="numeric"
              value={nik}
              onChange={(e) => setNik(e.target.value)}
              placeholder="NIK (Sesuai KTP)"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 transition"
            />

            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama Lengkap"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 transition"
            />

            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 transition"
            />

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 transition"
            />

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

            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              aria-label="Peran Akun"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 transition"
            >
              <option value="ADMIN">Role: Admin</option>
              <option value="STAFF">Role: Staff</option>
              <option value="OWNER">Role: Owner</option>
            </select>

            <div className="pt-1">
              <button
                type="submit"
                className="w-full h-11 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] text-white font-semibold text-sm shadow-sm transition"
              >
                Daftar Sekarang
              </button>
            </div>
          </form>
        </div>

        {/* Bottom Watermark Logo matching PDF */}
        <div className="pt-10 flex justify-center pointer-events-none select-none">
          <img
            src={bppLogo}
            alt=""
            className="w-48 h-auto object-contain opacity-25 dark:opacity-20"
          />
        </div>
      </div>
    </MobileShell>
  )
}
