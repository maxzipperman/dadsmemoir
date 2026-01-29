-- Migration: Add title and link_url columns to entries
-- Run this in Supabase SQL Editor if you already have the database set up

ALTER TABLE public.entries ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.entries ADD COLUMN IF NOT EXISTS link_url TEXT;
