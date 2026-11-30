
-- Migration 013
-- Allow optional student profile fields to remain NULL.
-- Student email is stored in users.email.

-- Step 1: Make email optional at the database level.
-- The existing UNIQUE constraint is preserved.
ALTER TABLE users
MODIFY COLUMN email VARCHAR(255) NULL;

-- Step 2: Make optional student profile fields nullable.
ALTER TABLE students
    MODIFY COLUMN full_name VARCHAR(150) NULL,
    MODIFY COLUMN student_mobile VARCHAR(20) NULL,
    MODIFY COLUMN parent_mobile VARCHAR(20) NULL,
    MODIFY COLUMN parent_email VARCHAR(255) NULL;
