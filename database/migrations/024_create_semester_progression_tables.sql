-- 1. Current approved semester of each student in an intake.
CREATE TABLE student_semester_progression (
    progression_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    intake_student_id BIGINT UNSIGNED NOT NULL,
    current_semester_number TINYINT UNSIGNED NOT NULL DEFAULT 3,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (progression_id),

    UNIQUE KEY uq_student_semester_progression (
        intake_student_id
    ),

    CONSTRAINT fk_semester_progression_intake_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT chk_current_semester
        CHECK (current_semester_number BETWEEN 3 AND 8)
);


-- 2. Semester completion initiated by a Proctor for a group.
CREATE TABLE semester_completion_batches (
    completion_batch_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    group_id BIGINT UNSIGNED NOT NULL,
    semester_number TINYINT UNSIGNED NOT NULL,
    initiated_by_proctor_id BIGINT UNSIGNED NOT NULL,
    initiated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status ENUM(
        'pending',
        'approved',
        'rejected'
    ) NOT NULL DEFAULT 'pending',
    reviewed_by_admin_id BIGINT UNSIGNED NULL,
    reviewed_at DATETIME NULL,
    admin_remarks VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (completion_batch_id),

    UNIQUE KEY uq_group_semester_completion (
        group_id,
        semester_number
    ),

    CONSTRAINT fk_completion_batches_group
        FOREIGN KEY (group_id)
        REFERENCES proctor_groups(group_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_completion_batches_proctor
        FOREIGN KEY (initiated_by_proctor_id)
        REFERENCES proctors(proctor_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_completion_batches_admin
        FOREIGN KEY (reviewed_by_admin_id)
        REFERENCES admins(admin_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT chk_completion_batch_semester
        CHECK (semester_number BETWEEN 3 AND 8)
);


-- 3. Individual student progression proposals and decisions.
CREATE TABLE semester_progression_decisions (
    decision_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    completion_batch_id BIGINT UNSIGNED NOT NULL,
    intake_student_id BIGINT UNSIGNED NOT NULL,

    proposed_outcome ENUM(
        'promoted',
        'promoted_with_backlog',
        'repeating'
    ) NOT NULL,

    approved_outcome ENUM(
        'promoted',
        'promoted_with_backlog',
        'repeating'
    ) NULL,

    decision_status ENUM(
        'pending',
        'approved',
        'rejected'
    ) NOT NULL DEFAULT 'pending',

    proctor_remarks VARCHAR(500) NULL,
    admin_remarks VARCHAR(500) NULL,

    reviewed_by_admin_id BIGINT UNSIGNED NULL,
    reviewed_at DATETIME NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (decision_id),

    UNIQUE KEY uq_batch_student_decision (
        completion_batch_id,
        intake_student_id
    ),

    CONSTRAINT fk_progression_decisions_batch
        FOREIGN KEY (completion_batch_id)
        REFERENCES semester_completion_batches(completion_batch_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_progression_decisions_student
        FOREIGN KEY (intake_student_id)
        REFERENCES intake_students(intake_student_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_progression_decisions_admin
        FOREIGN KEY (reviewed_by_admin_id)
        REFERENCES admins(admin_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);
