CREATE TABLE student_personal_details (
    personal_details_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    student_id BIGINT UNSIGNED NOT NULL UNIQUE,

    -- Family details
    father_name VARCHAR(150) NULL,
    mother_name VARCHAR(150) NULL,
    guardian_name VARCHAR(150) NULL,

    father_occupation VARCHAR(150) NULL,
    mother_occupation VARCHAR(150) NULL,
    guardian_occupation VARCHAR(150) NULL,

    -- Admission details
    admission_quota VARCHAR(100) NULL,
    admission_rank VARCHAR(50) NULL,
    admission_type VARCHAR(50) NULL,
    admission_number VARCHAR(100) NULL,

    -- Address details
    permanent_address TEXT NULL,
    current_address TEXT NULL,
    hostel_details VARCHAR(255) NULL,
    parents_official_address TEXT NULL,
    guardian_official_address TEXT NULL,

    -- Interests and abilities
    subjects_of_interest TEXT NULL,
    subjects_known TEXT NULL,
    difficult_subjects TEXT NULL,
    technologies_known TEXT NULL,
    ambitions TEXT NULL,
    goals TEXT NULL,
    goal_plans TEXT NULL,
    strengths TEXT NULL,
    weaknesses TEXT NULL,
    languages JSON NULL,
    role_model TEXT NULL,
    other_interests TEXT NULL,
    hobbies TEXT NULL,

    -- Health and emergency details
    blood_group VARCHAR(10) NULL,
    allergies_diseases TEXT NULL,
    medicines TEXT NULL,
    emergency_contact_name VARCHAR(150) NULL,
    emergency_contact_relationship VARCHAR(100) NULL,
    emergency_contact_mobile VARCHAR(20) NULL,

    -- Additional information
    about_candidate TEXT NULL,
    additional_information TEXT NULL,

    -- Student photograph path
    photo_path VARCHAR(500) NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_personal_details_student
        FOREIGN KEY (student_id)
        REFERENCES students(student_id)
        ON DELETE CASCADE
) ENGINE=InnoDB;
