CREATE TABLE attendance_uploads (
    attendance_upload_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    intake_id BIGINT UNSIGNED NOT NULL,
    section VARCHAR(20) NULL,
    attendance_as_on_date DATE NOT NULL,
    uploaded_by_admin_id BIGINT UNSIGNED NOT NULL,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_attendance_upload_intake
        FOREIGN KEY (intake_id)
        REFERENCES intakes(intake_id),

    CONSTRAINT fk_attendance_upload_admin
        FOREIGN KEY (uploaded_by_admin_id)
        REFERENCES admins(admin_id)
);

CREATE TABLE student_attendance (
    attendance_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    intake_student_id BIGINT UNSIGNED NOT NULL,
    semester_number TINYINT UNSIGNED NOT NULL,
    subject_code VARCHAR(20) NOT NULL,
    subject_name VARCHAR(100) NULL,
    classes_conducted INT UNSIGNED NOT NULL,
    classes_attended INT UNSIGNED NOT NULL,
    attendance_as_on_date DATE NOT NULL,
    last_upload_id BIGINT UNSIGNED NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_student_attendance_intake_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id),

    CONSTRAINT fk_student_attendance_upload
        FOREIGN KEY (last_upload_id)
        REFERENCES attendance_uploads(attendance_upload_id),

    CONSTRAINT uq_student_subject_semester
        UNIQUE (intake_student_id, semester_number, subject_code)
);
