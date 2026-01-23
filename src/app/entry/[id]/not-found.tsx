import Link from 'next/link'
import Header from '@/components/Header'

export default function EntryNotFound() {
  return (
    <div className="min-h-screen">
      <Header />

      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="text-center py-12">
          <h1 className="text-3xl font-bold text-[var(--navy-900)] mb-4">
            Entry Not Found
          </h1>
          <p className="text-xl text-[var(--navy-600)] mb-8">
            This entry doesn't exist or you don't have permission to view it.
          </p>
          <Link href="/" className="btn btn-primary">
            Back to My Entries
          </Link>
        </div>
      </main>
    </div>
  )
}
