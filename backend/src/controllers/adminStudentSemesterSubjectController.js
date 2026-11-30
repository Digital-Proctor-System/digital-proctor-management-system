const {
  createSemesterSubject,
  updateSemesterSubject,
} = require("../services/studentAcademicDetails/studentSemesterSubjectService");

// Add a subject to a semester attempt.
async function createStudentSemesterSubject(req, res) {
  try {
    const {
      semesterRecordId,
      subjectCode,
      subjectName,
      remarks,
    } = req.body;

    if (
      !Number.isSafeInteger(Number(semesterRecordId)) ||
      Number(semesterRecordId) <= 0 ||
      typeof subjectCode !== "string" ||
      !subjectCode.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid semester record ID and subject code are required.",
      });
    }

    const semesterSubjectId = await createSemesterSubject({
      semesterRecordId: Number(semesterRecordId),
      subjectCode: subjectCode.trim(),
      subjectName: subjectName ?? null,
      remarks: remarks ?? null,
    });

    return res.status(201).json({
      success: true,
      message: "Subject added successfully.",
      data: { semesterSubjectId },
    });
  } catch (error) {
    console.error("Create semester subject error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This subject code already exists in the semester attempt.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to add subject.",
    });
  }
}

// Update an existing subject.
async function updateStudentSemesterSubject(req, res) {
  try {
    const semesterSubjectId = Number(req.params.semesterSubjectId);

    if (
      !Number.isSafeInteger(semesterSubjectId) ||
      semesterSubjectId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester subject ID.",
      });
    }

    const {
      subjectCode,
      subjectName,
      remarks,
    } = req.body;

    if (typeof subjectCode !== "string" || !subjectCode.trim()) {
      return res.status(400).json({
        success: false,
        message: "Subject code is required.",
      });
    }

    const updated = await updateSemesterSubject(semesterSubjectId, {
      subjectCode: subjectCode.trim(),
      subjectName: subjectName ?? null,
      remarks: remarks ?? null,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Semester subject not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Subject updated successfully.",
    });
  } catch (error) {
    console.error("Update semester subject error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This subject code already exists in the semester attempt.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update subject.",
    });
  }
}

module.exports = {
  createStudentSemesterSubject,
  updateStudentSemesterSubject,
};
