import { SessionHistoryView } from '../../components/SessionHistoryView'

export function StaffHistoryPage() {
  return (
    <SessionHistoryView
      title="Riwayat Jadwal Pelayanan"
      backTo="/staff"
      showStaffFilter={false}
    />
  )
}
