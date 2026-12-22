-- VACANCIES
ALTER TABLE "vacancies"
ADD CONSTRAINT vacancy_positions_positive_check CHECK ("number_of_positions" > 0);

ALTER TABLE "vacancies"
ADD CONSTRAINT vacancy_salary_min_non_negative_check CHECK (
    "salary_min" IS NULL OR "salary_min" >= 0
);

ALTER TABLE "vacancies"
ADD CONSTRAINT vacancy_salary_max_non_negative_check CHECK (
    "salary_max" IS NULL OR "salary_max" >= 0
);

ALTER TABLE "vacancies"
ADD CONSTRAINT vacancy_salary_range_check CHECK (
    "salary_min" IS NULL
    OR "salary_max" IS NULL
    OR "salary_min" <= "salary_max"
);

-- REPORTS
ALTER TABLE "reports"
ADD CONSTRAINT reports_exactly_one_target_check CHECK (
    num_nonnulls("vacancy_id", "company_id", "reported_user_id") = 1
);

-- COMPANY_MEMBERS
ALTER TABLE "company_members"
ADD CONSTRAINT company_member_dates_check CHECK (
    "accepted_at" IS NULL
    OR "invited_at" IS NULL
    OR "accepted_at" >= "invited_at"
);

-- APPLICATIONS
ALTER TABLE "applications"
ADD CONSTRAINT application_withdrawal_date_check CHECK (
    "withdrawn_at" IS NULL OR "withdrawn_at" >= "submitted_at"
);

-- APPLICATION_STATUS_HISTORY
ALTER TABLE "application_status_history"
ADD CONSTRAINT application_status_change_check CHECK (
    "previous_status" IS NULL OR "previous_status" <> "new_status"
);