import { Search, X } from 'lucide-react'
import type { InputHTMLAttributes } from 'react'

/** A rounded search field with a clear button. */
export function SearchInput({ value, onChange, className, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: string; onChange: (v: string) => void }) {
  return (
    <div className={`relative ${className ?? ''}`}>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
      <input
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="block min-h-12 w-full rounded-2xl border-0 bg-blush-100 pr-11 pl-12 text-[16px] text-ink placeholder:text-ink-faint focus:bg-white focus:ring-2 focus:ring-rose focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-full text-ink-muted active:bg-blush-200">
          <X className="size-5" />
        </button>
      )}
    </div>
  )
}
