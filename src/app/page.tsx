import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Header from '@/components/Header'
import EntryList from '@/components/EntryList'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <div className="min-h-screen">
      <Header />

      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-[var(--navy-900)] mb-2">
              Welcome Back
            </h1>
            <p className="text-xl text-[var(--navy-600)]">
              Your stories matter. Keep writing.
            </p>
          </div>
          <a
            href="/write"
            className="btn bg-[var(--gold)] text-[var(--navy-900)] hover:bg-[var(--gold-light)]
                     py-4 px-8 text-xl font-semibold shadow-lg rounded-xl
                     flex items-center gap-2 justify-center sm:justify-start"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Write New Entry
          </a>
        </div>

        <EntryList userId={user.id} />
      </main>
    </div>
  )
}
