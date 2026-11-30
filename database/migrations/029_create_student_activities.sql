CREATE TABLE student_activities (
    activity_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    intake_student_id BIGINT UNSIGNED NOT NULL,

    activity_title VARCHAR(200) NOT NULL,
    activity_category VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    activity_date DATE NULL,
    organization_name VARCHAR(200) NULL,
    attachment_path VARCHAR(500) NULL,

    verification_status ENUM(
        'pending',
        'verified',
        'rejected'
    ) NOT NULL DEFAULT 'pending',

    proctor_feedback TEXT NULL,
    verified_by_proctor_id BIGINT UNSIGNED NULL,
    verified_at TIMESTAMP NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (activity_id),

    KEY idx_activities_student (intake_student_id),
    KEY idx_activities_proctor (verified_by_proctor_id),

    CONSTRAINT fk_activities_intake_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id),

    CONSTRAINT fk_activities_verified_proctor
        FOREIGN KEY (verified_by_proctor_id)
        REFERENCES proctors(proctor_id)
);
