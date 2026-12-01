ALTER TABLE student_subject_assessments
    ADD COLUMN ia1_status ENUM('marked', 'absent') NULL,
    ADD COLUMN ia2_status ENUM('marked', 'absent') NULL,
    ADD COLUMN ia3_status ENUM('marked', 'absent') NULL,
    ADD COLUMN see_status ENUM('marked', 'absent') NULL;