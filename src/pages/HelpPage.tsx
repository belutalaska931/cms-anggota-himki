import { useState } from 'react'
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
import { useAuth } from '../context/AuthContext'
import { ROLE_LABELS } from '../types'
import type { UserRole } from '../types'

interface GuideItem {
  q: string
  roles?: UserRole[]
  roleBadge?: string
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
          q: 'Cara melengkapi profil perusahaan 18 butir & menaikkan Skor Kelengkapan Data',
          a: (
            <Steps>
              <li>
                Buka menu <strong>Profil Perusahaan &amp; KTA Saya</strong> di sidebar. Di bagian atas tersedia progress bar <strong>Skor Kelengkapan Data (0–100%)</strong> beserta daftar atribut yang belum dilengkapi.
              </li>
              <li>
                Gulir ke bagian <strong>Pembaruan Profil Perusahaan (5 Tab)</strong>: isi data legalitas dasar, alamat Kantor/Pabrik/Showroom, data Owner/PIC &amp; orientasi pasar ekspor, bidang usaha/bahan baku/kapasitas produksi, serta dokumen legalitas, sertifikasi, dan foto produk (maks 4 foto).
              </li>
              <li>
                Klik <strong>Simpan Perubahan Profil</strong>. Skor kelengkapan data dan tampilan KTA Digital akan langsung diperbarui.
              </li>
            </Steps>
          ),
        },
        {
          q: 'Mengapa beberapa kolom bertanda gembok (tidak bisa diubah)?',
          a: (
            <Bullets>
              <li>
                Field administratif resmi — yaitu <strong>Nomor Anggota KTA</strong>, <strong>Wilayah DPD</strong>, <strong>Status Keanggotaan</strong>, <strong>Status Iuran Tahunan</strong>, <strong>Tanggal Terbit KTA</strong>, dan <strong>Berlaku Sampai</strong> — dikunci demi menjaga validitas legalitas keanggotaan.
              </li>
              <li>
                Apabila terdapat pembaruan iuran tahunan, perpanjangan KTA, atau perubahan wilayah DPD, silakan hubungi <strong>Sekretariat DPD</strong> atau <strong>DPP HIMKI</strong> (<a href="mailto:info@himki.id" className="font-semibold text-[#0D6E62] underline dark:text-[#2DD4BF]">info@himki.id</a>).
              </li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'member-kta',
      label: '2. KTA Digital & Verifikasi QR',
      icon: Award,
      items: [
        {
          q: 'Mengunduh Kartu Tanda Anggota (KTA) Digital & menguji QR Code',
          a: (
            <Steps>
              <li>
                Pada halaman <strong>Profil Perusahaan &amp; KTA Saya</strong>, periksa pratinjau KTA Digital perusahaan Anda di panel kanan atas.
              </li>
              <li>
                Klik tombol <strong>Unduh PDF KTA Digital</strong> untuk mengunduh file PDF A5 Landscape resolusi tinggi siap cetak.
              </li>
              <li>
                Setiap KTA memiliki <strong>QR Code permanen berbasis UUID</strong>. Anda atau calon buyer/mitra dapat memindai QR tersebut atau mengklik <strong>Uji Verifikasi QR</strong> untuk mengecek keaslian keanggotaan secara publik.
              </li>
            </Steps>
          ),
        },
        {
          q: 'Ganti email PIC atau lupa kata sandi login',
          a: (
            <Bullets>
              <li>
                Jika lupa kata sandi, gunakan menu <strong>Lupa Password</strong> saat login atau hubungi Sekretariat DPP/DPD HIMKI.
              </li>
              <li>
                Jika perusahaan berganti email PIC resmi, laporkan ke Sekretariat DPP HIMKI agar <strong>Superadmin IT</strong> memperbarui email dan melakukan <strong>Reset Ikatan Akun</strong> sehingga PIC baru dapat mengaktivasi ulang akun perusahaan.
              </li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'member-helpdesk',
      label: '3. Layanan Advokasi & Helpdesk',
      icon: LifeBuoy,
      items: [
        {
          q: 'Cara mengajukan keluhan/aspirasi regulasi & memantau eskalasi DPD → DPP',
          a: (
            <Steps>
              <li>
                Di halaman <strong>Profil Perusahaan &amp; KTA Saya</strong>, buka tab <strong>Layanan Advokasi &amp; Helpdesk HIMKI</strong> lalu klik <strong>+ Ajukan Keluhan / Aspirasi Baru</strong>.
              </li>
              <li>
                Pilih kategori masalah (misal: <em>Regulasi &amp; SVLK / V-Legal</em>, <em>Bahan Baku</em>, <em>Ekspor &amp; Kepabeanan</em>, dll.), tingkat prioritas (<code>Normal</code> / <code>Mendesak</code>), isi judul, kronologi, serta tautan bukti Google Drive bila ada.
              </li>
              <li>
                Sistem otomatis menerbitkan kode tiket <code>HMK-YYYY-XXXX</code> dan meneruskannya ke <strong>DPD Wilayah</strong> Anda. Pantau status pelacakan waktu nyata (<code>Menunggu Respon DPD</code> → <code>Ditangani DPD</code> → <code>Dieskalasi ke DPP</code> → <code>Selesai</code>) beserta kotak balasan resmi DPD &amp; DPP di halaman yang sama.
              </li>
            </Steps>
          ),
        },
      ],
    },
  ]
}

function buildTabs(currentRole?: UserRole): GuideTab[] {
  if (currentRole === 'member') return buildMemberTabs()
  const roleHighlight = (role: UserRole) =>
    currentRole === role
      ? 'border-[#0D6E62] bg-teal-50/70 dark:border-[#2DD4BF] dark:bg-teal-500/15'
      : 'border-slate-200 bg-[#F7F8F6] dark:border-[#1F3834] dark:bg-[#0D1917]'

  return [
    {
      id: 'roles',
      label: '1. Hak Akses (3 Peran)',
      icon: ShieldCheck,
      items: [
        {
          q: 'Perbandingan wewenang Superadmin IT, Admin Sekretariat DPP, dan Admin DPD Wilayah',
          a: (
            <div className="grid gap-3 md:grid-cols-3">
              <div className={`rounded-xl border p-3.5 ${roleHighlight('superadmin_dpp')}`}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#08473F] dark:text-[#2DD4BF]">Superadmin IT</strong>
                  {currentRole === 'superadmin_dpp' && (
                    <span className="rounded-full bg-[#D4A338] px-2 py-0.5 text-[10px] font-bold text-[#08473F]">
                      Peran Anda
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Akses penuh seluruh 18 DPD, Peta Klaster &amp; Grafik Nasional, Manajemen Akun Admin (tambah user, ubah role/DPD, reset password), <strong>Audit Log</strong>, <strong>Export JSON Wix CMS</strong> ke <em>himki.id</em>, serta satu-satunya peran yang berwenang melakukan <strong>penghapusan permanen data anggota</strong> &amp; <strong>Reset Total 1 DPD</strong>.
                </p>
              </div>

              <div className={`rounded-xl border p-3.5 ${roleHighlight('admin_pusat')}`}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#08473F] dark:text-[#2DD4BF]">Admin Sekretariat DPP</strong>
                  {currentRole === 'admin_pusat' && (
                    <span className="rounded-full bg-[#D4A338] px-2 py-0.5 text-[10px] font-bold text-[#08473F]">
                      Peran Anda
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Kelola data anggota seluruh 18 DPD (Dashboard nasional, peta sebaran, tambah/edit/verifikasi, Bulk Edit, Import CSV Upsert, Export CSV/Excel, dan cetak PDF KTA), <strong>tanpa</strong> akses hapus permanen data anggota, Manajemen Akun, Audit Log, maupun Export JSON Wix CMS.
                </p>
              </div>

              <div className={`rounded-xl border p-3.5 ${roleHighlight('admin_dpd')}`}>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[#08473F] dark:text-[#2DD4BF]">Admin DPD Wilayah</strong>
                  {currentRole === 'admin_dpd' && (
                    <span className="rounded-full bg-[#D4A338] px-2 py-0.5 text-[10px] font-bold text-[#08473F]">
                      Peran Anda
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Fokus mengelola data anggota, orientasi ekspor, Bulk Edit, Import CSV Upsert, Export CSV/Excel, dan cetak PDF KTA khusus anggota di <strong>wilayah DPD miliknya</strong> (dropdown DPD terkunci otomatis, <strong>tanpa</strong> akses hapus permanen).
                </p>
              </div>
            </div>
          ),
        },
        {
          q: 'Kebijakan Keamanan Penghapusan Data Anggota & Validitas QR Code KTA',
          a: (
            <Bullets>
              <li>
                <strong>Hapus Permanen Khusus Superadmin IT:</strong> Demi menjaga keutuhan UUID database dan mencegah putusnya validitas QR Code pada Sertifikat KTA digital yang sudah dicetak, penghapusan permanen data anggota (hapus satuan, hapus massal, maupun Mode Reset Total DPD) hanya dapat dilakukan oleh <strong>Superadmin IT</strong> (<code>superadmin_dpp</code>).
              </li>
              <li>
                <strong>Gunakan Status Non-Aktif:</strong> Apabila terdapat anggota yang mengundurkan diri atau masa berlakunya berakhir, <strong>Admin Sekretariat DPP</strong> maupun <strong>Admin DPD</strong> cukup mengubah status keanggotaan menjadi <strong><code>Non-Aktif</code></strong> melalui tombol Edit atau <em>Bulk Edit</em> (tanpa menghapus data).
              </li>
            </Bullets>
          ),
        },
        {
          q: 'Manajemen akun, Audit Log, & Export JSON Wix CMS',
          roles: ['superadmin_dpp'],
          roleBadge: 'Khusus Superadmin IT',
          a: (
            <Bullets>
              <li>
                <strong>Tambah Akun Baru:</strong> Buka menu <em>Manajemen Admin DPD</em> → klik <strong>Tambah User</strong>. Pilih salah satu dari 3 peran (<em>Admin DPD Wilayah</em>, <em>Admin Sekretariat DPP</em>, atau <em>Superadmin IT</em>).
              </li>
              <li>
                <strong>Reset Password &amp; Audit Log:</strong> Klik <strong>Reset Password</strong> pada baris admin untuk mengirim tautan reset via email, dan pantau 50 aktivitas INSERT/UPDATE/DELETE terbaru pada panel <strong>Riwayat Aktivitas (Audit Log)</strong>.
              </li>
              <li>
                <strong>Sinkronisasi himki.id:</strong> Di halaman <em>Data Anggota</em>, gunakan tombol <strong>Export JSON Wix CMS</strong> untuk mengunduh format khusus dataset <code>#MasterAnggotaHIMKIdataset</code>.
              </li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'dashboard',
      label: '2. Dashboard & Peta 18 DPD',
      icon: BarChart3,
      items: [
        {
          q: 'Membaca 4 Kartu KPI & Verifikasi Cepat',
          a: (
            <Bullets>
              <li><strong>Total Anggota Terdaftar</strong> &amp; <strong>Total Anggota Aktif</strong> otomatis menyesuaikan cakupan peran Anda (Nasional 18 DPD untuk Pusat, atau Wilayah untuk Admin DPD).</li>
              <li><strong>Komposisi UMKM &amp; UKM</strong> menampilkan total gabungan serta rincian masing-masing skala usaha.</li>
              <li><strong>Menunggu Verifikasi</strong> menampilkan jumlah anggota berstatus <em>Pending Verifikasi</em>. Klik kartu tersebut untuk langsung membuka halaman Data Anggota yang sudah terfilter Pending.</li>
            </Bullets>
          ),
        },
        {
          q: 'Menggunakan Peta Klaster 18 DPD & Zoom Pulau Jawa',
          roles: ['superadmin_dpp', 'admin_pusat'],
          roleBadge: 'Khusus Pusat (DPP & Superadmin IT)',
          a: (
            <Steps>
              <li>Gunakan tombol <strong>Tampilan Klaster Nasional</strong> untuk melihat sebaran seluruh 18 DPD dari Aceh hingga Sulawesi Tengah, atau klik <strong>Zoom Pulau Jawa (11 DPD)</strong> agar 11 klaster DPD di Jawa terlihat lega dan mudah diklik.</li>
              <li>Klik pin wilayah atau kotak label klaster DPD manapun — pin akan berdenyut warna emas, batang DPD yang sama pada <strong>Diagram Batang Vertikal</strong> di bawah peta ikut tersorot, dan <strong>Panel Ringkasan</strong> di kanan langsung menampilkan total anggota, status Aktif/Pending, proporsi Skala Usaha, dan Badan Usaha.</li>
              <li>Klik tombol <strong>Lihat Daftar Anggota →</strong> di panel ringkasan untuk langsung melompat ke tabel Data Anggota terfilter DPD tersebut, atau klik <strong>Reset ke Nasional</strong> untuk kembali ke angka nasional.</li>
            </Steps>
          ),
        },
        {
          q: 'Membaca Grafik Orientasi Pasar (Eksportir vs Lokal) & Tabel Eksportir',
          a: (
            <Bullets>
              <li>Tiga grafik donat menampilkan <strong>Proporsi Skala Usaha</strong>, <strong>Proporsi Badan Usaha</strong>, dan <strong>Proporsi Orientasi Pasar (Eksportir vs Pasar Lokal)</strong> lengkap dengan <strong>Total Akumulasi Ekspor/Tahun (USD)</strong>.</li>
              <li>Untuk pengguna Pusat, ketiga grafik donat dan tabel <strong>Rincian Anggota Eksportir</strong> di bagian bawah otomatis mengikuti pin DPD yang sedang dipilih di peta (atau Nasional bila tidak ada yang dipilih).</li>
              <li>Tabel <strong>Rincian Anggota Eksportir</strong> diurutkan dari nilai ekspor terbesar lengkap dengan daftar badge negara tujuan ekspor.</li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'members',
      label: '3. Data Anggota & Ekspor',
      icon: Building2,
      items: [
        {
          q: 'Menambah/mengedit anggota & aturan Smart Auto-Format',
          a: (
            <Steps>
              <li>Buka menu <strong>Data Anggota</strong> → klik <strong>Tambah Anggota</strong> (atau ikon pensil di baris anggota untuk mengedit).</li>
              <li><strong>Smart Auto-Format Nama Perusahaan:</strong> Saat kolom nama selesai diisi, sistem otomatis mengubah ke <code>UPPERCASE</code>, merapikan spasi, dan menyesuaikan awalan <code>PT.</code>, <code>CV.</code>, <code>UD.</code>, atau <code>KOPERASI</code> sesuai pilihan Badan Usaha tanpa terjadi dobel (<code>PT PT.</code>).</li>
              <li><strong>Smart Auto-Format Website &amp; Katalog:</strong> Cukup ketik nama domain seperti <code>kolonitimur.co.id</code>; awalan <code>https://</code> ditambahkan otomatis.</li>
              <li><strong>Kompresi Logo &amp; Batas PDF:</strong> Logo (PNG/JPG/WebP) otomatis dikompres di browser menjadi maks <code>400×400px</code> (&lt; 80 KB). Dokumen legalitas NIB/Akta (PDF) dibatasi maksimal <strong>500 KB</strong> untuk menghemat kapasitas penyimpanan.</li>
            </Steps>
          ),
        },
        {
          q: 'Mengisi Data Orientasi Pasar & Ekspor (Negara Tujuan & Nilai USD)',
          a: (
            <Steps>
              <li>Pada form Tambah/Edit Anggota, gulir ke kotak <strong>Informasi Orientasi Pasar &amp; Ekspor</strong>.</li>
              <li>Pilih <strong>Pasar Lokal (Domestik)</strong> atau <strong>Eksportir (Ekspor ke Luar Negeri)</strong>.</li>
              <li>Jika memilih <strong>Eksportir</strong>, klik pilihan cepat <em>tag chips</em> 13 negara tujuan utama (Amerika Serikat, Jepang, Jerman, Belanda, dst.) atau ketik nama negara lain lalu tekan <strong>Enter</strong>.</li>
              <li>Isi <strong>Rata-rata Nilai Ekspor per Tahun (USD)</strong> — angka otomatis terformat ribuan (contoh: <code>USD $150.000</code>). Jika diubah kembali ke <em>Pasar Lokal</em>, daftar negara &amp; nilai ekspor otomatis direset.</li>
              <li>Di tabel Data Anggota, gunakan dropdown <strong>Semua Orientasi</strong> untuk menyaring khusus anggota <em>Eksportir</em> atau <em>Pasar Lokal</em>.</li>
            </Steps>
          ),
        },
        {
          q: 'Mencatat Status Iuran Tahunan & Log Partisipasi Program Nasional',
          a: (
            <Steps>
              <li>
                Buka modal <strong>Tambah / Edit Anggota</strong> lalu pilih tab <strong>6. Program &amp; Iuran</strong>.
              </li>
              <li>
                Atur <strong>Status Iuran Tahunan</strong> (<code>Lunas</code>, <code>Menunggu Pembayaran</code>, <code>Menunggak</code>, atau <code>Belum Terdata</code>) beserta <strong>Tahun Iuran Terakhir</strong>.
              </li>
              <li>
                Pada bagian <strong>Log Partisipasi &amp; Benefit Program Nasional</strong>, pilih cepat kategori program (<em>IFEX</em>, <em>Trade Expo Indonesia (TEI)</em>, <em>HIMKI Academy</em>, <em>Furniture Bootcamp</em>, <em>Kurasi / PKE LPEI</em>, <em>Misi Dagang / Pameran Luar Negeri</em>, atau <em>Lainnya</em>), masukkan <strong>Tahun</strong> dan <strong>Keterangan/Peran</strong> (misal: <em>Exhibitor Hall 9</em>), lalu klik <strong>Tambah Log</strong>.
              </li>
              <li>
                Badge riwayat program dan status iuran akan tampil di tabel &amp; <strong>Detail Anggota</strong>. Di halaman <em>Data Anggota</em>, gunakan dropdown <strong>Semua Partisipasi</strong> untuk menyaring anggota yang <em>Pernah Ikut Pameran/Program</em>, <em>Belum Pernah Ikut Program</em>, atau program tertentu untuk keperluan kurasi.
              </li>
            </Steps>
          ),
        },
        {
          q: 'Portal Mandiri Anggota & Panduan Uji Coba (Pilot Testing)',
          a: (
            <Steps>
              <li>
                <strong>Prasyarat Data:</strong> Pastikan perusahaan anggota yang akan mengikuti <em>pilot testing</em> sudah memiliki <strong>Nomor Anggota KTA</strong> dan <strong>Email Perusahaan</strong> (<code>email_utama</code>) yang benar di database HIMKI.
              </li>
              <li>
                <strong>Aktivasi Mandiri:</strong> Arahkan PIC perusahaan ke halaman login <code>anggota.himki.id</code> → klik <strong>Anggota HIMKI? Aktivasi Akun Perusahaan →</strong> (<code>/activate-member</code>), lalu masukkan Nomor KTA, Email Perusahaan terdaftar, dan Password baru (min. 8 karakter).
              </li>
              <li>
                <strong>Pemantauan Aktivasi di Detail Anggota:</strong> Buka ikon mata (<em>Detail</em>) pada baris anggota untuk melihat indikator <strong>Sudah Aktivasi Akun</strong> vs <strong>Belum Aktivasi</strong>.
              </li>
              <li>
                <strong>Reset Ikatan Akun (Khusus Superadmin IT):</strong> Jika perusahaan berganti email PIC atau perlu mengulang aktivasi, <strong>Superadmin IT</strong> dapat memperbarui <code>email_utama</code> lalu menekan tombol <strong>Reset Ikatan Akun</strong> di <em>Detail Anggota</em> agar akun perusahaan dapat diklaim ulang.
              </li>
            </Steps>
          ),
        },
        {
          q: 'Menonaktifkan Anggota vs Penghapusan Permanen Data',
          a: (
            <Bullets>
              <li>
                <strong>Anggota Mengundurkan Diri / Masa Berlaku Habis:</strong> <strong>Admin Sekretariat DPP</strong> maupun <strong>Admin DPD</strong> cukup mengubah kolom <strong>Status Keanggotaan</strong> menjadi <strong><code>Non-Aktif</code></strong> (via tombol Edit atau <em>Edit Massal</em>) tanpa menghapus data, agar riwayat keanggotaan dan verifikasi QR Code KTA tetap terlacak dengan akurat.
              </li>
              <li>
                <strong>Penghapusan Permanen:</strong> Tombol hapus permanen hanya tersedia untuk <strong>Superadmin IT</strong> (<code>superadmin_dpp</code>) guna melindungi keutuhan UUID dan validitas QR Code KTA digital.
              </li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'bulk',
      label: '4. Bulk Edit & Import CSV',
      icon: Layers,
      items: [
        {
          q: 'Menggunakan Floating Bulk Edit & Hapus Massal',
          a: (
            <Steps>
              <li>Pada tabel <strong>Data Anggota</strong>, centang kotak di sebelah kiri satu atau beberapa perusahaan (atau centang kotak di header tabel untuk memilih seluruh baris di halaman tersebut).</li>
              <li>Bilah melayang berwarna <strong>HIMKI Deep Teal</strong> akan muncul di bagian bawah layar.</li>
              <li>Klik <strong>Edit Massal (Bulk Edit)</strong>, lalu centang hanya kolom yang ingin diubah seragam (<em>Status Keanggotaan</em> seperti <code>Non-Aktif</code>, <em>Skala Usaha</em>, <em>Wilayah DPD</em> khusus Pusat, atau <em>Masa Berlaku KTA</em>).</li>
              <li>Tombol <strong>Hapus Terpilih</strong> (dengan konfirmasi ketik <code>HAPUS</code>) hanya tampil dan dapat dieksekusi oleh <strong>Superadmin IT</strong> demi menjaga validitas QR Code KTA digital.</li>
            </Steps>
          ),
        },
        {
          q: 'Import & Edit Massal via Excel / CSV (Mode Upsert)',
          a: (
            <Steps>
              <li>Klik tombol <strong>Import CSV</strong> → klik <strong>Download Template CSV</strong> agar urutan kolom (termasuk <code>is_ekspor</code>, <code>negara_tujuan_ekspor</code>, dan <code>nilai_ekspor_usd</code>) sesuai skema.</li>
              <li>Isi data di Excel (pisahkan beberapa negara ekspor dengan titik koma <code>;</code>), lalu simpan sebagai <strong>CSV UTF-8</strong>.</li>
              <li>Pada mode default <strong>Mode 1: Tambah &amp; Perbarui (Upsert)</strong>, sistem otomatis memeriksa database dan memberi badge <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-700">Data Baru</span> atau <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800">Update Data Lama</span> berdasarkan <code>nomor_anggota</code> sebelum disimpan.</li>
            </Steps>
          ),
        },
        {
          q: 'Mode 2: Reset & Ganti Total Satu DPD (Wipe & Replace)',
          roles: ['superadmin_dpp'],
          roleBadge: 'Khusus Superadmin IT',
          a: (
            <Steps>
              <li>Gunakan mode ini hanya bila ingin mengganti seluruh daftar anggota lama pada 1 wilayah DPD dengan file rekonsiliasi CSV terbaru (hanya tersedia untuk <strong>Superadmin IT</strong> karena menghapus data lama secara permanen).</li>
              <li>Pilih <strong>Mode 2: Reset &amp; Ganti Total Satu DPD</strong> di bagian atas modal Import CSV, lalu pilih <strong>Wilayah DPD tujuan</strong>.</li>
              <li>Unggah CSV, periksa pratinjau validasi, lalu ketik kata konfirmasi <code>GANTI DATA</code> untuk mengaktifkan tombol eksekusi merah.</li>
            </Steps>
          ),
        },
      ],
    },
    {
      id: 'kta-privacy',
      label: '5. KTA Digital, Privasi & Profil',
      icon: Award,
      items: [
        {
          q: 'Mencetak Kartu Tanda Anggota (KTA) Digital PDF',
          a: (
            <Steps>
              <li>Pastikan <strong>Tanggal Terbit KTA</strong> sudah diisi melalui Edit Anggota (tanggal <em>Berlaku Sampai</em> otomatis terisi +4 tahun).</li>
              <li>Pada baris anggota di tabel, klik ikon medali berwarna hijau toska (<strong>Lihat KTA</strong>).</li>
              <li>Periksa pratinjau kartu resmi HIMKI, lalu klik <strong>Download PDF KTA</strong> untuk mengunduh file PDF Landscape resolusi tinggi siap cetak.</li>
            </Steps>
          ),
        },
        {
          q: 'Menggunakan Privacy Mode saat Presentasi / Share Screen',
          a: (
            <Bullets>
              <li>Klik tombol ikon mata <strong>Privacy Mode</strong> di Topbar kanan atas sebelum membagikan layar saat rapat.</li>
              <li>Email perusahaan dan nomor telepon PIC akan otomatis disensor sebagian (contoh: <code>0812-XXXX-8899</code>) di tabel maupun modal detail.</li>
              <li>Status <strong>Privacy Mode</strong>, <strong>Dark Mode</strong>, dan posisi <strong>Sidebar Ciutkan</strong> tersimpan otomatis di browser Anda sehingga tidak ter-reset saat halaman dimuat ulang.</li>
            </Bullets>
          ),
        },
        {
          q: 'Mengganti Foto Profil, Nama Lengkap, & Kata Sandi',
          a: (
            <Steps>
              <li>Klik blok nama/avatar Anda di pojok kanan atas Topbar untuk membuka menu profil.</li>
              <li>Pilih <strong>Profil Saya</strong> untuk mengganti foto profil (otomatis dipotong kotak <code>256×256px</code> dan dikompres &lt; 40 KB) atau mengubah <strong>Nama Lengkap</strong>.</li>
              <li>Pilih <strong>Pengaturan</strong> untuk mengganti kata sandi baru (minimal 8 karakter).</li>
              <li>Pilih <strong>Keluar</strong> untuk mengakhiri sesi dengan aman.</li>
            </Steps>
          ),
        },
      ],
    },
    {
      id: 'dpd-governance',
      label: '6. Tata Kelola 18 DPD',
      icon: Landmark,
      items: [
        {
          q: 'Membaca Health Score DPD (0–100%) & Hak Akses Pengelolaan',
          a: (
            <Bullets>
              <li>
                Buka menu <strong>Tata Kelola 18 DPD</strong> di sidebar untuk memantau scorecard seluruh 18 DPD secara terpusat.
              </li>
              <li>
                <strong>Hak Akses:</strong> <strong>Superadmin IT</strong> dan <strong>Admin Sekretariat DPP</strong> dapat melihat sekaligus mengedit data seluruh 18 DPD. <strong>Admin DPD</strong> melihat kokpit terisolasi <strong>Tata Kelola DPD Saya</strong> khusus wilayahnya sendiri untuk mengelola profil SK, aset showroom, dan program daerah secara langsung.
              </li>
              <li>
                <strong>Formula Health Score (0–100%):</strong> Dihitung otomatis dari data riil — <strong>40%</strong> rata-rata kelengkapan data anggota DPD tersebut, <strong>30%</strong> kelengkapan profil SK (Ketua DPD, Nomor SK, Masa Bakti, Alamat Sekretariat), dan <strong>30%</strong> keaktifan organisasi (anggota aktif &gt; 0 &amp; memiliki aset showroom atau program daerah).
              </li>
            </Bullets>
          ),
        },
        {
          q: 'Memahami Tracker Masa Bakti SK & Countdown Alert Musda',
          a: (
            <Bullets>
              <li>
                <strong>Merah (Wajib Musda / Masa Bakti Habis):</strong> Tanggal berakhir masa bakti SK sudah lewat atau tersisa <strong>&lt; 90 hari (H-3 bulan)</strong>.
              </li>
              <li>
                <strong>Kuning (Persiapan Musda):</strong> Sisa masa bakti SK berada pada rentang <strong>90–180 hari (H-6 bulan)</strong>.
              </li>
              <li>
                <strong>Hijau (SK Aktif):</strong> Sisa masa bakti SK masih <strong>&gt; 180 hari</strong>.
              </li>
              <li>
                <strong>Abu-abu (SK Belum Diinput):</strong> Tanggal berakhir masa bakti SK belum diisi oleh pengurus.
              </li>
              <li>
                Klik kartu <strong>Perlu Perhatian Musda</strong> atau nama DPD di banner peringatan untuk langsung membuka detail SK dan memperbarui hasil Musda.
              </li>
            </Bullets>
          ),
        },
        {
          q: 'Mengelola Profil SK, Direktori Aset Showroom & Program Daerah DPD',
          a: (
            <Steps>
              <li>Klik baris/kartu DPD pada tabel scorecard (atau tombol <strong>Kelola</strong>) untuk membuka modal 3 bagian.</li>
              <li>
                <strong>1. Profil &amp; SK Kepengurusan:</strong> Isi nama Ketua &amp; Sekretaris DPD, alamat/email/HP sekretariat, Nomor SK DPP, Tanggal SK, dan Tanggal Berakhir Masa Bakti.
              </li>
              <li>
                <strong>2. Aset &amp; Showroom:</strong> Catat aset bersama atau sentra daerah (misal: <em>Furniparc Solo Raya</em>) lengkap dengan lokasi, status kepemilikan/kemitraan, dan keterangan.
              </li>
              <li>
                <strong>3. Program Daerah:</strong> Catat agenda pembinaan lokal DPD (nama kegiatan, periode, jumlah peserta UKM, dan status <code>Terlaksana</code> / <code>Rencana</code>), lalu klik <strong>Simpan Perubahan DPD</strong>.
              </li>
            </Steps>
          ),
        },
      ],
    },
    {
      id: 'helpdesk',
      label: '7. Helpdesk & Eskalasi',
      icon: LifeBuoy,
      items: [
        {
          q: 'Alur Eskalasi Berjenjang Helpdesk (Anggota → DPD → DPP Pusat)',
          a: (
            <Steps>
              <li>
                <strong>Masuk dari Anggota atau Catat Manual:</strong> Anggota dapat mengajukan tiket langsung dari Portal Mandiri (<code>/my-company</code>), atau pengurus DPD/DPP dapat mengklik <strong>+ Catat Aspirasi Anggota</strong> di menu <strong>Helpdesk &amp; Aspirasi</strong> untuk mencatat keluhan yang masuk via WhatsApp/telepon (kode tiket <code>HMK-YYYY-XXXX</code> otomatis terbuat).
              </li>
              <li>
                <strong>Penanganan Tingkat DPD Wilayah:</strong> <strong>Admin DPD</strong> memverifikasi tiket wilayahnya, mengisi <em>Catatan &amp; Tindak Lanjut DPD</em>, lalu mengubah status menjadi <code>Ditangani DPD</code>, <code>Selesai</code>, atau <code>Dieskalasi ke DPP</code> apabila kendala membutuhkan advokasi regulasi tingkat pusat/kementerian.
              </li>
              <li>
                <strong>Advokasi Tingkat DPP Pusat:</strong> <strong>Admin Sekretariat DPP</strong> dan <strong>Superadmin IT</strong> memantau kartu KPI <em>Dieskalasi ke DPP Pusat</em>, meninjau catatan DPD, mengisi <em>Keputusan / Advokasi Resmi DPP Pusat</em>, serta menetapkan status <code>Ditangani DPP</code> hingga <code>Selesai</code>.
              </li>
            </Steps>
          ),
        },
        {
          q: 'Indikator Badge Tiket Aktif & Filter Cepat',
          a: (
            <Bullets>
              <li>
                Angka badge merah pada menu <strong>Helpdesk &amp; Aspirasi</strong> di sidebar menunjukkan jumlah tiket aktif (belum berstatus <code>Selesai</code>) sesuai cakupan peran Anda.
              </li>
              <li>
                Klik salah satu dari 4 kartu KPI di bagian atas halaman Helpdesk atau gunakan filter <em>Status</em>, <em>Kategori</em>, <em>Prioritas Mendesak</em>, dan pencarian Kode Tiket (<code>HMK-XXXX</code>) / Nama Perusahaan untuk menyaring antrean dengan cepat.
              </li>
            </Bullets>
          ),
        },
      ],
    },
    {
      id: 'youth',
      label: '8. Youth HIMKI',
      icon: Sparkles,
      items: [
        {
          q: 'Memantau KPI, Grafik Sebaran DPD, & Direktori Youth HIMKI',
          a: (
            <Bullets>
              <li>
                Buka menu <strong>Youth HIMKI</strong> di bawah <em>Data Anggota</em> untuk memantau 4 kartu KPI: <strong>Total Anggota Youth</strong>, <strong>Wilayah DPD Aktif</strong>, <strong>Pengusaha / Owner Muda</strong>, serta <strong>Generasi Penerus &amp; Perintis</strong>.
              </li>
              <li>
                <strong>Pusat (Superadmin IT &amp; Admin DPP):</strong> Dilengkapi <strong>Grafik Batang Horizontal</strong> sebaran anggota Youth per DPD yang dapat diklik untuk langsung menyaring tabel berdasarkan wilayah DPD tertentu.
              </li>
              <li>
                <strong>Admin DPD Wilayah:</strong> Secara otomatis melihat banner ringkasan dan direktori khusus wilayah DPD miliknya.
              </li>
              <li>
                <strong>Kontak Langsung:</strong> Klik tombol WhatsApp (awalan <code>08</code> otomatis dinormalisasi ke <code>wa.me/628...</code>) atau badge Instagram <code>@username</code> pada kolom Kontak untuk komunikasi cepat.
              </li>
            </Bullets>
          ),
        },
        {
          q: 'Menambah, Mengedit, & Import / Export CSV Anggota Youth HIMKI',
          a: (
            <Steps>
              <li>
                <strong>Input Satuan:</strong> Klik <strong>+ Tambah Anggota Youth</strong> (atau ikon pensil untuk mengedit baris). Isi <em>Nama Lengkap</em> dan <em>DPD Wilayah</em> (terkunci otomatis untuk Admin DPD), lalu lengkapi <em>Perusahaan/Usaha</em>, <em>Kategori Peran</em>, <em>Nomor WhatsApp</em>, <em>Instagram</em>, dan <em>Keterangan/Afiliasi</em>.
              </li>
              <li>
                <strong>Import Massal CSV:</strong> Klik <strong>Import CSV Youth</strong> → <strong>Unduh Template CSV</strong> (kolom: <code>nama_lengkap,dpd,nama_usaha,kategori_peran,no_whatsapp,instagram,keterangan</code>). Unggah file CSV UTF-8 untuk melihat pratinjau validasi sebelum menyimpan ke database.
              </li>
              <li>
                <strong>Export CSV, Export PDF (A4) &amp; Cache Instan:</strong> Klik <strong>Export CSV</strong> untuk olah data di Excel atau <strong>Export PDF</strong> untuk mengunduh direktori resmi A4 lengkap dengan kop DPP HIMKI, header tabel berulang, dan footer penomoran halaman sesuai filter aktif. Data tersimpan di cache sesi browser agar perpindahan halaman instan dan otomatis diperbarui setelah Tambah/Edit/Hapus/Import atau klik <strong>Muat Ulang Data</strong>.
              </li>
            </Steps>
          ),
        },
      ],
    },
  ]
}

export default function HelpPage() {
  const { profile } = useAuth()
  const tabs = buildTabs(profile?.role)
  const [active, setActive] = useState(tabs[0].id)
  const [open, setOpen] = useState<string | null>(`${tabs[0].id}:${tabs[0].items[0].q}`)

  const tab = tabs.find((t) => t.id === active) ?? tabs[0]
  const currentRoleLabel = profile ? ROLE_LABELS[profile.role] : ''

  const isMember = profile?.role === 'member'

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title={isMember ? 'Panduan Anggota HIMKI' : 'Petunjuk Penggunaan'}
        subtitle={
          isMember
            ? 'Panduan singkat melengkapi profil perusahaan 18 butir, memantau status iuran, dan mengunduh KTA Digital resmi HIMKI.'
            : 'Panduan operasional lengkap CMS Database Anggota HIMKI untuk Superadmin IT, Admin Sekretariat DPP, dan Admin 18 DPD.'
        }
      />

      {/* Sorotan Peran Aktif User */}
      {profile && !isMember && (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-[#0D6E62]/30 bg-teal-50/60 px-4 py-3 text-xs dark:border-[#2DD4BF]/30 dark:bg-teal-500/10">
          <div className="flex items-center gap-2.5 text-[#08473F] dark:text-[#2DD4BF]">
            <Sparkles className="h-4 w-4 shrink-0 text-[#D4A338]" />
            <span>
              Anda login sebagai <strong>{currentRoleLabel}</strong>
              {profile.role === 'admin_dpd' && profile.dpd?.name ? ` (${profile.dpd.name})` : ''}. Panduan bertanda{' '}
              <span className="rounded-full bg-[#D4A338] px-2 py-0.5 text-[10px] font-bold text-[#08473F]">
                Sesuai Peran Anda
              </span>{' '}
              relevan langsung dengan hak akses Anda.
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
                  ? 'bg-[#0D6E62] text-white shadow-sm dark:bg-[#D4A338] dark:text-[#08473F]'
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
          const matchesUserRole = Boolean(
            profile && item.roles && item.roles.includes(profile.role),
          )
          return (
            <div key={key} className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : key)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-[#1F3834]/50"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span>{item.q}</span>
                  {item.roleBadge && (
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        matchesUserRole
                          ? 'bg-[#D4A338] text-[#08473F]'
                          : 'bg-slate-100 text-slate-600 dark:bg-[#0D1917] dark:text-slate-400'
                      }`}
                    >
                      {matchesUserRole ? `Sesuai Peran Anda · ${item.roleBadge}` : item.roleBadge}
                    </span>
                  )}
                </div>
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
