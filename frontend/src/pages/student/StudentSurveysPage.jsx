
import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getMySurveys,
  getMySurveyAnswers,
  submitMySurvey,
} from "../../api/studentSurveyApi";
import "./StudentSurveysPage.css";

const STAGE_LABELS = {
  beginning: "Beginning",
  after_internal_1: "After Internal 1",
  after_internal_2: "After Internal 2",
  after_internal_3: "After Internal 3",
};

function isTrue(value) {
  return value === true || Number(value) === 1;
}

function getSurveyStatus(survey) {
  if (survey.status === "Submitted" || survey.submittedAt) {
    return "Submitted";
  }

  if (survey.status === "Closed - Not submitted") {
    return "Closed - Not submitted";
  }

  if (survey.surveySessionId && !isTrue(survey.isOpen)) {
    return "Closed - Not submitted";
  }

  if (isTrue(survey.isOpen)) {
    return "Open - Not submitted";
  }

  return "Not opened yet";
}

function getStageLabel(stage) {
  return STAGE_LABELS[stage] || String(stage || "Survey").replace(/_/g, " ");
}

function formatDateTime(value) {
  if (!value) {
    return "";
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

function getQuestionOptions(question) {
  if (Array.isArray(question.answerOptions)) {
    return question.answerOptions;
  }

  if (typeof question.answerOptions === "string") {
    try {
      const parsed = JSON.parse(question.answerOptions);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

function StudentSurveysPage() {
  const [surveyState, setSurveyState] = useState({
    status: "loading",
    semesterNumber: null,
    surveys: [],
    message: "",
  });

  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState(null);

  // Submission form state.
  const [formTarget, setFormTarget] = useState(null);
  const [formAnswers, setFormAnswers] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Submitted answers and Proctor feedback.
  const [feedbackTarget, setFeedbackTarget] = useState(null);
  const [feedbackState, setFeedbackState] = useState({
    status: "idle",
    data: null,
    message: "",
  });
  const [feedbackReload, setFeedbackReload] = useState(0);

  // Load surveys for the logged-in Student.
  useEffect(() => {
    let ignore = false;

    async function loadSurveys() {
      setSurveyState((previous) => ({
        ...previous,
        status: "loading",
        message: "",
      }));

      try {
        const response = await getMySurveys();
        const data = response.data;

        if (!Array.isArray(data?.surveys)) {
          throw new Error("Unexpected survey response.");
        }

        if (!ignore) {
          setSurveyState({
            status: "ready",
            semesterNumber: data.semesterNumber ?? null,
            surveys: data.surveys,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setSurveyState({
            status: "error",
            semesterNumber: null,
            surveys: [],
            message: getErrorMessage(
              error,
              "Unable to load your surveys."
            ),
          });
        }
      }
    }

    loadSurveys();

    return () => {
      ignore = true;
    };
  }, [reload]);

  // Load submitted answers and feedback only when the Student requests it.
  useEffect(() => {
    if (!feedbackTarget) {
      return undefined;
    }

    let ignore = false;

    async function loadFeedback() {
      setFeedbackState({
        status: "loading",
        data: null,
        message: "",
      });

      try {
        const response = await getMySurveyAnswers(
          feedbackTarget.surveySessionId
        );

        const data = response.data;

        if (!data || !Array.isArray(data.answers)) {
          throw new Error("Unexpected survey answers response.");
        }

        if (!ignore) {
          setFeedbackState({
            status: "ready",
            data,
            message: "",
          });
        }
      } catch (error) {
        if (!ignore) {
          setFeedbackState({
            status: "error",
            data: null,
            message: getErrorMessage(
              error,
              "Unable to load your submitted responses and feedback."
            ),
          });
        }
      }
    }

    loadFeedback();

    return () => {
      ignore = true;
    };
  }, [feedbackTarget, feedbackReload]);

  function handleRetrySurveys() {
    setNotice(null);
    setReload((count) => count + 1);
  }

  function handleOpenSurvey(survey) {
    if (
      !survey.surveySessionId ||
      getSurveyStatus(survey) !== "Open - Not submitted"
    ) {
      return;
    }

    setFormAnswers({});
    setFormError("");
    setFormTarget(survey);
  }

  function handleAnswerChange(questionId, value) {
    setFormAnswers((previous) => ({
      ...previous,
      [questionId]: value,
    }));
  }

  function handleCloseForm() {
    if (submitting) {
      return;
    }

    setFormTarget(null);
    setFormAnswers({});
    setFormError("");
  }

  async function handleSubmitSurvey(event) {
    event.preventDefault();

    if (!formTarget || submitting) {
      return;
    }

    const questions = Array.isArray(formTarget.questions)
      ? formTarget.questions
      : [];

    if (questions.length === 0) {
      setFormError("No active questions are available for this survey.");
      return;
    }

    const answers = questions.map((question) => ({
      surveyQuestionId: question.surveyQuestionId,
      answerText: formAnswers[question.surveyQuestionId] ?? "",
    }));

    setSubmitting(true);
    setFormError("");

    try {
      const response = await submitMySurvey(
        formTarget.surveySessionId,
        answers
      );

      setFormTarget(null);
      setFormAnswers({});

      setNotice({
        type: "success",
        text:
          response.data?.message ||
          "Survey submitted successfully. Your submission is final.",
      });

      setSurveyState((previous) => ({
        ...previous,
        status: "loading",
      }));

      setReload((count) => count + 1);
    } catch (error) {
      setFormError(
        getErrorMessage(error, "Unable to submit your survey.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleViewFeedback(survey) {
    setFeedbackTarget({
      surveySessionId: survey.surveySessionId,
      title: survey.title,
      surveyStage: survey.surveyStage,
    });

    setFeedbackState({
      status: "loading",
      data: null,
      message: "",
    });
  }

  function handleCloseFeedback() {
    setFeedbackTarget(null);
    setFeedbackState({
      status: "idle",
      data: null,
      message: "",
    });
  }

  function handleRetryFeedback() {
    setFeedbackState({
      status: "loading",
      data: null,
      message: "",
    });

    setFeedbackReload((count) => count + 1);
  }

  return (
    <div className="stack student-surveys-page">
      <section className="panel">
        <div className="student-surveys-heading">
          <div>
            <h2>My Surveys</h2>
            <p className="student-surveys-intro">
              Complete the surveys opened by your Proctor and view feedback
              when it becomes available.
            </p>
          </div>

          <button
            type="button"
            className="button student-surveys-refresh"
            onClick={handleRetrySurveys}
            disabled={surveyState.status === "loading"}
          >
            Refresh
          </button>
        </div>

        {surveyState.semesterNumber !== null &&
        surveyState.semesterNumber !== undefined ? (
          <p className="student-surveys-semester">
            Current semester: <strong>{surveyState.semesterNumber}</strong>
          </p>
        ) : null}

        {notice ? (
          <p
            className={
              notice.type === "success"
                ? "form-success student-surveys-notice"
                : "form-error student-surveys-notice"
            }
            role={notice.type === "success" ? "status" : "alert"}
          >
            {notice.text}
          </p>
        ) : null}

        {surveyState.status === "loading" ? (
          <div className="student-surveys-state" role="status">
            <p>Loading your surveys...</p>
          </div>
        ) : null}

        {surveyState.status === "error" ? (
          <div className="student-surveys-state">
            <p className="form-error">{surveyState.message}</p>
            <button
              type="button"
              className="button"
              onClick={handleRetrySurveys}
            >
              Try again
            </button>
          </div>
        ) : null}

        {surveyState.status === "ready" &&
        surveyState.surveys.length === 0 ? (
          <div className="student-surveys-state">
            <p>No active surveys are available for your current semester.</p>
          </div>
        ) : null}

        {surveyState.status === "ready" &&
        surveyState.surveys.length > 0 ? (
          <div className="student-survey-grid">
            {surveyState.surveys.map((survey) => {
              const status = getSurveyStatus(survey);
              const questions = Array.isArray(survey.questions)
                ? survey.questions
                : [];

              const submitted = status === "Submitted";
              const open = status === "Open - Not submitted";
              const hasFeedback = isTrue(survey.hasProctorFeedback);

              let statusClass = "student-survey-status--pending";

              if (submitted) {
                statusClass = "student-survey-status--submitted";
              } else if (open) {
                statusClass = "student-survey-status--open";
              } else if (status === "Closed - Not submitted") {
                statusClass = "student-survey-status--closed";
              }

              return (
                <article
                  className="student-survey-card"
                  key={survey.surveyTemplateId}
                >
                  <div className="student-survey-card-header">
                    <span className="student-survey-stage">
                      {getStageLabel(survey.surveyStage)}
                    </span>

                    <span
                      className={`student-survey-status ${statusClass}`}
                    >
                      {status}
                    </span>
                  </div>

                  <h3>{survey.title}</h3>

                  <p className="student-survey-question-count">
                    {questions.length}{" "}
                    {questions.length === 1 ? "question" : "questions"}
                  </p>

                  {submitted && survey.submittedAt ? (
                    <p className="student-survey-date">
                      Submitted on {formatDateTime(survey.submittedAt)}
                    </p>
                  ) : null}

                  {open ? (
                    <>
                      <p className="student-survey-description">
                        This survey is open. Please complete it before your
                        Proctor closes it.
                      </p>

                      <button
                        type="button"
                        className="button student-survey-action"
                        onClick={() => handleOpenSurvey(survey)}
                        disabled={questions.length === 0}
                      >
                        {questions.length > 0
                          ? "Answer Survey"
                          : "No questions available"}
                      </button>
                    </>
                  ) : null}

                  {status === "Not opened yet" ? (
                    <p className="student-survey-description">
                      Your Proctor has not opened this survey yet.
                    </p>
                  ) : null}

                  {status === "Closed - Not submitted" ? (
                    <p className="student-survey-description">
                      This survey is closed. No response was submitted.
                    </p>
                  ) : null}

                  {submitted ? (
                    <>
                      <p className="student-survey-description">
                        Your responses have been submitted and cannot be
                        edited.
                      </p>

                      {hasFeedback ? (
                        <button
                          type="button"
                          className="button student-survey-action"
                          onClick={() => handleViewFeedback(survey)}
                        >
                          View Feedback
                        </button>
                      ) : (
                        <p className="student-survey-waiting">
                          Proctor feedback is not available yet.
                        </p>
                      )}
                    </>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}
      </section>

      {formTarget ? (
        <div className="student-survey-modal-backdrop">
          <section
            className="student-survey-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-survey-form-title"
          >
            <div className="student-survey-modal-header">
              <div>
                <p className="student-survey-stage">
                  {getStageLabel(formTarget.surveyStage)}
                </p>
                <h2 id="student-survey-form-title">{formTarget.title}</h2>
              </div>

              <button
                type="button"
                className="button student-survey-secondary"
                onClick={handleCloseForm}
                disabled={submitting}
              >
                Close
              </button>
            </div>

            <p className="student-survey-final-note">
              Please review your answers before submitting. Once submitted,
              your responses cannot be changed.
            </p>

            <form onSubmit={handleSubmitSurvey}>
              <div className="student-survey-question-list">
                {formTarget.questions.map((question, index) => {
                  const options = getQuestionOptions(question);
                  const required = isTrue(question.isRequired);
                  const fieldId = `student-survey-question-${question.surveyQuestionId}`;

                  return (
                    <div
                      className="student-survey-question"
                      key={question.surveyQuestionId}
                    >
                      <label htmlFor={fieldId}>
                        {index + 1}. {question.questionText}
                        {required ? (
                          <span className="student-survey-required"> *</span>
                        ) : null}
                      </label>

                      {options.length > 0 ? (
                        <select
                          id={fieldId}
                          value={formAnswers[question.surveyQuestionId] ?? ""}
                          onChange={(event) =>
                            handleAnswerChange(
                              question.surveyQuestionId,
                              event.target.value
                            )
                          }
                          required={required}
                          disabled={submitting}
                        >
                          <option value="">Select an answer</option>
                          {options.map((option, optionIndex) => (
                            <option key={optionIndex} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <textarea
                          id={fieldId}
                          rows={3}
                          value={formAnswers[question.surveyQuestionId] ?? ""}
                          onChange={(event) =>
                            handleAnswerChange(
                              question.surveyQuestionId,
                              event.target.value
                            )
                          }
                          required={required}
                          disabled={submitting}
                          placeholder="Enter your answer"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {formError ? (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              ) : null}

              <div className="student-survey-form-actions">
                <button
                  type="submit"
                  className="button"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Survey"}
                </button>

                <button
                  type="button"
                  className="button student-survey-secondary"
                  onClick={handleCloseForm}
                  disabled={submitting}
                >
                  Cancel
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {feedbackTarget ? (
        <div className="student-survey-modal-backdrop">
          <section
            className="student-survey-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-survey-feedback-title"
          >
            <div className="student-survey-modal-header">
              <div>
                <p className="student-survey-stage">
                  {getStageLabel(feedbackTarget.surveyStage)}
                </p>
                <h2 id="student-survey-feedback-title">
                  {feedbackTarget.title}
                </h2>
              </div>

              <button
                type="button"
                className="button student-survey-secondary"
                onClick={handleCloseFeedback}
              >
                Close
              </button>
            </div>

            {feedbackState.status === "loading" ? (
              <div className="student-surveys-state" role="status">
                <p>Loading your feedback...</p>
              </div>
            ) : null}

            {feedbackState.status === "error" ? (
              <div className="student-surveys-state">
                <p className="form-error">{feedbackState.message}</p>
                <button
                  type="button"
                  className="button"
                  onClick={handleRetryFeedback}
                >
                  Try again
                </button>
              </div>
            ) : null}

            {feedbackState.status === "ready" &&
            feedbackState.data ? (
              <>
                <p className="student-survey-date">
                  Submitted on{" "}
                  {formatDateTime(feedbackState.data.submittedAt)}
                </p>

                <section className="student-survey-feedback-box">
                  <h3>Proctor Feedback</h3>
                  <p>
                    {feedbackState.data.proctorFeedback?.trim() ||
                      "No feedback is available."}
                  </p>
                </section>

                <h3 className="student-survey-answers-heading">
                  Your Submitted Answers
                </h3>

                {feedbackState.data.answers.length === 0 ? (
                  <p className="student-survey-description">
                    No answers were recorded for this submission.
                  </p>
                ) : (
                  <ol className="student-survey-answer-list">
                    {feedbackState.data.answers.map((answer) => (
                      <li key={answer.surveyQuestionId}>
                        <span className="student-survey-answer-question">
                          {answer.questionText}
                        </span>
                        <span className="student-survey-answer-text">
                          {answer.answerText?.trim() || "No answer given"}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}

export default StudentSurveysPage;
