# Dad's Memoirs - Setup Guide

## 1. Database Setup

Run these SQL commands in your Supabase SQL Editor (Dashboard > SQL Editor):

### Step 1: Create the schema
Copy and paste the contents of `supabase/schema.sql` into the SQL Editor and run it.

### Step 2: Seed the prompts
Copy and paste the contents of `supabase/seed-prompts.sql` into the SQL Editor and run it.

## 2. Supabase Configuration

In your Supabase Dashboard:

### Authentication Settings
1. Go to **Authentication** > **Providers**
2. Make sure **Email** is enabled
3. Under Email settings, enable **"Enable email confirmations"** (for magic links)

### URL Configuration
1. Go to **Authentication** > **URL Configuration**
2. Set **Site URL** to your deployed URL (e.g., `https://your-app.vercel.app`)
3. Add **Redirect URLs**:
   - `http://localhost:3000/auth/callback` (for local dev)
   - `https://your-app.vercel.app/auth/callback` (for production)

## 3. Ollama Setup (Local AI - Free)

The app uses Ollama for AI features (summarize, polish, simplify prompts). It runs locally on your Mac with no API costs.

### Install Ollama
```bash
brew install ollama
```

### Download the model (one-time, ~2GB)
```bash
ollama pull llama3.2:3b
```

### Start Ollama (run this before using the app)
```bash
ollama serve
```

**Note:** You can also download the Ollama app from https://ollama.ai which runs in the menu bar and auto-starts.

## 4. Running the App Locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

**Important:** Make sure `ollama serve` is running for AI features to work.

## 5. Setting Up for Dad

On Dad's MacBook Air:

1. **Install Ollama:**
   ```bash
   brew install ollama
   ollama pull llama3.2:3b
   ```

2. **Clone the repo and install:**
   ```bash
   git clone https://github.com/maxzipperman/dadsmemoirs.git
   cd dadsmemoirs
   npm install
   ```

3. **Create `.env.local`:**
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://ipyamuhwlmzcyiwsaink.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
   ```

4. **Run the app:**
   ```bash
   ollama serve &
   npm run dev
   ```

5. Open http://localhost:3000 and sign in with email.

## Features Included

### For Don (Writer)
- Magic link authentication (no passwords)
- Browse prompts by category (16 categories, 10-15 prompts each)
- Get random prompts
- Write custom prompts
- "Make This Easier" button (AI-powered prompt simplification)
- Rich text area with autosave (every 10 seconds)
- Tags for organizing entries
- Search across all entries (full-text search)
- "Read Aloud" button (text-to-speech)
- "Summarize What I Wrote" (AI)
- "Polish But Keep My Voice" (AI)
- Export single entry or all entries as .docx
- Copy entry to clipboard

### Design
- Warm navy/cream color scheme
- Large, readable fonts (accessibility-focused)
- Single-column layout
- Minimal clicks, obvious actions

## Prompt Categories
- Family History
- Career
- Life Lessons
- Decades (1950s through 2020s)
- Parents
- Siblings
- Philosophy
- Politics
- Sports (basketball and football focused)

## Future Features (v1.1)
- Family read-only access with separate magic links
- "Share with family" toggle per entry
- Mind map visualization of themes/connections
