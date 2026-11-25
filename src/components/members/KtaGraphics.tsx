interface LogoProps {
  size: number
  color?: string
}

/** Lambang HIMKI (versi vektor) berwarna hijau toska. */
export function HimkiMark({ size, color = '#0D6E62' }: LogoProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="50" cy="50" r="44" stroke={color} strokeWidth="5" />
      <circle cx="50" cy="50" r="36" stroke={color} strokeWidth="1.5" opacity="0.6" />
      <rect x="27" y="28" width="9" height="44" rx="2" fill={color} />
      <rect x="64" y="28" width="9" height="44" rx="2" fill={color} />
      <rect x="27" y="45" width="46" height="9" rx="2" fill={color} />
      <path d="M30 78 Q50 66 70 78" stroke={color} strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M50 14 Q58 22 50 30 Q42 22 50 14Z" fill={color} />
    </svg>
  )
}

export function Stamp({ uid }: { uid: string }) {
  const id = `stamp-path-${uid}`
  return (
    <svg width="118" height="118" viewBox="0 0 118 118" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <path id={id} d="M59 59 m-42 0 a42 42 0 1 1 84 0 a42 42 0 1 1 -84 0" />
      </defs>
      <g fill="none" stroke="#2b3a8c" opacity="0.78">
        <circle cx="59" cy="59" r="55" strokeWidth="2.5" />
        <circle cx="59" cy="59" r="50" strokeWidth="1" />
        <circle cx="59" cy="59" r="27" strokeWidth="1.5" />
      </g>
      <text fill="#2b3a8c" opacity="0.78" fontSize="9.2" fontWeight="700" fontFamily="Arial, sans-serif" letterSpacing="0.6">
        <textPath href={`#${id}`} startOffset="2%">
          HIMPUNAN INDUSTRI MEBEL DAN KERAJINAN INDONESIA
        </textPath>
      </text>
      <g opacity="0.78" transform="translate(34 34)">
        <HimkiMarkInline />
      </g>
    </svg>
  )
}

function HimkiMarkInline() {
  const c = '#2b3a8c'
  return (
    <g transform="scale(0.5)">
      <circle cx="50" cy="50" r="44" stroke={c} strokeWidth="5" fill="none" />
      <rect x="27" y="28" width="9" height="44" rx="2" fill={c} />
      <rect x="64" y="28" width="9" height="44" rx="2" fill={c} />
      <rect x="27" y="45" width="46" height="9" rx="2" fill={c} />
    </g>
  )
}

export function Signature() {
  return (
    <svg width="150" height="62" viewBox="0 0 150 62" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M6 44 C18 10 30 8 28 30 C26 50 40 14 52 20 C60 25 48 46 62 36 C74 27 80 18 92 30 C98 36 104 40 112 28 C118 20 124 24 144 14"
        stroke="#1d4ed8"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M20 52 C60 46 100 56 140 48" stroke="#1d4ed8" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
    </svg>
  )
}
