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
    case '/orders': {
      const id = params.get('order')
      if (id) return `/workroom/orders/${encodeURIComponent(id)}`
      return params.get('show') === 'ready' ? '/workroom?show=ready' : '/workroom'
    }
    case '/approvals': {
      const id = params.get('approval')
      return id ? `/customers/approvals/${encodeURIComponent(id)}` : '/customers?tab=approvals'
    }
    case '/customers':
      return params.get('owing') ? '/customers?show=owing' : '/customers'
    case '/products': {
      const show = params.get('show')
      return show === 'low' || show === 'out' ? `/stock?show=${show}` : '/stock'
    }
    case '/rolls':
      return params.get('low') ? '/stock?tab=fabric&show=low' : '/stock?tab=fabric'
    case '/fabrics':
      return '/stock?tab=fabric'
    default:
      return '/'
  }
}
