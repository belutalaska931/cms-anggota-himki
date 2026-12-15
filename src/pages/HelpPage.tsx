import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Award,
  BarChart3,
  Building2,
  ChevronDown,
  Landmark,
  Layers,
  LifeBuoy,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { isSuperadminRole } from '../lib/backupRestore'
import { useAuth } from '../context/AuthContext'
import { ROLE_LABELS } from '../types'
import type { UserRole } from '../types'

interface GuideItem {
  q: string
  a: ReactNode
}

interface GuideTab {
  id: string
  label: string
  icon: typeof ShieldCheck
  items: GuideItem[]
}

const Steps = ({ children }: { children: ReactNode }) => (
  <ol className="list-decimal space-y-1.5 pl-5">{children}</ol>
)

const Bullets = ({ children }: { children: ReactNode }) => (
  <ul className="list-disc space-y-1.5 pl-5">{children}</ul>
)

function buildMemberTabs(): GuideTab[] {
  return [
    {
      id: 'member-profile',
      label: '1. Profil Perusahaan (18 Butir)',
      icon: Building2,
      items: [
        {
          q: 'Cara melengkapi profil perusahaan 18 butir (6 Tab) & menaikkan Skor Kelengkapan Data',
          a: (
            <Steps>
              <li>
                Buka menu <strong>Profil Perusahaan &amp; KTA Saya</strong> di sidebar kiri. Di bagian atas tersedia indikator <strong>Skor Kelengkapan Data (0–100%)</strong> beserta daftar data yang belum terisi.
              </li>
              <li>
                Gulir ke bagian <strong>Pembaruan Profil Perusahaan (6 Tab)</strong>: lengkapi data dasar perusahaan, alamat Kantor/Pabrik/Showroom, data Pimpinan/PIC dan pasar ekspor, bidang usaha/bahan baku/kapasitas produksi, dokumen legalitas/sertifikasi/foto produk (maksimal 4 foto), serta tab ke-6 <strong>Program &amp; Iuran</strong> untuk melihat status iuran tahunan dan menambahkan catatan riwayat partisipasi pameran/pelatihan HIMKI.
              </li>
              <li>
                Anda dapat mengisi dan menyimpan data secara bertahap kapan saja tanpa harus melengkapi seluruh kolom sekaligus, lalu klik <strong>Simpan Perubahan Profil</strong>.
              </li>
            </Steps>
          ),
        },
        {
          q: 'Mengapa beberapa kolom bertanda gembok dan tidak bisa diubah?',
          a: (
            <Bullets>
              <li>
                Kolom resmi keanggotaan — yaitu <strong>Nomor KTA</strong>, <strong>Wilayah DPD</strong>, <strong>Status Keanggotaan</strong>, <strong>Status Iuran Tahunan</strong>, <strong>Tahun Iuran Terakhir</strong>, <strong>Tanggal Terbit KTA</strong>, dan <strong>Masa Berlaku</strong> — dikunci demi menjaga keabsahan data resmi asosiasi.
              </li>
              <li>
                Jika ada pembaruan iuran tahunan, perpanjangan KTA, atau perubahan wilayah DPD, silakan hubungi <strong>Sekretariat DPD</strong> atau <strong>DPP HIMKI</strong> melalui menu <strong>Advokasi &amp; Helpdesk</strong> atau email{' '}
                <a
                  href="mailto:info@himki.id"
                  className="font-semibold underline"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  info@himki.id
                </a>
                .
              </li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'member-kta',
      label: '2. KTA Digital, Tampilan & Password',
      icon: Award,
      items: [
        {
          q: 'Cara mengunduh Kartu Tanda Anggota (KTA) Digital & mengecek keaslian QR',
          a: (
            <Steps>
              <li>
                Pada halaman <strong>Profil Perusahaan &amp; KTA Saya</strong>, periksa pratinjau KTA Digital perusahaan Anda di panel kanan atas.
              </li>
              <li>
                Klik tombol <strong>Unduh PDF KTA Digital</strong> untuk menyimpan file PDF terproteksi siap cetak beresolusi tinggi.
              </li>
              <li>
                Setiap KTA memiliki <strong>Kode QR permanen</strong>. Anda, calon pembeli, atau mitra bisnis dapat memindai QR tersebut atau menekan <strong>Uji Verifikasi QR</strong> untuk membuktikan keaslian keanggotaan HIMKI secara daring.
              </li>
            </Steps>
          ),
        },
        {
          q: 'Cara mengganti Mode Gelap, Tema Warna Aksen, dan Password Akun',
          a: (
            <Bullets>
              <li>
                Klik nama/foto profil Anda di <strong>pojok kanan atas</strong>, lalu pilih <strong>Tampilan &amp; Tema</strong> untuk mengatur Mode Terang, Mode Gelap, atau Otomatis (mengikuti jam lokal) serta memilih salah satu dari <strong>5 Tema Warna Aksen</strong>.
              </li>
              <li>
                Untuk mengganti kata sandi secara mandiri, klik <strong>Pengaturan &amp; Password</strong> pada menu pojok kanan atas, masukkan password baru (minimal 8 karakter), lalu klik <strong>Simpan Password Baru</strong>.
              </li>
              <li>
                Jika lupa kata sandi saat login atau perusahaan berganti email PIC resmi, silakan hubungi Sekretariat DPD/DPP HIMKI.
              </li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'member-helpdesk',
      label: '3. Advokasi & Helpdesk',
      icon: LifeBuoy,
      items: [
        {
          q: 'Cara menyampaikan pengaduan atau aspirasi & memantau penanganannya',
          a: (
            <Steps>
              <li>
                Buka menu <strong>Advokasi &amp; Helpdesk</strong> yang tersedia langsung di sidebar kiri, tepat di bawah <em>Profil Perusahaan &amp; KTA Saya</em>.
              </li>
              <li>
                Pada tab <strong>Buat Pengaduan / Aspirasi Baru</strong>, pilih kategori masalah (misalnya <em>Regulasi &amp; SVLK / V-Legal</em>, <em>Bahan Baku</em>, atau <em>Ekspor &amp; Kepabeanan</em>), pilih tingkat prioritas (<strong>Normal</strong> atau <strong>Mendesak</strong>), tuliskan judul, kronologi, serta tautan bukti pendukung bila ada, lalu klik <strong>Kirim Tiket Aspirasi</strong>.
              </li>
              <li>
                Buka tab <strong>Riwayat Tiket Saya</strong> untuk memantau kode tiket otomatis, status penanganan (<em>Menunggu Respon DPD → Ditangani DPD → Dieskalasi ke DPP → Selesai</em>), serta tanggapan resmi dari pengurus DPD &amp; DPP HIMKI.
              </li>
            </Steps>
          ),
        },
      ],
    },
  ]
}

function buildStaffTabs(role?: UserRole): GuideTab[] {
  const isSuperadmin = isSuperadminRole(role)
  const isAdminPusat = role === 'admin_pusat'
  const isAdminDpd = role === 'admin_dpd'
  const isPusat = isSuperadmin || isAdminPusat

  const activeBoxClass =
    'rounded-xl border-2 p-4 shadow-sm dark:bg-[#0D1917]/80'
  const normalBoxClass =
    'rounded-xl border border-slate-200 bg-[#F7F8F6] p-4 dark:border-[#1F3834] dark:bg-[#0D1917]'

  // 1. TAB HAK AKSES (disaring ketat sesuai peran)
  const roleItems: GuideItem[] = []

  if (isAdminDpd) {
    roleItems.push(
      {
        q: 'Ruang lingkup tugas & hak akses Admin DPD Wilayah',
        a: (
          <div
            className={activeBoxClass}
            style={{
              borderColor: 'var(--accent-primary)',
              backgroundColor: 'var(--accent-soft)',
            }}
          >
            <div className="font-bold text-slate-900 dark:text-white">Admin DPD Wilayah</div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              Anda memiliki wewenang penuh untuk mengelola data perusahaan anggota, data ekspor, mengubah beberapa data sekaligus, mengunggah data massal (Excel/CSV), mengunduh laporan Excel/CSV, mencetak KTA Digital, mengelola direktori <strong>Youth HIMKI</strong>, menangani <strong>Helpdesk &amp; Aspirasi</strong>, serta memperbarui profil SK, aset showroom, dan program daerah khusus di <strong>wilayah DPD Anda</strong>.
            </p>
          </div>
        ),
      },
      {
        q: 'Cara menangani perusahaan anggota yang mengundurkan diri atau tidak aktif',
        a: (
          <Bullets>
            <li>
              Jika ada perusahaan anggota yang mengundurkan diri atau masa berlaku keanggotaannya telah berakhir, cukup ubah status keanggotaannya menjadi <strong>Non-Aktif</strong> melalui tombol <strong>Edit</strong> atau fitur <strong>Ubah Beberapa Data Sekaligus</strong>.
            </li>
            <li>
              Dengan menggunakan status <strong>Non-Aktif</strong>, riwayat keanggotaan perusahaan dan catatan keabsahan KTA Digital tetap tercatat rapi di sistem.
            </li>
          </Bullets>
        ),
      },
    )
  } else if (isAdminPusat) {
    roleItems.push(
      {
        q: 'Peran & wewenang Admin Sekretariat DPP dan Admin DPD Wilayah',
        a: (
          <div className="grid gap-3 md:grid-cols-2">
            <div
              className={activeBoxClass}
              style={{
                borderColor: 'var(--accent-primary)',
                backgroundColor: 'var(--accent-soft)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-slate-900 dark:text-white">Admin Sekretariat DPP</strong>
                <span className="badge-accent rounded-full px-2 py-0.5 text-[10px] font-bold">
                  Peran Anda
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                Mengelola data anggota seluruh 18 DPD secara nasional: memantau Dashboard &amp; Peta 18 DPD, menambah/mengedit/memverifikasi anggota, mengubah beberapa data sekaligus, mengunggah data massal (Excel/CSV), mengunduh laporan CSV/Excel, mencetak KTA Digital, mengelola <strong>Youth HIMKI</strong> (termasuk Export PDF A4), <strong>Tata Kelola 18 DPD</strong>, serta menindaklanjuti eskalasi <strong>Helpdesk</strong> tingkat DPP.
              </p>
            </div>

            <div className={normalBoxClass}>
              <strong className="text-slate-900 dark:text-white">Admin DPD Wilayah</strong>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Mengelola data anggota, Youth HIMKI, Helpdesk, dan Tata Kelola khusus pada wilayah DPD miliknya sendiri. Pilihan wilayah DPD otomatis terkunci sesuai penugasan wilayah masing-masing.
              </p>
            </div>
          </div>
        ),
      },
      {
        q: 'Cara menangani perusahaan anggota yang mengundurkan diri atau tidak aktif',
        a: (
          <Bullets>
            <li>
              Apabila ada anggota yang mengundurkan diri atau masa berlaku KTA-nya berakhir, ubah kolom <strong>Status Keanggotaan</strong> menjadi <strong>Non-Aktif</strong> melalui tombol <strong>Edit</strong> atau <strong>Ubah Beberapa Data Sekaligus</strong>.
            </li>
            <li>
              Data tidak perlu dihapus agar sejarah keanggotaan dan hasil pemindaian Kode QR KTA tetap akurat saat dicek oleh pihak luar.
            </li>
          </Bullets>
        ),
      },
    )
  } else {
    // Superadmin IT — tampilkan seluruh 3 peran + kewenangan eksklusif
    roleItems.push(
      {
        q: 'Perbandingan wewenang Superadmin IT, Admin Sekretariat DPP, dan Admin DPD Wilayah',
        a: (
          <div className="grid gap-3 md:grid-cols-3">
            <div
              className={activeBoxClass}
              style={{
                borderColor: 'var(--accent-primary)',
                backgroundColor: 'var(--accent-soft)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <strong className="text-slate-900 dark:text-white">Superadmin IT</strong>
                <span className="badge-accent rounded-full px-2 py-0.5 text-[10px] font-bold">
                  Peran Anda
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                Akses penuh seluruh 18 DPD, <strong>Manajemen Akun Admin</strong>, <strong>Riwayat Aktivitas</strong>, <strong>Sinkronisasi Data ke Website himki.id</strong>, <strong>Backup &amp; Restore Data Keseluruhan</strong>, serta satu-satunya peran yang berwenang melakukan <strong>penghapusan permanen</strong> dan <strong>Reset &amp; Ganti Seluruh Data 1 DPD</strong>.
              </p>
            </div>

            <div className={normalBoxClass}>
              <strong className="text-slate-900 dark:text-white">Admin Sekretariat DPP</strong>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Mengelola data anggota seluruh 18 DPD, Youth HIMKI, Tata Kelola 18 DPD, dan eskalasi Helpdesk tanpa akses hapus permanen, manajemen akun, riwayat aktivitas, maupun backup sistem.
              </p>
            </div>

            <div className={normalBoxClass}>
              <strong className="text-slate-900 dark:text-white">Admin DPD Wilayah</strong>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Fokus mengelola data anggota, Youth HIMKI, Helpdesk, dan Tata Kelola khusus wilayah DPD miliknya (pilihan DPD terkunci otomatis, tanpa akses hapus permanen anggota).
              </p>
            </div>
          </div>
        ),
      },
      {
        q: 'Kebijakan penghapusan permanen data anggota & keabsahan Kode QR KTA',
        a: (
          <Bullets>
            <li>
              <strong>Hapus Permanen Khusus Superadmin IT:</strong> Agar Kode QR pada KTA Digital yang sudah tercetak tetap dapat diverifikasi, penghapusan permanen data anggota (satuan, massal, maupun Reset Total 1 DPD) hanya dibuka untuk <strong>Superadmin IT</strong>.
            </li>
            <li>
              <strong>Gunakan Status Non-Aktif untuk operasional rutin:</strong> Untuk anggota yang mengundurkan diri atau masa berlakunya berakhir, pengurus cukup mengubah status menjadi <strong>Non-Aktif</strong>.
            </li>
          </Bullets>
        ),
      },
      {
        q: 'Manajemen Akun Admin, Riwayat Aktivitas, Sinkronisasi Website & Backup Data',
        a: (
          <Bullets>
            <li>
              <strong>Tambah &amp; Kelola Akun Pengurus:</strong> Buka menu <em>Manajemen Admin DPD</em> → klik <strong>Tambah User</strong> untuk membuat akun baru dengan peran Admin DPD, Admin Sekretariat DPP, atau Superadmin IT, serta gunakan <strong>Reset Password</strong> bila pengurus lupa kata sandi.
            </li>
            <li>
              <strong>Riwayat Aktivitas:</strong> Pantau 50 perubahan data terbaru yang dilakukan oleh pengurus pada panel Riwayat Aktivitas di halaman <em>Manajemen Admin DPD</em>.
            </li>
            <li>
              <strong>Sinkronisasi Data ke Website himki.id:</strong> Di halaman <em>Data Anggota</em>, klik tombol <strong>Export JSON Wix CMS</strong> untuk mengunduh berkas sinkronisasi direktori website publik <em>himki.id</em>.
            </li>
            <li>
              <strong>Backup &amp; Restore Data Keseluruhan:</strong> Buka menu <strong>Profil Saya → Tab Backup &amp; Restore</strong> untuk mengunduh cadangan penuh seluruh database (18 DPD, Anggota, Youth HIMKI, dan Helpdesk) dalam satu berkas serta memulihkannya kembali dengan konfirmasi ganda.
            </li>
          </Bullets>
        ),
      },
    )
  }

  // 2. TAB DASHBOARD
  const dashboardItems: GuideItem[] = [
    {
      q: 'Membaca 4 Kartu Ringkasan Utama & Verifikasi Cepat',
      a: (
        <Bullets>
          <li>
            <strong>Total Anggota Terdaftar</strong> dan <strong>Total Anggota Aktif</strong> otomatis menyesuaikan cakupan Anda
            {isAdminDpd ? ' di wilayah DPD Anda.' : ' (seluruh 18 DPD secara nasional).'}
          </li>
          <li>
            <strong>Komposisi UMKM &amp; UKM</strong> menampilkan jumlah gabungan beserta rincian tiap skala usaha.
          </li>
          <li>
            <strong>Menunggu Verifikasi</strong> menampilkan jumlah perusahaan yang masih perlu ditinjau. Klik kartu ini untuk langsung membuka daftar perusahaan tersebut di halaman Data Anggota.
          </li>
        </Bullets>
      ),
    },
  ]

  if (isPusat) {
    dashboardItems.push({
      q: 'Menggunakan Peta Sebaran 18 DPD & Zoom Pulau Jawa',
      a: (
        <Steps>
          <li>
            Gunakan tombol <strong>Tampilan Klaster Nasional</strong> untuk melihat sebaran seluruh 18 DPD dari Aceh hingga Sulawesi Tengah, atau klik <strong>Zoom Pulau Jawa (11 DPD)</strong> agar wilayah di Pulau Jawa tampak lebih lega dan mudah diklik.
          </li>
          <li>
            Klik pin wilayah DPD manapun untuk menyorot grafik batang yang sama dan menampilkan rincian total anggota, status Aktif/Pending, skala usaha, serta badan usaha di panel kanan.
          </li>
          <li>
            Klik <strong>Lihat Daftar Anggota →</strong> untuk langsung melompat ke tabel Data Anggota terfilter DPD tersebut, atau klik <strong>Reset ke Nasional</strong> untuk kembali ke tampilan nasional.
          </li>
        </Steps>
      ),
    })
  }

  dashboardItems.push({
    q: 'Membaca Grafik Orientasi Pasar (Eksportir vs Lokal) & Tabel Eksportir',
    a: (
      <Bullets>
        <li>
          Tiga grafik lingkaran menampilkan proporsi <strong>Skala Usaha</strong>, <strong>Badan Usaha</strong>, dan <strong>Orientasi Pasar (Eksportir vs Pasar Lokal)</strong> lengkap dengan perkiraan total nilai ekspor per tahun (USD).
        </li>
        {isPusat && (
          <li>
            Seluruh grafik dan tabel eksportir otomatis mengikuti wilayah DPD yang sedang dipilih di peta (atau angka Nasional jika tidak ada DPD yang dipilih).
          </li>
        )}
        <li>
          Tabel <strong>Rincian Anggota Eksportir</strong> diurutkan dari nilai ekspor terbesar lengkap dengan daftar negara tujuan ekspor.
        </li>
      </Bullets>
    ),
  })

  // 3. TAB DATA ANGGOTA & EKSPOR
  const memberMgmtItems: GuideItem[] = [
    {
      q: 'Menambah atau mengedit data perusahaan & perapian otomatis',
      a: (
        <Steps>
          <li>
            Buka menu <strong>Data Anggota</strong> → klik <strong>Tambah Anggota</strong> (atau klik ikon pensil pada baris perusahaan untuk mengubah data).
          </li>
          <li>
            <strong>Perapian Nama Perusahaan Otomatis:</strong> Penulisan nama perusahaan dirapikan otomatis ke huruf kapital dan disesuaikan dengan awalan badan usaha (<code>PT.</code>, <code>CV.</code>, <code>UD.</code>, atau <code>KOPERASI</code>) agar tidak terjadi penulisan ganda.
          </li>
          <li>
            <strong>Alamat Website &amp; Katalog:</strong> Cukup ketik alamat domain seperti <code>contohusaha.co.id</code>; awalan tautan ditambahkan otomatis.
          </li>
          <li>
            <strong>Unggah Logo &amp; Dokumen PDF:</strong> Logo perusahaan otomatis diperkecil agar ringan, sedangkan berkas legalitas PDF dibatasi maksimal <strong>500 KB</strong>.
          </li>
        </Steps>
      ),
    },
    {
      q: 'Mengisi Data Orientasi Pasar & Ekspor',
      a: (
        <Steps>
          <li>
            Di formulir Tambah/Edit Anggota, pilih orientasi <strong>Pasar Lokal (Domestik)</strong> atau <strong>Eksportir (Ekspor ke Luar Negeri)</strong>.
          </li>
          <li>
            Jika memilih <strong>Eksportir</strong>, klik pilihan cepat negara tujuan utama (Amerika Serikat, Jepang, Jerman, Belanda, dst.) atau ketik nama negara lain lalu tekan <strong>Enter</strong>.
          </li>
          <li>
            Isi rata-rata nilai ekspor per tahun (USD). Di halaman <em>Data Anggota</em>, gunakan filter <strong>Semua Orientasi</strong> untuk menyaring khusus Eksportir atau Pasar Lokal.
          </li>
        </Steps>
      ),
    },
    {
      q: 'Mencatat Status Iuran Tahunan & Riwayat Partisipasi Program Nasional',
      a: (
        <Steps>
          <li>
            Buka formulir <strong>Tambah / Edit Anggota</strong> lalu pilih tab <strong>6. Program &amp; Iuran</strong>.
          </li>
          <li>
            Pilih <strong>Status Iuran Tahunan</strong> (<em>Lunas</em>, <em>Menunggu Pembayaran</em>, <em>Menunggak</em>, atau <em>Belum Terdata</em>) dan isi tahun iuran terakhir.
          </li>
          <li>
            Pada bagian <strong>Log Partisipasi Program Nasional</strong>, pilih kegiatan (<em>IFEX</em>, <em>Trade Expo Indonesia (TEI)</em>, <em>HIMKI Academy</em>, <em>Furniture Bootcamp</em>, <em>Kurasi / PKE LPEI</em>, <em>Misi Dagang / Pameran Luar Negeri</em>, atau <em>Lainnya</em>), masukkan tahun dan peran perusahaan, lalu klik <strong>Tambah Log</strong>.
          </li>
          <li>
            Gunakan filter <strong>Semua Partisipasi</strong> di halaman <em>Data Anggota</em> untuk menyaring perusahaan yang sudah atau belum pernah mengikuti program tertentu.
          </li>
        </Steps>
      ),
    },
    {
      q: 'Panduan Aktivasi Portal Mandiri untuk Perusahaan Anggota',
      a: (
        <Steps>
          <li>
            Pastikan perusahaan sudah memiliki <strong>Nomor KTA</strong> dan <strong>Email Perusahaan</strong> yang benar di halaman Data Anggota.
          </li>
          <li>
            Arahkan PIC perusahaan membuka <code>anggota.himki.id</code> → klik <strong>Anggota HIMKI? Aktivasi Akun Perusahaan →</strong>, lalu masukkan Nomor KTA, Email Perusahaan terdaftar, dan kata sandi baru (minimal 8 karakter).
          </li>
          <li>
            Klik ikon mata (<strong>Detail</strong>) pada baris perusahaan untuk melihat apakah perusahaan tersebut <strong>Sudah Aktivasi Akun</strong> atau <strong>Belum Aktivasi</strong>.
          </li>
          {isSuperadmin && (
            <li>
              <strong>Reset Ikatan Akun:</strong> Bila perusahaan berganti email PIC, perbarui email perusahaan lalu tekan tombol <strong>Reset Ikatan Akun</strong> di jendela Detail Anggota agar PIC baru dapat melakukan aktivasi ulang.
            </li>
          )}
        </Steps>
      ),
    },
  ]

  // 4. TAB UBAH MASSAL & UNGGAH EXCEL/CSV
  const bulkItems: GuideItem[] = [
    {
      q: 'Ubah Beberapa Data Sekaligus di Tabel Anggota',
      a: (
        <Steps>
          <li>
            Pada tabel <strong>Data Anggota</strong>, centang kotak di sebelah kiri beberapa perusahaan yang ingin diubah bersamaan (atau centang kotak paling atas untuk memilih semua baris di halaman tersebut).
          </li>
          <li>
            Bilah aksi akan muncul di bagian bawah layar. Klik <strong>Edit Massal</strong>, lalu centang kolom yang ingin diseragamkan (misalnya <em>Status Keanggotaan</em>, <em>Skala Usaha</em>,
            {isPusat ? ' Wilayah DPD,' : ''} atau <em>Masa Berlaku KTA</em>).
          </li>
          {isSuperadmin && (
            <li>
              Khusus Superadmin IT, tersedia pula tombol <strong>Hapus Terpilih</strong> dengan konfirmasi ketik <code>HAPUS</code> untuk menghapus beberapa data sekaligus secara permanen.
            </li>
          )}
        </Steps>
      ),
    },
    {
      q: 'Unggah Data Massal (Excel/CSV) untuk Menambah & Memperbarui Data',
      a: (
        <Steps>
          <li>
            Klik tombol <strong>Import CSV</strong> → klik <strong>Download Template CSV</strong> agar susunan kolom sudah sesuai standar.
          </li>
          <li>
            Isi data di Microsoft Excel (pisahkan beberapa negara ekspor dengan tanda titik koma <code>;</code>), lalu simpan sebagai <strong>CSV UTF-8</strong>.
          </li>
          <li>
            Unggah file tersebut. Sistem otomatis memeriksa setiap baris dan memberi tanda <strong>Data Baru</strong> atau <strong>Update Data Lama</strong> (berdasarkan Nomor KTA) sehingga Anda bisa mengecek hasilnya sebelum disimpan.
          </li>
        </Steps>
      ),
    },
  ]

  if (isSuperadmin) {
    bulkItems.push({
      q: 'Reset & Ganti Seluruh Data 1 DPD (Khusus Rekonsiliasi Penuh)',
      a: (
        <Steps>
          <li>
            Gunakan mode ini hanya apabila seluruh daftar anggota lama di satu wilayah DPD ingin diganti total dengan berkas rekonsiliasi terbaru.
          </li>
          <li>
            Pilih <strong>Mode 2: Reset &amp; Ganti Total Satu DPD</strong> di bagian atas jendela unggah CSV, lalu pilih wilayah DPD tujuan.
          </li>
          <li>
            Unggah berkas CSV, periksa pratinjau validasi, lalu ketik <code>GANTI DATA</code> untuk menjalankan penggantian penuh.
          </li>
        </Steps>
      ),
    })
  }

  // 5. TAB KTA DIGITAL, PRIVASI & TAMPILAN
  const ktaAppearanceItems: GuideItem[] = [
    {
      q: 'Mencetak Kartu Tanda Anggota (KTA) Digital PDF',
      a: (
        <Steps>
          <li>
            Pastikan <strong>Tanggal Terbit KTA</strong> sudah terisi pada formulir Edit Anggota (tanggal berlaku sampai otomatis dihitung +4 tahun).
          </li>
          <li>
            Pada baris perusahaan di tabel Data Anggota, klik ikon medali (<strong>Lihat KTA</strong>).
          </li>
          <li>
            Periksa tampilan kartu resmi HIMKI, lalu klik <strong>Download PDF KTA</strong> untuk mengunduh berkas PDF siap cetak.
          </li>
        </Steps>
      ),
    },
    {
      q: 'Menggunakan Mode Privasi saat Rapat atau Berbagi Layar',
      a: (
        <Bullets>
          <li>
            Klik tombol ikon mata <strong>Privacy Mode</strong> di bar atas kanan sebelum membagikan layar saat presentasi atau rapat daring.
          </li>
          <li>
            Email perusahaan dan nomor telepon kontak otomatis disamarkan sebagian (contoh: <code>0812-XXXX-8899</code>) agar data pribadi anggota tetap terlindungi.
          </li>
        </Bullets>
      ),
    },
    {
      q: 'Mengatur Mode Terang/Gelap, Tema Warna Aksen, Foto Profil, & Kata Sandi',
      a: (
        <Steps>
          <li>
            Klik nama/foto profil Anda di pojok kanan atas untuk membuka menu akun.
          </li>
          <li>
            Pilih <strong>Tampilan &amp; Tema</strong> (atau tab <strong>Tampilan</strong> di halaman Profil) untuk memilih mode layar <strong>Terang</strong>, <strong>Gelap</strong>, atau <strong>Otomatis (Ikuti Jam)</strong> (Terang pukul 06.00–17.59 &amp; Gelap pukul 18.00–05.59), serta memilih salah satu dari <strong>5 Tema Warna Aksen</strong> favorit Anda.
          </li>
          <li>
            Pilih tab <strong>Profil Saya</strong> untuk mengganti foto profil atau memperbarui nama lengkap, dan tab <strong>Keamanan &amp; Password</strong> untuk mengganti kata sandi baru (minimal 8 karakter).
          </li>
          <li>
            Data di portal tersimpan sementara di browser agar perpindahan menu berlangsung cepat; cukup tekan <strong>F5</strong> (muat ulang browser) kapan saja untuk menarik pembaruan terbaru dari server.
          </li>
        </Steps>
      ),
    },
  ]

  // 6. TAB TATA KELOLA DPD
  const dpdGovItems: GuideItem[] = [
    {
      q: isAdminDpd
        ? 'Memahami Skor Kesehatan DPD & Pengelolaan Wilayah Anda'
        : 'Memahami Skor Kesehatan 18 DPD (0–100%)',
      a: (
        <Bullets>
          <li>
            {isAdminDpd
              ? 'Buka menu Tata Kelola DPD Saya di sidebar untuk memantau skor kesehatan organisasi serta melengkapi profil SK, aset showroom, dan program pembinaan wilayah Anda.'
              : 'Buka menu Tata Kelola 18 DPD di sidebar untuk memantau ringkasan kesehatan seluruh 18 DPD secara terpusat sekaligus memperbarui data profil SK, aset showroom, maupun program daerah.'}
          </li>
          <li>
            <strong>Perhitungan Skor Kesehatan (0–100%):</strong> Terdiri dari <strong>40%</strong> rata-rata kelengkapan data anggota di DPD tersebut, <strong>30%</strong> kelengkapan profil SK (Ketua DPD, Nomor SK, Masa Bakti, Alamat Sekretariat), dan <strong>30%</strong> keaktifan organisasi (memiliki anggota aktif serta aset showroom atau program daerah).
          </li>
        </Bullets>
      ),
    },
    {
      q: 'Memahami Penanda Warna Masa Bakti SK & Pengingat Musda',
      a: (
        <Bullets>
          <li>
            <strong>Merah (Wajib Musda / Masa Bakti Habis):</strong> Masa bakti SK telah berakhir atau tersisa kurang dari <strong>90 hari (3 bulan)</strong>.
          </li>
          <li>
            <strong>Kuning (Persiapan Musda):</strong> Sisa masa bakti SK berada pada rentang <strong>90–180 hari (3–6 bulan)</strong>.
          </li>
          <li>
            <strong>Hijau (SK Aktif):</strong> Sisa masa bakti SK masih lebih dari <strong>180 hari</strong>.
          </li>
          <li>
            <strong>Abu-abu (SK Belum Diinput):</strong> Tanggal berakhir masa bakti SK belum diisi.
          </li>
        </Bullets>
      ),
    },
    {
      q: 'Mengisi Profil SK Kepengurusan, Aset Showroom, & Program Daerah',
      a: (
        <Steps>
          <li>
            {isAdminDpd
              ? 'Pada halaman Tata Kelola DPD Saya, klik tombol Edit Profil & SK untuk memperbarui data Ketua/Sekretaris DPD, sekretariat, Nomor SK, Tanggal SK, dan Masa Bakti.'
              : 'Klik baris DPD pada tabel scorecard (atau tombol Kelola) untuk membuka formulir 3 bagian: Profil & SK Kepengurusan, Aset & Showroom, dan Program Daerah.'}
          </li>
          <li>
            Catat <strong>Aset &amp; Showroom</strong> bersama/sentra daerah beserta lokasi dan status kepemilikannya, serta <strong>Program Daerah</strong> (nama kegiatan, periode, jumlah peserta, dan status <em>Terlaksana</em> / <em>Rencana</em>), lalu simpan perubahan.
          </li>
        </Steps>
      ),
    },
  ]

  // 7. TAB HELPDESK
  const helpdeskItems: GuideItem[] = [
    {
      q: isAdminDpd
        ? 'Cara menangani aspirasi anggota di wilayah DPD & eskalasi ke DPP Pusat'
        : 'Alur penanganan aspirasi berjenjang (Anggota → DPD → DPP Pusat)',
      a: (
        <Steps>
          <li>
            <strong>Tiket Masuk atau Catat Manual:</strong> Anggota dapat mengirim keluhan dari Portal Anggota, atau Anda dapat menekan <strong>+ Catat Aspirasi Anggota</strong> di menu <strong>Helpdesk &amp; Aspirasi</strong> untuk mencatat laporan yang diterima lewat WhatsApp atau telepon.
          </li>
          <li>
            <strong>Tindak Lanjut Tingkat DPD:</strong> Pengurus DPD meninjau laporan wilayahnya, mengisi <em>Catatan &amp; Tindak Lanjut DPD</em>, lalu mengubah status menjadi <strong>Ditangani DPD</strong>, <strong>Selesai</strong>, atau memilih <strong>Dieskalasi ke DPP</strong> apabila masalah memerlukan advokasi tingkat pusat.
          </li>
          {isPusat && (
            <li>
              <strong>Advokasi Tingkat DPP Pusat:</strong> Pengurus DPP memantau kartu <em>Dieskalasi ke DPP Pusat</em>, meninjau catatan dari DPD, mengisi <em>Keputusan / Advokasi Resmi DPP Pusat</em>, dan memperbarui status menjadi <strong>Ditangani DPP</strong> hingga <strong>Selesai</strong>.
            </li>
          )}
        </Steps>
      ),
    },
    {
      q: 'Membaca Angka Penanda Tiket Aktif & Penyaringan Cepat',
      a: (
        <Bullets>
          <li>
            Angka merah kecil di menu <strong>Helpdesk &amp; Aspirasi</strong> menunjukkan jumlah laporan aktif yang belum berstatus <strong>Selesai</strong>.
          </li>
          <li>
            Klik salah satu kartu ringkasan di bagian atas halaman atau gunakan kolom pencarian dan filter <em>Status</em>, <em>Kategori</em>, serta <em>Prioritas Mendesak</em> untuk menemukan tiket tertentu dengan cepat.
          </li>
        </Bullets>
      ),
    },
  ]

  // 8. TAB YOUTH HIMKI
  const youthItems: GuideItem[] = [
    {
      q: isAdminDpd
        ? 'Memantau Ringkasan & Direktori Youth HIMKI Wilayah Anda'
        : 'Memantau Ringkasan, Grafik Sebaran DPD, & Direktori Youth HIMKI',
      a: (
        <Bullets>
          <li>
            Buka menu <strong>Youth HIMKI</strong> di bawah <em>Data Anggota</em> untuk melihat 4 kartu ringkasan: <strong>Total Anggota Youth</strong>, <strong>Wilayah DPD Aktif</strong>, <strong>Pengusaha / Owner Muda</strong>, serta <strong>Generasi Penerus &amp; Perintis</strong>.
          </li>
          {isPusat ? (
            <li>
              Klik salah satu batang wilayah pada <strong>Grafik Distribusi per DPD</strong> untuk langsung menyaring tabel direktori berdasarkan DPD tersebut.
            </li>
          ) : (
            <li>
              Banner ringkasan di bagian atas menampilkan rekap khusus anggota Youth di wilayah DPD Anda beserta komposisi kategorinya.
            </li>
          )}
          <li>
            <strong>Kontak Langsung:</strong> Klik tombol WhatsApp (format nomor otomatis disesuaikan ke tautan WhatsApp) atau tombol Instagram <code>@akun</code> pada kolom Kontak untuk langsung terhubung dengan anggota Youth.
          </li>
        </Bullets>
      ),
    },
    {
      q: 'Menambah, Mengedit, Unggah Excel/CSV, serta Unduh CSV & PDF (A4) Youth HIMKI',
      a: (
        <Steps>
          <li>
            <strong>Input Satuan:</strong> Klik <strong>+ Tambah Anggota Youth</strong> (atau ikon pensil di baris anggota untuk mengubah data). Isi Nama Lengkap, pilih DPD Wilayah
            {isAdminDpd ? ' (otomatis terkunci ke wilayah DPD Anda)' : ''}, lalu lengkapi Nama Usaha, Kategori Peran, WhatsApp, Instagram, dan Keterangan/Afiliasi.
          </li>
          <li>
            <strong>Unggah Data Massal (Excel/CSV):</strong> Klik <strong>Import CSV Youth</strong> → <strong>Unduh Template CSV</strong>, isi daftar anggota Youth di Excel, lalu unggah untuk meninjau hasil validasi sebelum disimpan.
          </li>
          <li>
            <strong>Unduh CSV &amp; Cetak PDF Resmi (A4):</strong> Klik <strong>Export CSV</strong> untuk olah data di Excel, atau klik <strong>Export PDF</strong> untuk mengunduh berkas PDF A4 berlogo HIMKI yang otomatis terurut rapi per DPD dan abjad nama sesuai filter yang sedang aktif.
          </li>
        </Steps>
      ),
    },
  ]

  return [
    {
      id: 'roles',
      label: isAdminDpd ? '1. Hak Akses Anda' : '1. Hak Akses & Peran',
      icon: ShieldCheck,
      items: roleItems,
    },
    {
      id: 'dashboard',
      label: isAdminDpd ? '2. Dashboard Wilayah' : '2. Dashboard & Peta 18 DPD',
      icon: BarChart3,
      items: dashboardItems,
    },
    {
      id: 'members',
      label: '3. Data Anggota & Ekspor',
      icon: Building2,
      items: memberMgmtItems,
    },
    {
      id: 'bulk',
      label: '4. Ubah Massal & Unggah Excel',
      icon: Layers,
      items: bulkItems,
    },
    {
      id: 'kta-appearance',
      label: '5. KTA, Privasi & Tampilan',
      icon: Award,
      items: ktaAppearanceItems,
    },
    {
      id: 'dpd-governance',
      label: isAdminDpd ? '6. Tata Kelola DPD Saya' : '6. Tata Kelola 18 DPD',
      icon: Landmark,
      items: dpdGovItems,
    },
    {
      id: 'helpdesk',
      label: '7. Helpdesk & Aspirasi',
      icon: LifeBuoy,
      items: helpdeskItems,
    },
    {
      id: 'youth',
      label: '8. Youth HIMKI',
      icon: Sparkles,
      items: youthItems,
    },
  ]
}

export default function HelpPage() {
  const { profile } = useAuth()
  const isMember = profile?.role === 'member'
  const tabs = useMemo(
    () => (isMember ? buildMemberTabs() : buildStaffTabs(profile?.role)),
    [isMember, profile?.role],
  )

  const [active, setActive] = useState(tabs[0].id)
  const [open, setOpen] = useState<string | null>(`${tabs[0].id}:${tabs[0].items[0].q}`)

  // Pastikan tab aktif tetap valid bila peran/tab berubah
  useEffect(() => {
    if (!tabs.some((t) => t.id === active)) {
      setActive(tabs[0].id)
      setOpen(`${tabs[0].id}:${tabs[0].items[0].q}`)
    }
  }, [tabs, active])

  const tab = tabs.find((t) => t.id === active) ?? tabs[0]
  const currentRoleLabel = profile ? ROLE_LABELS[profile.role] : ''

  const subtitle = isMember
    ? 'Panduan singkat melengkapi profil perusahaan 18 butir, memantau status iuran, dan mengunduh KTA Digital resmi HIMKI.'
    : profile?.role === 'admin_dpd'
      ? `Panduan penggunaan Portal Keanggotaan HIMKI khusus untuk Admin DPD Wilayah${profile.dpd?.name ? ` (${profile.dpd.name})` : ''}.`
      : profile?.role === 'admin_pusat'
        ? 'Panduan penggunaan Portal Keanggotaan HIMKI untuk operasional Admin Sekretariat DPP.'
        : 'Panduan operasional lengkap Portal Keanggotaan HIMKI untuk pengelolaan nasional, 18 DPD, dan administrasi sistem.'

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title={isMember ? 'Panduan Anggota HIMKI' : 'Petunjuk Penggunaan'}
        subtitle={subtitle}
      />

      {/* Info Peran Aktif */}
      {profile && !isMember && (
        <div
          className="card flex flex-wrap items-center justify-between gap-3 border px-4 py-3 text-xs"
          style={{
            borderColor: 'var(--accent-ring)',
            backgroundColor: 'var(--accent-soft)',
          }}
        >
          <div className="flex items-center gap-2.5 text-slate-800 dark:text-slate-100">
            <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span>
              Anda masuk sebagai <strong>{currentRoleLabel}</strong>
              {profile.role === 'admin_dpd' && profile.dpd?.name ? ` (${profile.dpd.name})` : ''}.
              Seluruh panduan di bawah ini sudah disesuaikan khusus dengan hak akses Anda.
            </span>
          </div>
        </div>
      )}

      {/* Navigasi Tab */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon
          const on = t.id === active
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActive(t.id)
                setOpen(`${t.id}:${t.items[0].q}`)
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                on
                  ? 'tab-accent-active shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#1F3834] dark:bg-[#132421] dark:text-slate-300 dark:hover:bg-[#1F3834]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Daftar Accordion */}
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
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-[#1F3834]/50"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-700 dark:border-[#1F3834] dark:text-slate-300">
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
