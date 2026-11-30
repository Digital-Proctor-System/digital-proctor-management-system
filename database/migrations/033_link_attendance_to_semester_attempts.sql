ALTER TABLE student_attendance
    DROP INDEX uq_student_subject_semester,
    ADD COLUMN semester_record_id BIGINT UNSIGNED NOT NULL
        AFTER intake_student_id,
    ADD UNIQUE KEY uq_semester_attempt_subject
        (semester_record_id, subject_code),
    ADD CONSTRAINT fk_student_attendance_semester_record
        FOREIGN KEY (semester_record_id)
        REFERENCES student_semester_records(semester_record_id);