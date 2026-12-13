import { SessionHistoryView } from '../../components/SessionHistoryView'

export function OwnerHistoryPage() {
  return (
    <SessionHistoryView
      title="Riwayat Jadwal Pelayanan"
      backTo="/owner"
      showStaffFilter
    />
  )
}
