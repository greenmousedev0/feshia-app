export function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'Unavailable'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return 'Unavailable'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function generateReferenceNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000)
  return `FSH-2026-${num}`
}
