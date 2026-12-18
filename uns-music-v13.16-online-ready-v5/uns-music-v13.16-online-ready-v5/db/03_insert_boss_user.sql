INSERT INTO public.uns_boss_users (user_id, email)
VALUES ('9edc90d3-6324-4dfd-ab71-65be459e57bc', 'unsmusic@gmail.com')
ON CONFLICT (user_id) DO NOTHING;
