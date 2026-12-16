-- 0018_api_grants.sql
-- Memberikan hak akses schema & tabel pada role API Supabase (authenticated & service_role).
-- Diperlukan pada project Supabase baru yang menonaktifkan default auto-grant di schema public.
-- Pembatasan per-baris dan per-role tetap ditegakkan oleh RLS (0017) serta trigger proteksi (0015 & 0017).

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;
