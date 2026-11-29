import type { Env } from '../env'
import { getArticle, setArticleSummary } from '../db/articles'
import { listComments } from '../db/comments'
import { linkItemToTheme, listThemeNames, upsertThemeByName } from '../db/themes'
import { callClaudeJson, type ClaudeDeps } from './client'
import { ARTICLE_ENRICH, PROFILE_UPDATE, STORY_ENRICH } from './instructions'
import { getStory } from '../db/stories'
import { getProfile, setProfile } from '../db/profile'

type ArticleEnrichment = { summary: string; themes: string[] }

const isArticleEnrichment = (x: unknown): x is ArticleEnrichment =>
  !!x && typeof (x as any).summary === 'string' && Array.isArray((x as any).themes) &&
  (x as any).themes.every((t: unknown) => typeof t === 'string')

export async function linkThemes(env: Env, kind: 'article' | 'story', id: string, names: string[]): Promise<void> {
  for (const name of names.map((n) => n.trim()).filter(Boolean).slice(0, 3)) {
    const theme = await upsertThemeByName(env.DB, name)
    await linkItemToTheme(env.DB, theme.id, kind, id)
  }
}

/** Best-effort: writes a summary and links themes. Never throws. */
export async function enrichArticle(env: Env, articleId: string, deps: ClaudeDeps = {}): Promise<void> {
  try {
    const article = await getArticle(env.DB, articleId)
    if (!article) return
    const comments = await listComments(env.DB, articleId)
    const existing = await listThemeNames(env.DB)
    const body = (article.bodyText || article.postText || '').slice(0, 8000)
    const user = [
      `Title: ${article.title}`,
      article.sharedBy ? `Shared on Facebook by: ${article.sharedBy}` : '',
      article.postText && article.bodyText ? `Facebook post: ${article.postText.slice(0, 2000)}` : '',
      `Article text:\n${body || '(no text captured)'}`,
      `His reaction:\n${comments.map((c) => c.text).join('\n---\n') || '(none yet)'}`,
      `Existing topic names: ${existing.length ? existing.join('; ') : '(none yet)'}`,
    ].filter(Boolean).join('\n\n')
    const out = await callClaudeJson(env, {
      tier: 'small', purpose: 'article_enrich', system: ARTICLE_ENRICH, maxTokens: 300,
      messages: [{ role: 'user', content: user }],
    }, isArticleEnrichment, deps)
    await setArticleSummary(env.DB, articleId, out.summary.slice(0, 200))
    await linkThemes(env, 'article', articleId, out.themes)
  } catch (e) {
    console.warn('enrichArticle skipped', articleId, e instanceof Error ? e.message : e)
  }
}

const isThemes = (x: unknown): x is { themes: string[] } =>
  !!x && Array.isArray((x as any).themes) && (x as any).themes.every((t: unknown) => typeof t === 'string')

/** Best-effort: files a finished story under topics. Never throws. */
export async function enrichStory(env: Env, storyId: string, deps: ClaudeDeps = {}): Promise<void> {
  try {
    const story = await getStory(env.DB, storyId)
    if (!story) return
    const existing = await listThemeNames(env.DB)
    const out = await callClaudeJson(env, {
      tier: 'small', purpose: 'story_enrich', system: STORY_ENRICH, maxTokens: 200,
      messages: [{ role: 'user', content: `Title: ${story.title}\n\nStory:\n${story.text.slice(0, 12000)}\n\nExisting topic names: ${existing.join('; ') || '(none yet)'}` }],
    }, isThemes, deps)
    await linkThemes(env, 'story', storyId, out.themes)
  } catch (e) {
    console.warn('enrichStory skipped', storyId, e instanceof Error ? e.message : e)
  }
}

/** Best-effort: folds new facts from a finished story into his profile. Never throws. */
export async function updateProfile(env: Env, storyId: string, deps: ClaudeDeps = {}): Promise<void> {
  try {
    const story = await getStory(env.DB, storyId)
    if (!story) return
    const current = await getProfile(env.DB)
    const out = await callClaudeJson(env, {
      tier: 'small', purpose: 'profile_update', system: PROFILE_UPDATE, maxTokens: 800,
      messages: [{ role: 'user', content: `Current profile:\n${current || '(empty)'}\n\nNew story "${story.title}":\n${story.text.slice(0, 12000)}` }],
    }, (x): x is { profile: string } => typeof (x as any)?.profile === 'string' && (x as any).profile.trim().length > 0, deps)
    await setProfile(env.DB, out.profile.trim().slice(0, 4000))
  } catch (e) {
    console.warn('updateProfile skipped', storyId, e instanceof Error ? e.message : e)
  }
}
