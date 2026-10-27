BEGIN;

CREATE TABLE public.watershed_sor_tasks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    sor_entry_id BIGINT NOT NULL
        REFERENCES public.watershed_sor_entries(id),

    page_number TEXT NOT NULL DEFAULT '',

    task_number TEXT NOT NULL
        CHECK (BTRIM(task_number) <> ''),

    description TEXT NOT NULL
        CHECK (BTRIM(description) <> ''),

    unit TEXT NOT NULL
        CHECK (BTRIM(unit) <> ''),

    rate NUMERIC(14, 4)
        CHECK (rate >= 0),

    remark TEXT NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX watershed_sor_tasks_number_unique
    ON public.watershed_sor_tasks (
        sor_entry_id,
        LOWER(BTRIM(task_number))
    );

COMMIT;