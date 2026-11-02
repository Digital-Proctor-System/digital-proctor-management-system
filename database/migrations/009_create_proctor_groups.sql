CREATE TABLE proctor_groups (
    group_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    intake_id BIGINT UNSIGNED NOT NULL,
    section VARCHAR(20) NOT NULL,
    group_name VARCHAR(50) NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (group_id),

    UNIQUE KEY uq_proctor_groups_intake_name (
        intake_id,
        group_name
    ),

    KEY idx_proctor_groups_intake_section (
        intake_id,
        section
    ),

    CONSTRAINT fk_proctor_groups_intake
        FOREIGN KEY (intake_id)
        REFERENCES intakes(intake_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);
