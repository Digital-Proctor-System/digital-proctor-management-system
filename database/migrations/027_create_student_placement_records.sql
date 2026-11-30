CREATE TABLE student_placement_records (
    placement_record_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    intake_student_id BIGINT UNSIGNED NOT NULL,

    company_name VARCHAR(200) NOT NULL,
    job_role VARCHAR(150) NOT NULL,
    placement_date DATE NULL,

    verification_status ENUM(
        'pending',
        'verified',
        'rejected'
    ) NOT NULL DEFAULT 'pending',

    proctor_feedback TEXT NULL,
    verified_by_proctor_id BIGINT UNSIGNED NULL,
    verified_at TIMESTAMP NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (placement_record_id),

    KEY idx_placement_student (intake_student_id),
    KEY idx_placement_proctor (verified_by_proctor_id),

    CONSTRAINT fk_placement_intake_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id),

    CONSTRAINT fk_placement_verified_proctor
        FOREIGN KEY (verified_by_proctor_id)
        REFERENCES proctors(proctor_id)
);
