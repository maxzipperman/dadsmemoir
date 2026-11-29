# Dad's Book — Design

Date: 2026-11-29
Status: Draft, awaiting approval (questions answered 2026-11-29)

## Intent and the why

Max's dad (77) is writing a book that is a **mix of his life story and his views**.
His views form as he reads articles online — news sites and things shared on
Facebook — and reacts to them. This website is his workshop for that book:

- **Save** articles he reads, with his reaction, in one click.
- **Comment** on them over time.
- **Tell stories** about his past, prompted and drawn out by an AI conversation partner.
- **See his views synthesized** across everything he has saved and written, and
  turn that into rough chapter material in his own voice.

The two halves feed each other: a strong reaction to an article is a doorway to
a memory ("You wrote about your father's job at the plant — is that where this
comes from?"), and his life story explains his views. That cross-linking is what
should make the book feel like *his*, not a memoir with an opinions appendix.

**The overriding constraint is that it must be super easy for a 77-year-old.**
He has not used the existing app. He is always on his laptop.

## Goals (v1)

1. A website at a normal address, hosted on Cloudflare. Nothing to install, no
   terminal, no local server.
2. One-click article capture from any page he is reading, including Facebook
   posts, via a "Save to My Book" bookmarklet on his browser's bookmarks bar.
   Plus a "paste a link" box as a fallback.
3. An article library where each article shows the captured text, his reaction,
   and any later comments he adds.
4. A conversation partner ("Tell a story") that asks him about his past, listens,
   asks follow-ups, and turns the conversation into a saved story in his words.
5. A "My Book" area: themes discovered automatically across his articles and
   stories, a synthesis of "what I think about X" for each theme (with links back
   to the articles/stories it came from), and rough chapter drafts he can edit.
6. Voice input everywhere he would type.
7. Export of stories, syntheses and chapters to Word (.docx), as the current app does.

## Non-goals (v1)

- Family/read-only sharing (the old app's planned v1.1). Data model should not
  preclude it, but no UI.
- Phone/iPad share-sheet capture. He's on a laptop.
- Connecting to Claude.ai / his son's Claude Team account (the "option B" connector).
  Possible later on top of the same library.
- Importing his past Facebook history or old documents in bulk.
- Publishing, page layout, or print formatting of the book.
- Multiple writers. This is a single-user site.

## Anti-goals (would make it a failure even if it "works")

- **AI putting words in his mouth.** Syntheses and chapter drafts must be built
  from what he actually wrote and said, cite their sources, and preserve his
  voice. Nothing AI-written is presented as his without him seeing it as a draft.
- **Complexity.** If he has to understand tags, folders, settings, modes, or
  model choices, we've failed. No "Fast/Quality" toggle. No jargon.
- **Losing work.** Every keystroke and every conversation is saved automatically.
  Nothing he wrote is deleted without a clear second confirmation, and deletes
  are recoverable (soft delete).
- **Feeling like homework.** The site invites; it never nags or guilt-trips.
- **An empty library.** If capturing an article is more than about one click plus
  his reaction, he won't do it.

## Constraints

- **His setup:** Mac laptop, Chrome. Design and test for exactly this.
- **User:** 77 years old, laptop only, low tolerance for friction, has not yet
  tried any version. Large type, high contrast, big click targets, single column,
  very few choices per screen. Plain words on every button.
- **Hosting:** Cloudflare (Max's call).
- **AI:** Anthropic's Claude API, pay-as-you-go, called from the server.
  Max's Claude Team account is his own and is not used. **Budget: about $20/month.**
  Design to stay under it with normal heavy use (daily saving and conversation):
  don't send the whole library on every call, retrieve relevant material
  instead, cache stable context, and use a smaller model for background work.
  Set a hard spend limit in the Anthropic console. If the limit is hit, the
  site keeps working for saving and writing, and AI features show a plain
  "resting until next month" message instead of an error.
- **Facebook:** posts sit behind login, so the server cannot fetch them from a
  URL. Capture must take the text from his open browser page (bookmarklet).
  Ordinary public news URLs can be fetched server-side.
- **Sign-in:** no passwords. He should essentially stay signed in on his laptop
  forever; re-authentication must be rare and trivial.
- **Only he has access.** No admin view or second user for Max. So getting back
  in must be something he can do alone: an emailed code or link to his own
  address, with sessions lasting about a year. (Claude's call: assumes he has an
  email he can open on the laptop; to confirm with Max.) Because nobody else can
  fix his data, backups matter: automatic daily backup of the database, and an
  "Download everything" button on a simple settings page.
- **Existing repo:** a Next.js + Supabase + local-Ollama app ("Dad's Memoirs")
  he never used. No data to migrate. Reuse its prompt library
  (`supabase/seed-prompts.sql`, ~16 categories), its AI instructions
  (`src/app/api/ai/route.ts`: simplify / summarize / polish-but-keep-my-voice /
  follow-up prompts), its .docx export, and its warm navy/cream, large-font
  design direction. The Ollama path and installer script go away.

## Approaches considered

**A. Everything inside the website (chosen).** The site holds the library and
has the conversation partner, prompts and synthesis built in, calling the Claude
API. One place to go, designed around him; the AI always has his whole library
as context. Costs a separate small API bill.

**B. Website holds the library; he talks to Claude in Claude.ai via a connector.**
No extra AI bill and strongest models, but two places to go, Claude.ai's
interface is busy for him, conversations scatter, and the Team account is Max's,
not his. Rejected for v1; can be layered on later over the same data.

**Dropped:** Claude.ai Projects with no website (article capture would be
clumsy, no structured library); Cloudflare Workers AI open models (same
small-model quality problem as the current Ollama setup).

**Why A:** "super easy" mostly means one place, and the cross-linking between
views and memories works best when one AI sees everything.

## What the experience is

### Home

```
┌──────────────────────────────────────────────┐
│  Good morning.                               │
│                                              │
│  [  📰  Save an article  ]                    │
│  [  🎙  Tell a story     ]                    │
│  [  📖  My book          ]                    │
│                                              │
│  Pick up where you left off:                 │
│   • "The union article" — you added a note   │
│     yesterday                                │
│   • Story: "Summers at Uncle Joe's" (draft)  │
└──────────────────────────────────────────────┘
```

Three big actions, plus a short "pick up where you left off" list. Nothing else.

### Save an article

- **Bookmarklet ("Save to My Book")** on the bookmarks bar. Clicked on any page,
  it captures URL, title, site name, and readable page text (or the text he has
  highlighted, if any), sends it to the site, and opens a small window:
  "What do you think about this?" with a large text box and a microphone button.
  "Save" and done. Reaction is optional; he can save and come back.
- **On the site:** "Save an article" page with a paste-a-link box (server fetches
  readable text for public URLs) and short, illustrated instructions for the
  bookmarklet (Max will likely install it for him).
- After saving, the AI in the background writes a one-line summary and assigns
  themes. He never has to.
- **Facebook shares (builder's call, Claude):** when he saves a friend's post
  that links to a news story, the Article keeps both: the post (who shared it,
  their text) and the linked story (URL, title, and readable text fetched
  server-side when public). If he clicks the button on a busy feed page, the
  capture window asks him to highlight the post or open it first, in plain words.

### Articles

- A list, newest first, each showing title, source, date, and the first line of
  his reaction. Filter by theme (themes appear as large chips; no setup).
  Simple search.
- An article page shows: the captured text (collapsible), his original reaction,
  and his comments over time, newest at bottom, with a big "Add a thought" box.
- Optional: "Talk about this" opens the conversation partner seeded with this
  article and his reaction.

### Tell a story (conversation partner)

- Starts with one question. The question comes from (a) the prompt library,
  (b) a gap the AI notices in his life story, or (c) a link from a recent article
  reaction. He can say "ask me something else."
- He answers by talking or typing. The partner asks one short, warm follow-up at
  a time, like a good interviewer: specifics, people, places, feelings, "what
  happened next." It refers to things he's said before.
- **Gentle pushback (Max's call).** On his views, the partner sometimes offers a
  respectful counterpoint ("Some people would say ___. What would you tell
  them?") to help him sharpen his argument for the book. It is curious, not
  combative: at most one challenge per topic, it never insists or tries to
  change his mind, and it backs off if he says "just listen today."
- **Voice conversation (Max: "maybe ok").** A "Talk with me" mode: the partner
  speaks its question aloud, listens, notices when he's finished (a pause, or a
  big "I'm done talking" button), shows what it heard, and replies out loud.
  Uses Chrome's built-in speech recognition and the Mac's voices so it costs
  nothing extra. Typing mode is always one click away. Builder may treat this
  as the last v1 feature to land; if the free voices sound poor, note it as a
  later upgrade rather than blowing the budget.
- When he's done ("I'm done for today" button, or naturally), the AI assembles
  his answers into a story **made of his own words**, lightly arranged and
  joined, and shows it as a draft. Allowed edits (Max's call): remove "ums,"
  repeats and false starts; fix grammar; reorder and join. Not allowed: adding
  facts, feelings or opinions he didn't express. He can edit, and it's saved as a story.
- The full conversation transcript is always kept alongside the story.

### My book

- **Themes:** automatically discovered across articles and stories (e.g.
  "Education," "Growing up in ___," "Unions and work"). He can rename or merge
  them, but never has to.
- **"What I think about ___":** for each theme, an on-demand synthesis of his
  views, written in first person in his voice, with every point linked back to
  the article comment or story it came from. Regenerated when he asks, not
  silently; old versions kept.
- **Chapters:** he (or the AI, on request) groups stories and syntheses into a
  chapter; the AI produces a rough draft from that material only, in his voice,
  for him to edit. Chapter drafts are clearly labeled as drafts.
- **Export:** a chapter, a theme, or the whole book to .docx.

### Everywhere

- Microphone button next to every text box. Voice becomes text he can edit.
- Read-aloud button on any page of text.
- Autosave; no Save buttons except where an action ends (capture window, story
  draft).
- Plain-word buttons; no icons without labels; very large type.

## Data (shape, not schema)

- **Article:** url, title, source/site, captured text, captured-at, his initial
  reaction, AI summary, themes, soft-deleted flag.
- **Comment:** belongs to an article; text; timestamp. (Initial reaction may be
  stored as the first comment.)
- **Conversation:** ordered messages (AI question / his answer), optional seed
  (prompt, article, or gap), timestamps.
- **Story:** title, text (his words), source conversation, themes, draft/final.
- **Theme:** name, AI-assigned links to articles and stories, user-renamable.
- **Synthesis:** theme, text, citations to comments/stories, version history.
- **Chapter:** title, ordered list of stories/syntheses, draft text, versions.
- **Prompt:** category, text (seeded from the existing prompt library).

Single-user, but keep an owner/user id on records so family read access could
be added later.

## Decided

- No deadline; plan all v1 goals as one release (Max). Build order is the
  builder's, but capture, library and "Tell a story" are the core.
- Mac + Chrome (Max).
- ~$20/month AI budget (Max).
- No access for Max; single user (Max).
- Partner gives gentle pushback on views (Max).
- Stories may have grammar fixed and filler removed (Max).
- Voice conversation mode is welcome (Max, "maybe ok").

- Cloudflare hosting (Max).
- Approach A: AI built into the site, using the Claude API (Max).
- Laptop-first; bookmarklet capture (Max confirmed laptop; capture method was
  proposed and not objected to).
- "Super easy" as the governing constraint (Max).
- Rebuild rather than patch the existing app, reusing prompts, AI instructions,
  export and visual direction (proposed, not objected to).

## Left to the builder

- Concrete Cloudflare stack: Workers + D1 for data, R2 if needed, framework
  choice (keeping React; Next.js via vinext/OpenNext or a lighter framework).
- Sign-in mechanism, as long as it's passwordless and he effectively stays
  signed in (e.g. Cloudflare Access email PIN with a long session, or an email
  link with a long-lived cookie).
- Speech details within Chrome's built-in recognition (fallback to server
  transcription only if Chrome's proves unreliable and the budget allows).
- Readable-text extraction for captured pages.
- Which Claude models for which tasks (a larger one for conversation and
  synthesis, a smaller one for summaries and theming), how library context is
  supplied to the AI, and cost controls within the $20/month budget. Produce a
  monthly cost estimate before launch.
- Exact visual design, within: large type, high contrast, warm, single column.
- Testing approach.
