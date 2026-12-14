/**
 * The server's "needs attention" alerts link to the old app's addresses. Until each screen is
 * rebuilt, send them to the closest place in this app.
 */
export function appLink(link: string): string {
  const url = new URL(link, 'https://app.local')
  const params = url.searchParams
  switch (url.pathname) {
    case '/day-book': {
      const date = params.get('date')
      const sale = params.get('sale')
      const query = date ? `?date=${encodeURIComponent(date)}` : ''
      return sale ? `/day-book/sales/${encodeURIComponent(sale)}${query}` : `/day-book${query}`
    }
    case '/orders':
      return '/workroom'
    case '/approvals':
    case '/customers':
      return '/customers'
    case '/products':
    case '/rolls':
    case '/fabrics':
      return '/stock'
    default:
      return '/'
  }
}
