import { QRCodeSVG } from 'qrcode.react'
import { formatIdDate } from '../../lib/kta'

export const KTA_WIDTH = 1000
export const KTA_HEIGHT = 707 // rasio A5 Landscape 1.414 : 1

interface Props {
  memberId: string
  nomorAnggota: string
  namaPerusahaan: string
  pimpinan: string
  alamat: string
  dpdName: string
  issued: Date
  expires: Date
}

const FONT = "'Inter', 'Segoe UI', Arial, sans-serif"

export default function KtaCard({
  memberId,
  nomorAnggota,
  namaPerusahaan,
  pimpinan,
  alamat,
  dpdName,
  issued,
  expires,
}: Props) {
  const verifyOrigin =
    typeof window !== 'undefined' && window.location.hostname === 'localhost'
      ? window.location.origin
      : 'https://anggota.himki.id'
  const verifyUrl = `${verifyOrigin}/verify/${memberId}`
  return (
    <div
      style={{
        position: 'relative',
        width: KTA_WIDTH,
        height: KTA_HEIGHT,
        backgroundImage: "url('/kta-bg.jpg')",
        backgroundSize: '100% 100%',
        backgroundRepeat: 'no-repeat',
        backgroundColor: '#F9F6F0',
        overflow: 'hidden',
        fontFamily: FONT,
        color: '#111827',
      }}
    >
      {/* Header Judul */}
      <div style={{ position: 'absolute', left: '23.5%', right: '6%', top: '7.5%' }}>
        <div
          style={{
            fontSize: '22px',
            fontWeight: 600,
            letterSpacing: '-0.015em',
            lineHeight: 1.25,
          }}
        >
          Himpunan Industri Mebel dan Kerajinan Indonesia
        </div>
        <div
          style={{
            fontSize: '18px',
            fontStyle: 'italic',
            lineHeight: 1.3,
            marginTop: '2px',
          }}
        >
          Indonesia Furniture and Craft Industry Association
        </div>
      </div>

      {/* Judul Kartu */}
      <div style={{ position: 'absolute', left: '23.5%', right: '6%', top: '19%' }}>
        <div
          style={{
            fontSize: '20px',
            fontWeight: 600,
            textTransform: 'uppercase',
            lineHeight: 1.25,
          }}
        >
          KARTU TANDA ANGGOTA
        </div>
        <div
          style={{
            fontSize: '17px',
            fontStyle: 'italic',
            lineHeight: 1.3,
            marginTop: '2px',
          }}
        >
          Certificate of Ordinary Member
        </div>
      </div>

      {/* Nomor Anggota */}
      <div
        style={{
          position: 'absolute',
          left: '23.5%',
          right: '6%',
          top: '28.5%',
          fontSize: '16.5px',
          fontWeight: 500,
          lineHeight: 1.3,
        }}
      >
        No. Anggota: {nomorAnggota}
      </div>

      {/* Blok Data Anggota */}
      <div
        style={{
          position: 'absolute',
          left: '23.5%',
          right: '6%',
          top: '35%',
          display: 'grid',
          gridTemplateColumns: '175px 14px 1fr',
          rowGap: '11px',
          fontSize: '16px',
          lineHeight: 1.35,
        }}
      >
        <span>Nama Perusahaan</span>
        <span>:</span>
        <span style={{ textTransform: 'uppercase', fontWeight: 500 }}>{namaPerusahaan}</span>

        <span>Pimpinan</span>
        <span>:</span>
        <span>{pimpinan}</span>

        <span>Alamat</span>
        <span>:</span>
        <span
          className="leading-snug"
          style={{ maxWidth: '510px', wordBreak: 'break-word' }}
        >
          {alamat}
        </span>
      </div>

      {/* Keterangan Wilayah */}
      <div
        style={{
          position: 'absolute',
          left: '23.5%',
          right: '6%',
          top: '56%',
          fontSize: '16px',
          lineHeight: 1.3,
        }}
      >
        Adalah Anggota {dpdName}
      </div>

      {/* Masa Berlaku */}
      <div
        style={{
          position: 'absolute',
          left: '23.5%',
          right: '6%',
          top: '63%',
          fontSize: '16px',
          lineHeight: 1.3,
        }}
      >
        Berlaku: {formatIdDate(issued)} s/d {formatIdDate(expires)}
      </div>

      {/* Tempat & Tanggal Terbit */}
      <div
        style={{
          position: 'absolute',
          left: '23.5%',
          right: '6%',
          top: '70%',
          fontSize: '16px',
          lineHeight: 1.3,
        }}
      >
        Jakarta, {formatIdDate(issued)}
      </div>

      {/* Nama & Jabatan Penandatangan di bawah area tanda tangan */}
      <div style={{ position: 'absolute', left: '23.5%', top: '85.5%' }}>
        <div
          className="underline underline-offset-4"
          style={{ fontSize: '16px', fontWeight: 500, lineHeight: 1.3 }}
        >
          Abdul Sobur
        </div>
        <div style={{ fontSize: '15.5px', lineHeight: 1.3, marginTop: '2px' }}>
          Ketua Umum
        </div>
      </div>

      {/* QR Code Verifikasi Keaslian KTA (pojok kanan bawah, di atas copyright) */}
      <div
        style={{
          position: 'absolute',
          right: '4.5%',
          bottom: '9.8%',
          backgroundColor: '#FFFFFF',
          padding: '4px',
          borderRadius: '6px',
          boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)',
          lineHeight: 0,
        }}
      >
        <QRCodeSVG
          value={verifyUrl}
          size={56}
          level="M"
          bgColor="#FFFFFF"
          fgColor="#08473F"
        />
      </div>

      {/* Copyright pojok kanan bawah di atas strip hijau */}
      <div
        style={{
          position: 'absolute',
          right: '4.5%',
          bottom: '6.2%',
          fontSize: '10.5px',
          color: '#374151',
          lineHeight: 1.2,
        }}
      >
        ©copyright by HIMKI 2026
      </div>
    </div>
  )
}
