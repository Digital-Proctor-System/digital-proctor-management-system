CREATE TABLE attendance_email_notifications (
    notification_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    attendance_upload_id BIGINT UNSIGNED NOT NULL,
    intake_student_id BIGINT UNSIGNED NOT NULL,
    recipient_email VARCHAR(255) NULL,
    status ENUM('sent', 'failed', 'missing_parent_email') NOT NULL,
    error_message TEXT NULL,
    sent_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_attendance_email_upload
        FOREIGN KEY (attendance_upload_id)
        REFERENCES attendance_uploads(attendance_upload_id),

    CONSTRAINT fk_attendance_email_intake_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id),

    CONSTRAINT uq_attendance_email_upload_student
        UNIQUE (attendance_upload_id, intake_student_id)
);
