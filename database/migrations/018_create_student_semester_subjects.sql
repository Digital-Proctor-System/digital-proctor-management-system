CREATE TABLE student_semester_subjects (
    semester_subject_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    semester_record_id BIGINT UNSIGNED NOT NULL,

    subject_code VARCHAR(30) NOT NULL,

    subject_name VARCHAR(150) NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (semester_subject_id),

    UNIQUE KEY uq_semester_subject_code (
        semester_record_id,
        subject_code
    ),

    KEY idx_semester_subjects_record (
        semester_record_id
    ),

    CONSTRAINT fk_semester_subjects_record
        FOREIGN KEY (semester_record_id)
        REFERENCES student_semester_records(semester_record_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);
