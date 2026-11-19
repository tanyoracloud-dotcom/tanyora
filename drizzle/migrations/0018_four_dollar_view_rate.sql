DO $migration$
DECLARE d text;
BEGIN
  SELECT pg_get_functiondef('public.record_view(text)'::regprocedure) INTO d;
  IF position('balance = balance + 0.003 where id = o' IN d) = 0 OR position('0.0003' IN d) = 0 THEN
    RAISE EXCEPTION 'Unexpected record_view definition; migration refused';
  END IF;
  d := replace(d, 'balance = balance + 0.003 where id = o', 'balance = balance + 0.004 where id = o');
  d := replace(d, '0.0003', '0.0004');
  EXECUTE d;
END $migration$;
NOTIFY pgrst, 'reload schema';