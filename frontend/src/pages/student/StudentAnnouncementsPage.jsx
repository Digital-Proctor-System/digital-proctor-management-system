
import { useCallback, useEffect, useState } from "react";
import {
  downloadStudentAnnouncementAttachment,
  getStudentAnnouncements,
} from "../../api/studentAnnouncementApi";
import { getErrorMessage } from "../../api/client";

function formatDateTime(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function publisherLabel(role) {
  if (role === "admin") {
    return "Admin";
  }

  if (role === "proctor") {
    return "Proctor";
  }

  return "Unknown publisher";
}

async function extractBlobErrorMessage(error, fallback) {
  const blob = error?.response?.data;

  if (blob instanceof Blob) {
    try {
      const text = await blob.text();
      const parsed = JSON.parse(text);

      if (typeof parsed?.message === "string" && parsed.message.trim()) {
        return parsed.message;
      }
    } catch {
      // Use the fallback message if the response is not JSON.
    }
  }

  return getErrorMessage(error, fallback);
}

function StudentAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [downloadError, setDownloadError] = useState("");

  const loadAnnouncements = useCallback(async () => {
    setLoading(true);
    setListError("");

    try {
      const response = await getStudentAnnouncements();
      const rows = response.data?.announcements;

      if (!Array.isArray(rows)) {
        throw new Error("Unexpected announcements response.");
      }

      setAnnouncements(rows);
    } catch (error) {
      setListError(
        getErrorMessage(
          error,
          "Unable to load announcements. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  async function handleDownloadAttachment(item) {
    if (downloadingId !== null) {
      return;
    }

    setDownloadingId(item.announcement_id);
    setDownloadError("");

    try {
      const response = await downloadStudentAnnouncementAttachment(
        item.announcement_id
      );

      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");

      link.href = url;
      link.download =
        item.attachment_name ||
        `announcement-${item.announcement_id}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        window.URL.revokeObjectURL(url);
      }, 1000);
    } catch (error) {
      setDownloadError(
        await extractBlobErrorMessage(
          error,
          "Unable to download the announcement attachment."
        )
      );
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="stack">
      <section className="panel stack">
        <div className="panel-heading">
          <div>
            <h2>Announcements</h2>
            <p>
              View announcements shared with you by your Admin and Proctor.
            </p>
          </div>

          <button
            type="button"
            className="button button-quiet"
            onClick={loadAnnouncements}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {downloadError ? (
          <p className="form-error" role="alert">
            {downloadError}
          </p>
        ) : null}

        {loading ? (
          <p className="muted" role="status">
            Loading announcements...
          </p>
        ) : null}

        {!loading && listError ? (
          <div className="stack">
            <p className="form-error" role="alert">
              {listError}
            </p>

            <div>
              <button
                type="button"
                className="button"
                onClick={loadAnnouncements}
              >
                Try again
              </button>
            </div>
          </div>
        ) : null}

        {!loading && !listError && announcements.length === 0 ? (
          <p className="form-note">
            There are no announcements available for you at the moment.
          </p>
        ) : null}

        {!loading && !listError && announcements.length > 0 ? (
          <div className="stack">
            {announcements.map((item) => {
              const hasAttachment = Boolean(item.attachment_path);

              return (
                <article
                  key={item.announcement_id}
                  className="option-card"
                >
                  <div className="panel-heading">
                    <div>
                      <h3>{item.title}</h3>

                      <p className="field-hint">
                        From: {publisherLabel(item.created_by_role)}
                        {" · "}
                        Published: {formatDateTime(item.created_at)}
                      </p>
                    </div>

                    {hasAttachment ? (
                      <button
                        type="button"
                        className="button button-quiet"
                        onClick={() => handleDownloadAttachment(item)}
                        disabled={downloadingId !== null}
                      >
                        {downloadingId === item.announcement_id
                          ? "Downloading..."
                          : "Download attachment"}
                      </button>
                    ) : (
                      <span className="badge badge-valid">
                        Text only
                      </span>
                    )}
                  </div>

                  <p
                    style={{
                      whiteSpace: "pre-wrap",
                      marginBottom: 0,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {item.message}
                  </p>

                  {hasAttachment ? (
                    <p className="field-hint">
                      Attachment: {item.attachment_name || "Document"}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}
      </section>
    </div>
  );
}

export default StudentAnnouncementsPage;
