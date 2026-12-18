CREATE TABLE IF NOT EXISTS public.uns_boss_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.uns_boss_users ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_uns_boss()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.uns_boss_users
    WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_uns_boss() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_uns_boss() TO authenticated;

DROP POLICY IF EXISTS "boss_read_self" ON public.uns_boss_users;
CREATE POLICY "boss_read_self"
ON public.uns_boss_users
FOR SELECT
USING (auth.uid() = user_id);
