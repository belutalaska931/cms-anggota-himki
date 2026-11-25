interface Props {
  size?: number
  className?: string
}

export default function Logo({ size = 40, className = '' }: Props) {
  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-black/5 ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src="/logo-himki.png"
        alt="Logo HIMKI"
        className="h-full w-full object-contain"
      />
    </div>
  )
}
