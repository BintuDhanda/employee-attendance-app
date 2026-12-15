# Employee & Attendance Manager (Electron + SQLite)

A desktop Employee and Attendance management application built with **Electron.js** and **SQLite** (`better-sqlite3`), using the native OS menu bar for navigation.

## Menus & Features

- **Employee**
  - **Manage** (`Cmd/Ctrl+1`): Search and filter employees by department and status, edit details, or delete employees.
  - **Register** (`Cmd/Ctrl+2`): Register new employees with code, full name, department, designation, contact info, join date, and status.
- **Attendance**
  - **Summary** (`Cmd/Ctrl+3`): Date-range and department summary KPIs (attendance rate, present, late, half-day, absent, leave) and per-employee breakdown.
  - **MarkAttendance** (`Cmd/Ctrl+4`): Mark daily attendance for active (or all) employees with status pills (`Present`, `Absent`, `Late`, `Half-Day`, `Leave`), check-in/out times, notes, and bulk "Mark All Present".
  - **View and Edit** (`Cmd/Ctrl+5`): Filter historical attendance records by date range, employee, status, or search term, and edit or delete entries.

## Setup & Usage

```bash
npm install
npm run rebuild
npm start
```

### Run Tests

```bash
npm test
```

## Database

SQLite database (`employee-attendance.db`) is stored in Electron's `userData` directory and initialized automatically with `employees` and `attendance` tables.

## Screenshots

### Attendance → Summary
![Attendance Summary](docs/screenshots/attendance-summary.png)

### Attendance → MarkAttendance
![Mark Attendance](docs/screenshots/attendance-mark.png)

### Attendance → View and Edit
![View and Edit Attendance](docs/screenshots/attendance-view-edit.png)

### Employee → Manage
![Manage Employees](docs/screenshots/employee-manage.png)

### Employee → Register
![Register Employee](docs/screenshots/employee-register.png)
