CREATE TABLE IF NOT EXISTS public.pricing_tiers (
  id text PRIMARY KEY,
  name text NOT NULL,
  duration_months integer NOT NULL DEFAULT 3,
  link_quota integer NOT NULL DEFAULT 5,
  price_tzs integer NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id bigserial PRIMARY KEY,
  actor_id uuid,
  action text NOT NULL,
  details text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.pricing_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_pricing" ON public.pricing_tiers;
CREATE POLICY "public_read_pricing"
ON public.pricing_tiers
FOR SELECT
USING (true);

DROP POLICY IF EXISTS "boss_manage_pricing" ON public.pricing_tiers;
CREATE POLICY "boss_manage_pricing"
ON public.pricing_tiers
FOR ALL
USING (public.is_uns_boss())
WITH CHECK (public.is_uns_boss());

DROP POLICY IF EXISTS "boss_read_audit_logs" ON public.audit_logs;
CREATE POLICY "boss_read_audit_logs"
ON public.audit_logs
FOR SELECT
USING (public.is_uns_boss());
