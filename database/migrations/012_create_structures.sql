BEGIN;

CREATE TABLE public.watershed_structures (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    code TEXT NOT NULL UNIQUE
        CHECK (code ~ '^[0-9]+$'),

    category_id BIGINT NOT NULL
        REFERENCES public.watershed_structure_categories(id),

    name TEXT NOT NULL
        CHECK (BTRIM(name) <> ''),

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
        'Other Structure',
        'Renovation',
        'Water Governance'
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

INSERT INTO public.watershed_structures
    (code, category_id, name, remark)
SELECT
    seed.code,
    category.id,
    seed.structure_name,
    ''
FROM (
    VALUES
        ('101', 'Water Harvesting', 'Earthen Dam'),
        ('102', 'Water Harvesting', 'Underground Dyke'),
        ('103', 'Water Harvesting', 'Farm Pond'),
        ('104', 'Water Harvesting', 'Central Exit'),
        ('105', 'Water Harvesting', 'Stop Dam'),

        ('201', 'Land Development', 'Contour Trench'),
        ('202', 'Land Development', 'Contour Bund'),
        ('203', 'Land Development', 'Farm Bunding'),
        ('204', 'Land Development', 'Boulder Check'),
        ('205', 'Land Development', 'Gabion'),
        ('206', 'Land Development', 'Plantation'),
        ('207', 'Land Development', 'Grass Development'),
        ('208', 'Land Development', 'Vegetables'),
        ('209', 'Land Development', 'Naala Training'),

        ('301', 'Other Structure', 'Other Structure'),

        ('701', 'Renovation', 'Renovation'),

        ('401', 'Water Governance', 'Ground Water Management'),
        ('402', 'Water Governance', 'Irrigation Management')
) AS seed(code, category_name, structure_name)
JOIN public.watershed_structure_categories AS category
    ON category.name = seed.category_name;

COMMIT;