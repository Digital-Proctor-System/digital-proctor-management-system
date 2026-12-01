export const navigationByRole = {
  admin: [
    { label: "Dashboard", to: "/admin", end: true },
    {
      label: "Registration Years",
      to: "/admin/registration-years",
      placeholder: true,
    },
    { label: "Proctors", to: "/admin/proctors", placeholder: true },
    { label: "Students", to: "/admin/students", placeholder: true },
    { label: "Attendance", to: "/admin/attendance", placeholder: true },
    { label: "Marks", to: "/admin/marks", placeholder: true },
    { label: "Announcements", to: "/admin/announcements", placeholder: true },
  ],
  proctor: [
    { label: "Dashboard", to: "/proctor", end: true },
    { label: "My Groups", to: "/proctor/groups", placeholder: true },
    { label: "Students", to: "/proctor/students", placeholder: true },
    { label: "Surveys", to: "/proctor/surveys", placeholder: true },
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
    { label: "Attendance", to: "/proctor/attendance", placeholder: true },
    { label: "Marks", to: "/proctor/marks", placeholder: true },
    {
      label: "Announcements",
      to: "/proctor/announcements",
      placeholder: true,
    },
    { label: "My Profile", to: "/proctor/profile", placeholder: true },
  ],
  student: [
    { label: "Dashboard", to: "/student", end: true },
    { label: "My Profile", to: "/student/profile", placeholder: true },
    { label: "Proctor Book", to: "/student/proctor-book", placeholder: true },
    { label: "Attendance", to: "/student/attendance", placeholder: true },
    { label: "Marks Card", to: "/student/marks", placeholder: true },
    {
      label: "Announcements",
      to: "/student/announcements",
      placeholder: true,
    },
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
