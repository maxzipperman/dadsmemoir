import { Link } from 'react-router'
import type { ReactNode } from 'react'

export function BigButton({ to, onClick, children, testId }: { to?: string; onClick?: () => void; children: ReactNode; testId?: string }) {
  if (to) return <Link to={to} className="big-button" data-testid={testId}>{children}</Link>
  return <button type="button" className="big-button" onClick={onClick} data-testid={testId}>{children}</button>
}
