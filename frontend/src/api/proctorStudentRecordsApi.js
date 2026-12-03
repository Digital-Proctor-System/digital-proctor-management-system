import apiClient from "./client";

// ---------- Student Activities ----------

export function getProctorGroupActivities(groupId) {
  return apiClient.get(
    `/proctor/activities/groups/${encodeURIComponent(groupId)}`
  );
}

export function reviewProctorActivity(
  activityId,
  groupId,
  verificationStatus,
  proctorFeedback
) {
  return apiClient.patch(
    `/proctor/activities/${encodeURIComponent(activityId)}/review`,
    {
      groupId,
      verificationStatus,
      proctorFeedback,
    }
  );
}

export function downloadProctorActivityAttachment(groupId, activityId) {
  return apiClient.get(
    `/proctor/activities/groups/${encodeURIComponent(
      groupId
    )}/${encodeURIComponent(activityId)}/attachment`,
    { responseType: "blob" }
  );
}

// ---------- Student Achievements ----------

export function getProctorGroupAchievements(groupId) {
  return apiClient.get(
    `/proctor/achievements/groups/${encodeURIComponent(groupId)}`
  );
}

export function reviewProctorAchievement(
  achievementId,
  groupId,
  verificationStatus,
  proctorFeedback
) {
  return apiClient.patch(
    `/proctor/achievements/${encodeURIComponent(achievementId)}/review`,
    {
      groupId,
      verificationStatus,
      proctorFeedback,
    }
  );
}

export function downloadProctorAchievementAttachment(
  groupId,
  achievementId
) {
  return apiClient.get(
    `/proctor/achievements/groups/${encodeURIComponent(
      groupId
    )}/${encodeURIComponent(achievementId)}/attachment`,
    { responseType: "blob" }
  );
}