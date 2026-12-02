import { useEffect, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  getProctorGroups,
  getProctorGroupStudents,
  getProctorProfile,
} from "../../api/proctorApi";
import CompleteProfilePanel from "./CompleteProfilePanel";
import "./ProctorDashboard.css";

function ProfileSummary({ profile }) {
  return (
    <section className="panel">
      <h2>Proctor profile</h2>
      <dl className="detail-list">
        <div>
          <dt>Full name</dt>
          <dd>{profile.fullName || "Not provided"}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{profile.email || "Not provided"}</dd>
        </div>
        <div>
          <dt>Mobile number</dt>
          <dd>{profile.mobileNumber || "Not provided"}</dd>
        </div>
      </dl>
    </section>
  );
}

function GroupsPanel({
  groupsState,
  selectedGroupId,
  onSelectGroup,
  onRetry,
}) {
  const { status, groups, message } = groupsState;

  return (
    <section className="panel">
      <h2>My groups</h2>

      {status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading your assigned groups...</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{message}</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : null}

      {status === "ready" && groups.length === 0 ? (
        <div className="proctor-state">
          <p>
            No groups are assigned to you yet. Groups appear here once an
            administrator allocates them to you.
          </p>
        </div>
      ) : null}

      {status === "ready" && groups.length > 0 ? (
        <>
          <p className="proctor-section-intro">
            Select a group to see its students.
          </p>
          <div className="proctor-group-grid">
            {groups.map((group) => (
              <button
                key={group.groupId}
                type="button"
                className="proctor-group-card"
                aria-pressed={group.groupId === selectedGroupId}
                onClick={() => onSelectGroup(group.groupId)}
              >
                <span className="proctor-group-title">{group.groupName}</span>
                <dl className="proctor-group-meta">
                  <div>
                    <dt>Registration year</dt>
                    <dd>{group.academicYear}</dd>
                  </div>
                  <div>
                    <dt>Section</dt>
                    <dd>{group.section || "Not set"}</dd>
                  </div>
                  <div>
                    <dt>Students</dt>
                    <dd>{group.studentCount}</dd>
                  </div>
                  {group.currentSemester !== null &&
                  group.currentSemester !== undefined ? (
                    <div>
                      <dt>Current semester</dt>
                      <dd>{group.currentSemester}</dd>
                    </div>
                  ) : null}
                </dl>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

function StudentsPanel({ group, studentsState, onRetry }) {
  const { status, students, message } = studentsState;

  return (
    <section className="panel" aria-live="polite">
      <h2>Students in {group.groupName}</h2>

      {status === "loading" ? (
        <div className="proctor-state" role="status">
          <p>Loading students...</p>
        </div>
      ) : null}

      {status === "error" ? (
        <div className="proctor-state">
          <p className="form-error">{message}</p>
          <button type="button" className="button" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : null}

      {status === "ready" && students.length === 0 ? (
        <div className="proctor-state">
          <p>There are no active students in this group.</p>
        </div>
      ) : null}

      {status === "ready" && students.length > 0 ? (
        <>
          <p className="proctor-student-summary">
            {students.length} {students.length === 1 ? "student" : "students"}
          </p>
          <div className="table-wrap">
            <table
              className="data-table"
              aria-label={`Students in ${group.groupName}`}
            >
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">USN</th>
                  <th scope="col">Name</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student, index) => (
                  <tr key={student.studentId}>
                    <td>{index + 1}</td>
                    <td>{student.usn}</td>
                    <td>{student.fullName || "Name not available"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}

function ProctorDashboard() {
  const [profileState, setProfileState] = useState({
    status: "loading",
    profile: null,
    message: "",
  });
  const [profileReload, setProfileReload] = useState(0);
  const [notice, setNotice] = useState("");

  const [groupsState, setGroupsState] = useState({
    status: "loading",
    groups: [],
    message: "",
  });
  const [groupsReload, setGroupsReload] = useState(0);

  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [studentsState, setStudentsState] = useState({
    status: "idle",
    students: [],
    message: "",
  });
  const [studentsReload, setStudentsReload] = useState(0);

  const profile = profileState.profile;
  const profileCompleted = profile?.profileCompleted === true;

  // Profile: the backend decides whether profile completion is needed.
  useEffect(() => {
    let ignore = false;

    async function loadProfile() {
      try {
        const response = await getProctorProfile();
        const data = response.data?.data;

        if (!data || typeof data !== "object") {
          throw new Error("Unexpected profile response.");
        }

        if (!ignore) {
          setProfileState({ status: "ready", profile: data, message: "" });
        }
      } catch (requestError) {
        if (!ignore) {
          setProfileState({
            status: "error",
            profile: null,
            message: getErrorMessage(
              requestError,
              "Unable to load your Proctor profile."
            ),
          });
        }
      }
    }

    loadProfile();

    return () => {
      ignore = true;
    };
  }, [profileReload]);

  // Groups: only requested once the profile is complete.
  useEffect(() => {
    if (!profileCompleted) {
      return undefined;
    }

    let ignore = false;

    async function loadGroups() {
      try {
        const response = await getProctorGroups();
        const groups = response.data?.data?.groups;

        if (!ignore) {
          setGroupsState({
            status: "ready",
            groups: Array.isArray(groups) ? groups : [],
            message: "",
          });
        }
      } catch (requestError) {
        if (!ignore) {
          setGroupsState({
            status: "error",
            groups: [],
            message: getErrorMessage(
              requestError,
              "Unable to load your assigned groups."
            ),
          });
        }
      }
    }

    loadGroups();

    return () => {
      ignore = true;
    };
  }, [profileCompleted, groupsReload]);

  // Students: requested for the selected group only. The cleanup flag drops
  // late responses when the Proctor switches groups quickly.
  useEffect(() => {
    if (selectedGroupId === null) {
      return undefined;
    }

    let ignore = false;

    async function loadStudents() {
      try {
        const response = await getProctorGroupStudents(selectedGroupId);
        const data = response.data?.data;

        if (
          !data ||
          !Array.isArray(data.students) ||
          Number(data.group?.groupId) !== Number(selectedGroupId)
        ) {
          throw new Error("Unexpected group students response.");
        }

        if (!ignore) {
          setStudentsState({
            status: "ready",
            students: data.students,
            message: "",
          });
        }
      } catch (requestError) {
        if (!ignore) {
          setStudentsState({
            status: "error",
            students: [],
            message: getErrorMessage(
              requestError,
              "Unable to load the students of this group."
            ),
          });
        }
      }
    }

    loadStudents();

    return () => {
      ignore = true;
    };
  }, [selectedGroupId, studentsReload]);

  function handleRetryProfile() {
    setProfileState({ status: "loading", profile: null, message: "" });
    setProfileReload((count) => count + 1);
  }

  function handleProfileSaved(message) {
    setNotice(message || "Proctor profile completed successfully.");
    setProfileReload((count) => count + 1);
  }

  function handleRetryGroups() {
    setSelectedGroupId(null);
    setStudentsState({ status: "idle", students: [], message: "" });
    setGroupsState({ status: "loading", groups: [], message: "" });
    setGroupsReload((count) => count + 1);
  }

  function handleSelectGroup(groupId) {
    if (groupId === selectedGroupId) {
      return;
    }

    setSelectedGroupId(groupId);
    setStudentsState({ status: "loading", students: [], message: "" });
  }

  function handleRetryStudents() {
    setStudentsState({ status: "loading", students: [], message: "" });
    setStudentsReload((count) => count + 1);
  }

  if (profileState.status === "loading") {
    return (
      <div className="stack">
        <section className="panel">
          <p role="status">Loading your workspace...</p>
        </section>
      </div>
    );
  }

  if (profileState.status === "error") {
    return (
      <div className="stack">
        <section className="panel">
          <h2>Proctor workspace</h2>
          <p className="form-error">{profileState.message}</p>
          <button
            type="button"
            className="button form-gap"
            onClick={handleRetryProfile}
          >
            Try again
          </button>
        </section>
      </div>
    );
  }

  if (!profileCompleted) {
    return (
      <div className="stack">
        <CompleteProfilePanel onProfileSaved={handleProfileSaved} />
      </div>
    );
  }

  const selectedGroup =
    groupsState.groups.find((group) => group.groupId === selectedGroupId) ||
    null;

  return (
    <div className="stack">
      {notice ? (
        <p className="form-success" role="status">
          {notice}
        </p>
      ) : null}

      <ProfileSummary profile={profile} />

      <GroupsPanel
        groupsState={groupsState}
        selectedGroupId={selectedGroupId}
        onSelectGroup={handleSelectGroup}
        onRetry={handleRetryGroups}
      />

      {selectedGroup ? (
        <StudentsPanel
          group={selectedGroup}
          studentsState={studentsState}
          onRetry={handleRetryStudents}
        />
      ) : null}
    </div>
  );
}

export default ProctorDashboard;