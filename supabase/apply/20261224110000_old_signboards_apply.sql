-- Para — bring the signboards the routes already show into the signboard library.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it, after
-- 20261224100000_signboard_library.sql is applied. One transaction. The 39 signboard files the
-- published map showed on 2026-12-24 are 23 pictures; each comes in once, with every file name it
-- has. `fingerprint` is the SHA-256 of the file as cleanSignboardSvg writes it
-- (src/features/routes/model/signboard-svg.ts); tests/unit/old-signboards-test.mjs checks each
-- against public/data/signboards/. The names are read from the pictures.
--
-- A signboard gets a hotspot only where its picture names one plainly: the hotspot's name, or the
-- name people call it by, is the picture's words. Five name no hotspot there is: Maligaya Zapote,
-- Maligaya Daan, Litex Sandigan, East Ave SSS PSA and Centris. Two pictures read SM Fairview and
-- differ by a hair in the drawing, so they are two signboards, the second named SM Fairview 2.
--
-- It never touches a route, and may be run again: a picture already in the library keeps its name,
-- its hotspots and whether it was taken out, and only gains a file name it lacked. A hotspot no
-- longer there is left out. Undo: 20261224110000_old_signboards_revert.sql.

begin;

do $$
begin
  if to_regclass('public.signboard') is null then
    raise exception 'old_signboards: the library is not there (apply 20261224100000_signboard_library first). Nothing was changed.';
  end if;
end $$;

-- No signboard is added in the studio while this looks and writes.
lock table public.signboard in share row exclusive mode;

-- What the pictures are: a name, a fingerprint and the files. The first file is the one switching
-- it on adds to a direction.
create temporary table old_board (name text, fingerprint text, files text[]) on commit drop;
insert into old_board values
  ('SM Fairview',
   'ad89694d462a8cdba387e674be61d6768a527abc884eb5a2a47043ac4a5b352a',
   array['33b014be-46be-4fa7-b3ce-294b70e0ae65.svg',
         'bd95bb42-67d4-4787-9e77-c86a36693535.svg',
         'c7e10f66-f5f8-4782-9ae4-68cac1fb0f6a.svg',
         'e158d66f-009e-49e8-8971-d607c3c65f63.svg']),
  ('SM Fairview 2',
   '4e2f6d578c66dd1e66e374acb810928a30ca3602b9aa067f2db9701006db5265',
   array['26026e7d-b962-49e9-9649-470bb99b7ace.svg',
         '3c9e0fcd-245f-4639-b500-cee13a171b9a.svg']),
  ('SM Fairview Ikot',
   'e38b129b35a5e30c015317e7eb4f1b8587fff8a0f156410e05868a9a5176646e',
   array['39c22c6e-e2ee-4121-83a1-6d5a58667c93.svg']),
  ('SM Fairview Terraces',
   '0447d627f70f765676bbc7ad6473c87c8cf6d71c5ccff58dad55cace47b9afae',
   array['66565174-1232-4850-bd10-66f5a446b0e0.svg',
         '7fed113b-fb47-4546-be28-9d92106c228e.svg']),
  ('B. Silang Kanan Ph 5',
   '967d183fd5769f11855191985eb50bb06289665405c1d36b91f65b6497df691a',
   array['58344586-4544-42c3-bf17-1d6f89523772.svg',
         'be4e98fa-0904-428f-8a05-e3ae2b00c8bc.svg',
         'efa9abe3-797d-4da5-a58f-56bf7b53f8a0.svg']),
  ('Maligaya Zapote',
   'd5b073f2e760e6fed2c9e0dae225985294152e8c6386e81b2870b774423a22ec',
   array['155d7019-c806-40a4-881a-4280ef262a88.svg',
         '6f04a916-9f12-4da9-8385-09a69fee2460.svg',
         'a6e75cbc-8b51-4d7e-9c1e-1d250cdd1b24.svg',
         'd6a1e8bd-6a21-4746-ba51-1ab997f3fdbb.svg']),
  ('Maligaya Daan',
   '95fb6b37f98ed935793bf710d8f29f16c20bad9971314c38d53751f4c09afc7d',
   array['0c8363a6-9803-46d6-9370-482996709e2e.svg',
         '4745e74d-6f62-4ba8-b304-7b0e3b7b314c.svg',
         'f6f10df4-1182-458f-b55e-bee17e80d3a4.svg']),
  ('Tala Malaria',
   'b6ae786fb0adc823ae4b1190bce18d99c3ee73c1438b070286a2b48bbda75422',
   array['133f2c15-8734-49b1-a6b2-2c05979d1d36.svg',
         '68c95b35-fb59-4557-ac0d-e87886a31adb.svg']),
  ('Bayan Simbahan',
   '8c99f0cb731c29be34f11b3b3e7ae947b95b65c5db9d51293ae2a7f513c15228',
   array['7fa30672-322c-41fa-9283-6d04f65cf1bd.svg']),
  ('Bayan Glori 7-11',
   '9f8dc16c2c456c4830ae85d111c9e98f7127c19d262956066e3d01011b482d65',
   array['917adc6d-0d85-4d13-8f73-a8bf41c593dc.svg']),
  ('Litex Manggahan',
   '554fa2095d75fc0ef3a062c9300b963bb9bf4256a1519cbd07b6bc3c37885321',
   array['aeffb62f-82b0-4b3b-8aae-894c84b6939f.svg',
         'ce378f8f-da78-4ba1-aa16-3594fc42d759.svg']),
  ('Litex Sandigan',
   '417327128b5b1e1ef19c4f5ac349ee10eb0286de0153cf995f3b7ed06b7dbb94',
   array['a59812b5-91f2-49b3-b3fe-209c59fcda8f.svg']),
  ('Philcoa T. Sora',
   'abcd6679b0b2a1244c46a1632e00432034982eff20cb7533f2b3ef8f65b1d9a4',
   array['7126ee27-d333-439c-8c2b-2be0ea868721.svg']),
  ('Philcoa City Hall',
   '1274f82a0026dda5e0253c877b184e4d4504c0fcf98e90be9f82f85bc4231be8',
   array['6a0bf946-bca1-4244-8e38-c0d8f9df8c25.svg']),
  ('Pasig Palengke',
   'e65031619fb45514cb87b4d42e4d2d74f37647db8b433824b323380597d05442',
   array['0d7b7154-3487-4519-8633-f1647a37677b.svg']),
  ('Buendia Taft NBI PGH Quiapo',
   'f89ca47e02f5874ef9e4437c3a675556112462aa2486f69c5db967525ef09da1',
   array['5e99a14b-aaaf-4ec6-a79d-014ccee56c16.svg',
         'fe1138da-f7f3-4693-a93b-41b9b909b2ac.svg']),
  ('Quiapo España',
   'a63f50bf016941e6bc0375b1543cb58a81f5f8414f78d20ea1cf591848f9ad0a',
   array['9c7613d8-2254-49d6-b92a-580dcda185b6.svg',
         'c6513dac-73a2-4269-8aef-da20d5daae01.svg']),
  ('GMA MRT Timog',
   'd47d6cf254a5609f9c586989442ca66410e514ee4cfe6c88ab1a9afd0f5c07f8',
   array['a58c04b0-b843-4240-9728-0d1f5038f24d.svg']),
  ('East Ave SSS PSA',
   '3813ffe73e15f243b136ae62c76615e67a6129e60375f055e70803d744864dc9',
   array['bf247991-7d0e-46b4-8f39-091b8d7ce67a.svg']),
  ('Centris',
   'a841cc2d4935f383f1b90a707881db15e571c5fc6d06d6378f25c54a20f85e51',
   array['cbea80fb-9ab4-49b6-91fb-d0c92755ec73.svg']),
  ('MRT Bel-Air Buendia Mkt. Ave. EDSA Bus Carousel',
   '8697ccd45041a39af9d4456ca6a876146503919eb4394244c53ea2308bd55ccb',
   array['626546cc-8ce0-4296-801c-d2a4a0cf6ccc.svg']),
  ('MRT Bel-Air Buendia Mkt. Ave. Bus Carousel',
   '3de323099548a25edff9d79fed172ab38ef1fb75d4d45631ffc4f614fe157c71',
   array['2ec1045a-31b1-4dc9-bf52-9efdae2db923.svg']),
  ('Washington P. Tamo PNR Mkt. Ave. Reposo',
   '4beb3cb45655dee04878ced388959bd797ad3b748590e00fd9e21b39b5832483',
   array['7f68b079-9f45-4a0b-84ed-32a1d44ed9a8.svg']);

-- Where each is offered: the first eight characters of its fingerprint, and a hotspot.
create temporary table old_board_stop (print text, stop_id uuid) on commit drop;
insert into old_board_stop values
  ('ad89694d', '85768952-a132-47ca-9e40-f94f56aa864a'), -- SM Fairview: SM Fairview
  ('ad89694d', 'a63f8b32-1993-41a0-a474-fdbdcd477b20'), -- SM Fairview: SM Fairview Main (SM Fairview)
  ('ad89694d', '0a310a0a-5432-481d-b345-71bd986f4c85'), -- SM Fairview: SM Fairview Main Babaan (SM Fairview)
  ('ad89694d', '9b633563-6835-4262-bd74-854739933b74'), -- SM Fairview: SM Fairview Public Transport Terminal (SM Fairview)
  ('ad89694d', '7c4af1de-b179-4f87-bb1f-1771c3ae4d29'), -- SM Fairview: SM City Fairview Jeepney Terminal (SM Fairview)
  ('ad89694d', 'f763e55c-d773-4df9-a3ab-753a90a3f035'), -- SM Fairview: UV Qiaopo Buendia Terminnal (SM Fairview)
  ('4e2f6d57', '85768952-a132-47ca-9e40-f94f56aa864a'), -- SM Fairview 2: SM Fairview
  ('4e2f6d57', 'a63f8b32-1993-41a0-a474-fdbdcd477b20'), -- SM Fairview 2: SM Fairview Main (SM Fairview)
  ('4e2f6d57', '0a310a0a-5432-481d-b345-71bd986f4c85'), -- SM Fairview 2: SM Fairview Main Babaan (SM Fairview)
  ('4e2f6d57', '9b633563-6835-4262-bd74-854739933b74'), -- SM Fairview 2: SM Fairview Public Transport Terminal (SM Fairview)
  ('4e2f6d57', '7c4af1de-b179-4f87-bb1f-1771c3ae4d29'), -- SM Fairview 2: SM City Fairview Jeepney Terminal (SM Fairview)
  ('4e2f6d57', 'f763e55c-d773-4df9-a3ab-753a90a3f035'), -- SM Fairview 2: UV Qiaopo Buendia Terminnal (SM Fairview)
  ('e38b129b', '85768952-a132-47ca-9e40-f94f56aa864a'), -- SM Fairview Ikot: SM Fairview
  ('e38b129b', 'a63f8b32-1993-41a0-a474-fdbdcd477b20'), -- SM Fairview Ikot: SM Fairview Main (SM Fairview)
  ('e38b129b', '0a310a0a-5432-481d-b345-71bd986f4c85'), -- SM Fairview Ikot: SM Fairview Main Babaan (SM Fairview)
  ('e38b129b', '9b633563-6835-4262-bd74-854739933b74'), -- SM Fairview Ikot: SM Fairview Public Transport Terminal (SM Fairview)
  ('e38b129b', '7c4af1de-b179-4f87-bb1f-1771c3ae4d29'), -- SM Fairview Ikot: SM City Fairview Jeepney Terminal (SM Fairview)
  ('e38b129b', 'f763e55c-d773-4df9-a3ab-753a90a3f035'), -- SM Fairview Ikot: UV Qiaopo Buendia Terminnal (SM Fairview)
  ('0447d627', '85768952-a132-47ca-9e40-f94f56aa864a'), -- SM Fairview Terraces: SM Fairview
  ('0447d627', 'a63f8b32-1993-41a0-a474-fdbdcd477b20'), -- SM Fairview Terraces: SM Fairview Main (SM Fairview)
  ('0447d627', '0a310a0a-5432-481d-b345-71bd986f4c85'), -- SM Fairview Terraces: SM Fairview Main Babaan (SM Fairview)
  ('0447d627', '9b633563-6835-4262-bd74-854739933b74'), -- SM Fairview Terraces: SM Fairview Public Transport Terminal (SM Fairview)
  ('0447d627', '7c4af1de-b179-4f87-bb1f-1771c3ae4d29'), -- SM Fairview Terraces: SM City Fairview Jeepney Terminal (SM Fairview)
  ('0447d627', 'f763e55c-d773-4df9-a3ab-753a90a3f035'), -- SM Fairview Terraces: UV Qiaopo Buendia Terminnal (SM Fairview)
  ('0447d627', '1d549d64-474f-4415-961d-08d01c7ab035'), -- SM Fairview Terraces: Fariview Terraces
  ('967d183f', 'c7efc6ba-d8d0-404f-a766-30979e04e9a0'), -- B. Silang Kanan Ph 5: Phase 5 (Bagong Silang Kanan 5)
  ('967d183f', 'cbaff28e-4ca8-4d37-9a2a-2a035e3cd660'), -- B. Silang Kanan Ph 5: Phase 5 (Bagong Silang Kanan 5)
  ('967d183f', 'cf8895c0-383e-4a00-b4e8-805802ead5a0'), -- B. Silang Kanan Ph 5: Kanlaon (Bagong Silang Kanan 5)
  ('b6ae786f', '68da8c25-7ed5-4983-881b-6b6d34c6e549'), -- Tala Malaria: Tala Jeepney Terminal (Tala)
  ('b6ae786f', '69cd8f62-576f-4a54-b246-558bfcb69542'), -- Tala Malaria: Malaria
  ('b6ae786f', 'c2d8cc85-3e2a-4856-8653-5de3bef38881'), -- Tala Malaria: Malaria
  ('b6ae786f', '6b8bb537-6ec2-4f63-85d8-a2f0a6e11305'), -- Tala Malaria: Metroplaza (Malaria)
  ('8c99f0cb', '963514b2-c3f3-4bf1-96a6-0ab7a15fa86a'), -- Bayan Simbahan: Bayan Simbahan (Novaliches)
  ('9f8dc16c', 'bb1f1b6b-48a8-4255-bc04-55168f5a14b7'), -- Bayan Glori 7-11: Bayan 7/11 (Novaliches)
  ('554fa209', 'f45d2a34-1a82-53b2-bd5c-02c703bd3460'), -- Litex Manggahan: Manggahan Station (Manggahan)
  ('abcd6679', '3fc68d52-0c9d-4117-95e6-eae2cdad9213'), -- Philcoa T. Sora: Philcoa
  ('abcd6679', '600db123-587c-4cbc-b4ea-a160c29fce04'), -- Philcoa T. Sora: Philcoa Uncle Johns (Philcoa)
  ('abcd6679', 'fee2c245-e7f6-460f-8669-f66659c5daaa'), -- Philcoa T. Sora: Philcoa underpass to Memorial Circle (Philcoa)
  ('abcd6679', 'def19363-26b3-5855-b3e0-d363dc170256'), -- Philcoa T. Sora: Tandang Sora Station (Tandang Sora)
  ('1274f82a', '3fc68d52-0c9d-4117-95e6-eae2cdad9213'), -- Philcoa City Hall: Philcoa
  ('1274f82a', '600db123-587c-4cbc-b4ea-a160c29fce04'), -- Philcoa City Hall: Philcoa Uncle Johns (Philcoa)
  ('1274f82a', 'fee2c245-e7f6-460f-8669-f66659c5daaa'), -- Philcoa City Hall: Philcoa underpass to Memorial Circle (Philcoa)
  ('1274f82a', 'e82fcfe8-dd16-493a-a791-c4e337b06440'), -- Philcoa City Hall: Quezon City Hall
  ('1274f82a', 'a1f52a81-6b3c-4219-a832-210cfbe54a9f'), -- Philcoa City Hall: Quezon City Hall NHA Interchange (Quezon City Hall)
  ('1274f82a', 'ddd06838-432f-5a5c-826a-b225822812b5'), -- Philcoa City Hall: Quezon Memorial Circle Station (Quezon City Hall)
  ('e6503161', '1cad6527-a3cd-4831-acc9-81c7d550d067'), -- Pasig Palengke: Pasig Palengke, SPED (Pasig)
  ('f89ca47e', '2deaa028-1bfa-4f14-bf6c-b50be6aced8c'), -- Buendia Taft NBI PGH Quiapo: Quiapo
  ('f89ca47e', 'e4faa6ea-0b67-4be7-b359-9ff87fd99575'), -- Buendia Taft NBI PGH Quiapo: Quiapo Church (Quiapo)
  ('f89ca47e', 'a03843b5-6eb6-47f7-88b5-3f5f78b83461'), -- Buendia Taft NBI PGH Quiapo: Pasig Quiapo Babaan (Quiapo)
  ('a63f50bf', '2deaa028-1bfa-4f14-bf6c-b50be6aced8c'), -- Quiapo España: Quiapo
  ('a63f50bf', 'e4faa6ea-0b67-4be7-b359-9ff87fd99575'), -- Quiapo España: Quiapo Church (Quiapo)
  ('a63f50bf', 'a03843b5-6eb6-47f7-88b5-3f5f78b83461'), -- Quiapo España: Pasig Quiapo Babaan (Quiapo)
  ('d47d6cf2', '0c212072-6886-48aa-a3cd-11edd0e7587f'), -- GMA MRT Timog: GMA (GMA Kamuning)
  ('d47d6cf2', '98521a81-c860-4eb1-b31a-45b949a00ea3'), -- GMA MRT Timog: MRT-3 GMA Kamuning Station (GMA Kamuning)
  ('8697ccd4', '4b636171-d93e-4044-b542-0bc72d046391'), -- MRT Bel-Air Buendia Mkt. Ave. EDSA Bus Carousel: MRT-3 Buendia Station (Buendia)
  ('8697ccd4', '68fc59e8-656d-494c-940c-628309a8dde8'), -- MRT Bel-Air Buendia Mkt. Ave. EDSA Bus Carousel: Buendia Washington Jeep Terminal (Buendia)
  ('8697ccd4', 'bb5ad67d-5671-49d1-9602-581da37f7280'), -- MRT Bel-Air Buendia Mkt. Ave. EDSA Bus Carousel: Makati Ave.
  ('8697ccd4', 'c1e6d5a9-6eba-4453-9e78-2a0d21e25d5a'), -- MRT Bel-Air Buendia Mkt. Ave. EDSA Bus Carousel: Makati Ave.
  ('3de32309', '4b636171-d93e-4044-b542-0bc72d046391'), -- MRT Bel-Air Buendia Mkt. Ave. Bus Carousel: MRT-3 Buendia Station (Buendia)
  ('3de32309', '68fc59e8-656d-494c-940c-628309a8dde8'), -- MRT Bel-Air Buendia Mkt. Ave. Bus Carousel: Buendia Washington Jeep Terminal (Buendia)
  ('3de32309', 'bb5ad67d-5671-49d1-9602-581da37f7280'), -- MRT Bel-Air Buendia Mkt. Ave. Bus Carousel: Makati Ave.
  ('3de32309', 'c1e6d5a9-6eba-4453-9e78-2a0d21e25d5a'), -- MRT Bel-Air Buendia Mkt. Ave. Bus Carousel: Makati Ave.
  ('4beb3cb4', '0ccc64e5-8f8e-444b-a32f-bcc81a6a75cc'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Washington
  ('4beb3cb4', 'f77a2528-2c63-47d3-972e-c4464ab8c604'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Washington
  ('4beb3cb4', '48afc768-4865-4451-96db-e25dbeb21f44'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Pasong Tamo, Gino Roses
  ('4beb3cb4', '5420f666-d18e-4668-9829-ccd43b0bc556'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Pasong Tamo, Gino Roses
  ('4beb3cb4', '4c48189f-bbbd-4ffb-a872-c125094cdf5c'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Mayapis, PNR
  ('4beb3cb4', 'c7945490-1498-4034-9e73-559d17de9831'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Mayapis, PNR
  ('4beb3cb4', 'bb5ad67d-5671-49d1-9602-581da37f7280'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Makati Ave.
  ('4beb3cb4', 'c1e6d5a9-6eba-4453-9e78-2a0d21e25d5a'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Makati Ave.
  ('4beb3cb4', '932a4b9c-4639-4bae-af05-3ac9f20668ae'), -- Washington P. Tamo PNR Mkt. Ave. Reposo: Nicanor Garcia (Reposo)
  ('4beb3cb4', 'a1ffb3ce-a866-4b32-8c12-399988223ef4'); -- Washington P. Tamo PNR Mkt. Ave. Reposo: Nicanor Garcia (Reposo)

-- A picture already there first gains the file names it lacked.
update public.signboard s
set other_file_names = s.other_file_names || missing.files
from (select b.fingerprint, array_agg(f order by f) as files
      from old_board b
      join public.signboard kept using (fingerprint), unnest(b.files) as f
      where f <> all (kept.file_name || kept.other_file_names)
      group by b.fingerprint) as missing
where s.fingerprint = missing.fingerprint;

-- Then the rest come in, each with its hotspots.
with brought_in as (
  insert into public.signboard (name, file_name, fingerprint, other_file_names, made_by)
  select b.name, b.files[1], b.fingerprint, b.files[2:], null
  from old_board b
  where not exists (select 1 from public.signboard s where s.fingerprint = b.fingerprint)
  returning id, fingerprint
)
insert into public.signboard_stop (signboard_id, stop_id)
select i.id, s.id
from brought_in i
join old_board_stop l on l.print = left(i.fingerprint, 8)
join public.stop s on s.id = l.stop_id;

do $$
begin
  if (select count(*) from old_board b join public.signboard s using (fingerprint)
      where b.files <@ (s.file_name || s.other_file_names)) <> 23 then
    raise exception 'old_signboards: not every picture came in with all its files. Nothing was changed.';
  end if;
end $$;

commit;
