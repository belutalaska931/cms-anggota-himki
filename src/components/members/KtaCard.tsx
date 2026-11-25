import { HimkiMark, Signature, Stamp } from './KtaGraphics'
import { formatIdDate } from '../../lib/kta'

export const KTA_WIDTH = 852
export const KTA_HEIGHT = 600 // rasio 1.42 : 1

interface Props {
  uid: string
  nomorAnggota: string
  namaPerusahaan: string
  pimpinan: string
  alamat: string
  dpdName: string
  issued: Date
  expires: Date
}

const TEAL = '#0D6E62'
const TEAL_LIGHT = '#7FB5AC'
const FONT = "'Inter', 'Segoe UI', Arial, sans-serif"

export default function KtaCard({ uid, nomorAnggota, namaPerusahaan, pimpinan, alamat, dpdName, issued, expires }: Props) {
  const weaveId = `weave-${uid}`
  const row = { display: 'grid', gridTemplateColumns: '150px 16px 1fr', fontSize: 15, lineHeight: 1.35, marginBottom: 4 } as const

  return (
    <div
      style={{
        position: 'relative',
        width: KTA_WIDTH,
        height: KTA_HEIGHT,
        background: '#F9F6F0',
        overflow: 'hidden',
        fontFamily: FONT,
        color: '#1f2937',
      }}
    >
      {/* Tekstur anyaman rotan sisi kanan */}
      <svg style={{ position: 'absolute', right: 0, top: 0 }} width="320" height={KTA_HEIGHT} xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id={weaveId} width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M0 9 Q4.5 3 9 9 T18 9" stroke={TEAL} strokeWidth="1.2" fill="none" opacity="0.22" />
            <path d="M0 18 Q4.5 12 9 18 T18 18" stroke={TEAL} strokeWidth="1.2" fill="none" opacity="0.22" />
            <path d="M9 0 Q15 4.5 9 9 T9 18" stroke={TEAL_LIGHT} strokeWidth="1" fill="none" opacity="0.35" />
          </pattern>
        </defs>
        <rect width="320" height={KTA_HEIGHT} fill={`url(#${weaveId})`} />
      </svg>
      <div
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: 320,
          height: KTA_HEIGHT,
          background: 'linear-gradient(to right, #F9F6F0 0%, rgba(249,246,240,0.55) 55%, rgba(249,246,240,0) 100%)',
        }}
      />

      {/* Watermark logo */}
      <div style={{ position: 'absolute', left: '50%', top: '47%', transform: 'translate(-50%, -50%)', opacity: 0.08 }}>
        <HimkiMark size={400} />
      </div>

      {/* Sisi kiri: logo */}
      <div style={{ position: 'absolute', left: 36, top: 56, width: 150, textAlign: 'center' }}>
        <HimkiMark size={128} />
        <div style={{ marginTop: 10, fontSize: 21, fontWeight: 800, color: TEAL, letterSpacing: '0.35em', paddingLeft: '0.35em' }}>
          HIMKI
        </div>
      </div>

      {/* Konten utama */}
      <div style={{ position: 'absolute', left: 215, right: 36, top: 30 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Himpunan Industri Mebel dan Kerajinan Indonesia</div>
          <div style={{ fontSize: 13, fontStyle: 'italic', marginTop: 2 }}>Indonesia Furniture and Craft Industry Association</div>
          <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '0.04em', marginTop: 16, color: TEAL }}>KARTU TANDA ANGGOTA</div>
          <div style={{ fontSize: 14, fontStyle: 'italic', marginTop: 0 }}>Certificate of Ordinary Member</div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 10 }}>No. Anggota: {nomorAnggota}</div>
        </div>

        <div style={{ marginTop: 16 }}>
          <div style={row}>
            <span>Nama Perusahaan</span>
            <span>:</span>
            <span style={{ fontWeight: 700 }}>{namaPerusahaan}</span>
          </div>
          <div style={row}>
            <span>Pimpinan</span>
            <span>:</span>
            <span>{pimpinan}</span>
          </div>
          <div style={row}>
            <span>Alamat</span>
            <span>:</span>
            <span>{alamat}</span>
          </div>
        </div>

        <div style={{ marginTop: 10, fontSize: 15 }}>
          Adalah Anggota <strong>{dpdName}</strong>
        </div>
        <div style={{ marginTop: 4, fontSize: 15 }}>
          Berlaku: {formatIdDate(issued)} s/d {formatIdDate(expires)}
        </div>
        <div style={{ marginTop: 4, fontSize: 15 }}>Jakarta, {formatIdDate(issued)}</div>
      </div>

      {/* Tanda tangan + stempel */}
      <div style={{ position: 'absolute', left: 215, bottom: 46, width: 190, textAlign: 'center' }}>
        <div style={{ position: 'relative', height: 92 }}>
          <div style={{ position: 'absolute', left: 6, top: -8 }}>
            <Stamp uid={uid} />
          </div>
          <div style={{ position: 'absolute', left: 38, top: 22 }}>
            <Signature />
          </div>
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, textDecoration: 'underline' }}>Abdul Sobur</div>
        <div style={{ fontSize: 13 }}>Ketua Umum</div>
      </div>

      <div style={{ position: 'absolute', right: 20, bottom: 32, fontSize: 10, color: '#6b7280' }}>©copyright by HIMKI 2026</div>

      {/* Garis strip bawah */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 14, height: 9, background: TEAL_LIGHT }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 14, background: TEAL }} />
    </div>
  )
}
