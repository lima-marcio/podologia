import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent'

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-canvas hover:bg-brand-strong shadow-sm shadow-brand/20',
  accent: 'bg-accent text-white hover:brightness-95 shadow-sm shadow-accent/25',
  secondary: 'border border-line bg-surface text-ink hover:border-brand/40 hover:bg-brand-soft/40',
  ghost: 'text-muted hover:bg-sunken hover:text-ink',
  danger: 'border border-danger/30 bg-danger-soft text-danger hover:bg-danger hover:text-white',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  const s = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm'
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${s} ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  )
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-1 text-xs font-bold tracking-[0.2em] text-accent uppercase">{eyebrow}</p>}
        <h1 className="text-4xl font-medium text-ink">{title}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/40 p-4 backdrop-blur-[2px] sm:pt-16">
      <div className="absolute inset-0" onClick={onClose} />
      <div className={`animate-rise relative w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} card shadow-2xl shadow-ink/20`}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="text-xl font-medium">{title}</h2>
          <button onClick={onClose} className="rounded-md p-1 text-muted hover:bg-sunken hover:text-ink" aria-label="Fechar">
            ✕
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line bg-canvas/50 px-6 py-3.5">{footer}</div>}
      </div>
    </div>
  )
}

export function Alert({ children, tone = 'danger' }: { children: ReactNode; tone?: 'danger' | 'warn' | 'ok' }) {
  const t = { danger: 'bg-danger-soft text-danger border-danger/25', warn: 'bg-warn-soft text-warn border-warn/30', ok: 'bg-ok-soft text-ok border-ok/30' }[tone]
  return <div className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium ${t}`}>{children}</div>
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-6 py-14 text-center text-sm text-muted">{children}</div>
}

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold ${className}`}>{children}</span>
}

export function Loading() {
  return (
    <div className="flex items-center gap-2 px-6 py-10 text-sm text-muted">
      <span className="size-2 animate-pulse rounded-full bg-accent" /> Carregando…
    </div>
  )
}
