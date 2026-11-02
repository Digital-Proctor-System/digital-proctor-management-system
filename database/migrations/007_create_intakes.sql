CREATE TABLE intakes (
    intake_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    academic_year VARCHAR(7) NOT NULL,

    status ENUM(
        'draft',
        'ready',
        'finalized'
    ) NOT NULL DEFAULT 'draft',

    created_by_admin_id BIGINT UNSIGNED NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finalized_at DATETIME NULL,

    PRIMARY KEY (intake_id),

    UNIQUE KEY uq_intakes_academic_year (academic_year),

    CONSTRAINT fk_intakes_created_by_admin
        FOREIGN KEY (created_by_admin_id)
        REFERENCES admins(admin_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);
