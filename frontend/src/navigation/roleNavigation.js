export const navigationByRole = {
  admin: [
    { label: "Dashboard", to: "/admin", end: true },
    {
      label: "Registration Years",
      to: "/admin/registration-years",
    },
    { label: "Proctors", to: "/admin/proctors" },
    { label: "Students", to: "/admin/students", placeholder: true },
    { label: "Attendance", to: "/admin/attendance" },
    { label: "Marks", to: "/admin/marks" },
    { label: "Announcements", to: "/admin/announcements" },
    { label: "My Profile", to: "/admin/profile" },
  ],
  proctor: [
    { label: "Dashboard", to: "/proctor", end: true },
    { label: "My Groups", to: "/proctor/groups", placeholder: true },
    { label: "Students", to: "/proctor/students", placeholder: true },
    { label: "Surveys", to: "/proctor/surveys" },
    { label: "Attendance", to: "/proctor/attendance" },
    { label: "Marks", to: "/proctor/marks" },
    {
      label: "Announcements",
      to: "/proctor/announcements",
    },
    { label: "HOD Meetings", to: "/proctor/hod-meetings", placeholder: true },
    {
      label: "Parent Interactions",
      to: "/proctor/parent-interactions",
      placeholder: true,
    },
    {
      label: "Student Activities",
      to: "/proctor/activities",
      placeholder: true,
    },
    { label: "My Profile", to: "/proctor/profile", placeholder: true },
  ],
    student: [
    { label: "Dashboard", to: "/student", end: true },
    { label: "Surveys", to: "/student/surveys" },
    { label: "Attendance", to: "/student/attendance" },
    { label: "Marks Card", to: "/student/marks" },
    {
      label: "Announcements",
      to: "/student/announcements",
    },
    { label: "Proctor Book", to: "/student/proctor-book" },
    { label: "My Profile", to: "/student/profile" },
  ],
};

export function navigationForRole(role) {
  return navigationByRole[role] || [];
}

export function pageTitleForPath(role, pathname) {
  const matches = navigationForRole(role).filter((item) => {
    if (item.end) {
      return pathname === item.to;
    }

    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  });

  matches.sort((left, right) => right.to.length - left.to.length);

  return matches[0]?.label || "Dashboard";
}