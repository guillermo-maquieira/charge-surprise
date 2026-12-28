CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  expected_amount numeric(12,2) NOT NULL CHECK (expected_amount >= 0),
  category text NOT NULL DEFAULT 'Other' CHECK (char_length(category) BETWEEN 1 AND 40),
  logo_url text CHECK (logo_url IS NULL OR char_length(logo_url) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX services_user_id_name_idx ON public.services (user_id, name);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own services" ON public.services FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own services" ON public.services FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users edit own services" ON public.services FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own services" ON public.services FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  charged_on date NOT NULL DEFAULT current_date,
  expected_amount numeric(12,2) NOT NULL DEFAULT 0,
  flagged boolean NOT NULL DEFAULT false,
  reviewed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX charges_user_id_charged_on_idx ON public.charges (user_id, charged_on DESC, created_at DESC);
CREATE INDEX charges_service_id_idx ON public.charges (service_id);
GRANT SELECT, INSERT, DELETE ON public.charges TO authenticated;
GRANT UPDATE (reviewed) ON public.charges TO authenticated;
GRANT ALL ON public.charges TO service_role;
ALTER TABLE public.charges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own charges" ON public.charges FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own charges" ON public.charges FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users review own charges" ON public.charges FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own charges" ON public.charges FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

-- Snapshot the service's expected amount and flag charges more than 10% above it.
CREATE OR REPLACE FUNCTION public.set_charge_flag()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_expected numeric(12,2);
BEGIN
  SELECT s.expected_amount INTO v_expected
  FROM public.services s
  WHERE s.id = NEW.service_id AND s.user_id = NEW.user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Service not found';
  END IF;
  NEW.expected_amount := v_expected;
  NEW.flagged := NEW.amount > v_expected * 1.10;
  NEW.reviewed := false;
  RETURN NEW;
END;
$$;
CREATE TRIGGER charges_set_flag BEFORE INSERT ON public.charges
FOR EACH ROW EXECUTE FUNCTION public.set_charge_flag();

CREATE OR REPLACE FUNCTION public.charge_total_between(p_start date, p_end date)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT coalesce(sum(amount), 0) FROM public.charges
  WHERE charged_on >= p_start AND charged_on < p_end;
$$;
REVOKE EXECUTE ON FUNCTION public.charge_total_between(date, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.charge_total_between(date, date) TO authenticated, service_role;

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  endpoint text NOT NULL CHECK (char_length(endpoint) <= 2000),
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, endpoint)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own subscriptions" ON public.push_subscriptions FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own subscriptions" ON public.push_subscriptions FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users edit own subscriptions" ON public.push_subscriptions FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own subscriptions" ON public.push_subscriptions FOR DELETE TO authenticated USING (user_id = (select auth.uid()));