update public.profiles
set widgets = widgets - 'spotify_token' - 'spotify_refresh'
where widgets ?| array['spotify_token', 'spotify_refresh'];
