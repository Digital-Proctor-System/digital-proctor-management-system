CREATE TABLE parent_interactions (
    parent_interaction_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    intake_student_id BIGINT UNSIGNED NOT NULL,
    proctor_id BIGINT UNSIGNED NOT NULL,

    interaction_date DATE NOT NULL,

    interaction_method ENUM(
        'in_person',
        'phone_call',
        'video_call',
        'other'
    ) NOT NULL,

    parent_name VARCHAR(150) NULL,
    discussion_details TEXT NOT NULL,
    follow_up_notes TEXT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (parent_interaction_id),

    KEY idx_parent_interactions_student (
        intake_student_id
    ),

    KEY idx_parent_interactions_proctor (
        proctor_id
    ),

    CONSTRAINT fk_parent_interactions_intake_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id),

    CONSTRAINT fk_parent_interactions_proctor
        FOREIGN KEY (proctor_id)
        REFERENCES proctors(proctor_id)
);
