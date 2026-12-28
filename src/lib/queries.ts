import { queryOptions } from "@tanstack/react-query";
import { format, startOfMonth, addMonths } from "date-fns";

import { supabase } from "@/integrations/supabase/client";

const CHARGE_COLUMNS =
  "id, amount, charged_on, expected_amount, flagged, reviewed, created_at, service:services(id, name, category, logo_url)";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const servicesQuery = queryOptions({
  queryKey: ["services"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("services")
      .select("id, name, expected_amount, category, logo_url")
      .order("name")
      .order("id")
      .limit(200);
    if (error) throw error;
    return data;
  },
});

export const recentChargesQuery = queryOptions({
  queryKey: ["charges", "recent"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("charges")
      .select(CHARGE_COLUMNS)
      .order("charged_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) throw error;
    return data;
  },
});

export const flaggedChargesQuery = queryOptions({
  queryKey: ["charges", "flagged"],
  queryFn: async () => {
    const { data, error, count } = await supabase
      .from("charges")
      .select(CHARGE_COLUMNS, { count: "exact" })
      .eq("flagged", true)
      .eq("reviewed", false)
      .order("charged_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return { rows: data, total: count ?? data.length };
  },
});

export function monthTotalQuery(now: Date) {
  const start = format(startOfMonth(now), "yyyy-MM-dd");
  const end = format(startOfMonth(addMonths(now, 1)), "yyyy-MM-dd");
  return queryOptions({
    queryKey: ["charges", "month-total", start],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("charge_total_between", {
        p_start: start,
        p_end: end,
      });
      if (error) throw error;
      return Number(data ?? 0);
    },
  });
}

export function chargeQuery(id: string) {
  return queryOptions({
    queryKey: ["charges", "detail", id],
    queryFn: async () => {
      if (!UUID.test(id)) return null;
      const { data, error } = await supabase
        .from("charges")
        .select(CHARGE_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type ChargeRow = Awaited<ReturnType<NonNullable<typeof recentChargesQuery.queryFn>>>[number];
