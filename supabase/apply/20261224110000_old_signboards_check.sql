-- Para — check the old signboards came in, after 20261224110000_old_signboards_apply.sql.
--
-- Paste this whole file into the SQL editor (role: postgres) and run it. Read-only. One table of 27
-- rows, every `ok` should be t: 4 checks, then the 23 old pictures, most used first, each with its
-- name in the library now, its hotspots and how many directions list it. The pictures are found by
-- fingerprint, so one an editor renamed, or had added in the studio before the old ones came in,
-- counts as well.

with old_board (name, fingerprint, files) as (
  -- As the apply has them (tests/unit/old-signboards-test.mjs compares the two).
  values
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
   array['7f68b079-9f45-4a0b-84ed-32a1d44ed9a8.svg'])
),
kept as (
  select b.name as old_name, b.files, s.id, s.name, s.file_name || s.other_file_names as has,
         (select count(*) from public.route_variant v
          where v.signboards && (s.file_name || s.other_file_names)) as directions
  from old_board b left join public.signboard s using (fingerprint)
),
checks (n, what, ok) as (
  select 1, 'the library holds the 23 old pictures', (select count(id) from kept) = 23
  union all
  select 2, 'with their 39 files, each in one signboard',
         (select count(*) from kept, unnest(files) as f where f = any (has)) = 39
         and not exists (select 1 from public.signboard s, unnest(s.file_name || s.other_file_names) as f
                         group by f having count(*) > 1)
  union all
  select 3, 'every signboard a published route lists is in it',
         not exists (select 1 from public.route r join public.route_variant v on v.route_id = r.id,
                       unnest(v.signboards) as f
                     where r.status = 'approved'
                       and not exists (select 1 from public.signboard s
                                       where f = any (s.file_name || s.other_file_names)))
  union all
  select 4, 'every hotspot they name is a published one',
         not exists (select 1 from kept join public.signboard_stop l on l.signboard_id = kept.id
                     join public.stop h on h.id = l.stop_id
                     where h.status <> 'approved')
)
select n, what, ok, null as hotspots, null as boxes, null as files, null as directions
from checks
union all
select 4 + row_number() over (order by directions desc, coalesce(name, old_name)),
       coalesce(name, old_name || ': not in the library'),
       coalesce(files <@ has, false),
       coalesce((select string_agg(distinct coalesce(h.informal, h.name), ', ')
                 from public.signboard_stop l join public.stop h on h.id = l.stop_id
                 where l.signboard_id = kept.id), 'No hotspot yet'),
       (select count(*) from public.signboard_stop l where l.signboard_id = kept.id),
       cardinality(array_remove(has, null)),
       directions
from kept
order by n;
