import { useEffect } from 'react'
import { AlertCircle } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import MemberHelpdeskSection from '../components/helpdesk/MemberHelpdeskSection'
import { useDataCache } from '../context/DataCacheContext'

export default function MemberHelpdeskPage() {
  const {
    myMember,
    myDpdName,
    myMemberLoading,
    myMemberHasData,
    myMemberError,
    ensureMyMemberFresh,
  } = useDataCache()

  useEffect(() => {
    ensureMyMemberFresh()
  }, [ensureMyMemberFresh])

  const showSkeleton = myMemberLoading && !myMemberHasData

  if (showSkeleton) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Advokasi & Helpdesk"
          subtitle="Sampaikan pengaduan atau aspirasi perusahaan Anda dan pantau tindak lanjut pengurus DPD & DPP HIMKI."
        />
        <div className="card space-y-3 p-6">
          <div className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
          <div className="h-44 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/60" />
        </div>
      </div>
    )
  }

  if (!myMember) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader
          title="Advokasi & Helpdesk"
          subtitle="Layanan Pengaduan & Aspirasi Anggota HIMKI"
        />
        <div className="card space-y-3 p-6 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-amber-500" />
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Data Perusahaan Belum Terhubung
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {myMemberError ??
              'Silakan hubungi Sekretariat DPD/DPP HIMKI untuk menghubungkan akun Anda ke data perusahaan sebelum mengirim tiket advokasi.'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Advokasi & Helpdesk"
        subtitle="Ajukan keluhan, kendala regulasi, atau aspirasi perusahaan dan pantau status penanganan dari pengurus DPD & DPP HIMKI."
      />
      <MemberHelpdeskSection member={myMember} dpdName={myDpdName} />
    </div>
  )
}
