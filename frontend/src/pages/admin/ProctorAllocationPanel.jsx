import { useMemo, useState } from "react";
import { getErrorMessage } from "../../api/client";
import {
  allocateProctors,
  getAllocationOptions,
  getSavedAllocations,
  handoverProctor,
} from "../../api/proctorAllocationApi";

const ACADEMIC_YEAR_PATTERN = /^\d{4}-\d{2}$/;

function proctorId(proctor) {
  return String(proctor.proctor_id);
}

function proctorLabel(proctor) {
  const mobile = proctor.mobile_number ? ` · ${proctor.mobile_number}` : "";
  return `${proctor.full_name}${mobile}`;
}

function normalizeGroup(group, proctors) {
  const id = String(group.proctorId ?? group.proctor_id ?? "");
  const known = proctors.find((proctor) => proctorId(proctor) === id);

  return {
    groupId: group.groupId ?? group.group_id,
    groupName: group.groupName ?? group.group_name,
    section: group.section,
    proctorId: id,
    proctorName: group.proctorName || group.proctor_name || known?.full_name || "Proctor",
    studentCount: Number(group.studentCount ?? group.student_count ?? 0),
  };
}

function groupsBySection(groups) {
  const bySection = new Map();

  groups.forEach((group) => {
    if (!bySection.has(group.section)) {
      bySection.set(group.section, []);
    }

    bySection.get(group.section).push(group);
  });

  return [...bySection.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([section, sectionGroups]) => ({
      section,
      groups: [...sectionGroups].sort((left, right) =>
        String(left.groupName).localeCompare(String(right.groupName))
      ),
      studentCount: sectionGroups.reduce(
        (total, group) => total + group.studentCount,
        0
      ),
    }));
}

function selectionPayload(sections, selections) {
  return sections.map((section) => ({
    section,
    proctorIds: selections[section] || [],
  }));
}

function validateSelections(sections, selections) {
  const used = new Map();

  for (const section of sections) {
    const ids = selections[section] || [];

    if (ids.length === 0) {
      return `Select at least one Proctor for section ${section}.`;
    }

    for (const id of ids) {
      if (used.has(id)) {
        return "A Proctor cannot be assigned to more than one section in the same registration year.";
      }

      used.set(id, section);
    }
  }

  return "";
}

function ProctorAllocationPanel() {
  const [academicYear, setAcademicYear] = useState("");
  const [confirmedYears, setConfirmedYears] = useState([]);
  const [loadedYear, setLoadedYear] = useState("");
  const [options, setOptions] = useState(null);
  const [saved, setSaved] = useState(null);
  const [selections, setSelections] = useState({});
  const [preview, setPreview] = useState(null);
  const [handoverDrafts, setHandoverDrafts] = useState({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState("");

  const proctors = options?.proctors || [];
  const sections = options?.sections || [];
  const savedGroups = useMemo(
    () => (saved?.groups || []).map((group) => normalizeGroup(group, proctors)),
    [saved, proctors]
  );
  const savedSections = useMemo(
    () => groupsBySection(savedGroups),
    [savedGroups]
  );
  const assignedProctorIds = useMemo(
    () => new Set(savedGroups.map((group) => group.proctorId).filter(Boolean)),
    [savedGroups]
  );
  const selectedSections = useMemo(() => {
    const byProctor = new Map();

    Object.entries(selections).forEach(([section, ids]) => {
      (ids || []).forEach((id) => {
        byProctor.set(id, section);
      });
    });

    return byProctor;
  }, [selections]);
  const alreadyAllocated = savedGroups.length > 0;

  function rememberYear(year) {
    setConfirmedYears((current) =>
      current.includes(year) ? current : [...current, year].sort()
    );
  }

  function updateSelection(section, nextIds) {
    setSelections((current) => ({ ...current, [section]: nextIds }));
    setPreview(null);
    setMessage("");
    setError("");
  }

  async function loadYear(year) {
    setBusyAction("load");
    setError("");
    setMessage("");
    setPreview(null);
    setSaved(null);
    setOptions(null);
    setSelections({});
    setHandoverDrafts({});
    setLoadedYear("");

    try {
      const savedResponse = await getSavedAllocations(year);
      const savedData = savedResponse.data || null;
      let optionsData = null;

      try {
        const optionsResponse = await getAllocationOptions(year);
        optionsData = optionsResponse.data || null;
      } catch (optionsError) {
        if ((savedData?.groups || []).length === 0) {
          throw optionsError;
        }
      }

      const nextSelections = {};
      (optionsData?.sections || []).forEach((section) => {
        nextSelections[section] = [];
      });

      setSaved(savedData);
      setOptions(optionsData);
      setSelections(nextSelections);
      setLoadedYear(year);
      rememberYear(year);
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to retrieve Proctor allocation for this academic year."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  async function handleLoad(event) {
    event.preventDefault();
    const year = academicYear.trim();

    if (!ACADEMIC_YEAR_PATTERN.test(year)) {
      setError("Invalid academic year format.");
      setSaved(null);
      setOptions(null);
      setLoadedYear("");
      return;
    }

    await loadYear(year);
  }

  function handlePreview() {
    const validationError = validateSelections(sections, selections);

    if (validationError) {
      setError(validationError);
      setPreview(null);
      return;
    }

    setError("");
    setPreview(
      sections.map((section) => ({
        section,
        proctors: (selections[section] || []).map((id, index) => {
          const proctor = proctors.find((item) => proctorId(item) === id);

          return {
            id,
            order: index + 1,
            groupName: `${section}-${index + 1}`,
            name: proctor ? proctor.full_name : "Proctor",
          };
        }),
      }))
    );
  }

  async function handleSave() {
    if (!preview || busyAction !== "") {
      return;
    }

    const validationError = validateSelections(sections, selections);

    if (validationError) {
      setError(validationError);
      setPreview(null);
      return;
    }

    setBusyAction("save");
    setError("");
    setMessage("");

    try {
      const response = await allocateProctors(
        loadedYear,
        selectionPayload(sections, selections)
      );
      setMessage(
        response.data?.message ||
          "Proctor groups and student allocations created successfully."
      );
      await loadYear(loadedYear);
      setMessage(
        response.data?.message ||
          "Proctor groups and student allocations created successfully."
      );
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to allocate Proctors and students."
        )
      );
    } finally {
      setBusyAction("");
    }
  }

  async function handleHandover(group) {
    const draft = handoverDrafts[group.groupId] || {};
    const reason = String(draft.reason || "").trim();

    if (!draft.proctorId || !reason) {
      setError(
        "Academic year, group, replacement Proctor, and handover reason are required."
      );
      return;
    }

    setBusyAction(`handover-${group.groupId}`);
    setError("");
    setMessage("");

    try {
      const response = await handoverProctor({
        academicYear: loadedYear,
        groupId: group.groupId,
        newProctorId: draft.proctorId,
        handoverReason: reason,
      });
      setMessage(response.data?.message || "Proctor handover completed successfully.");
      setHandoverDrafts((current) => ({
        ...current,
        [group.groupId]: { proctorId: "", reason: "" },
      }));
      await loadYear(loadedYear);
      setMessage(response.data?.message || "Proctor handover completed successfully.");
    } catch (requestError) {
      setError(
        getErrorMessage(requestError, "Unable to complete Proctor handover.")
      );
    } finally {
      setBusyAction("");
    }
  }

  return (
    <section className="panel">
      <h2>Proctor allocation</h2>
      <p>
        Load a finalized registration year, assign active Proctors to its
        sections, preview the groups, then save. A Proctor can be used again
        in a different registration year. After groups exist, the saved
        allocation and Proctor handover stay available for that year.
      </p>

      <form className="form" onSubmit={handleLoad}>
        <label>
          Academic year
          <input
            type="text"
            name="academicYear"
            inputMode="numeric"
            placeholder="2025-26"
            value={academicYear}
            onChange={(event) => {
              setAcademicYear(event.target.value);
              setError("");
            }}
            required
          />
          <span className="field-hint">Use YYYY-YY, for example 2025-26.</span>
        </label>
        <button type="submit" className="button" disabled={busyAction !== ""}>
          {busyAction === "load" ? "Loading year..." : "Load registration year"}
        </button>
      </form>

      {confirmedYears.length > 0 ? (
        <div className="year-list">
          {confirmedYears.map((item) => (
            <button
              key={item}
              type="button"
              className={item === loadedYear ? "button" : "button button-quiet"}
              disabled={busyAction !== ""}
              onClick={() => {
                setAcademicYear(item);
                loadYear(item);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}

      {error ? <p className="form-error form-gap">{error}</p> : null}
      {message ? <p className="form-success form-gap">{message}</p> : null}

      {loadedYear && saved ? (
        <div className="stack form-gap">
          <div className="stat-grid">
            <div className="stat-card">
              <strong>{saved.academicYear || loadedYear}</strong>
              <span>Finalized registration year</span>
            </div>
            <div className="stat-card">
              <strong>{alreadyAllocated ? saved.totalGroups : sections.length}</strong>
              <span>{alreadyAllocated ? "Groups" : "Sections"}</span>
            </div>
            <div className="stat-card">
              <strong>
                {alreadyAllocated ? Number(saved.totalStudents) : proctors.length}
              </strong>
              <span>{alreadyAllocated ? "Allocated students" : "Active Proctors"}</span>
            </div>
          </div>

          {proctors.length > 0 ? (
            <div>
              <h3>Available Proctors</h3>
              <ul className="issue-list">
                {proctors.map((proctor) => {
                  const id = proctorId(proctor);
                  const selectedSection = selectedSections.get(id);
                  let status = "Available for this registration year.";

                  if (assignedProctorIds.has(id)) {
                    status = "Assigned to a group in this registration year.";
                  } else if (selectedSection) {
                    status = `Selected for section ${selectedSection}.`;
                  }

                  return (
                    <li key={id}>
                      <strong>{proctor.full_name}</strong>
                      <span>
                        {status}
                        {proctor.mobile_number ? ` ${proctor.mobile_number}` : ""}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {alreadyAllocated ? (
            <div>
              <h3>Saved allocation</h3>
              <p className="form-note">
                Groups and student counts come from the saved allocation.
                The allocation response does not include each student&apos;s
                name or USN.
              </p>
              <div className="stack">
                {savedSections.map((sectionGroup) => (
                  <details key={sectionGroup.section} className="group-card" open>
                    <summary>
                      {`Section ${sectionGroup.section}`}
                      <span className="field-hint">
                        {`${sectionGroup.studentCount} student${
                          sectionGroup.studentCount === 1 ? "" : "s"
                        }`}
                      </span>
                    </summary>
                    <div className="stack">
                      {sectionGroup.groups.map((group) => {
                        const draft = handoverDrafts[group.groupId] || {
                          proctorId: "",
                          reason: "",
                        };
                        const replacements = proctors.filter(
                          (proctor) => !assignedProctorIds.has(proctorId(proctor))
                        );

                        return (
                          <details
                            key={group.groupId}
                            className="group-card nested-group"
                            open
                          >
                            <summary>
                              {`${group.proctorName} · ${group.groupName}`}
                              <span className="field-hint">
                                {`${group.studentCount} student${
                                  group.studentCount === 1 ? "" : "s"
                                }`}
                              </span>
                            </summary>
                            <p className="field-hint">
                              {`${group.studentCount} student${
                                group.studentCount === 1 ? "" : "s"
                              } in this group.`}
                            </p>
                            <form
                              className="form"
                              onSubmit={(event) => {
                                event.preventDefault();
                                handleHandover(group);
                              }}
                            >
                              <h3>Hand over this group</h3>
                              <label>
                                Replacement Proctor
                                <select
                                  value={draft.proctorId}
                                  onChange={(event) =>
                                    setHandoverDrafts((current) => ({
                                      ...current,
                                      [group.groupId]: {
                                        ...draft,
                                        proctorId: event.target.value,
                                      },
                                    }))
                                  }
                                >
                                  <option value="">Select a Proctor</option>
                                  {replacements.map((proctor) => (
                                    <option
                                      key={proctorId(proctor)}
                                      value={proctorId(proctor)}
                                    >
                                      {proctorLabel(proctor)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              {replacements.length === 0 ? (
                                <p className="field-hint">
                                  Every active Proctor already has a group in
                                  this registration year.
                                </p>
                              ) : null}
                              <label>
                                Handover reason
                                <textarea
                                  value={draft.reason}
                                  onChange={(event) =>
                                    setHandoverDrafts((current) => ({
                                      ...current,
                                      [group.groupId]: {
                                        ...draft,
                                        reason: event.target.value,
                                      },
                                    }))
                                  }
                                  rows={3}
                                  required
                                />
                              </label>
                              <button
                                type="submit"
                                className="button"
                                disabled={busyAction !== "" || replacements.length === 0}
                              >
                                {busyAction === `handover-${group.groupId}`
                                  ? "Handing over..."
                                  : "Hand over group"}
                              </button>
                            </form>
                          </details>
                        );
                      })}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          ) : (
            <div className="stack">
              <div>
                <h3>Sections</h3>
                {sections.length === 0 ? (
                  <p className="field-hint">No sections were returned for this year.</p>
                ) : (
                  <div className="stack">
                    {sections.map((section) => {
                      const selected = selections[section] || [];
                      const usedIds = new Set(
                        Object.entries(selections)
                          .filter(([name]) => name !== section)
                          .flatMap(([, ids]) => ids)
                      );
                      const available = proctors.filter(
                        (proctor) =>
                          !selected.includes(proctorId(proctor)) &&
                          !usedIds.has(proctorId(proctor))
                      );

                      return (
                        <div key={section} className="group-card">
                          <h3>{`Section ${section}`}</h3>
                          <p className="field-hint">
                            The options response lists this section name. Student
                            counts are returned after the groups are saved.
                          </p>
                          <label>
                            Add Proctor
                            <select
                              value=""
                              onChange={(event) => {
                                const id = event.target.value;

                                if (!id) {
                                  return;
                                }

                                updateSelection(section, [...selected, id]);
                              }}
                            >
                              <option value="">Select a Proctor</option>
                              {available.map((proctor) => (
                                <option key={proctorId(proctor)} value={proctorId(proctor)}>
                                  {proctorLabel(proctor)}
                                </option>
                              ))}
                            </select>
                          </label>
                          {selected.length === 0 ? (
                            <p className="field-hint">No Proctor selected yet.</p>
                          ) : (
                            <ol className="order-list">
                              {selected.map((id, index) => {
                                const proctor = proctors.find(
                                  (item) => proctorId(item) === id
                                );

                                return (
                                  <li key={id}>
                                    <span>
                                      {proctor ? proctor.full_name : "Proctor"}
                                    </span>
                                    <span className="row-actions">
                                      <button
                                        type="button"
                                        className="button button-quiet"
                                        disabled={index === 0}
                                        onClick={() => {
                                          const next = [...selected];
                                          [next[index - 1], next[index]] = [
                                            next[index],
                                            next[index - 1],
                                          ];
                                          updateSelection(section, next);
                                        }}
                                      >
                                        Move up
                                      </button>
                                      <button
                                        type="button"
                                        className="button button-quiet"
                                        disabled={index === selected.length - 1}
                                        onClick={() => {
                                          const next = [...selected];
                                          [next[index + 1], next[index]] = [
                                            next[index],
                                            next[index + 1],
                                          ];
                                          updateSelection(section, next);
                                        }}
                                      >
                                        Move down
                                      </button>
                                      <button
                                        type="button"
                                        className="button button-quiet"
                                        onClick={() =>
                                          updateSelection(
                                            section,
                                            selected.filter((item) => item !== id)
                                          )
                                        }
                                      >
                                        Remove
                                      </button>
                                    </span>
                                  </li>
                                );
                              })}
                            </ol>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                className="button button-quiet"
                onClick={handlePreview}
                disabled={busyAction !== "" || sections.length === 0}
              >
                Preview allocation
              </button>

              {preview ? (
                <div className="stack">
                  <h3>Allocation preview</h3>
                  <p className="form-note">
                    Saving creates one group for each selected Proctor, in this
                    order. Students in a section are ordered by USN and divided
                    evenly. Any remainder goes to the earlier groups. Group
                    sizes are calculated by the server and shown after saving.
                  </p>
                  {preview.map((sectionPreview) => (
                    <details key={sectionPreview.section} className="group-card" open>
                      <summary>{`Section ${sectionPreview.section}`}</summary>
                      <ol className="order-list">
                        {sectionPreview.proctors.map((proctor) => (
                          <li key={proctor.id}>
                            <span>{`${proctor.groupName} · ${proctor.name}`}</span>
                          </li>
                        ))}
                      </ol>
                    </details>
                  ))}
                  <button
                    type="button"
                    className="button"
                    onClick={handleSave}
                    disabled={busyAction !== ""}
                  >
                    {busyAction === "save" ? "Saving allocation..." : "Save allocation"}
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

export default ProctorAllocationPanel;
