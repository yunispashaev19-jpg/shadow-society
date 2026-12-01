ALTER TABLE public.match_results ADD COLUMN IF NOT EXISTS pot_won integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.player_winnings(_player uuid)
RETURNS TABLE(all_time bigint, season bigint, season_start timestamptz, season_end timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    COALESCE(SUM(pot_won), 0)::bigint,
    COALESCE(SUM(pot_won) FILTER (WHERE created_at >= date_trunc('month', now() AT TIME ZONE 'utc') AT TIME ZONE 'utc'), 0)::bigint,
    date_trunc('month', now() AT TIME ZONE 'utc') AT TIME ZONE 'utc',
    (date_trunc('month', now() AT TIME ZONE 'utc') + interval '1 month') AT TIME ZONE 'utc'
  FROM public.match_results WHERE user_id = _player AND auth.uid() IS NOT NULL;
$$;
REVOKE ALL ON FUNCTION public.player_winnings(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.player_winnings(uuid) TO authenticated;

UPDATE public.shop_items SET price = v.p FROM (VALUES
 ('emote_innocent',5000),('emote_suspect',5000),('frame_slate',25000),
 ('avatar_vela',150000),('avatar_corvus',150000),('frame_moonlit',400000),
 ('avatar_juno',800000),('frame_violet',1500000),('avatar_sable',3000000)) AS v(id,p)
WHERE shop_items.id = v.id;