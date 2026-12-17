-- Supabase SQL Editor. Compare two snapshots bracketing one scheduled sync.
-- Compare only if stats_reset is unchanged. Counts include all writers.
SELECT now() AS sampled_at,
       (SELECT stats_reset FROM extensions.pg_stat_statements_info) AS stats_reset,
       coalesce(sum(calls), 0) AS rider_update_calls,
       coalesce(sum(calls) FILTER (WHERE query ILIKE '%"mobile_number" =%'), 0) AS phone_updates,
       coalesce(sum(calls) FILTER (WHERE query ILIKE '%"allotment_date" =%'), 0) AS date_updates,
       EXISTS (
           SELECT 1 FROM pg_trigger
           WHERE tgrelid = 'public.riders'::regclass
             AND tgname = 'trg_standardize_rider_mobile'
             AND tgenabled IN ('O', 'A')
       ) AS phone_trigger_enabled
FROM extensions.pg_stat_statements
WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
  AND query ILIKE '%UPDATE "public"."riders" SET%';
