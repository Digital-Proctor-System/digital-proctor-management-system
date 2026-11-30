import { useState } from "react";
import { getErrorMessage } from "../../api/client";
import { createProctorInvitation } from "../../api/proctorInvitationApi";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatExpiry(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return date.toLocaleString();
}

function InviteProctorPanel() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [copied, setCopied] = useState(false);

  const busy = busyAction !== "";

  async function createInvitation(action, invitedEmail) {
    setBusyAction(action);
    setError("");
    setNotice(null);
    setCopied(false);

    try {
      const response = await createProctorInvitation(invitedEmail);
      const data = response.data?.data || {};

      setNotice({
        message:
          response.data?.message || "Invitation created successfully.",
        invitationLink: data.invitationLink || "",
        expiresAt: data.expiresAt || "",
        emailSent: Boolean(data.emailSent),
        emailRequested: Boolean(invitedEmail),
      });
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to create the invitation. Please try again."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  function handleGenerateLink(event) {
    event.preventDefault();
    createInvitation("link");
  }

  function handleSendEmail(event) {
    event.preventDefault();
    const invitedEmail = email.trim().toLowerCase();

    if (!EMAIL_PATTERN.test(invitedEmail)) {
      setError("Please provide a valid email address.");
      setNotice(null);
      return;
    }

    createInvitation("email", invitedEmail);
  }

  async function handleCopyLink() {
    if (!notice?.invitationLink) {
      return;
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(notice.invitationLink);
      } else {
        copyWithSelection();
      }

      setCopied(true);
      setError("");
    } catch {
      try {
        copyWithSelection();
        setCopied(true);
        setError("");
      } catch {
        setCopied(false);
        setError("Unable to copy automatically. Select the link and copy it.");
      }
    }
  }

  function copyWithSelection() {
    const field = document.querySelector('input[aria-label="Invitation link"]');

    if (!(field instanceof HTMLInputElement)) {
      throw new Error("Invitation link field was not found.");
    }

    field.focus();
    field.select();

    const copiedByCommand = document.execCommand("copy");

    if (!copiedByCommand) {
      throw new Error("Copy command was rejected.");
    }
  }

  const noticeClass =
    notice?.emailRequested && !notice.emailSent
      ? "form-warning"
      : "form-success";

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Invite a proctor</h2>
          <p>
            Create a 48-hour invitation. Share the link yourself, or send it
            by email from the system account.
          </p>
        </div>
        <button
          type="button"
          className="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
        >
          Invite Proctor
        </button>
      </div>

      {open ? (
        <>
          {error ? <p className="form-error">{error}</p> : null}

          <div className="option-grid">
            <form className="option-card" onSubmit={handleGenerateLink}>
              <h3>Copy invitation link</h3>
              <p className="field-hint">
                Generate a link without an email address. You can share it by
                any method you choose.
              </p>
              <button type="submit" className="button" disabled={busy}>
                {busyAction === "link" ? "Generating link..." : "Generate link"}
              </button>
            </form>

            <form className="option-card" onSubmit={handleSendEmail}>
              <h3>Send invitation by email</h3>
              <label>
                Proctor email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  required
                />
              </label>
              <button type="submit" className="button" disabled={busy}>
                {busyAction === "email"
                  ? "Sending invitation..."
                  : "Send invitation"}
              </button>
            </form>
          </div>

          {notice ? (
            <div className="result-block">
              <p className={noticeClass}>{notice.message}</p>
              {notice.invitationLink ? (
                <div className="link-row">
                  <input
                    type="text"
                    readOnly
                    value={notice.invitationLink}
                    aria-label="Invitation link"
                    onFocus={(event) => event.target.select()}
                  />
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={handleCopyLink}
                  >
                    {copied ? "Copied" : "Copy link"}
                  </button>
                </div>
              ) : null}
              {notice.expiresAt ? (
                <p className="field-hint">
                  This invitation expires on {formatExpiry(notice.expiresAt)}.
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

export default InviteProctorPanel;
