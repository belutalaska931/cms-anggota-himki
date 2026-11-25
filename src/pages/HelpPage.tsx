import { useState } from 'react'
import type { ReactNode } from 'react'
import { ChevronDown, Lightbulb, ShieldCheck, Upload, UserCog } from 'lucide-react'
import PageHeader from '../components/PageHeader'

interface Item {
  q: string
  a: ReactNode
}
interface Tab {
  id: string
  label: string
  icon: typeof UserCog
  badge?: string
  items: Item[]
}

const Steps = ({ children }: { children: ReactNode }) => (
  <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>
)

const tabs: Tab[] = [
  {
    id: 'admin-dpd',
    label: 'Panduan Cepat Admin DPD',
    icon: UserCog,
    items: [
      {
        q: 'Cara login',
        a: (
          <Steps>
            <li>Buka alamat CMS, lalu masukkan <strong>email</strong> dan <strong>password</strong> dari Superadmin DPP.</li>
            <li>Belum ada akun? Tidak ada pendaftaran sendiri — minta dibuatkan Superadmin DPP.</li>
            <li>Setelah masuk pertama kali, ganti password sementara di menu <strong>Pengaturan Akun</strong>.</li>
          </Steps>
        ),
      },
      {
        q: 'Menambah anggota baru',
        a: (
          <Steps>
            <li>Buka <strong>Data Anggota</strong> lalu klik <strong>Tambah Anggota</strong>.</li>
            <li>Isi semua kolom bertanda *. DPD otomatis terkunci ke wilayah Anda.</li>
            <li>Nama perusahaan akan dirapikan otomatis (huruf kapital + awalan PT/CV/UD sesuai pilihan Badan Usaha).</li>
            <li>Website/katalog cukup ketik <em>namaperusahaan.com</em>; https:// ditambahkan otomatis.</li>
            <li>Klik <strong>Tambah Anggota</strong>. Status awal sebaiknya <em>Pending Verifikasi</em> sampai DPP memverifikasi.</li>
          </Steps>
        ),
      },
      {
        q: 'Upload logo & dokumen legalitas',
        a: (
          <ul className="list-disc space-y-1.5 pl-5">
            <li><strong>Logo</strong>: PNG/JPG/WebP. Ukuran otomatis dikecilkan (maks 400×400 px) sebelum diunggah, jadi tidak perlu diedit dulu.</li>
            <li><strong>Dokumen NIB/Akta</strong>: format PDF, maksimal <strong>500 KB</strong>. Kalau lebih besar, kompres dulu lewat aplikasi kompres PDF.</li>
            <li>Dokumen bersifat privat; hanya bisa dibuka lewat tombol detail (tautan aktif 60 detik).</li>
          </ul>
        ),
      },
      {
        q: 'Mencetak KTA (PDF)',
        a: (
          <Steps>
            <li>Di tabel anggota, klik ikon <strong>medali (Lihat KTA)</strong> pada baris anggota.</li>
            <li>Pastikan <strong>Tanggal Terbit KTA</strong> sudah diisi lewat Edit Anggota (masa berlaku otomatis +4 tahun).</li>
            <li>Cek pratinjau, lalu klik <strong>Download PDF KTA</strong>. File siap cetak.</li>
          </Steps>
        ),
      },
    ],
  },
  {
    id: 'import',
    label: 'Panduan Import Data Massal',
    icon: Upload,
    items: [
      {
        q: 'Langkah import ratusan anggota sekaligus',
        a: (
          <Steps>
            <li>Di <strong>Data Anggota</strong>, klik <strong>Import CSV</strong>.</li>
            <li>Klik <strong>Download Template CSV</strong>, buka dengan Excel.</li>
            <li>Isi data mulai baris ke-3 (hapus 2 baris contoh). Jangan ubah nama kolom di baris pertama.</li>
            <li>Simpan sebagai <strong>CSV</strong> (Excel: <em>Save As → CSV UTF-8</em>). Pemisah koma atau titik koma sama-sama didukung.</li>
            <li>Upload file di modal import. Sistem mengecek tiap baris dan mencocokkan nama DPD otomatis.</li>
            <li>Perbaiki baris yang <strong>Error</strong> (lihat tab Error), upload ulang, lalu klik <strong>Import</strong>.</li>
          </Steps>
        ),
      },
      {
        q: 'Isian yang benar',
        a: (
          <ul className="list-disc space-y-1.5 pl-5">
            <li><code>badan_usaha</code>: PT, CV, UD, Koperasi, atau Lainnya.</li>
            <li><code>skala_usaha</code>: UMKM, UKM, Menengah, atau PT Besar.</li>
            <li><code>status_keanggotaan</code>: Aktif, Non-Aktif, atau Pending Verifikasi.</li>
            <li><code>dpd</code>: nama DPD sesuai daftar; Admin DPD hanya boleh mengisi wilayahnya sendiri.</li>
            <li>Mode <strong>Upsert</strong> memperbarui data bila <code>nomor_anggota</code> sudah ada — aman untuk import ulang.</li>
          </ul>
        ),
      },
    ],
  },
  {
    id: 'superadmin',
    label: 'Panduan Superadmin DPP',
    icon: ShieldCheck,
    badge: 'Khusus Superadmin',
    items: [
      {
        q: 'Menambah akun Admin DPD',
        a: (
          <Steps>
            <li>Buka <strong>Manajemen Admin DPD</strong> → klik <strong>Tambah User</strong>.</li>
            <li>Isi nama, email, password sementara, role, dan (untuk Admin DPD) wilayah DPD.</li>
            <li>Kirim email &amp; password sementara ke yang bersangkutan, minta segera ganti password.</li>
          </Steps>
        ),
      },
      {
        q: 'Reset password & pantau login',
        a: (
          <ul className="list-disc space-y-1.5 pl-5">
            <li>Klik <strong>Reset Password</strong> di baris admin; email berisi tautan reset akan dikirim.</li>
            <li>Kolom <strong>Terakhir Login</strong> membantu mengecek DPD yang belum pernah aktif.</li>
            <li>Role dan wilayah DPD bisa diubah langsung di tabel, lalu klik <strong>Simpan</strong>.</li>
          </ul>
        ),
      },
      {
        q: 'Verifikasi anggota pending',
        a: (
          <Steps>
            <li>Di Dashboard, klik kartu <strong>Menunggu Verifikasi</strong> — langsung menuju daftar Pending.</li>
            <li>Buka <strong>Detail</strong> anggota, cek dokumen legalitas.</li>
            <li>Ubah status ke <em>Aktif</em> lewat Edit, atau centang beberapa anggota dan pakai <strong>Bulk Action → Terapkan Status</strong>.</li>
          </Steps>
        ),
      },
      {
        q: 'Export JSON ke website himki.id',
        a: (
          <Steps>
            <li>Atur filter bila perlu (mis. hanya status Aktif).</li>
            <li>Klik <strong>Export JSON Wix CMS</strong> untuk mengunduh file.</li>
            <li>Impor file itu ke dataset <code>#MasterAnggotaHIMKIdataset</code> di Wix CMS.</li>
          </Steps>
        ),
      },
    ],
  },
  {
    id: 'faq',
    label: 'Tips & FAQ',
    icon: Lightbulb,
    items: [
      {
        q: 'Kenapa logo otomatis dikompres?',
        a: 'Supaya kapasitas penyimpanan hemat dan halaman tetap cepat dimuat untuk 1.700+ anggota. Hasil kompres biasanya di bawah 80 KB dengan kualitas tetap tajam.',
      },
      {
        q: 'Bagaimana memakai Privacy Mode saat rapat?',
        a: 'Klik tombol mata “Privacy Mode” di pojok kanan atas. Email dan nomor telepon PIC akan disamarkan (mis. 0812-XXXX-8899) di tabel dan detail. Klik lagi untuk menampilkan kembali.',
      },
      {
        q: 'Nama perusahaan jadi “PT. …” otomatis, kenapa?',
        a: 'Itu fitur rapikan nama: huruf kapital, spasi dibersihkan, dan awalan badan usaha disesuaikan dengan pilihan dropdown tanpa dobel “PT PT.”.',
      },
      {
        q: 'Tidak bisa login / akun belum terhubung DPD',
        a: 'Hubungi Superadmin DPP untuk reset password atau mengatur wilayah DPD akun Anda.',
      },
      {
        q: 'Tanggal KTA kosong, apakah tetap bisa dicetak?',
        a: 'Bisa, tetapi tanggalnya memakai tanggal input data. Sebaiknya isi Tanggal Terbit KTA lewat Edit Anggota agar sesuai.',
      },
    ],
  },
]

export default function HelpPage() {
  const [active, setActive] = useState(tabs[0].id)
  const [open, setOpen] = useState<string | null>(null)
  const tab = tabs.find((t) => t.id === active) ?? tabs[0]

  return (
    <div className="max-w-4xl">
      <PageHeader title="Petunjuk Penggunaan" subtitle="Panduan singkat untuk pengurus DPP dan admin 18 DPD." />

      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon
          const on = t.id === active
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActive(t.id)
                setOpen(null)
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                on
                  ? 'bg-navy text-white dark:bg-gold dark:text-navy-900'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      {tab.badge && (
        <p className="mb-3 inline-block rounded-full bg-gold-100 px-3 py-1 text-xs font-semibold text-gold-700 dark:bg-gold/20 dark:text-gold-200">
          {tab.badge}
        </p>
      )}

      <div className="space-y-3">
        {tab.items.map((item) => {
          const key = `${tab.id}:${item.q}`
          const isOpen = open === key
          return (
            <div key={key} className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : key)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                {item.q}
                <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:text-slate-300">
                  {item.a}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
