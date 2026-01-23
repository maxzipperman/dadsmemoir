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
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[var(--navy-900)] mb-2">
            Welcome Back
          </h1>
          <p className="text-xl text-[var(--navy-600)]">
            Your stories matter. Keep writing.
          </p>
        </div>

        <EntryList userId={user.id} />
      </main>
    </div>
  )
}
