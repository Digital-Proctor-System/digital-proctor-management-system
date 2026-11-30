CREATE TABLE announcements (
    announcement_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    created_by_user_id BIGINT UNSIGNED NOT NULL,
    created_by_role ENUM('admin', 'proctor') NOT NULL,

    target_type ENUM(
        'all_students',
        'registration_year',
        'proctor_group'
    ) NOT NULL,

    intake_id BIGINT UNSIGNED NULL,
    group_id BIGINT UNSIGNED NULL,

    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_announcement_user
        FOREIGN KEY (created_by_user_id)
        REFERENCES users(user_id),

    CONSTRAINT fk_announcement_intake
        FOREIGN KEY (intake_id)
        REFERENCES intakes(intake_id),

    CONSTRAINT fk_announcement_group
        FOREIGN KEY (group_id)
        REFERENCES proctor_groups(group_id),

    INDEX idx_announcement_intake (intake_id),
    INDEX idx_announcement_group (group_id),
    INDEX idx_announcement_created_by (created_by_user_id)
);