import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { SubmitEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import bppLogo from '../assets/BPP Consultant Logo.png'
import { MobileHeader } from '../components/MobileHeader'
import { MobileShell } from '../components/MobileShell'
import { getDefaultRouteForRole, useAuth } from '../context/authStore'
import {
  BIDANG_KEAHLIAN_BY_PROFESI,
  BIDANG_KEAHLIAN_LABELS,
  JENIS_PROFESI_LABELS,
  REGISTRABLE_PROFESI,
  type RegistrableProfesi,
} from '../constants/professionLabels'
import { getApiErrorMessage } from '../services/apiClient'
import type { Keahlian } from '../types/scheduling'

export function RegisterPage() {
  const navigate = useNavigate()
  const { register, isRegistering } = useAuth()

  const [nik, setNik] = useState('')
  const [username, setUsername] = useState('')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [jenisProfesi, setJenisProfesi] = useState<RegistrableProfesi | ''>('')
  const [bidangKeahlian, setBidangKeahlian] = useState<Keahlian | ''>('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const cleanNik = nik.trim()
    const cleanUsername = username.trim()
    const cleanNama = nama.trim()
    const cleanEmail = email.trim()

    if (!/^\d{16}$/.test(cleanNik)) {
      setError('NIK harus terdiri dari 16 digit angka.')
      return
    }
    if (!cleanNama || cleanUsername.length < 3 || !cleanEmail) {
      setError('Mohon lengkapi Nama Lengkap, Username (min. 3 karakter), dan Email.')
      return
    }
    if (password.length < 8) {
      setError('Password minimal 8 karakter.')
      return
    }
    if (!jenisProfesi) {
      setError('Mohon pilih Jenis Profesi.')
      return
    }
    if (!bidangKeahlian) {
      setError('Mohon pilih Bidang Keahlian.')
      return
    }
    setError('')

    try {
      const user = await register({
        nik: cleanNik,
        username: cleanUsername,
        nama: cleanNama,
        email: cleanEmail,
        password,
        jenisProfesi,
        bidangKeahlian,
      })
      navigate(getDefaultRouteForRole(user.role), { replace: true })
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, 'Gagal mendaftarkan akun.'))
    }
  }

  return (
    <MobileShell bgWhite>
      <MobileHeader title="Daftar Akun" backTo="/login" />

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
              maxLength={16}
              value={nik}
              onChange={(e) => setNik(e.target.value)}
              placeholder="NIK (16 digit sesuai KTP)"
              disabled={isRegistering}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
            />

            <input
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama Lengkap"
              disabled={isRegistering}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
            />

            <input
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              disabled={isRegistering}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
            />

            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              disabled={isRegistering}
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
            />

            <select
              value={jenisProfesi}
              onChange={(e) => {
                setJenisProfesi(e.target.value as RegistrableProfesi | '')
                setBidangKeahlian('')
              }}
              disabled={isRegistering}
              required
              aria-label="Jenis Profesi"
              className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
            >
              <option value="" disabled>
                Jenis Profesi
              </option>
              {REGISTRABLE_PROFESI.map((profesi) => (
                <option key={profesi} value={profesi}>
                  {JENIS_PROFESI_LABELS[profesi]}
                </option>
              ))}
            </select>

            {jenisProfesi && (
              <select
                value={bidangKeahlian}
                onChange={(e) => setBidangKeahlian(e.target.value as Keahlian | '')}
                disabled={isRegistering}
                required
                aria-label="Bidang Keahlian"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#1D74F5] focus:ring-2 focus:ring-[#1D74F5]/15 disabled:opacity-60 transition"
              >
                <option value="" disabled>
                  Bidang Keahlian
                </option>
                {BIDANG_KEAHLIAN_BY_PROFESI[jenisProfesi].map((keahlian) => (
                  <option key={keahlian} value={keahlian}>
                    {BIDANG_KEAHLIAN_LABELS[keahlian]}
                  </option>
                ))}
              </select>
            )}
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password / Kata sandi (min. 8 karakter)"
                disabled={isRegistering}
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

            <div className="pt-1">
              <button
                type="submit"
                disabled={isRegistering}
                className="w-full h-11 rounded-lg bg-[#1D74F5] hover:bg-[#1663D6] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-sm transition"
              >
                {isRegistering ? 'Mendaftarkan...' : 'Daftar Sekarang'}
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

