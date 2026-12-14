-- =============================================================================
-- Price memory, stage 1 part 3: the 2026 register.
--
-- Source: OneDrive "PHC DATA/2026/Project List.xlsx", sheet "2026", read
-- 2026-12-12. It is the official register — the only place that says which
-- tenders exist, who the main contractor was, and when each request moved
-- along the chain. The folders are named after it, not the other way round.
--
-- WHY A TABLE AND NOT A SPREADSHEET READ. Everything stage 2 extracts hangs off
-- a tender code, and the archive's codes are not derivable from folder names:
-- the year folder is not a year (OM24189 sits under 2025), the serial is NOT
-- unique (FA26033/OM26033 and AB26094/FA26094 each share one across owner
-- prefixes), and ~12% of projects were quoted to several main contractors at
-- once. So the key is the full code, and the unit of record is
-- (code x contractor) — that is what price_book_submissions is.
--
-- WHAT THIS DOES NOT DO. No prices. No file manifest, no folder crawl, no
-- extraction: this is the spine those hang off. price_book_lines and
-- price_book_line_prices (design section 6) come with the extraction pass.
--
-- EXCLUSIONS ARE ENFORCED, NOT JUST OMITTED. Mo named nine projects on
-- 2026-12-12 to be treated as if they did not exist. Four of them are in the
-- 2026 register; the rest are 2023-2025 or have no code at all. Leaving them
-- out of this INSERT would last exactly until the next ingest, so the list is
-- a table and a trigger refuses the codes on the way in. The list is the
-- reason a reader will find register rows 20, 25, 75 and 85 missing.
--
-- READ ACCESS follows the pricing loop, not the pipeline: cost readers and
-- pricers. The register names clients, contractors and who sat on a request
-- for how long — it is commercial, and suppliers must never see it. A test
-- asserts the supplier role gets zero rows.
--
-- NOT APPLIED REMOTELY. Local/CI only until explicitly approved.
-- =============================================================================

-- ============ 1. The exclusion list ============
CREATE TABLE IF NOT EXISTS public.price_book_excluded (
  label       text PRIMARY KEY,
  code        text UNIQUE,
  excluded_on date NOT NULL DEFAULT CURRENT_DATE,
  note        text
);
COMMENT ON TABLE public.price_book_excluded IS
  'Projects the owner told us to treat as non-existent in the price book. Enforced on insert into price_book_tenders. A row with a NULL code is a project the register never gave a code.';

ALTER TABLE public.price_book_excluded ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Price book exclusions readable by pricers and cost readers" ON public.price_book_excluded;
CREATE POLICY "Price book exclusions readable by pricers and cost readers"
  ON public.price_book_excluded FOR SELECT TO authenticated
  USING (public.can_read_commercial_cost((SELECT auth.uid())) OR public.is_pricer((SELECT auth.uid())));
DROP POLICY IF EXISTS audit_session_boundary ON public.price_book_excluded;
CREATE POLICY audit_session_boundary ON public.price_book_excluded AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));
REVOKE ALL ON public.price_book_excluded FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.price_book_excluded TO authenticated;
GRANT ALL ON public.price_book_excluded TO service_role;

-- ============ 2. The tender ============
CREATE TABLE IF NOT EXISTS public.price_book_tenders (
  code             text PRIMARY KEY,
  owner_prefix     text NOT NULL CHECK (owner_prefix ~ '^[A-Z]{2}$'),
  serial           integer NOT NULL,          -- NOT unique: see the header
  year             integer NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  project_name     text,
  track            text CHECK (track IN ('jih', 'tender')),
  register_row     integer,                   -- the sheet's S. No., for tracing a row back
  register_person  text,
  register_remark  text,
  source_register  text NOT NULL DEFAULT 'PHC DATA/2026/Project List.xlsx',
  created_at       timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN public.price_book_tenders.serial IS
  'The five digits of the code. Not unique — FA26033/OM26033 and AB26094/FA26094 share one. Join on code.';
COMMENT ON COLUMN public.price_book_tenders.year IS
  'From the register, never from the folder: OM24189 sits under the 2025 folder.';
COMMENT ON COLUMN public.price_book_tenders.register_remark IS
  'The register''s own Remark cell, verbatim. In 2026 defect notes also migrated into the project name, so this column is not the whole story.';
CREATE INDEX IF NOT EXISTS price_book_tenders_serial_idx ON public.price_book_tenders (year, serial);

-- ============ 3. The tender x contractor row ============
CREATE TABLE IF NOT EXISTS public.price_book_submissions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tender_code    text NOT NULL REFERENCES public.price_book_tenders(code) ON DELETE CASCADE,
  variant_index  smallint NOT NULL CHECK (variant_index >= 0),
  contractor     text,
  from_marie     date,
  to_robbie      date,
  from_robbie    date,
  to_kallas      date,
  from_kallas    date,
  back_to_marie  date,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tender_code, variant_index)
);
COMMENT ON TABLE public.price_book_submissions IS
  'One main contractor we quoted for one tender. variant_index 0 is the register''s own row; 1..n are its contractor sub-rows. The same scope quoted to N contractors is N submissions and later N pricing files — one approved price per quotation forbids folding them into one.';
COMMENT ON COLUMN public.price_book_submissions.from_marie IS
  'The register''s workflow dates, verbatim. "NONE" cells are NULL. The chain is complete in under 10% of rows, so it is a trace, not a cycle-time baseline.';
CREATE INDEX IF NOT EXISTS price_book_submissions_tender_idx ON public.price_book_submissions (tender_code);

-- ============ 4. The exclusion is enforced ============
CREATE OR REPLACE FUNCTION public.price_book_reject_excluded()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _label text;
BEGIN
  SELECT label INTO _label FROM public.price_book_excluded WHERE code = NEW.code;
  IF _label IS NOT NULL THEN
    RAISE EXCEPTION 'This project is excluded from the price book: % | هذا المشروع مستثنى من كتاب الأسعار: %',
      _label, _label USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_price_book_tenders_excluded ON public.price_book_tenders;
CREATE TRIGGER trg_price_book_tenders_excluded
  BEFORE INSERT OR UPDATE OF code ON public.price_book_tenders
  FOR EACH ROW EXECUTE FUNCTION public.price_book_reject_excluded();

-- ============ 5. Who may read it ============
ALTER TABLE public.price_book_tenders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Price book tenders readable by pricers and cost readers" ON public.price_book_tenders;
CREATE POLICY "Price book tenders readable by pricers and cost readers"
  ON public.price_book_tenders FOR SELECT TO authenticated
  USING (public.can_read_commercial_cost((SELECT auth.uid())) OR public.is_pricer((SELECT auth.uid())));
DROP POLICY IF EXISTS audit_session_boundary ON public.price_book_tenders;
CREATE POLICY audit_session_boundary ON public.price_book_tenders AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));
REVOKE ALL ON public.price_book_tenders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.price_book_tenders TO authenticated;
GRANT ALL ON public.price_book_tenders TO service_role;

ALTER TABLE public.price_book_submissions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Price book submissions readable by pricers and cost readers" ON public.price_book_submissions;
CREATE POLICY "Price book submissions readable by pricers and cost readers"
  ON public.price_book_submissions FOR SELECT TO authenticated
  USING (public.can_read_commercial_cost((SELECT auth.uid())) OR public.is_pricer((SELECT auth.uid())));
DROP POLICY IF EXISTS audit_session_boundary ON public.price_book_submissions;
CREATE POLICY audit_session_boundary ON public.price_book_submissions AS RESTRICTIVE FOR ALL TO authenticated
  USING ((SELECT public.has_app_access(auth.uid()))) WITH CHECK ((SELECT public.has_app_access(auth.uid())));
REVOKE ALL ON public.price_book_submissions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.price_book_submissions TO authenticated;
GRANT ALL ON public.price_book_submissions TO service_role;

-- ============ 6. The 2026 register ============
-- 100 tender codes (102 register rows, minus the 4 excluded, plus the 2 that
-- share a serial under a second owner prefix) and 120 (code x contractor) rows.
-- Re-runnable: ON CONFLICT DO NOTHING, so a replay of this migration adds
-- nothing and a later correction is a migration of its own, not an edit here.
INSERT INTO public.price_book_excluded (label, code, excluded_on) VALUES
  ('AB25096 - SEVEN EXIT 15 Development - SEVEN', 'AB25096', '2026-12-12'::date),
  ('AH26025 - westfield-jeddah - Cenomi - JIH', 'AH26025', '2026-12-12'::date),
  ('AH26085 - Westfield Riyadh - Cenomi - JIH', 'AH26085', '2026-12-12'::date),
  ('AN23149-FA - Kempinski Al Queshan Hotel - OLAYA DISTRICT - ACUD', 'AN23149-FA', '2026-12-12'::date),
  ('BA24127 - TAIF ENTERTAINMENT COMPLEX - UCC- JIH', 'BA24127', '2026-12-12'::date),
  ('Khobar Office Villa (Jadeite) - Projective', NULL, '2026-12-12'::date),
  ('OM25167 - Bollards & Trash Bins Mockup - SEVEN', 'OM25167', '2026-12-12'::date),
  ('OM26020 - Granada Mall Sky Bridge - OSOOL - JIH', 'OM26020', '2026-12-12'::date),
  ('OM26075-FA - The Belleview Riyadh - Unified - JIH', 'OM26075-FA', '2026-12-12'::date)
ON CONFLICT (label) DO NOTHING;

INSERT INTO public.price_book_tenders
  (code, owner_prefix, serial, year, project_name, track, register_row, register_person, register_remark)
VALUES
  ('FA26001', 'FA', 26001, 2026, 'KAFD', 'jih', 1, 'AHMAD', NULL),
  ('OM26002', 'OM', 26002, 2026, 'JEDDAH HISTORICAL DISTRICT', 'jih', 2, 'AHMAD', NULL),
  ('AB26003', 'AB', 26003, 2026, 'Diplomatic quarter fazari plaza and kindi plaza', 'jih', 3, NULL, NULL),
  ('FA26004', 'FA', 26004, 2026, 'QIDDIYA Northwest Transport Hub', 'tender', 4, NULL, NULL),
  ('OM26005', 'OM', 26005, 2026, 'Al Salam District, Jeddah - لا توجد رسومات', 'jih', 5, NULL, NULL),
  ('OM26006', 'OM', 26006, 2026, 'ALFANAR MULTI-STORY PARKING', 'tender', 6, NULL, NULL),
  ('OM26007', 'OM', 26007, 2026, 'NMDC External Signs and Traffic Signs', 'jih', 7, NULL, NULL),
  ('MO26008', 'MO', 26008, 2026, 'P1.8 LED Screen', NULL, 8, 'Marie', NULL),
  ('MO26009', 'MO', 26009, 2026, 'LED Screen indoor', NULL, 9, 'Marie', NULL),
  ('OM26010', 'OM', 26010, 2026, 'DHABBAB TOWERS - DESIGN SUPPLY AND INSTALL', NULL, 10, 'Marie', NULL),
  ('AB26011', 'AB', 26011, 2026, 'Alhuda Park  Mall', 'jih', 11, NULL, NULL),
  ('AH26012', 'AH', 26012, 2026, 'Stand Alone Light Boxes for Advertising', 'jih', 12, NULL, NULL),
  ('OM26013', 'OM', 26013, 2026, 'KING FAHD INTERNATIONAL STADIUM', 'jih', 13, NULL, NULL),
  ('NO26014', 'NO', 26014, 2026, 'EZ Bank - Riyadh', NULL, 14, NULL, NULL),
  ('FA26015', 'FA', 26015, 2026, 'Oud Al Barqa  - Riyadh', 'tender', 15, NULL, NULL),
  ('OM26016', 'OM', 26016, 2026, 'GOSI Headquarters RUH Project in ITCC Riyadh,', 'tender', 16, NULL, NULL),
  ('OM26017', 'OM', 26017, 2026, 'ASIR PRISOM', 'tender', 17, NULL, NULL),
  ('OM26018', 'OM', 26018, 2026, 'Opera Block Townhouses Diriyah', 'tender', 18, NULL, NULL),
  ('OM26019', 'OM', 26019, 2026, 'CAPELLA HOTEL - KING SALMAN KNOWLEDGE DISTRICT (KSKD)', 'tender', 19, NULL, NULL),
  ('FA26021', 'FA', 26021, 2026, 'KINGS COLLEGE IN SEDRA 2 B - Roshan', 'jih', 21, NULL, NULL),
  ('AH26022', 'AH', 26022, 2026, 'KFUPM - College of Engineering - يوجد نواقص من ماري', 'tender', 22, NULL, NULL),
  ('FA26023', 'FA', 26023, 2026, 'COMMERCIAL ADMINISTRATIVE BUILDING-MALGA AREA - RIYADH', 'tender', 23, NULL, NULL),
  ('OM26024', 'OM', 26024, 2026, 'AL-ALIYAA HYATT HOUSE - KEC, Madinah', 'tender', 24, NULL, NULL),
  ('FA26026', 'FA', 26026, 2026, 'OSUS Project  P134 تحتاج تفاصيل من ماري', 'jih', 26, NULL, NULL),
  ('OM26027', 'OM', 26027, 2026, 'Banan SPINE MALL', 'tender', 27, NULL, NULL),
  ('OM26028', 'OM', 26028, 2026, 'Sign Board - عمر كلاس واتساب', NULL, 28, NULL, NULL),
  ('FA26029', 'FA', 26029, 2026, 'DC Northen community Northwest', 'tender', 29, NULL, NULL),
  ('AH26030', 'AH', 26030, 2026, 'Diriyah Media District – MBC Plots', 'tender', 30, NULL, NULL),
  ('AH26031', 'AH', 26031, 2026, 'Janadriyah Anchor Assets – Experience Saudi - Qiddiyah - Experince Center', 'tender', 31, NULL, NULL),
  ('FA26032', 'FA', 26032, 2026, 'Al Rajhi HQ', 'jih', 32, NULL, NULL),
  ('FA26033', 'FA', 26033, 2026, 'Al Moosa Hospital - Al Khobar', 'tender', 33, NULL, NULL),
  ('OM26033', 'OM', 26033, 2026, NULL, NULL, 33, NULL, NULL),
  ('FA26034', 'FA', 26034, 2026, 'KAFD A.07 Offices, Park, Monorail Station & Car parking', 'tender', 34, NULL, NULL),
  ('FA26035', 'FA', 26035, 2026, 'LANGHAM HOTEL - Diriyah', 'tender', 35, NULL, NULL),
  ('FA26036', 'FA', 26036, 2026, 'Al Mana Hospital', 'jih', 36, NULL, NULL),
  ('FA26037', 'FA', 26037, 2026, 'Riyadh Shooting Range (RSR)', 'jih', 37, NULL, NULL),
  ('NO26038', 'NO', 26038, 2026, 'Swissotel, Al Maqam - Tower F - Makkah', NULL, 38, NULL, NULL),
  ('FA26039', 'FA', 26039, 2026, 'DC-HEAD QUARTER (HQ) CAMPUS RELOCATION DIRIYAH', 'jih', 39, NULL, NULL),
  ('FA26040', 'FA', 26040, 2026, 'Wadi Safar - Amansamar Branded Residences(Z3)', 'jih', 40, NULL, NULL),
  ('FA26041', 'FA', 26041, 2026, 'Misk City-District 05A', 'tender', 41, NULL, NULL),
  ('FA26042', 'FA', 26042, 2026, 'King Salman International Airport Private Aviation', 'tender', 42, NULL, NULL),
  ('AH26043', 'AH', 26043, 2026, 'ARAMCO PROJECT - P4T1,P4T3 &P3T4', 'jih', 43, NULL, NULL),
  ('OM26044', 'OM', 26044, 2026, 'QIDDIYA E-GAMES ARENA', 'tender', 44, NULL, NULL),
  ('FA26045', 'FA', 26045, 2026, 'SEVEN AL AHSA Entertainment Complex', 'jih', 45, NULL, NULL),
  ('OM26046', 'OM', 26046, 2026, 'A11 Main Works Project  Al Ula', 'tender', 46, NULL, NULL),
  ('AH26047', 'AH', 26047, 2026, 'Holiday Inn Hotel - Riyadh', 'jih', 47, NULL, NULL),
  ('OM26048', 'OM', 26048, 2026, 'Riyadh Golf Club', 'jih', 48, NULL, NULL),
  ('FA26049', 'FA', 26049, 2026, 'Four Seasons Project - Diriyah Gate', 'jih', 49, NULL, NULL),
  ('FA26050', 'FA', 26050, 2026, 'STC - Building - Dharan', 'jih', 50, NULL, NULL),
  ('OM26051', 'OM', 26051, 2026, 'Riyadh Metro Expo Station', 'tender', 51, NULL, NULL),
  ('OM26052', 'OM', 26052, 2026, 'NHC Sananya V5 Villa and Apartment Bldg', 'jih', 52, NULL, NULL),
  ('AH26053', 'AH', 26053, 2026, 'Misk Villas Project - Riyadh', 'jih', 53, NULL, NULL),
  ('OM26054', 'OM', 26054, 2026, 'BLVD District', 'jih', 54, NULL, NULL),
  ('OM26055', 'OM', 26055, 2026, 'JUBAIL MEDICAL CENTRE-Jubail', 'tender', 55, NULL, NULL),
  ('AB26056', 'AB', 26056, 2026, 'SEVEN Waste Bin - Formula E and Golfi- Entertainers - MOCKUP', 'jih', 56, 'Marie', NULL),
  ('FA26057', 'FA', 26057, 2026, 'RCU- AL-MUTADIL EQUESTRAIN VILLAGE (ALULA)', 'jih', 57, NULL, NULL),
  ('FA26058', 'FA', 26058, 2026, 'MOD- Facilities - Abqiq & Tabuk', 'tender', 58, NULL, NULL),
  ('OM26059', 'OM', 26059, 2026, 'Qiddiya Resort Core PKG 11', 'tender', 59, NULL, NULL),
  ('OM26060', 'OM', 26060, 2026, 'CEER Admin Building - Jeddah', 'tender', 60, NULL, NULL),
  ('FA26061', 'FA', 26061, 2026, 'INTERCONTINENTAL HOTEL - LEMAR', 'tender', 61, NULL, NULL),
  ('FA26062', 'FA', 26062, 2026, 'Waldorf Astoria Hotel Renovation Madinah', 'tender', 62, NULL, NULL),
  ('FA26063', 'FA', 26063, 2026, 'The Amphitheatre Main Contract Works, Riyadh, KSA', 'tender', 63, NULL, NULL),
  ('FA26064', 'FA', 26064, 2026, 'King Salman Park Project', 'jih', 64, NULL, NULL),
  ('AH26065', 'AH', 26065, 2026, 'Laysen Vally installation of lighting shapes', 'jih', 65, NULL, NULL),
  ('AB26066', 'AB', 26066, 2026, 'SEVEN MAKKAH - Digital External Logo', 'jih', 66, NULL, NULL),
  ('FA26067', 'FA', 26067, 2026, 'RUH01 16MW Data Centre - Riyadh', 'jih', 67, NULL, NULL),
  ('FA26068', 'FA', 26068, 2026, 'DSQ Package 6 Diriyah -', 'jih', 68, NULL, NULL),
  ('AB26069', 'AB', 26069, 2026, 'SEVEN Obhur Entertainment Complex', 'jih', 69, NULL, NULL),
  ('OM26070-AB', 'OM', 26070, 2026, 'Artwork Signs in Riyadh', 'jih', 70, NULL, 'المشروع واصلني من ماري خالص من روبي بتاريخ الارسال لاحمد كلاس'),
  ('OM26071', 'OM', 26071, 2026, 'NUPCO Project - JEDDAH', 'jih', 71, NULL, NULL),
  ('FA26072', 'FA', 26072, 2026, 'Qiddiya EVL Project', 'jih', 72, NULL, NULL),
  ('AH26073', 'AH', 26073, 2026, '1 Hotel Diriyah', 'jih', 73, NULL, NULL),
  ('AH26074', 'AH', 26074, 2026, 'Ministry of Housing - Al Jouf', 'jih', 74, NULL, NULL),
  ('FA26076', 'FA', 26076, 2026, 'King Salman Bin Abdulaziz Project to Expand Quba Mosque', 'tender', 76, NULL, NULL),
  ('AH26077', 'AH', 26077, 2026, 'SEVEN External Digital Logo Makkah', 'jih', 77, 'With Marie', NULL),
  ('FA26078', 'FA', 26078, 2026, 'DSQ Package 7 Diriyah -', 'jih', 78, NULL, NULL),
  ('FA26079', 'FA', 26079, 2026, 'HIVE AL-YARMOUK RIYADH', 'tender', 79, NULL, NULL),
  ('FA26080', 'FA', 26080, 2026, 'Marafy Al Arous 1B- Jeddah', 'tender', 80, NULL, NULL),
  ('FA26081', 'FA', 26081, 2026, 'Ajyad Branded Residence Tower – Makkah Al Mukarramah', 'tender', 81, NULL, NULL),
  ('FA26082', 'FA', 26082, 2026, 'U-View Jeddah Tower - Jeddah', 'tender', 82, NULL, NULL),
  ('AB26083', 'AB', 26083, 2026, 'KeyStone Project Diriyah Riyadh', NULL, 83, NULL, NULL),
  ('FA26084', 'FA', 26084, 2026, 'CP10 Infrastructural Package Phase 2 KSP', 'jih', 84, NULL, NULL),
  ('FA26086', 'FA', 26086, 2026, 'WP-07 PENDRY HOTEL - DIRIYAH, KSA', 'tender', 86, NULL, NULL),
  ('AB26087', 'AB', 26087, 2026, 'Directional Totem MOCK-UP REQUEST - SEVEN OBHUR Jeddah', 'jih', 87, NULL, NULL),
  ('FA26088', 'FA', 26088, 2026, 'The Souq Areas EXPO 2030 - RIYADH', 'tender', 88, NULL, NULL),
  ('AB26089', 'AB', 26089, 2026, 'MASAR MALL', NULL, 89, NULL, NULL),
  ('FA26090', 'FA', 26090, 2026, 'Four Season Renovation -  Kingdom Tower - Riyadh', 'tender', 90, NULL, NULL),
  ('OM26091', 'OM', 26091, 2026, 'SOUTH DHAHRAN HOME OWNERSHIP FINAL SITE DEVELOPMENT INCREMENT', 'tender', 91, NULL, NULL),
  ('FA26092', 'FA', 26092, 2026, 'Al Rajhi Hospital and Medical Centre  (Jeddah)', 'tender', 92, NULL, NULL),
  ('AH26093', 'AH', 26093, 2026, 'CROWNE PLAZA - AL KHOBAR', 'jih', 93, NULL, NULL),
  ('AB26094', 'AB', 26094, 2026, 'P4-Ansam AL Khafji', 'tender', 94, NULL, NULL),
  ('FA26094', 'FA', 26094, 2026, NULL, NULL, 94, NULL, NULL),
  ('FA26095', 'FA', 26095, 2026, 'RBC – AL MASSAR, Mixed Use Development Project, Commercial Building Plots, RIYADH', 'tender', 95, NULL, NULL),
  ('OM26096', 'OM', 26096, 2026, 'Wayfinding & Signage Refurbishment at KFIA', 'jih', 96, NULL, NULL),
  ('FA26097', 'FA', 26097, 2026, 'Dammam Hotel and Water Park', 'jih', 97, NULL, NULL),
  ('AB26098', 'AB', 26098, 2026, 'King Salman International Airport (KSIA) Riyadh Terminal 6', 'tender', 98, NULL, NULL),
  ('AH26099', 'AH', 26099, 2026, 'Jeddah Park - Internal Seating', 'jih', 99, NULL, NULL),
  ('FA26100', 'FA', 26100, 2026, 'Boulevard Southeast Package A (Residential)', 'tender', 100, NULL, NULL),
  ('OM26101', 'OM', 26101, 2026, 'The Avenues Riyadh Phase 2 – Towers - NS 08', 'jih', 101, NULL, NULL),
  ('FA26102', 'FA', 26102, 2026, 'Quba Mosque Expansion King Salman Project', 'tender', 102, NULL, NULL)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.price_book_submissions
  (tender_code, variant_index, contractor, from_marie, to_robbie, from_robbie, to_kallas, from_kallas, back_to_marie)
VALUES
  ('FA26001', 0, 'MID Contracting', '2026-01-11'::date, '2026-01-12'::date, NULL, NULL, NULL, NULL),
  ('OM26002', 0, NULL, '2026-01-11'::date, '2026-01-12'::date, NULL, NULL, NULL, NULL),
  ('AB26003', 0, 'OSOOL', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26004', 0, 'SAMA', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26004', 1, 'CSCEC', NULL, NULL, NULL, NULL, NULL, NULL),
  ('OM26005', 0, 'MBL', NULL, NULL, NULL, NULL, NULL, NULL),
  ('OM26006', 0, 'ASTRA Construction', '2026-01-22'::date, '2026-01-27'::date, NULL, NULL, NULL, NULL),
  ('OM26007', 0, 'SAUDI LANDSCAPE', '2026-01-28'::date, NULL, NULL, NULL, NULL, '2026-01-28'::date),
  ('MO26008', 0, 'Cenomi', NULL, NULL, NULL, NULL, NULL, NULL),
  ('MO26009', 0, 'Ala Alush', NULL, NULL, NULL, NULL, NULL, NULL),
  ('OM26010', 0, 'OSOOL', NULL, NULL, NULL, NULL, NULL, NULL),
  ('AB26011', 0, 'HAMAT', '2026-02-02'::date, '2026-02-03'::date, NULL, NULL, NULL, NULL),
  ('AH26012', 0, 'CENOMI', '2026-02-03'::date, '2026-02-03'::date, NULL, NULL, NULL, NULL),
  ('OM26013', 0, 'SBG', '2026-02-01'::date, '2026-02-04'::date, NULL, NULL, NULL, NULL),
  ('NO26014', 0, NULL, '2026-02-10'::date, '2026-02-11'::date, NULL, NULL, NULL, NULL),
  ('FA26015', 0, 'MASAH', '2026-02-11'::date, '2026-02-12'::date, NULL, NULL, NULL, NULL),
  ('FA26015', 1, 'MAS', '2026-06-07'::date, '2026-06-08'::date, NULL, NULL, NULL, NULL),
  ('OM26016', 0, 'BLUU GALLERY', '2026-02-15'::date, '2026-02-15'::date, NULL, NULL, NULL, NULL),
  ('OM26017', 0, 'FIRST GROUP CONTRACTING', '2026-02-15'::date, '2026-02-15'::date, NULL, NULL, NULL, NULL),
  ('OM26018', 0, 'EL SEIF', '2026-02-15'::date, '2026-02-15'::date, NULL, NULL, NULL, NULL),
  ('OM26019', 0, 'Salam Enterprise', '2026-02-15'::date, '2026-02-15'::date, NULL, NULL, NULL, NULL),
  ('FA26021', 0, 'Emar Al Janoub for Building and Construction Co', '2026-02-25'::date, '2026-02-25'::date, NULL, NULL, NULL, NULL),
  ('AH26022', 0, 'IKK GROUP', '2026-02-23'::date, '2026-02-26'::date, NULL, NULL, NULL, NULL),
  ('FA26023', 0, 'Hashem Contracting &Trading Corp', NULL, '2026-02-26'::date, NULL, NULL, NULL, NULL),
  ('FA26023', 1, 'C&P', NULL, NULL, NULL, NULL, NULL, NULL),
  ('OM26024', 0, 'Astra', '2026-03-25'::date, '2026-03-25'::date, NULL, NULL, NULL, NULL),
  ('FA26026', 0, 'OSUS', '2026-03-01'::date, '2026-03-02'::date, NULL, NULL, NULL, NULL),
  ('OM26027', 0, 'ALFANAR', '2026-02-26'::date, '2026-03-02'::date, NULL, NULL, NULL, NULL),
  ('OM26028', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26029', 0, 'MBL', '2026-03-02'::date, '2026-03-05'::date, NULL, NULL, NULL, NULL),
  ('AH26030', 0, 'MBL', '2026-03-02'::date, '2026-03-05'::date, NULL, NULL, NULL, NULL),
  ('AH26031', 0, 'MARCO', '2026-03-02'::date, NULL, NULL, NULL, NULL, NULL),
  ('AH26031', 1, 'FREYSINNET', NULL, NULL, NULL, NULL, NULL, NULL),
  ('AH26031', 2, 'CCE', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26032', 0, 'Mumtalakat', '2026-03-09'::date, NULL, NULL, NULL, NULL, '2026-03-11'::date),
  ('FA26033', 0, 'TGCC', '2026-03-10'::date, '2026-03-11'::date, NULL, NULL, NULL, NULL),
  ('OM26033', 0, 'ELEGANCIA', '2026-05-19'::date, NULL, NULL, NULL, NULL, '2026-05-21'::date),
  ('FA26034', 0, 'First Group', '2026-03-10'::date, '2026-03-12'::date, NULL, NULL, NULL, NULL),
  ('FA26034', 1, 'AL SAAD', '2026-03-10'::date, '2026-03-12'::date, NULL, NULL, NULL, NULL),
  ('FA26034', 2, 'ACC', '2026-03-10'::date, '2026-03-12'::date, NULL, NULL, NULL, NULL),
  ('FA26034', 3, 'MARCO', '2026-03-10'::date, '2026-03-12'::date, NULL, NULL, NULL, NULL),
  ('FA26035', 0, 'CONSOL', '2026-03-10'::date, '2026-03-12'::date, NULL, NULL, NULL, NULL),
  ('FA26036', 0, 'AL MAJJARAH CO.', '2026-03-15'::date, '2026-03-15'::date, NULL, NULL, NULL, NULL),
  ('FA26037', 0, 'GET Engineering', '2026-03-17'::date, '2026-03-18'::date, NULL, NULL, NULL, NULL),
  ('NO26038', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26039', 0, 'NEWFAB', '2026-03-26'::date, '2026-03-30'::date, NULL, NULL, NULL, NULL),
  ('FA26040', 0, 'BUJV', '2026-03-29'::date, '2026-03-30'::date, NULL, NULL, NULL, NULL),
  ('FA26041', 0, 'UNEC', '2026-03-30'::date, '2026-04-19'::date, NULL, NULL, NULL, NULL),
  ('FA26042', 0, 'SHAPOORJI', '2026-03-26'::date, '2026-04-02'::date, NULL, NULL, NULL, NULL),
  ('AH26043', 0, 'MARCO', '2026-04-14'::date, '2026-04-19'::date, NULL, NULL, NULL, NULL),
  ('OM26044', 0, 'FGC', '2026-04-02'::date, '2026-04-02'::date, NULL, NULL, NULL, NULL),
  ('FA26045', 0, 'MINT building imagination', '2026-04-05'::date, '2026-04-06'::date, NULL, NULL, NULL, NULL),
  ('OM26046', 0, 'MACC', '2026-04-05'::date, '2026-04-08'::date, NULL, NULL, NULL, NULL),
  ('AH26047', 0, 'CPC Development', '2026-04-06'::date, '2026-04-08'::date, NULL, NULL, NULL, NULL),
  ('OM26048', 0, 'RIYADH GOLF', '2026-04-07'::date, '2026-04-08'::date, NULL, NULL, NULL, NULL),
  ('FA26049', 0, 'International for Modern Industries co', '2026-04-28'::date, '2026-04-29'::date, NULL, NULL, NULL, NULL),
  ('FA26050', 0, 'YUKSEL Saudia', '2026-04-29'::date, '2026-04-30'::date, NULL, NULL, NULL, NULL),
  ('OM26051', 0, 'FREYSINNET', '2026-05-03'::date, '2026-05-05'::date, NULL, NULL, NULL, NULL),
  ('OM26052', 0, 'AL FANAR', '2026-05-03'::date, '2026-05-06'::date, NULL, NULL, NULL, NULL),
  ('AH26053', 0, 'El Soadaa Arabian for Contracting (SAC)', '2026-05-03'::date, '2026-05-06'::date, NULL, NULL, NULL, NULL),
  ('OM26054', 0, 'SELA', '2026-05-05'::date, '2026-05-06'::date, NULL, NULL, NULL, NULL),
  ('OM26055', 0, 'bin jar Allah Group Contracting Co.', '2026-05-06'::date, '2026-05-07'::date, NULL, NULL, NULL, NULL),
  ('AB26056', 0, 'SEVEN', '2026-05-06'::date, NULL, NULL, NULL, NULL, NULL),
  ('FA26057', 0, 'CHEC', '2026-05-10'::date, NULL, NULL, NULL, NULL, NULL),
  ('FA26058', 0, 'KABBANI', '2026-05-18'::date, '2026-05-18'::date, NULL, NULL, NULL, NULL),
  ('OM26059', 0, 'citiscape', '2026-05-19'::date, '2026-05-21'::date, NULL, NULL, NULL, NULL),
  ('OM26060', 0, 'C&P', '2026-05-24'::date, '2026-05-25'::date, NULL, NULL, NULL, NULL),
  ('OM26060', 1, 'MOBCO', NULL, NULL, NULL, NULL, NULL, NULL),
  ('OM26060', 2, 'MARCO', NULL, NULL, NULL, NULL, NULL, NULL),
  ('OM26060', 3, 'CCE', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26061', 0, 'MAS ECC', '2026-05-24'::date, '2026-05-25'::date, NULL, NULL, NULL, NULL),
  ('FA26062', 0, 'AL SAAD', '2026-06-02'::date, '2026-06-02'::date, NULL, NULL, NULL, NULL),
  ('FA26063', 0, 'ALEC', '2026-06-08'::date, '2026-06-09'::date, NULL, NULL, NULL, NULL),
  ('FA26064', 0, 'Zhonghe International LLC', '2026-06-10'::date, '2026-06-11'::date, NULL, NULL, NULL, NULL),
  ('AH26065', 0, 'Laysen Valley', NULL, NULL, NULL, NULL, NULL, NULL),
  ('AB26066', 0, 'MBL', '2026-06-21'::date, NULL, NULL, '2026-06-22'::date, NULL, NULL),
  ('FA26067', 0, 'MASTEC', '2026-06-23'::date, '2026-06-24'::date, NULL, NULL, NULL, NULL),
  ('FA26068', 0, 'MOBCO', '2026-06-24'::date, '2026-06-24'::date, NULL, NULL, NULL, NULL),
  ('AB26069', 0, 'Shapoorji Pallonji Mideast L.L.C', '2026-06-28'::date, '2026-06-29'::date, NULL, NULL, NULL, NULL),
  ('OM26070-AB', 0, 'ARC VISION', '2026-06-28'::date, '2026-06-29'::date, NULL, NULL, NULL, NULL),
  ('OM26071', 0, 'AL RAJHI CONSTRUCTION', '2026-06-30'::date, '2026-07-07'::date, NULL, NULL, NULL, NULL),
  ('FA26072', 0, 'EL SEIF', '2026-07-01'::date, '2026-07-07'::date, NULL, NULL, NULL, NULL),
  ('AH26073', 0, 'CPC Development', '2026-07-07'::date, '2026-07-09'::date, NULL, NULL, NULL, NULL),
  ('AH26074', 0, 'Aljazera Shades CO', '2026-07-09'::date, '2026-07-13'::date, NULL, NULL, NULL, NULL),
  ('FA26076', 0, 'AL SAAD', '2026-07-02'::date, '2026-07-13'::date, NULL, NULL, NULL, NULL),
  ('AH26077', 0, 'MBL', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26078', 0, 'MOBCO', '2026-06-24'::date, NULL, NULL, NULL, NULL, NULL),
  ('FA26079', 0, 'SIAC Construction', '2026-07-30'::date, '2026-08-04'::date, NULL, NULL, NULL, NULL),
  ('FA26080', 0, 'International for Modern Industries Company', '2026-08-02'::date, '2026-08-05'::date, NULL, NULL, NULL, NULL),
  ('FA26081', 0, 'AL SAAD', '2026-08-11'::date, NULL, NULL, NULL, NULL, NULL),
  ('FA26081', 1, 'ACC', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26082', 0, 'ELSEIF', '2026-08-17'::date, '2026-08-19'::date, NULL, NULL, NULL, NULL),
  ('FA26082', 1, 'MASAH', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26082', 2, 'CSCEC', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26082', 3, 'ALSAAD', NULL, NULL, NULL, NULL, NULL, NULL),
  ('AB26083', 0, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26084', 0, 'Freysinnet', '2026-09-16'::date, '2026-09-16'::date, NULL, NULL, NULL, NULL),
  ('FA26086', 0, 'WP-07 PENDRY HOTEL - DIRIYAH, KSA', '2026-09-17'::date, '2026-09-28'::date, NULL, NULL, NULL, NULL),
  ('AB26087', 0, 'Shapoorji', '2026-07-27'::date, '2026-10-01'::date, NULL, NULL, NULL, NULL),
  ('FA26088', 0, 'FREYSINNET', '2026-09-28'::date, '2026-10-01'::date, NULL, NULL, NULL, NULL),
  ('FA26088', 1, 'SAUDICO', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26088', 2, 'MAN ENTERPRISE', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26088', 3, 'CSCEC', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26088', 4, 'ELSEIF', NULL, NULL, NULL, NULL, NULL, NULL),
  ('AB26089', 0, 'HAMAT', '2026-10-01'::date, '2026-10-04'::date, NULL, NULL, NULL, NULL),
  ('FA26090', 0, 'MOBCO', '2026-10-04'::date, '2026-10-04'::date, NULL, NULL, NULL, NULL),
  ('OM26091', 0, 'MOFARREH GROUP', '2026-10-04'::date, '2026-10-05'::date, NULL, NULL, NULL, NULL),
  ('FA26092', 0, 'GET', '2026-10-06'::date, '2026-10-06'::date, NULL, NULL, NULL, NULL),
  ('AH26093', 0, 'Mosa Al Mosa', '2026-10-21'::date, '2026-10-22'::date, NULL, NULL, NULL, NULL),
  ('AB26094', 0, 'binyah', '2026-10-23'::date, '2026-10-25'::date, NULL, NULL, NULL, NULL),
  ('FA26094', 0, 'AL SAAD', NULL, NULL, NULL, NULL, NULL, NULL),
  ('FA26095', 0, 'UNEC', '2026-10-25'::date, '2026-10-31'::date, NULL, NULL, NULL, NULL),
  ('FA26095', 1, 'AHMADIAH CONTRACTING', NULL, NULL, NULL, NULL, NULL, NULL),
  ('OM26096', 0, 'Dammam Airports', '2026-10-25'::date, '2026-11-02'::date, NULL, NULL, NULL, NULL),
  ('FA26097', 0, 'ESEC & Hassan Allam -JV', '2026-10-28'::date, '2026-11-01'::date, NULL, NULL, NULL, NULL),
  ('AB26098', 0, 'MBL-MCC-Power China JV', '2026-10-29'::date, '2026-11-02'::date, NULL, NULL, NULL, NULL),
  ('AH26099', 0, 'Cenomi', '2026-11-04'::date, '2026-11-04'::date, NULL, NULL, NULL, NULL),
  ('FA26100', 0, 'ALFANAR', '2026-11-03'::date, '2026-11-08'::date, NULL, NULL, NULL, NULL),
  ('OM26101', 0, 'ATKINS', '2026-11-08'::date, NULL, NULL, NULL, NULL, NULL),
  ('FA26102', 0, 'MBL', '2026-11-16'::date, '2026-11-18'::date, NULL, NULL, NULL, NULL)
ON CONFLICT (tender_code, variant_index) DO NOTHING;
