import type { ReactNode } from 'react'
import { X } from '@phosphor-icons/react'

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="card w-full max-w-lg max-h-[90vh] overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost !p-2"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function StatCard({
  label,
  value,
  sub,
  icon,
}: {
  label: string
  value: string
  sub?: string
  icon: ReactNode
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-500">{label}</p>
        <span className="accent-soft-bg accent-text rounded-lg p-2 inline-flex">{icon}</span>
      </div>
      <p className="text-3xl font-semibold mt-2">{value}</p>
      {sub ? <p className="text-xs font-normal text-neutral-500 mt-1">{sub}</p> : null}
    </div>
  )
}

export function EmptyState({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string
  body: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="card p-8 text-center">
      <p className="text-lg font-semibold">{title}</p>
      <p className="text-sm font-normal text-neutral-500 mt-2 max-w-md mx-auto">{body}</p>
      {actionLabel && onAction ? (
        <button type="button" className="btn-accent mt-4" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  )
}

export function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium block mb-2">{label}</span>
      {children}
      {error ? <span className="text-xs font-normal text-red-600 mt-1 block">{error}</span> : null}
    </label>
  )
}

export function Badge({
  tone,
  children,
}: {
  tone: 'green' | 'amber' | 'red' | 'blue' | 'gray' | 'accent'
  children: ReactNode
}) {
  const tones: Record<string, string> = {
    green: 'bg-green-100 text-green-800',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-800',
    blue: 'bg-blue-100 text-blue-800',
    gray: 'bg-neutral-100 text-neutral-700',
    accent: 'accent-soft-bg accent-text',
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  )
}
