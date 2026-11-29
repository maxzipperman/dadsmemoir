import { useCallback, useEffect, useState } from 'react'
import { Route, Routes } from 'react-router'
import { apiGet, signedOutEvent } from './api'
import { Home } from './pages/Home'
import { Capture } from './pages/Capture'
import { SaveArticle } from './pages/SaveArticle'
import { Articles } from './pages/Articles'
import { ArticlePage } from './pages/Article'
import { TellStory } from './pages/TellStory'
import { StoryPage, Stories } from './pages/Story'
import { MyBook } from './pages/MyBook'
import { ThemePage } from './pages/Theme'
import { ChapterPage } from './pages/Chapter'
import { Settings } from './pages/Settings'
import { SignIn } from './pages/SignIn'
import { Page } from './ui/Page'

function NotFound() {
  return <Page title="This page isn't here"><p>Use the Home link to go back.</p></Page>
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/save" element={<SaveArticle />} />
      <Route path="/capture" element={<Capture />} />
      <Route path="/articles" element={<Articles />} />
      <Route path="/articles/:id" element={<ArticlePage />} />
      <Route path="/story" element={<TellStory />} />
      <Route path="/stories" element={<Stories />} />
      <Route path="/stories/:id" element={<StoryPage />} />
      <Route path="/book" element={<MyBook />} />
      <Route path="/book/themes/:id" element={<ThemePage />} />
      <Route path="/chapters/:id" element={<ChapterPage />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}

export function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const check = useCallback(() => {
    apiGet<{ signedIn: boolean }>('/api/me').then((d) => setSignedIn(d.signedIn), () => setSignedIn(false))
  }, [])
  useEffect(() => {
    check()
    const onOut = () => setSignedIn(false)
    window.addEventListener(signedOutEvent, onOut)
    return () => window.removeEventListener(signedOutEvent, onOut)
  }, [check])

  if (signedIn === null) return <div className="p-10 text-2xl">Opening your book…</div>
  if (!signedIn) return <Page home={false}><SignIn onSignedIn={() => setSignedIn(true)} /></Page>
  return <AppRoutes />
}
