'use client'

import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface HeaderProps {
  showNav?: boolean
}

export default function Header({ showNav = true }: HeaderProps) {
  const router = useRouter()
  const supabase = createClient()

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="bg-[var(--navy-800)] text-[var(--cream-50)] py-4 px-6">
      <div className="max-w-4xl mx-auto flex items-center justify-between">
        <Link href="/" className="text-2xl font-bold hover:opacity-90 transition-opacity">
          Dad's Memoirs
        </Link>

        {showNav && (
          <nav className="flex items-center gap-4">
            <Link
              href="/"
              className="text-lg hover:text-[var(--cream-300)] transition-colors"
            >
              My Entries
            </Link>
            <Link
              href="/write"
              className="btn bg-[var(--gold)] text-[var(--navy-900)] hover:bg-[var(--gold-light)] py-3 px-6 text-lg font-semibold shadow-lg"
            >
              + Write New
            </Link>
            <button
              onClick={handleSignOut}
              className="text-lg hover:text-[var(--cream-300)] transition-colors"
            >
              Sign Out
            </button>
          </nav>
        )}
      </div>
    </header>
  )
}
