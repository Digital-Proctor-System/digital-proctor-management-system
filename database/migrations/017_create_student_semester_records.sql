CREATE TABLE student_semester_records (
    semester_record_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    intake_student_id BIGINT UNSIGNED NOT NULL,

    semester_number TINYINT UNSIGNED NOT NULL,

    attempt_type ENUM('regular', 'repeater') NOT NULL,

    attempt_number TINYINT UNSIGNED NOT NULL DEFAULT 1,

    commencement_date DATE NULL,
    completion_date DATE NULL,

    remarks VARCHAR(255) NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (semester_record_id),

    UNIQUE KEY uq_student_semester_attempt (
        intake_student_id,
        semester_number,
        attempt_type,
        attempt_number
    ),

    KEY idx_semester_records_intake_student (
        intake_student_id
    ),

    CONSTRAINT fk_semester_records_intake_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT chk_semester_number
        CHECK (semester_number BETWEEN 1 AND 8),

    CONSTRAINT chk_attempt_number
        CHECK (attempt_number >= 1),

    CONSTRAINT chk_regular_attempt_number
        CHECK (
            attempt_type <> 'regular'
            OR attempt_number = 1
        )
);
