ALTER TABLE public.push_subscriptions
  ADD COLUMN IF NOT EXISTS id_animatore integer
  REFERENCES public.animatori(id_animatore) ON DELETE SET NULL;
