/** API shape of a schedule. Times are `HH:mm` in WIB, `tanggal` is `YYYY-MM-DD`. */
export interface ScheduleView {
  id: number;
  clientId: number;
  professionId: number;
  roomId: number;
  serviceId: number;
  tanggal: string;
  waktuMulai: string;
  waktuSelesai: string;
  status: boolean;
  client: { id: number; kodeKlien: string; nama: string };
  profession: {
    id: number;
    userId: number;
    nama: string;
    jenisProfesi: string;
    bidangKeahlian: string | null;
  };
  room: { id: number; namaRuangan: string; status: boolean };
  service: { id: number; namaLayanan: string; deskripsi: string };
}

/** One clashing schedule, as returned in a 409 body. */
export interface ScheduleConflict {
  id: number;
  /** What clashes: the same psikolog/terapis, the same room, or both. */
  bentrok: ('PSIKOLOG_TERAPIS' | 'RUANGAN')[];
  klien: string;
  psikologTerapis: string;
  ruangan: string;
  tanggal: string;
  waktuMulai: string;
  waktuSelesai: string;
}
