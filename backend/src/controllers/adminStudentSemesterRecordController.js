const {
  createSemesterRecord,
  updateSemesterRecord,
} = require("../services/studentAcademicDetails/studentSemesterRecordService");

// Create a regular or repeater semester attempt.
async function createStudentSemesterRecord(req, res) {
  try {
    const {
      intakeStudentId,
      semesterNumber,
      attemptType,
      attemptNumber,
      commencementDate,
      completionDate,
      remarks,
      cgpa,
    } = req.body;

    if (
      !intakeStudentId ||
      !Number.isSafeInteger(Number(intakeStudentId)) ||
      Number(intakeStudentId) <= 0 ||
      !Number.isInteger(Number(semesterNumber)) ||
      Number(semesterNumber) < 1 ||
      Number(semesterNumber) > 8 ||
      !["regular", "repeater"].includes(attemptType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester record details.",
      });
    }

    const semesterRecordId = await createSemesterRecord({
      intakeStudentId: Number(intakeStudentId),
      semesterNumber: Number(semesterNumber),
      attemptType,
      attemptNumber: attemptNumber ?? 1,
      commencementDate: commencementDate ?? null,
      completionDate: completionDate ?? null,
      remarks: remarks ?? null,
      cgpa: cgpa ?? null,
    });

    return res.status(201).json({
      success: true,
      message: "Semester record created successfully.",
      data: { semesterRecordId },
    });
  } catch (error) {
    console.error("Create semester record error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This semester attempt already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create semester record.",
    });
  }
}

// Update an existing semester attempt.
async function updateStudentSemesterRecord(req, res) {
  try {
    const semesterRecordId = Number(req.params.semesterRecordId);

    if (
      !Number.isSafeInteger(semesterRecordId) ||
      semesterRecordId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid semester record ID.",
      });
    }

    const {
      commencementDate,
      completionDate,
      remarks,
      cgpa,
    } = req.body;

    const updated = await updateSemesterRecord(semesterRecordId, {
      commencementDate,
      completionDate,
      remarks,
      cgpa,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Semester record not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Semester record updated successfully.",
    });
  } catch (error) {
    console.error("Update semester record error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update semester record.",
    });
  }
}

module.exports = {
  createStudentSemesterRecord,
  updateStudentSemesterRecord,
};
