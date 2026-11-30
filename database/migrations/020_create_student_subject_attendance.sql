CREATE TABLE student_subject_attendance (
    attendance_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    semester_subject_id BIGINT UNSIGNED NOT NULL,

    classes_conducted INT UNSIGNED NULL,
    classes_attended INT UNSIGNED NULL,

    attendance_percentage DECIMAL(5,2) NULL,

    updated_on DATE NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (attendance_id),

    UNIQUE KEY uq_subject_attendance (
        semester_subject_id
    ),

    CONSTRAINT fk_subject_attendance_subject
        FOREIGN KEY (semester_subject_id)
        REFERENCES student_semester_subjects(semester_subject_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT chk_classes_attended
        CHECK (
            classes_conducted IS NULL
            OR classes_attended IS NULL
            OR classes_attended <= classes_conducted
        ),

    CONSTRAINT chk_attendance_percentage
        CHECK (
            attendance_percentage IS NULL
            OR attendance_percentage BETWEEN 0 AND 100
        )
);
