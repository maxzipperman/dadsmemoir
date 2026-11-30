import { Link } from 'react-router'
import type { ReactNode } from 'react'

export function Page({ title, children, home = true }: { title?: string; children: ReactNode; home?: boolean }) {
  return (
    <div className="mx-auto min-h-screen max-w-[760px] px-6 py-8">
      {home && (
        <nav className="mb-8">
          <Link to="/" className="text-2xl text-navy underline underline-offset-4">← Home</Link>
        </nav>
      )}
      {title && <h1 className="mb-8 text-4xl leading-tight text-navy">{title}</h1>}
      <main className="space-y-8">{children}</main>
      <footer className="mt-16 border-t border-navy/20 pt-6 text-lg">
        <Link to="/settings" className="text-muted underline">Settings</Link>
      </footer>
    </div>
  )
}

export function SaveStatusLine({ text }: { text: string }) {
  return <p className="text-lg text-muted" aria-live="polite">{text}</p>
}
