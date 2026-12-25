BEGIN;

CREATE TABLE public.watershed_structures (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    code TEXT NOT NULL UNIQUE
        CHECK (code ~ '^[0-9]+$'),

    category_id BIGINT NOT NULL
        REFERENCES public.watershed_structure_categories(id),

    name TEXT NOT NULL
        CHECK (BTRIM(name) <> ''),

    short_name TEXT
        CONSTRAINT watershed_structures_short_name_check
            CHECK (short_name ~ '^[A-Z0-9]{2,6}$')
        CONSTRAINT watershed_structures_short_name_key
            UNIQUE,

    remark TEXT NOT NULL DEFAULT ''
);

CREATE INDEX watershed_structures_category_idx
    ON public.watershed_structures(category_id);

DO $$
DECLARE
    category_name TEXT;
    category_matches BIGINT;
BEGIN
    FOREACH category_name IN ARRAY ARRAY[
        'Water Harvesting',
        'Land Development',
        'Drainage Line Treatment',
        'Water Governance',
        'Other Structure',
        'Renovation'
    ]
    LOOP
        SELECT COUNT(*)
        INTO category_matches
        FROM public.watershed_structure_categories
        WHERE name = category_name;

        IF category_matches <> 1 THEN
            RAISE EXCEPTION
                'Expected exactly one category named "%"; found %.',
                category_name, category_matches;
        END IF;
    END LOOP;
END;
$$;

-- The structures and short names as in the live Structure Master
-- (checked 20 Dec 2026). Short names are used in Sanction numbers.
INSERT INTO public.watershed_structures
    (code, category_id, name, short_name, remark)
SELECT
    seed.code,
    category.id,
    seed.structure_name,
    seed.short_name,
    ''
FROM (
    VALUES
        ('101', 'Water Harvesting', 'Earthen Dam', 'ED'),
        ('102', 'Water Harvesting', 'Underground Dyke', 'UDYKE'),
        ('103', 'Water Harvesting', 'Farm Pond', 'FP'),
        ('104', 'Water Harvesting', 'Central Exit', 'CEXIT'),
        ('105', 'Water Harvesting', 'Stop Dam', 'SD'),

        ('201', 'Land Development', 'Contour Trench', 'CT'),
        ('202', 'Land Development', 'Contour Bunding', 'CB'),
        ('203', 'Land Development', 'Earthen Farm Bunding', 'EFB'),
        ('206', 'Land Development', 'Plantation', 'PLANT'),
        ('207', 'Land Development', 'Grass Development', 'GD'),
        ('208', 'Land Development', 'Vegetables', 'VEGT'),
        ('210', 'Land Development', 'Diversion Drain', 'DDRAIN'),
        ('211', 'Land Development', 'Stone Farm Bunding', 'SFB'),

        ('204', 'Drainage Line Treatment', 'Boulder Check', 'LBS'),
        ('205', 'Drainage Line Treatment', 'Gabion', 'GB'),
        ('209', 'Drainage Line Treatment', 'Naala Training', 'NT'),

        ('401', 'Water Governance', 'Ground Water Management', 'PGWM'),
        ('402', 'Water Governance', 'Irrigation Management', 'PIM'),

        ('301', 'Other Structure', 'Other Structure', 'OSTR'),

        ('701', 'Renovation', 'Renovation', 'RENO')
) AS seed(code, category_name, structure_name, short_name)
JOIN public.watershed_structure_categories AS category
    ON category.name = seed.category_name;

COMMIT;
