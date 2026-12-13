import {
  Role,
  SCHEDULE_STATUSES,
  type ScheduleStatus,
} from '../types/scheduling'

export interface ScheduleStatusMeta {
  value: ScheduleStatus
  label: string
  description: string
  badgeClassName: string
  barClassName: string
  optionActiveClassName: string
}

export const SCHEDULE_STATUS_META: Record<ScheduleStatus, ScheduleStatusMeta> =
  {
    SCHEDULED: {
      value: 'SCHEDULED',
      label: 'Terjadwal',
      description: 'Sesi pelayanan telah dijadwalkan dan menunggu pelaksanaan.',
      badgeClassName:
        'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 ring-1 ring-blue-200/80 dark:ring-blue-800/70',
      barClassName:
        'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300',
      optionActiveClassName:
        'border-[#1D74F5] bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-[#1D74F5]/30',
    },
    COMPLETED: {
      value: 'COMPLETED',
      label: 'Selesai',
      description: 'Sesi pelayanan telah terlaksana sesuai jadwal.',
      badgeClassName:
        'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-200/80 dark:ring-emerald-800/70',
      barClassName:
        'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300',
      optionActiveClassName:
        'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500/30',
    },
    CANCELLED: {
      value: 'CANCELLED',
      label: 'Dibatalkan',
      description:
        'Sesi dibatalkan sebelum/sesudah pelaksanaan dan slot ruang dibebaskan.',
      badgeClassName:
        'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 ring-1 ring-red-200/80 dark:ring-red-800/70',
      barClassName:
        'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400',
      optionActiveClassName:
        'border-red-500 bg-red-50/70 dark:bg-red-950/40 ring-1 ring-red-500/30',
    },
    NO_SHOW: {
      value: 'NO_SHOW',
      label: 'Tidak Hadir',
      description: 'Klien tidak hadir pada waktu sesi pelayanan yang ditentukan.',
      badgeClassName:
        'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300 ring-1 ring-orange-200/80 dark:ring-orange-800/70',
      barClassName:
        'bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300',
      optionActiveClassName:
        'border-orange-500 bg-orange-50/70 dark:bg-orange-950/40 ring-1 ring-orange-500/30',
    },
  }

export function normalizeScheduleStatus(
  raw: string | boolean | null | undefined,
): ScheduleStatus {
  if (raw === true) return 'COMPLETED'
  if (raw === false || raw === null || raw === undefined) return 'SCHEDULED'
  switch (raw) {
    case 'SCHEDULED':
    case 'BELUM_SELESAI':
    case 'PENDING':
      return 'SCHEDULED'
    case 'COMPLETED':
    case 'SELESAI':
      return 'COMPLETED'
    case 'CANCELLED':
    case 'DIBATALKAN':
      return 'CANCELLED'
    case 'NO_SHOW':
    case 'TIDAK_HADIR':
      return 'NO_SHOW'
    default:
      return (SCHEDULE_STATUSES as readonly string[]).includes(raw)
        ? (raw as ScheduleStatus)
        : 'SCHEDULED'
  }
}

/**
 * Valid manual status transitions for the signed-in role:
 * - Only ADMIN can manually update schedule status.
 * - `SCHEDULED` -> `COMPLETED` | `CANCELLED` | `NO_SHOW`
 * - `COMPLETED` -> `CANCELLED` | `NO_SHOW` (Admin correction)
 */
export function getAllowedNextStatuses(
  current: ScheduleStatus,
  role?: Role,
): ScheduleStatus[] {
  if (role !== Role.ADMIN) return []
  if (current === 'SCHEDULED') return ['COMPLETED', 'CANCELLED', 'NO_SHOW']
  if (current === 'COMPLETED') return ['CANCELLED', 'NO_SHOW']
  return []
}
