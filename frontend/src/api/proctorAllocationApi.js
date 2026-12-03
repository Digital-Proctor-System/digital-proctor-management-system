import apiClient from "./client";

export function getAllocationOptions(academicYear) {
  return apiClient.get("/admin/proctor-allocation/options", {
    params: { academicYear },
  });
}

export function getSavedAllocations(academicYear) {
  return apiClient.get("/admin/proctor-allocation/saved", {
    params: { academicYear },
  });
}

export function allocateProctors(academicYear, allocations) {
  return apiClient.post("/admin/proctor-allocation/allocate", {
    academicYear,
    allocations,
  });
}

export function handoverProctor({
  academicYear,
  groupId,
  newProctorId,
  handoverReason,
}) {
  return apiClient.post("/admin/proctor-allocation/handover", {
    academicYear,
    groupId,
    newProctorId,
    handoverReason,
  });
}

export function getFinalizedRegistrationYears() {
  return apiClient.get(
    "/admin/proctor-allocation/registration-years"
  );
}
