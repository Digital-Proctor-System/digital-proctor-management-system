CREATE TABLE proctor_group_assignments (
    assignment_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    group_id BIGINT UNSIGNED NOT NULL,
    proctor_id BIGINT UNSIGNED NOT NULL,

    start_date DATE NOT NULL,
    end_date DATE NULL,

    handover_reason VARCHAR(500) NULL,
    authorized_by_admin_id BIGINT UNSIGNED NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (assignment_id),

    KEY idx_proctor_assignments_group (
        group_id
    ),

    KEY idx_proctor_assignments_proctor (
        proctor_id
    ),

    KEY idx_proctor_assignments_admin (
        authorized_by_admin_id
    ),

    CONSTRAINT fk_proctor_assignments_group
        FOREIGN KEY (group_id)
        REFERENCES proctor_groups(group_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_proctor_assignments_proctor
        FOREIGN KEY (proctor_id)
        REFERENCES proctors(proctor_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_proctor_assignments_admin
        FOREIGN KEY (authorized_by_admin_id)
        REFERENCES admins(admin_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT chk_proctor_assignment_dates
        CHECK (end_date IS NULL OR end_date >= start_date)
);