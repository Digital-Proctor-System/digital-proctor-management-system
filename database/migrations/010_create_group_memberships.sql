CREATE TABLE group_memberships (
    membership_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    group_id BIGINT UNSIGNED NOT NULL,
    student_id BIGINT UNSIGNED NOT NULL,

    start_date DATE NOT NULL,
    end_date DATE NULL,

    change_reason VARCHAR(500) NULL,
    authorized_by_admin_id BIGINT UNSIGNED NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (membership_id),

    KEY idx_group_memberships_student (
        student_id
    ),

    KEY idx_group_memberships_group (
        group_id
    ),

    KEY idx_group_memberships_admin (
        authorized_by_admin_id
    ),

    CONSTRAINT fk_group_memberships_group
        FOREIGN KEY (group_id)
        REFERENCES proctor_groups(group_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_group_memberships_student
        FOREIGN KEY (student_id)
        REFERENCES students(student_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_group_memberships_admin
        FOREIGN KEY (authorized_by_admin_id)
        REFERENCES admins(admin_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT chk_group_membership_dates
        CHECK (end_date IS NULL OR end_date >= start_date)
);