CREATE TABLE proctor_meetings (
    meeting_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    group_id BIGINT UNSIGNED NOT NULL,
    proctor_id BIGINT UNSIGNED NOT NULL,
    intake_student_id BIGINT UNSIGNED NULL,

    meeting_scope ENUM('individual', 'group') NOT NULL,

    title VARCHAR(200) NOT NULL,
    instructions TEXT NULL,

    meeting_date DATE NOT NULL,
    start_time TIME NOT NULL,

    meeting_mode ENUM('online', 'in_person') NOT NULL,
    meeting_link VARCHAR(500) NULL,
    venue VARCHAR(255) NULL,

    meeting_status ENUM('scheduled', 'cancelled')
        NOT NULL DEFAULT 'scheduled',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_meeting_group
        FOREIGN KEY (group_id)
        REFERENCES proctor_groups(group_id),

    CONSTRAINT fk_meeting_proctor
        FOREIGN KEY (proctor_id)
        REFERENCES proctors(proctor_id),

    CONSTRAINT fk_meeting_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id),

    INDEX idx_meetings_group (group_id),
    INDEX idx_meetings_student (intake_student_id),
    INDEX idx_meetings_proctor (proctor_id)
);