-- ============================================================================
-- NeatWash — seed data (services catalog)
-- Safe to run multiple times. Run AFTER 001_init.sql.
--
-- Creating the first admin user:
--   1. Supabase Dashboard → Authentication → Users → "Add user"
--      (email + password, enable "Auto Confirm User").
--   2. Promote the user to admin:
--        update public.profiles
--           set role = 'admin', full_name = '<nama-admin>'
--         where id = (select id from auth.users where email = '<email-admin-anda>');
--   Every new auth user gets a profile via the on_auth_user_created trigger
--   with the default role 'courier' and cannot access admin data.
-- ============================================================================

insert into public.services (name, description, category, price_per_unit, unit, duration_hours, is_active, is_popular)
values
  ('Cuci Kering Lipat', 'Dicuci bersih, dikeringkan, lalu dilipat rapi dan wangi. Pilihan paling praktis untuk cucian harian.', 'kiloan', 10000, 'kg', 48, true, true),
  ('Cuci Setrika', 'Dicuci, dikeringkan, lalu disetrika uap hingga rapi. Siap langsung dimasukkan ke lemari.', 'kiloan', 15000, 'kg', 48, true, false),
  ('Ekspres 6 Jam', 'Layanan kilat untuk kebutuhan mendadak. Dijemput prioritas dan selesai dalam 6 jam.', 'ekspres', 22000, 'kg', 6, true, true),
  ('Setrika Satuan', 'Setrika uap presisi per potong untuk kemeja, dress, atau seragam agar rapi sempurna.', 'satuan', 12000, 'pcs', 24, true, false),
  ('Cuci Bedcover', 'Bedcover dan selimut dicuci dengan mesin khusus berkapasitas besar lalu dikeringkan optimal.', 'satuan', 25000, 'pcs', 72, true, false),
  ('Cuci Karpet', 'Karpet dibersihkan menyeluruh dengan treatment noda dan pengeringan menyeluruh.', 'satuan', 35000, 'pcs', 72, true, false),
  ('Cuci Sepatu', 'Sepatu dicuci manual dengan sikat lembut dan deterjen khusus agar warna dan bahan tetap aman.', 'satuan', 30000, 'pcs', 48, true, false)
on conflict (name) do update
set
  description = excluded.description,
  category = excluded.category,
  price_per_unit = excluded.price_per_unit,
  unit = excluded.unit,
  duration_hours = excluded.duration_hours,
  is_popular = excluded.is_popular;

-- Optional: sample customers + orders for manual QA in Supabase mode.
-- Replace the customer UUIDs or let the database generate them.
-- insert into public.customers (name, phone_number, address) values
--   ('Nadia Kusuma', '6281200000001', 'Jl. Kemang Raya No. 18, Jakarta Selatan'),
--   ('Bima Santoso', '6281200000002', 'Jl. Senopati No. 42, Jakarta Selatan')
-- on conflict (phone_number) do nothing;
