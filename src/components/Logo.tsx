interface Props {
  size?: number
  className?: string
}

export default function Logo({ size = 36, className = '' }: Props) {
  return (
    <div
      className={`flex items-center justify-center rounded-lg bg-gold font-extrabold text-navy-900 ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-label="HIMKI"
    >
      H
    </div>
  )
}
