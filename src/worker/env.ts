export interface Env {
  DB: D1Database
  EMAIL: SendEmail
  ASSETS: Fetcher
  ANTHROPIC_API_KEY: string
  OWNER_EMAIL: string
  MAIL_FROM: string
  MODEL_LARGE: string
  MODEL_SMALL: string
  PRICE_LARGE_IN: string
  PRICE_LARGE_OUT: string
  PRICE_SMALL_IN: string
  PRICE_SMALL_OUT: string
  MONTHLY_BUDGET_USD: string
}

export type AppBindings = { Bindings: Env }
