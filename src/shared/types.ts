export interface Article {
  id: string
  url: string | null
  urlKey: string | null
  title: string
  siteName: string | null
  sharedBy: string | null
  postText: string | null
  storyUrl: string | null
  bodyText: string | null
  summary: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export type NewArticle = Pick<Article, 'url' | 'urlKey' | 'title' | 'siteName' | 'sharedBy' | 'postText' | 'storyUrl' | 'bodyText'>

export interface ArticleListItem {
  id: string
  title: string
  siteName: string | null
  createdAt: string
  summary: string | null
  firstReaction: string | null
}

export interface Comment {
  id: string
  articleId: string
  text: string
  createdAt: string
  updatedAt: string
}

export type SeedKind = 'prompt' | 'article' | 'gap' | 'open'

export interface Conversation {
  id: string
  seedKind: SeedKind
  seedRef: string | null
  openingQuestion: string
  noPushback: boolean
  createdAt: string
  endedAt: string | null
  storyId: string | null
}

export interface Message {
  id: string
  conversationId: string
  role: 'partner' | 'him'
  text: string
  createdAt: string
}

export interface Story {
  id: string
  title: string
  text: string
  conversationId: string | null
  status: 'draft' | 'final'
  needsReview: boolean
  createdAt: string
  updatedAt: string
}

export interface Theme {
  id: string
  name: string
}

export interface ThemeWithCounts extends Theme {
  articleCount: number
  storyCount: number
  hasSynthesis: boolean
}

export interface SynthesisBody {
  paragraphs: { text: string; sources: string[] }[]
}

export interface Synthesis {
  id: string
  themeId: string
  version: number
  body: SynthesisBody
  createdAt: string
}

export type ChapterItemKind = 'story' | 'synthesis'

export interface Chapter {
  id: string
  title: string
  position: number
  draftText: string
  createdAt: string
  updatedAt: string
}

export interface ChapterItem {
  kind: ChapterItemKind
  id: string
}

export interface Prompt {
  id: number
  category: string
  promptText: string
}

export interface RemovedItem {
  kind: 'article' | 'comment' | 'story' | 'chapter'
  id: string
  title: string
  deletedAt: string
}

export interface RecentItem {
  kind: 'article' | 'story' | 'chapter' | 'conversation'
  id: string
  title: string
  note: string
}
