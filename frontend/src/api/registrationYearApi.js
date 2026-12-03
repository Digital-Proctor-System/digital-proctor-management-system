
import apiClient from "./client";

// Retrieve a read-only deletion preview.
export function getRegistrationYearDeletionPreview(intakeId) {
  return apiClient.get(
    `/admin/registration-years/${intakeId}/preview`
  );
}

// Permanently delete a registration year after confirmation.
export function deleteRegistrationYear(intakeId, confirmation) {
  return apiClient.delete(
    `/admin/registration-years/${intakeId}`,
    {
      data: { confirmation },
    }
  );
}
