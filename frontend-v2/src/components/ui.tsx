import { LoaderCircle } from 'lucide-react'
import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import type { ApiProblem } from '../api/client'
import { cx } from '../lib/cx'
import { useOnline } from '../pwa/useOnline'

// Phone-sized controls: every tap target is at least 48px tall.

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

const buttonStyles: Record<ButtonVariant, string> = {
  primary: 'bg-rose text-white active:bg-rose-dark',
  secondary: 'bg-white text-plum border border-line active:bg-blush-100',
  ghost: 'bg-transparent text-rose-dark active:bg-blush-200',
  danger: 'bg-danger text-white active:brightness-90',
}

const buttonBase =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50'

export function Button({
  variant = 'primary',
  busy = false,
  block = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; busy?: boolean; block?: boolean }) {
  // Nothing can be posted without a connection, so submit buttons switch off while offline.
  const offlineSubmit = !useOnline() && rest.type === 'submit'
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || busy || offlineSubmit}
      className={cx(buttonBase, buttonStyles[variant], block && 'w-full', className)}
    >
      {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
      {offlineSubmit ? "You're offline" : children}
    </button>
  )
}

/** A round icon-only button for app bars and rows. Always give it a label. */
export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx('grid size-11 shrink-0 place-items-center rounded-full text-plum transition active:bg-blush-200 disabled:opacity-40', className)}
    >
      {children}
    </button>
  )
}

/** Label + control + help text + error, wired up for screen readers. */
export function Field({
  label,
  error,
  hint,
  className,
  children,
}: {
  label: string
  error?: string
  hint?: ReactNode
  className?: string
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode
}) {
  const id = useId()
  const describedBy = [hint && !error ? `${id}-hint` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[14px] font-semibold text-plum-700">
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] font-semibold text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

const inputBase =
  'block min-h-13 w-full rounded-2xl border border-line bg-white px-4 text-[16px] text-ink placeholder:text-ink-faint focus:border-rose focus:outline-none aria-[invalid=true]:border-danger'

// 16px text everywhere: smaller inputs make phones zoom in when they get focus.
export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(inputBase, className)} />
}

/** A number with its unit beside it: "KES [ 2,200 ]" or "[ 2.5 ] m". */
export function UnitInput({ unit, unitFirst = false, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { unit: string; unitFirst?: boolean }) {
  return (
    <div className={cx('flex min-h-13 items-center rounded-2xl border border-line bg-white focus-within:border-rose has-[[aria-invalid=true]]:border-danger', className)}>
      {unitFirst && <span className="pl-4 text-[15px] font-semibold text-ink-muted">{unit}</span>}
      <input inputMode="decimal" autoComplete="off" {...rest} className="tabular min-w-0 flex-1 bg-transparent px-3 text-[18px] font-semibold text-ink focus:outline-none" />
      {!unitFirst && <span className="pr-4 text-[15px] font-semibold text-ink-muted">{unit}</span>}
    </div>
  )
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...rest} className={cx(inputBase, 'py-3', className)} />
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...rest} className={cx(inputBase, 'appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2220%22%20height%3D%2220%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236f5d65%22%20stroke-width%3D%222%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22/%3E%3C/svg%3E")] bg-[position:right_1rem_center] bg-no-repeat pr-11', className)}>
      {children}
    </select>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cx('size-6 animate-spin text-rose', className)} aria-hidden />
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-ink-muted">
      <Spinner />
      <span>{label}</span>
    </div>
  )
}

export function Notice({ children, tone = 'info', className }: { children: ReactNode; tone?: 'info' | 'warn' | 'success' | 'danger'; className?: string }) {
  const tones = {
    info: 'bg-blush-200 text-plum',
    warn: 'bg-warn-soft text-warn',
    success: 'bg-success-soft text-success',
    danger: 'bg-danger-soft text-danger',
  }
  return <div className={cx('rounded-2xl px-4 py-3 text-[14px] leading-relaxed', tones[tone], className)}>{children}</div>
}

export function ErrorNotice({ problem, onRetry }: { problem: ApiProblem | null | undefined; onRetry?: () => void }) {
  if (!problem) return null
  return (
    <Notice tone="danger">
      <p className="font-semibold">{problem.message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-1 min-h-11 font-semibold underline">
          Try again
        </button>
      )}
    </Notice>
  )
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid size-16 place-items-center rounded-full bg-blush-200 text-plum">{icon}</div>}
      <p className="text-[17px] font-semibold text-plum">{title}</p>
      {children && <div className="mt-1.5 max-w-xs text-[14px] text-ink-muted">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Pill({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'warn' | 'muted' | 'success' | 'danger' }) {
  const tones = {
    default: 'bg-blush-200 text-plum',
    warn: 'bg-warn-soft text-warn',
    muted: 'bg-blush-100 text-ink-muted',
    success: 'bg-success-soft text-success',
    danger: 'bg-danger-soft text-danger',
  }
  return <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap', tones[tone])}>{children}</span>
}
