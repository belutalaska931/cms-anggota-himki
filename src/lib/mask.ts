export const FALLBACK_LOGO =
  'https://static.wixstatic.com/media/43ab9d_4be7daa74d144468a7c83d34978d62e1~mv2.png'

export function maskEmail(email: string): string {
  const [user, domain] = email.split('@')
  if (!domain) return 'XXXX'
  return `${user.slice(0, 2)}XXXX@${domain}`
}

/** 081212348899 -> 0812-XXXX-8899 */
export function maskPhone(phone: string): string {
  const d = phone.replace(/\D/g, '')
  if (d.length < 8) return 'XXXX-XXXX'
  return `${d.slice(0, 4)}-XXXX-${d.slice(-4)}`
}
