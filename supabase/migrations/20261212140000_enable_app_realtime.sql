-- Abilita Realtime sulle tabelle usate dalla sincronizzazione dell'app.
-- Eseguire con Supabase CLI o SQL Editor.
DO $$
DECLARE
  table_name text;
  tabella_esistente boolean;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'presenze',
    'sabor_incontri',
    'animatori',
    'bambini',
    'status_bimbi',
    'squadre',
    'programmazione',
    'avvisi',
    'avvisi_sabor'
  ]
  LOOP
    SELECT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = table_name
    ) INTO tabella_esistente;

    IF NOT tabella_esistente THEN
      EXECUTE format(
        'ALTER PUBLICATION supabase_realtime ADD TABLE public.%I',
        table_name
      );
    END IF;
  END LOOP;
END $$;
