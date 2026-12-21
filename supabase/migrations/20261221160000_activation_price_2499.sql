-- New orders cost 24.99 GEL. Never rewrite historical/pending order prices.
alter table public.activation_orders alter column amount_tetri set default 2499;
