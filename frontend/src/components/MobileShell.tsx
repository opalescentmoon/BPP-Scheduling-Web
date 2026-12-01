import type { ReactNode } from 'react'

interface MobileShellProps {
  children: ReactNode
  bgWhite?: boolean
}

export function MobileShell({ children, bgWhite = false }: MobileShellProps) {
  return (
    <div className="min-h-dvh w-full bg-slate-200/80 dark:bg-slate-950 flex justify-center items-stretch sm:py-4">
      <div
        className={`relative w-full max-w-107.5 min-h-dvh sm:min-h-[calc(100dvh-2rem)] sm:rounded-1xl sm:shadow-[0_20px_60px_rgba(15,23,42,0.16)] sm:border sm:border-slate-200/80 dark:sm:border-slate-800 overflow-hidden flex flex-col transition-colors duration-200 ${
          bgWhite
            ? 'bg-white dark:bg-slate-900'
            : 'bg-[#F7F9FC] dark:bg-slate-900'
        }`}
      >
        {children}
      </div>
    </div>
  )
}
