export const navigationByRole = {
  admin: [
    { label: "Dashboard", to: "/admin", end: true },
    {
      label: "Registration Years",
      to: "/admin/registration-years",
    },
    { label: "Proctors", to: "/admin/proctors" },
    { label: "Attendance", to: "/admin/attendance" },
    { label: "Marks", to: "/admin/marks" },
    { label: "Announcements", to: "/admin/announcements" },
    { label: "My Profile", to: "/admin/profile" },
  ],
  proctor: [
    { label: "Dashboard", to: "/proctor", end: true },
    { label: "Surveys", to: "/proctor/surveys" },
    { label: "Attendance", to: "/proctor/attendance" },
    { label: "Marks", to: "/proctor/marks" },
    {
      label: "Announcements",
      to: "/proctor/announcements",
    },
    { label: "HOD Meetings", to: "/proctor/hod-meetings" },
    {
      label: "Parent Interactions",
      to: "/proctor/parent-interactions",
    },
    {
      label: "Student Activities",
      to: "/proctor/activities",
    },
    { label: "My Profile", to: "/proctor/profile" },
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