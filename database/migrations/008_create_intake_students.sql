CREATE TABLE intake_students (
    intake_student_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    intake_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,

    section VARCHAR(20) NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (intake_student_id),

    UNIQUE KEY uq_intake_students_membership (
        intake_id,
        student_id
    ),

    KEY idx_intake_students_section (
        intake_id,
        section
    ),

    CONSTRAINT fk_intake_students_intake
        FOREIGN KEY (intake_id)
        REFERENCES intakes(intake_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_intake_students_student
        FOREIGN KEY (student_id)
        REFERENCES students(student_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);
