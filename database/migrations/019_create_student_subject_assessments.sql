CREATE TABLE student_subject_assessments (
    assessment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    semester_subject_id BIGINT UNSIGNED NOT NULL,

    ia1_marks DECIMAL(6,2) NULL,
    ia2_marks DECIMAL(6,2) NULL,
    ia3_marks DECIMAL(6,2) NULL,
    final_ia_marks DECIMAL(6,2) NULL,

    see_marks DECIMAL(6,2) NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (assessment_id),

    UNIQUE KEY uq_subject_assessment (
        semester_subject_id
    ),

    CONSTRAINT fk_subject_assessments_subject
        FOREIGN KEY (semester_subject_id)
        REFERENCES student_semester_subjects(semester_subject_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);
