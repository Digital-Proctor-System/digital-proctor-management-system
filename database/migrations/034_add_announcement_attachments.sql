ALTER TABLE announcements
ADD COLUMN attachment_name VARCHAR(255) NULL AFTER message,
ADD COLUMN attachment_path VARCHAR(500) NULL AFTER attachment_name;