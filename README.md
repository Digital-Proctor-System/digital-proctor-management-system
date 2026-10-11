# Digital Proctor Management System

## Overview

The Digital Proctor Management System is a web-based application designed to digitize and organize the department's student proctoring and mentoring process.

The system aims to replace the existing paper-based Proctor Book workflow with a structured platform for student profiles, periodic surveys, academic records, proctor reviews, and continuity of mentoring across semesters.

## Objectives

- Digitize student profiles and proctor–student assignments.
- Record periodic student surveys and mentoring checkpoints.
- Organize course-wise academic records across semesters.
- Support data validation and academic record review and approval.
- Provide role-based dashboards for students, proctors, and administrators.
- Highlight students whose attendance falls below the officially approved threshold.
- Preserve assignment history to support continuity when proctors change.

## User Roles

- **Student:** Maintains their profile, submits checkpoint surveys, and accesses relevant academic records.
- **Proctor:** Reviews assigned students, monitors academic progress, and participates in the mentoring workflow.
- **Administrator:** Manages user access, faculty information, student–proctor assignments, and relevant academic configuration.

## Technology Stack

- **Frontend:** React
- **Backend:** Node.js and Express.js
- **Database:** MySQL
- **Version Control:** Git and GitHub

## Repository Structure

```text
digital-proctor-management-system/
├── frontend/    # React application
├── backend/     # Express API and business logic
├── database/    # Database schema and migrations
├── docs/        # Requirements and design documentation
└── README.md    # Project overview
```

## Project Status

Initial repository setup is complete. Requirements clarification, system design, database design, and application development are planned next.

## Scope and Dependencies

Features involving institutional academic data, attendance thresholds, and notifications will be finalized after confirmation with the department.

## Security

Do not commit passwords, API keys, environment secrets, or real student personal and academic information to this repository.
