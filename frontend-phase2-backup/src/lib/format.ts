const MINUS = '\u2212'

/** Replace the hyphen-minus Intl produces with a true minus sign. */
function typographicMinus(text: string): string {
  return text.replace('-', MINUS)
}

export function formatNumber(value: number, decimals = 1): string {
  return typographicMinus(
    new Intl.NumberFormat(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(value),
  )
}

/** Always shows a sign except for zero: "+0.25", "−0.19", "0.00". */
export function formatSigned(value: number, decimals = 2): string {
  return typographicMinus(
    new Intl.NumberFormat(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      signDisplay: 'exceptZero',
    }).format(value),
  )
}

export function formatPercent(value: number, decimals = 0): string {
  return `${formatNumber(value, decimals)}%`
}

function toDate(iso: string): Date | null {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(iso: string): string {
  const date = toDate(iso)
  return date
    ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
    : '—'
}

export function formatDateTime(iso: string): string {
  const date = toDate(iso)
  return date
    ? new Intl.DateTimeFormat(undefined, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(date)
    : '—'
}

export function formatShortDate(iso: string): string {
  const date = toDate(iso)
  return date
    ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date)
    : '—'
}
