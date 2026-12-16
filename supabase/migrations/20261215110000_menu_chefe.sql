-- Seed Menu Chefe (arroz menu) dishes from Menu_chefe_ecra screen posters.
insert into public.menu_items (
  restaurant_id,
  category_id,
  item_key,
  name_pt,
  name_en,
  description_pt,
  description_en,
  price_euros,
  sort_order,
  is_active
)
values
  (
    'menuChefe', 'menus', 'polvoAlgarvio',
    'Polvo algarvio com manteiga de alho',
    'Algarvian octopus with garlic butter',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    18.50, 1, true
  ),
  (
    'menuChefe', 'menus', 'tirasChocoPanadas',
    'Tiras de choco panadas',
    'Breaded cuttlefish strips',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 2, true
  ),
  (
    'menuChefe', 'menus', 'pataniscasBacalhau',
    'Pataniscas de bacalhau (2 un.)',
    'Codfish fritters (2 pcs)',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 3, true
  ),
  (
    'menuChefe', 'menus', 'pasteisBacalhau',
    'Pastéis de bacalhau',
    'Codfish cakes',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 4, true
  ),
  (
    'menuChefe', 'menus', 'pastelFolhadoChaves',
    'Pastel folhado de Chaves',
    'Chaves puff pastry',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 5, true
  ),
  (
    'menuChefe', 'menus', 'tirasFrangoPanadas',
    'Tiras de frango panadas',
    'Breaded chicken strips',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 6, true
  ),
  (
    'menuChefe', 'menus', 'fileteDourada',
    'Filete de dourada com manteiga de alho',
    'Sea bream fillet with garlic butter',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    13.50, 7, true
  ),
  (
    'menuChefe', 'menus', 'filetePescada',
    'Filete de pescada com manteiga de alho',
    'Hake fillet with garlic butter',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 8, true
  ),
  (
    'menuChefe', 'menus', 'alheiraMirandela',
    'Alheira de Mirandela com ovo',
    'Mirandela alheira sausage with egg',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 9, true
  ),
  (
    'menuChefe', 'menus', 'croquetesCarne',
    'Croquetes de carne',
    'Meat croquettes',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 10, true
  ),
  (
    'menuChefe', 'menus', 'bifesPorcoPanados',
    'Bifes de porco panados',
    'Breaded pork cutlets',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    12.50, 11, true
  ),
  (
    'menuChefe', 'menus', 'arrozFornoChefe',
    'Arroz de forno à chefe',
    'Chef''s baked rice',
    'Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    'Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    13.50, 12, true
  ),
  (
    'menuChefe', 'menus', 'mistoLusitano',
    'Misto lusitano',
    'Lusitano mixed plate',
    '1 filete de pescada, 6 tiras de choco e 1 pastel de bacalhau. Menu com bebida incluída (limonada 20cl, refrigerante 20cl, imperial 20cl ou água 33cl). Servido com salada de vegetais, alface estaladiça e tacho de arroz.',
    '1 hake fillet, 6 cuttlefish strips and 1 codfish cake. Menu with drink included (20cl lemonade, 20cl soft drink, 20cl draught beer or 33cl water). Served with vegetable salad, crisp lettuce and a pot of rice.',
    13.50, 13, true
  )
on conflict (restaurant_id, item_key) do update set
  category_id = excluded.category_id,
  name_pt = excluded.name_pt,
  name_en = excluded.name_en,
  description_pt = excluded.description_pt,
  description_en = excluded.description_en,
  price_euros = excluded.price_euros,
  sort_order = excluded.sort_order;
