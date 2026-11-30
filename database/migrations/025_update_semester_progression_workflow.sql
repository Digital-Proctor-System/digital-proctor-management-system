-- 1. Add a separate index for the group foreign key.
ALTER TABLE semester_completion_batches
ADD INDEX idx_completion_batches_group (group_id);

-- 2. Allow multiple completion batches for the same
-- group and semester.
ALTER TABLE semester_completion_batches
DROP INDEX uq_group_semester_completion;

-- 3. Remove Admin approval information from batches.
ALTER TABLE semester_completion_batches
DROP FOREIGN KEY fk_completion_batches_admin;

ALTER TABLE semester_completion_batches
DROP INDEX fk_completion_batches_admin;

ALTER TABLE semester_completion_batches
DROP COLUMN reviewed_by_admin_id,
DROP COLUMN reviewed_at,
DROP COLUMN admin_remarks;

-- 4. Update batch status.
ALTER TABLE semester_completion_batches
MODIFY COLUMN status ENUM('pending', 'completed')
NOT NULL DEFAULT 'pending';

-- 5. Remove Admin approval information from decisions.
ALTER TABLE semester_progression_decisions
DROP FOREIGN KEY fk_progression_decisions_admin;

ALTER TABLE semester_progression_decisions
DROP INDEX fk_progression_decisions_admin;

ALTER TABLE semester_progression_decisions
DROP COLUMN approved_outcome,
DROP COLUMN admin_remarks,
DROP COLUMN reviewed_by_admin_id,
DROP COLUMN reviewed_at;

-- 6. Rename proposed outcome to applied outcome.
ALTER TABLE semester_progression_decisions
CHANGE COLUMN proposed_outcome applied_outcome
ENUM('promoted', 'promoted_with_backlog', 'repeating')
NOT NULL;

-- 7. Update individual decision status.
ALTER TABLE semester_progression_decisions
MODIFY COLUMN decision_status ENUM('applied')
NOT NULL DEFAULT 'applied';
