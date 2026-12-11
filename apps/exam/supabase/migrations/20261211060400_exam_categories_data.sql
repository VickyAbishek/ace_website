-- Phase 1: the starting list of exam categories (PLAN §5, §8.2), from the old site's exam list.
-- Admins add, rename and archive categories in /a/taxonomy; this only seeds the first set.
-- vertical 4 = government exams, 5 = entrance and professional exams.
insert into public.exam_categories (name, short_name, vertical, position) values
  ('TNPSC Group 1', 'TNPSC G1', 4, 10),
  ('TNPSC Group 2', 'TNPSC G2', 4, 20),
  ('TNPSC Group 4', 'TNPSC G4', 4, 30),
  ('SSC CGL', 'SSC CGL', 4, 40),
  ('SSC CHSL', 'SSC CHSL', 4, 50),
  ('RRB NTPC', 'RRB NTPC', 4, 60),
  ('UPSC Civil Services', 'UPSC CSE', 4, 70),
  ('Banking (IBPS/SBI)', 'Banking', 4, 80),
  ('LIC AAO/ADO', 'LIC', 4, 90),
  ('Puducherry Govt (VAO/UDC/LDC)', 'PY Govt', 4, 100),
  ('NEET', 'NEET', 5, 110),
  ('GATE CS', 'GATE CS', 5, 120),
  ('CAT', 'CAT', 5, 130),
  ('UGC NET', 'NET', 5, 140);
