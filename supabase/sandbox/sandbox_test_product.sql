-- Manual setup for the unpublished PayPal Sandbox demo product.
-- This is not a migration. It inserts only this dedicated row and never updates data.
insert into public.products (
  id,
  name,
  slug,
  brand,
  description,
  price,
  category,
  image_url,
  stock,
  published
)
values (
  '7f3b4e80-8c22-4d6c-a9e1-4bfc0de60001',
  'CoolerZone Sandbox Test Product',
  'coolerzone-sandbox-test',
  'CoolerZone',
  'Producto ficticio para una demostración universitaria de PayPal Sandbox.',
  10.00,
  'Demostración Sandbox',
  null,
  100,
  false
)
on conflict do nothing;
