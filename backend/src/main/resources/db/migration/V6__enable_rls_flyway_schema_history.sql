-- Activa Row Level Security en la tabla interna de Flyway para bloquear
-- el acceso público vía PostgREST en Supabase (lint 0013_rls_disabled_in_public).
-- Sin políticas explícitas: deniega acceso a anon/authenticated; el rol de BD usado
-- por Spring Boot y Flyway mantiene acceso completo.
ALTER TABLE public.flyway_schema_history ENABLE ROW LEVEL SECURITY;
