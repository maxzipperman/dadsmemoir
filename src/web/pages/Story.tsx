import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Story, Theme } from '../../shared/types'
import { apiDelete, apiGet, apiPatch } from '../api'
import { AutosaveBox } from '../ui/AutosaveBox'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Page } from '../ui/Page'
import { ReadAloud } from '../ui/ReadAloud'
import { downloadDocx, storyBlocks } from '../export'

type StoryResponse = { story: Story; transcript: { role: 'partner' | 'him'; text: string }[]; themes?: Theme[] }

export function StoryPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const [data, setData] = useState<StoryResponse | null>(null)
  const [missing, setMissing] = useState(false)
  const [text, setText] = useState('')
  const [showTranscript, setShowTranscript] = useState(false)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    apiGet<StoryResponse>(`/api/stories/${id}`).then((d) => { setData(d); setText(d.story.text) }, () => setMissing(true))
  }, [id])

  if (missing) return <Page title="This story isn't here"><p><Link to="/stories" className="underline">See your stories</Link></p></Page>
  if (!data) return <Page><p className="text-xl">Opening…</p></Page>
  const { story, transcript } = data

  async function setStatus(status: 'draft' | 'final') {
    const { story: s } = await apiPatch<{ story: Story }>(`/api/stories/${story.id}`, { status })
    setData((d) => (d ? { ...d, story: s } : d))
  }

  return (
    <Page>
      <AutosaveBox
        storageKey={`story-title:${story.id}`}
        initial={story.title}
        label="Title"
        rows={1}
        className="text-box text-3xl text-navy"
        save={(title) => apiPatch(`/api/stories/${story.id}`, { title }).then(() => {})}
      />
      <p className="text-lg text-muted">{story.status === 'final' ? 'Finished' : 'Draft — edit anything you like'}</p>
      {story.needsReview && story.status === 'draft' && (
        <p className="rounded-xl bg-white p-4 text-xl">The helper may have added something you didn't say. Please read this one closely.</p>
      )}
      <div key={story.id} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}>
        <AutosaveBox
          storageKey={`story:${story.id}`}
          initial={story.text}
          label="Your story"
          rows={18}
          save={(t) => apiPatch(`/api/stories/${story.id}`, { text: t }).then(() => {})}
        />
      </div>
      <div className="flex flex-wrap gap-4">
        <ReadAloud text={text} />
        <button type="button" className="secondary-button" onClick={async () => {
          const d = await apiGet<StoryResponse>(`/api/stories/${story.id}`)
          await downloadDocx(storyBlocks(d.story), d.story.title || 'story')
        }}>Download as a Word file</button>
        {transcript.length > 0 && (
          <button type="button" className="secondary-button" onClick={() => setShowTranscript((v) => !v)}>
            {showTranscript ? 'Hide what I said' : 'Show what I said'}
          </button>
        )}
      </div>
      {showTranscript && (
        <div className="card space-y-3">
          {transcript.map((m, i) => (
            <p key={i} className={m.role === 'partner' ? 'text-navy' : 'pl-4'}>{m.role === 'partner' ? 'Question: ' : 'You: '}{m.text}</p>
          ))}
        </div>
      )}
      {story.status === 'draft'
        ? <button type="button" className="big-button" onClick={() => setStatus('final')}>This is finished</button>
        : <button type="button" className="secondary-button" onClick={() => setStatus('draft')}>I want to keep working on it</button>}
      <button type="button" className="danger-button" onClick={() => setConfirm(true)}>Remove this story</button>
      <ConfirmDialog open={confirm} onCancel={() => setConfirm(false)} onConfirm={async () => { await apiDelete(`/api/stories/${story.id}`); nav('/stories') }} />
    </Page>
  )
}

export function Stories() {
  const [items, setItems] = useState<Story[] | null>(null)
  useEffect(() => { apiGet<{ items: Story[] }>('/api/stories').then((d) => setItems(d.items), () => setItems([])) }, [])
  return (
    <Page title="My stories">
      <Link to="/story" className="big-button">Tell a new story</Link>
      {items && items.length === 0 && <p className="text-xl">No stories yet. Click "Tell a new story" to start.</p>}
      <ul className="space-y-4">
        {items?.map((s) => (
          <li key={s.id}>
            <Link to={`/stories/${s.id}`} className="card no-underline">
              <span className="block text-2xl text-navy">{s.title || 'Untitled story'}</span>
              <span className="block text-lg text-muted">{s.status === 'final' ? 'Finished' : 'Draft'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  )
}
