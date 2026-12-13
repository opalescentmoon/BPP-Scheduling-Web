import { SessionHistoryView } from '../components/SessionHistoryView'

export function ServiceHistoryPage() {
  return (
    <SessionHistoryView
      title="Riwayat Jadwal Pelayanan"
      backTo="/dashboard"
      showStaffFilter
    />
  )
}
