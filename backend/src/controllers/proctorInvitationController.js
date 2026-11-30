const {
  createProctorInvitation,
  getAdminEmail,
} = require("../services/proctorInvitation/proctorInvitationService");

const { sendEmail } = require("../services/email/emailService");

// Create an invitation for a new Proctor.
async function createInvitation(req, res) {
  try {
    const { email } = req.body;

    // Email is optional because the Admin can generate a shareable link.
    let invitedEmail = null;

    if (email !== undefined && email !== null && email !== "") {
      if (typeof email !== "string") {
        return res.status(400).json({
          status: "error",
          message: "Please provide a valid email address.",
        });
      }

      invitedEmail = email.trim().toLowerCase();

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(invitedEmail)) {
        return res.status(400).json({
          status: "error",
          message: "Please provide a valid email address.",
        });
      }
    }

    const adminUserId = req.user.userId;

    // Create the invitation.
    const invitation = await createProctorInvitation(
      adminUserId,
      invitedEmail
    );

    const frontendUrl = process.env.FRONTEND_URL;

    if (!frontendUrl) {
      throw new Error("FRONTEND_URL is not configured.");
    }

    const invitationLink =
      `${frontendUrl}/proctor/register?token=${invitation.token}`;

    // If an email was provided, send the invitation.
    if (invitedEmail) {
      try {
        const adminEmail = await getAdminEmail(adminUserId);

        await sendEmail({
          to: invitedEmail,
          replyTo: adminEmail,
          subject: "Invitation to Join the Digital Proctor Management System",
          html: `
            <h2>Proctor Account Invitation</h2>

            <p>Hello,</p>

            <p>
              You have been invited to create your Proctor account
              on the Digital Proctor Management System.
            </p>

            <p>
              Click the link below to register your account:
            </p>

            <p>
              <a href="${invitationLink}">
                Create Your Proctor Account
              </a>
            </p>

            <p>
              This invitation link is valid for 48 hours.
            </p>

            <p>
              If you have any questions, you can reply to this email.
            </p>

            <p>
              Regards,<br />
              Digital Proctor Management System
            </p>
          `,
        });

        return res.status(201).json({
          status: "success",
          message: "Invitation created and email sent successfully.",
          data: {
            invitationId: invitation.invitationId,
            invitationLink,
            expiresAt: invitation.expiresAt,
            emailSent: true,
          },
        });
      } catch (emailError) {
        console.error(
          "Proctor invitation email failed:",
          emailError.message
        );

        // The invitation still exists, so the Admin can copy its link.
        return res.status(201).json({
          status: "success",
          message:
            "Invitation created, but the email could not be sent. You can copy and share the invitation link.",
          data: {
            invitationId: invitation.invitationId,
            invitationLink,
            expiresAt: invitation.expiresAt,
            emailSent: false,
          },
        });
      }
    }

    // No email was provided: return the link for copying.
    return res.status(201).json({
      status: "success",
      message: "Invitation link generated successfully.",
      data: {
        invitationId: invitation.invitationId,
        invitationLink,
        expiresAt: invitation.expiresAt,
        emailSent: false,
      },
    });
  } catch (error) {
    console.error("Proctor invitation creation failed:", error.message);

    return res.status(error.statusCode || 500).json({
      status: "error",
      message:
        error.statusCode
          ? error.message
          : "An unexpected error occurred while creating the invitation.",
    });
  }
}

module.exports = {
  createInvitation,
};
