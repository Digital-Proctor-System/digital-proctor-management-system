CREATE TABLE proctor_invitations (
    invitation_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

    invited_email VARCHAR(255) NOT NULL,
    token_hash CHAR(64) NOT NULL,

    invited_by_admin_id BIGINT UNSIGNED NOT NULL,
    accepted_user_id BIGINT UNSIGNED NULL,

    expires_at DATETIME NOT NULL,

    status ENUM(
        'pending',
        'accepted',
        'expired',
        'revoked'
    ) NOT NULL DEFAULT 'pending',

    accepted_at DATETIME NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (invitation_id),

    UNIQUE KEY uq_proctor_invitations_token_hash (token_hash),

    KEY idx_proctor_invitations_email (invited_email),
    KEY idx_proctor_invitations_status (status),

    CONSTRAINT fk_proctor_invitations_invited_by
        FOREIGN KEY (invited_by_admin_id)
        REFERENCES admins(admin_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,

    CONSTRAINT fk_proctor_invitations_accepted_user
        FOREIGN KEY (accepted_user_id)
        REFERENCES users(user_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT
);
