import { Badge, type BadgeVariant } from './Badge'

function resolveVariant(status: string): BadgeVariant {
  const s = status.toLowerCase()
  if (
    s.includes('approved') ||
    s.includes('completed') ||
    s.includes('registered') ||
    s.includes('active') ||
    s.includes('confirmed') ||
    s.includes('accepted') ||
    s.includes('healthy') ||
    s.includes('qualified')
  ) {
    return 'success'
  }
  if (
    s.includes('pending') ||
    s.includes('awaiting') ||
    s.includes('rescheduled') ||
    s.includes('invitation sent') ||
    s.includes('follow-up')
  ) {
    return 'warning'
  }
  if (
    s.includes('rejected') ||
    s.includes('cancelled') ||
    s.includes('expired') ||
    s.includes('inactive') ||
    s.includes('degraded') ||
    s.includes('not interested')
  ) {
    return 'destructive'
  }
  if (
    s.includes('transferred') ||
    s.includes('submitted') ||
    s.includes('offer') ||
    s.includes('visa') ||
    s.includes('contacted')
  ) {
    return 'info'
  }
  return 'default'
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge variant={resolveVariant(status)}>{status}</Badge>
}
