-- AI Expense Tracker - Supabase Schema & RLS Policies
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query

CREATE TABLE IF NOT EXISTS public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  raw_input text,
  merchant text,
  amount numeric,
  currency text DEFAULT 'USD',
  expense_date date,
  category text,
  description text,
  source text DEFAULT 'manual',
  receipt_path text,
  status text DEFAULT 'pending',
  confidence numeric,
  needs_review boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

-- Demo / Portfolio policies allowing anonymous read and insert from the React frontend.
-- Note: For a multi-user production deployment, add Supabase Auth, a user_id column,
-- and restrict policies to authenticated users (auth.uid() = user_id).
DROP POLICY IF EXISTS "Public demo can read expenses" ON public.expenses;
DROP POLICY IF EXISTS "Public demo can insert expenses" ON public.expenses;

CREATE POLICY "Public demo can read expenses"
ON public.expenses
FOR SELECT
TO anon
USING (true);

CREATE POLICY "Public demo can insert expenses"
ON public.expenses
FOR INSERT
TO anon
WITH CHECK (true);
