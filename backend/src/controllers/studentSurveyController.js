const pool = require("../config/database");

const {
  openSurveySession,
  closeSurveySession,
  getGroupSemesterSurveySessions,
} = require("../services/studentSurveys/surveySessionService");

const {
  submitStudentSurvey,
} = require("../services/studentSurveys/studentSurveyService");

const {
  getSemesterSurveyTemplates,
  getStudentSurveyStatus,
  getStudentSurveyAnswers,
  getGroupSurveyStatus,
  getGroupSurveyResponses,
} = require("../services/studentSurveys/surveyRetrievalService");

const {
  getProctorIdByUserId,
} = require("../services/proctor/proctorProfileService");

const {
  saveProctorSurveyFeedback,
} = require("../services/studentSurveys/surveyFeedbackService");

// TEXT columns hold at most 65,535 bytes.
const MAX_PROCTOR_FEEDBACK_BYTES = 65535;

function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}


// Retrieve the authenticated student's active intake and group.
async function getStudentContext(userId) {
  const [rows] = await pool.query(
    `SELECT
       ist.intake_student_id,
       gm.group_id,
       ssp.current_semester_number AS current_semester
     FROM students s
     INNER JOIN intake_students ist
       ON ist.student_id = s.student_id
     INNER JOIN group_memberships gm
       ON gm.student_id = ist.student_id
       AND gm.end_date IS NULL
     INNER JOIN proctor_groups pg
       ON pg.group_id = gm.group_id
       AND pg.intake_id = ist.intake_id
       AND pg.section = ist.section
     LEFT JOIN student_semester_progression ssp
       ON ssp.intake_student_id = ist.intake_student_id
     WHERE s.user_id = ?
     LIMIT 1`,
    [userId]
  );

  return rows[0] || null;
}


// Confirm that a survey session belongs to the student's active group.
async function getStudentSession(sessionId, studentContext) {
  const [rows] = await pool.query(
    `SELECT
      ss.survey_session_id,
      ss.group_id,
      ss.survey_template_id,
      ss.is_open,
      st.semester_number
    FROM survey_sessions ss
    INNER JOIN survey_templates st
      ON st.survey_template_id = ss.survey_template_id
    WHERE ss.survey_session_id = ?
      AND ss.group_id = ?`,
    [sessionId, studentContext.group_id]
  );

  if (
    rows.length === 0 ||
    rows[0].semester_number !== studentContext.current_semester
  ) {
    return null;
  }

  return rows[0];
}


// Confirm that the authenticated Proctor owns the active group.
async function verifyProctorGroup(userId, groupId) {
  const proctorId = await getProctorIdByUserId(userId);

  if (!proctorId) {
    return null;
  }

  const [rows] = await pool.query(
    `SELECT group_id
     FROM proctor_group_assignments
     WHERE group_id = ?
       AND proctor_id = ?
       AND end_date IS NULL
     LIMIT 1`,
    [groupId, proctorId]
  );

  return rows.length > 0 ? proctorId : null;
}


// STUDENT: Retrieve surveys for the student's current semester.
async function getMySurveys(req, res) {
  try {
    const student = await getStudentContext(req.user.userId);

    if (!student || !student.current_semester) {
      return res.status(404).json({
        message: "No active student group or semester found.",
      });
    }

    const semesterNumber = student.current_semester;

    if (semesterNumber < 3 || semesterNumber > 8) {
      return res.status(400).json({
        message: "Surveys are available only for semesters 3 to 8.",
      });
    }

    const [templates, sessions] = await Promise.all([
      getSemesterSurveyTemplates(semesterNumber),
      getGroupSemesterSurveySessions({
        groupId: student.group_id,
        semesterNumber,
      }),
    ]);

    const sessionMap = new Map(
      sessions.map((session) => [
        session.survey_template_id,
        session,
      ])
    );

    const surveys = await Promise.all(
      templates.map(async (template) => {
        const session = sessionMap.get(template.surveyTemplateId);

        if (!session || !session.survey_session_id) {
          return {
            ...template,
            surveySessionId: null,
            isOpen: false,
            status: "Not opened yet",
            submittedAt: null,
            hasProctorFeedback: false,
          };
        }

        const status = await getStudentSurveyStatus({
          surveySessionId: session.survey_session_id,
          intakeStudentId: student.intake_student_id,
        });

        return {
          ...template,
          surveySessionId: session.survey_session_id,
          isOpen: session.is_open,
          status: status?.status || "Not opened yet",
          submittedAt: status?.submittedAt || null,
          hasProctorFeedback: Boolean(status?.hasProctorFeedback),
        };
      })
    );

    return res.status(200).json({
      semesterNumber,
      surveys,
    });
  } catch (error) {
    console.error("Get student surveys error:", error);

    return res.status(500).json({
      message: "Unable to retrieve surveys.",
    });
  }
}


// STUDENT: Retrieve submission status for one survey.
async function getMySurveyStatus(req, res) {
  try {
    const student = await getStudentContext(req.user.userId);

    if (!student) {
      return res.status(404).json({
        message: "Student group not found.",
      });
    }

    const session = await getStudentSession(
      req.params.sessionId,
      student
    );

    if (!session) {
      return res.status(404).json({
        message: "Survey session not found for your current group and semester.",
      });
    }

    const status = await getStudentSurveyStatus({
      surveySessionId: session.survey_session_id,
      intakeStudentId: student.intake_student_id,
    });

    if (!status) {
      return res.status(404).json({
        message: "Survey status not found.",
      });
    }

    if (!status.submittedAt && !status.isOpen) {
      status.status = "Closed - Not submitted";
    }

    return res.status(200).json(status);
  } catch (error) {
    console.error("Get student survey status error:", error);

    return res.status(500).json({
      message: "Unable to retrieve survey status.",
    });
  }
}


// STUDENT: Submit answers to an open survey.
async function submitMySurvey(req, res) {
  try {
    const student = await getStudentContext(req.user.userId);

    if (!student) {
      return res.status(404).json({
        message: "Student group not found.",
      });
    }

    const session = await getStudentSession(
      req.params.sessionId,
      student
    );

    if (!session) {
      return res.status(404).json({
        message: "Survey session not found for your current group and semester.",
      });
    }

    const result = await submitStudentSurvey({
      surveySessionId: session.survey_session_id,
      intakeStudentId: student.intake_student_id,
      answers: req.body.answers,
    });

    return res.status(201).json({
      message: "Survey submitted successfully.",
      ...result,
    });
  } catch (error) {
    console.error("Submit student survey error:", error);

        if (
          error.code === "ER_DUP_ENTRY" ||
          error.code === "SURVEY_ALREADY_SUBMITTED"
        ) {
      return res.status(409).json({
        message: "You have already submitted this survey.",
      });
    }

    return res.status(400).json({
      message: error.message || "Unable to submit survey.",
    });
  }
}


// STUDENT: View answers submitted for one survey.
async function getMySurveyAnswers(req, res) {
  try {
    const student = await getStudentContext(req.user.userId);

    if (!student) {
      return res.status(404).json({
        message: "Student group not found.",
      });
    }

    const session = await getStudentSession(
      req.params.sessionId,
      student
    );

    if (!session) {
      return res.status(404).json({
        message: "Survey session not found for your current group and semester.",
      });
    }

    const answers = await getStudentSurveyAnswers({
      surveySessionId: session.survey_session_id,
      intakeStudentId: student.intake_student_id,
    });

    if (!answers) {
      return res.status(404).json({
        message: "No submitted responses found.",
      });
    }

    return res.status(200).json(answers);
  } catch (error) {
    console.error("Get student survey answers error:", error);

    return res.status(500).json({
      message: "Unable to retrieve submitted answers.",
    });
  }
}


// PROCTOR: View submitted answers from one student in a group.
async function getProctorStudentSurveyAnswers(req, res) {
  try {
    const groupId = Number(req.params.groupId);
    const surveySessionId = Number(req.params.surveySessionId);
    const intakeStudentId = Number(req.params.intakeStudentId);

    const proctorId = await verifyProctorGroup(
      req.user.userId,
      groupId
    );

    if (!proctorId) {
      return res.status(403).json({
        message: "You are not assigned to this group.",
      });
    }

    const [sessions] = await pool.query(
      `SELECT survey_session_id
       FROM survey_sessions
       WHERE survey_session_id = ?
         AND group_id = ?`,
      [surveySessionId, groupId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        message: "Survey session not found for this group.",
      });
    }

    const [students] = await pool.query(
      `SELECT ist.intake_student_id
       FROM group_memberships gm
       INNER JOIN intake_students ist
         ON gm.student_id = ist.student_id
       WHERE gm.group_id = ?
         AND ist.intake_student_id = ?
         AND gm.end_date IS NULL`,
      [groupId, intakeStudentId]
    );

    if (students.length === 0) {
      return res.status(404).json({
        message: "Student not found in your assigned group.",
      });
    }

    const responses = await getStudentSurveyAnswers({
      surveySessionId,
      intakeStudentId,
    });

    if (!responses) {
      return res.status(404).json({
        message: "No submitted responses found.",
      });
    }

    return res.status(200).json(responses);
  } catch (error) {
    console.error("Get student survey answers error:", error);

    return res.status(500).json({
      message: "Unable to retrieve submitted answers.",
    });
  }
}


// PROCTOR: Save or update feedback on one student's submitted survey.
async function saveProctorStudentSurveyFeedback(req, res) {
  try {
    const groupId = Number(req.params.groupId);
    const surveySessionId = Number(req.params.surveySessionId);
    const intakeStudentId = Number(req.params.intakeStudentId);

    if (
      !isPositiveInteger(groupId) ||
      !isPositiveInteger(surveySessionId) ||
      !isPositiveInteger(intakeStudentId)
    ) {
      return res.status(400).json({
        message: "Invalid group, survey session or student ID.",
      });
    }

    const rawFeedback = req.body?.proctorFeedback;

    if (typeof rawFeedback !== "string") {
      return res.status(400).json({
        message: "Proctor feedback must be provided as text.",
      });
    }

    const proctorFeedback = rawFeedback.trim();

    if (proctorFeedback === "") {
      return res.status(400).json({
        message: "Proctor feedback cannot be empty.",
      });
    }

    if (
      Buffer.byteLength(proctorFeedback, "utf8") > MAX_PROCTOR_FEEDBACK_BYTES
    ) {
      return res.status(400).json({
        message: "Proctor feedback is too long.",
      });
    }

    // The Proctor comes from the authenticated session, never from the body.
    const proctorId = await verifyProctorGroup(
      req.user.userId,
      groupId
    );

    if (!proctorId) {
      return res.status(403).json({
        message: "You are not assigned to this group.",
      });
    }

    const [sessions] = await pool.query(
      `SELECT survey_session_id
       FROM survey_sessions
       WHERE survey_session_id = ?
         AND group_id = ?`,
      [surveySessionId, groupId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        message: "Survey session not found for this group.",
      });
    }

    // Same membership rules as the group submissions list.
    const [students] = await pool.query(
      `SELECT ist.intake_student_id
       FROM group_memberships gm
       INNER JOIN proctor_groups pg
         ON pg.group_id = gm.group_id
       INNER JOIN intake_students ist
         ON ist.student_id = gm.student_id
         AND ist.intake_id = pg.intake_id
         AND ist.section = pg.section
       WHERE gm.group_id = ?
         AND ist.intake_student_id = ?
         AND gm.end_date IS NULL`,
      [groupId, intakeStudentId]
    );

    if (students.length === 0) {
      return res.status(404).json({
        message: "Student not found in your assigned group.",
      });
    }

    const saved = await saveProctorSurveyFeedback({
      surveySessionId,
      intakeStudentId,
      proctorFeedback,
    });

    if (!saved) {
      return res.status(404).json({
        message: "This student has not submitted this survey.",
      });
    }

    return res.status(200).json({
      message: "Proctor feedback saved successfully.",
      groupId,
      surveySessionId,
      intakeStudentId,
      studentSurveyId: saved.studentSurveyId,
      proctorFeedback: saved.proctorFeedback,
    });
  } catch (error) {
    console.error("Save Proctor survey feedback error:", error);

    return res.status(500).json({
      message: "Unable to save Proctor feedback.",
    });
  }
}


// PROCTOR: Retrieve survey sessions for a group and semester.
async function getProctorSurveySessions(req, res) {
  try {
    const groupId = Number(req.params.groupId);
    const semesterNumber = Number(req.params.semesterNumber);

    const proctorId = await verifyProctorGroup(
      req.user.userId,
      groupId
    );

    if (!proctorId) {
      return res.status(403).json({
        message: "You are not assigned to this group.",
      });
    }

    if (
      !Number.isInteger(semesterNumber) ||
      semesterNumber < 3 ||
      semesterNumber > 8
    ) {
      return res.status(400).json({
        message: "Invalid semester number.",
      });
    }

    const sessions = await getGroupSemesterSurveySessions({
      groupId,
      semesterNumber,
    });

    return res.status(200).json({ sessions });
  } catch (error) {
    console.error("Get Proctor survey sessions error:", error);

    return res.status(500).json({
      message: "Unable to retrieve survey sessions.",
    });
  }
}


// PROCTOR: Open a survey for the assigned group.
async function openGroupSurvey(req, res) {
  try {
    const groupId = Number(req.params.groupId);
    const surveyTemplateId = Number(req.params.surveyTemplateId);

    const proctorId = await verifyProctorGroup(
      req.user.userId,
      groupId
    );

    if (!proctorId) {
      return res.status(403).json({
        message: "You are not assigned to this group.",
      });
    }

    const [templates] = await pool.query(
      `SELECT survey_template_id
       FROM survey_templates
       WHERE survey_template_id = ?
         AND is_active = TRUE`,
      [surveyTemplateId]
    );

    if (templates.length === 0) {
      return res.status(404).json({
        message: "Active survey template not found.",
      });
    }

    await openSurveySession({
      groupId,
      surveyTemplateId,
      proctorId,
    });

    const [sessions] = await pool.query(
      `SELECT survey_session_id
       FROM survey_sessions
       WHERE group_id = ?
         AND survey_template_id = ?`,
      [groupId, surveyTemplateId]
    );

    return res.status(200).json({
      message: "Survey opened successfully.",
      surveySessionId: sessions[0].survey_session_id,
    });
  } catch (error) {
    console.error("Open group survey error:", error);

    return res.status(400).json({
      message: error.message || "Unable to open survey.",
    });
  }
}


// PROCTOR: Close a survey for the assigned group.
async function closeGroupSurvey(req, res) {
  try {
    const groupId = Number(req.params.groupId);
    const surveyTemplateId = Number(req.params.surveyTemplateId);

    const proctorId = await verifyProctorGroup(
      req.user.userId,
      groupId
    );

    if (!proctorId) {
      return res.status(403).json({
        message: "You are not assigned to this group.",
      });
    }

    const closed = await closeSurveySession({
      groupId,
      surveyTemplateId,
      proctorId,
    });

    if (!closed) {
      return res.status(404).json({
        message: "No open survey session was found.",
      });
    }

    return res.status(200).json({
      message: "Survey closed successfully.",
    });
  } catch (error) {
    console.error("Close group survey error:", error);

    return res.status(400).json({
      message: error.message || "Unable to close survey.",
    });
  }
}


// PROCTOR: View submission status of all students in a group.
async function getGroupSurveySubmissions(req, res) {
  try {
    const groupId = Number(req.params.groupId);
    const surveySessionId = Number(req.params.surveySessionId);

    const proctorId = await verifyProctorGroup(
      req.user.userId,
      groupId
    );

    if (!proctorId) {
      return res.status(403).json({
        message: "You are not assigned to this group.",
      });
    }

    const [sessions] = await pool.query(
      `SELECT survey_session_id
       FROM survey_sessions
       WHERE survey_session_id = ?
         AND group_id = ?`,
      [surveySessionId, groupId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        message: "Survey session not found for this group.",
      });
    }

    const students = await getGroupSurveyStatus({
      groupId,
      surveySessionId,
    });

    return res.status(200).json({ students });
  } catch (error) {
    console.error("Get group survey submissions error:", error);

    return res.status(500).json({
      message: "Unable to retrieve group survey status.",
    });
  }
}


// PROCTOR: View submitted responses from students in a group.
async function getGroupSurveyAnswers(req, res) {
  try {
    const groupId = Number(req.params.groupId);
    const surveySessionId = Number(req.params.surveySessionId);

    const proctorId = await verifyProctorGroup(
      req.user.userId,
      groupId
    );

    if (!proctorId) {
      return res.status(403).json({
        message: "You are not assigned to this group.",
      });
    }

    const [sessions] = await pool.query(
      `SELECT survey_session_id
       FROM survey_sessions
       WHERE survey_session_id = ?
         AND group_id = ?`,
      [surveySessionId, groupId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        message: "Survey session not found for this group.",
      });
    }

    const responses = await getGroupSurveyResponses({
      groupId,
      surveySessionId,
    });

    return res.status(200).json({ responses });
  } catch (error) {
    console.error("Get group survey answers error:", error);

    return res.status(500).json({
      message: "Unable to retrieve group survey responses.",
    });
  }
}


module.exports = {
  getMySurveys,
  getMySurveyStatus,
  submitMySurvey,
  getMySurveyAnswers,
  getProctorSurveySessions,
  openGroupSurvey,
  closeGroupSurvey,
  getGroupSurveySubmissions,
  getProctorStudentSurveyAnswers,
  saveProctorStudentSurveyFeedback,
  getGroupSurveyAnswers,
};