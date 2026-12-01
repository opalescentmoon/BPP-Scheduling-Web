import { ArrowLeft, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

interface MobileHeaderProps {
  title: string
  variant?: 'back' | 'close'
  backTo?: string
  centered?: boolean
}

export function MobileHeader({
  title,
  variant = 'back',
  backTo,
  centered = true,
}: MobileHeaderProps) {
  const navigate = useNavigate()

  const handleBack = () => {
    if (backTo) {
      navigate(backTo)
    } else {
      navigate(-1)
    }
  }

  return (
    <header className="sticky top-0 z-20 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-4 h-14 flex items-center shrink-0">
      <button
        type="button"
        onClick={handleBack}
        aria-label={variant === 'close' ? 'Tutup' : 'Kembali'}
        className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 transition"
      >
        {variant === 'close' ? (
          <X className="w-5 h-5" />
        ) : (
          <ArrowLeft className="w-5 h-5" />
        )}
      </button>

      <h1
        className={`text-[15px] font-bold text-slate-900 dark:text-slate-100 tracking-tight ${
          centered ? 'flex-1 text-center pr-8' : 'ml-3'
        }`}
      >
        {title}
      </h1>
    </header>
  )
}
