const Database = require('better-sqlite3');

const EMPLOYEE_STATUSES = ['Active', 'Inactive'];
const ATTENDANCE_STATUSES = ['Present', 'Absent', 'Late', 'Half-Day', 'Leave'];

/**
 * Normalize optional string inputs to trimmed string or null.
 * @param {unknown} value
 * @returns {string|null}
 */
function normalizeOptionalText(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Validate required employee payload fields and return sanitized object.
 * @param {Record<string, unknown>} payload
 */
function sanitizeEmployeeInput(payload) {
  const emp_code = String(payload.emp_code ?? '').trim();
  const full_name = String(payload.full_name ?? '').trim();
  const department = String(payload.department ?? '').trim();
  const designation = String(payload.designation ?? '').trim();
  const join_date = String(payload.join_date ?? '').trim();
  const status = String(payload.status ?? 'Active').trim() || 'Active';

  if (!emp_code) throw new Error('Employee code is required.');
  if (!full_name) throw new Error('Full name is required.');
  if (!department) throw new Error('Department is required.');
  if (!designation) throw new Error('Designation is required.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(join_date)) {
    throw new Error('Join date must be in YYYY-MM-DD format.');
  }
  if (!EMPLOYEE_STATUSES.includes(status)) {
    throw new Error(`Invalid employee status: ${status}`);
  }

  return {
    emp_code,
    full_name,
    email: normalizeOptionalText(payload.email),
    phone: normalizeOptionalText(payload.phone),
    department,
    designation,
    join_date,
    status,
  };
}

/**
 * Initialize and return the SQLite database API.
 * @param {string} dbPath Path to SQLite file or ':memory:'
 */
function createDatabase(dbPath) {
  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      emp_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      department TEXT NOT NULL,
      designation TEXT NOT NULL,
      join_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Present', 'Absent', 'Late', 'Half-Day', 'Leave')),
      check_in TEXT,
      check_out TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (employee_id, date)
    );

    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
    CREATE INDEX IF NOT EXISTS idx_attendance_employee ON attendance(employee_id);
  `);

  const statements = {
    getEmployeeById: db.prepare('SELECT * FROM employees WHERE id = ?'),
    insertEmployee: db.prepare(`
      INSERT INTO employees (emp_code, full_name, email, phone, department, designation, join_date, status)
      VALUES (@emp_code, @full_name, @email, @phone, @department, @designation, @join_date, @status)
    `),
    updateEmployee: db.prepare(`
      UPDATE employees
      SET emp_code = @emp_code,
          full_name = @full_name,
          email = @email,
          phone = @phone,
          department = @department,
          designation = @designation,
          join_date = @join_date,
          status = @status,
          updated_at = datetime('now')
      WHERE id = @id
    `),
    deleteEmployee: db.prepare('DELETE FROM employees WHERE id = ?'),
    getDepartments: db.prepare('SELECT DISTINCT department FROM employees ORDER BY department ASC'),
    upsertAttendance: db.prepare(`
      INSERT INTO attendance (employee_id, date, status, check_in, check_out, notes)
      VALUES (@employee_id, @date, @status, @check_in, @check_out, @notes)
      ON CONFLICT(employee_id, date) DO UPDATE SET
        status = excluded.status,
        check_in = excluded.check_in,
        check_out = excluded.check_out,
        notes = excluded.notes,
        updated_at = datetime('now')
    `),
    getAttendanceById: db.prepare(`
      SELECT a.*, e.emp_code, e.full_name, e.department, e.designation
      FROM attendance a
      JOIN employees e ON e.id = a.employee_id
      WHERE a.id = ?
    `),
    updateAttendanceById: db.prepare(`
      UPDATE attendance
      SET status = @status,
          check_in = @check_in,
          check_out = @check_out,
          notes = @notes,
          updated_at = datetime('now')
      WHERE id = @id
    `),
    deleteAttendanceById: db.prepare('DELETE FROM attendance WHERE id = ?'),
  };

  function listEmployees(filters = {}) {
    const clauses = [];
    const params = {};

    if (filters.search && String(filters.search).trim()) {
      clauses.push('(emp_code LIKE @search OR full_name LIKE @search OR email LIKE @search OR designation LIKE @search)');
      params.search = `%${String(filters.search).trim()}%`;
    }
    if (filters.department && filters.department !== 'All') {
      clauses.push('department = @department');
      params.department = filters.department;
    }
    if (filters.status && filters.status !== 'All') {
      clauses.push('status = @status');
      params.status = filters.status;
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    return db
      .prepare(`SELECT * FROM employees ${whereSql} ORDER BY full_name ASC, emp_code ASC`)
      .all(params);
  }

  function createEmployee(payload) {
    const clean = sanitizeEmployeeInput(payload);
    try {
      const info = statements.insertEmployee.run(clean);
      return statements.getEmployeeById.get(info.lastInsertRowid);
    } catch (err) {
      if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new Error(`Employee code "${clean.emp_code}" already exists.`);
      }
      throw err;
    }
  }

  function updateEmployee(id, payload) {
    const existing = statements.getEmployeeById.get(id);
    if (!existing) {
      throw new Error('Employee not found.');
    }
    const clean = sanitizeEmployeeInput(payload);
    try {
      statements.updateEmployee.run({ id, ...clean });
      return statements.getEmployeeById.get(id);
    } catch (err) {
      if (err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new Error(`Employee code "${clean.emp_code}" already exists.`);
      }
      throw err;
    }
  }

  function deleteEmployee(id) {
    const info = statements.deleteEmployee.run(id);
    return { deleted: info.changes > 0 };
  }

  function getDepartments() {
    return statements.getDepartments.all().map((row) => row.department);
  }

  function getAttendanceForDate(date, { includeInactive = false } = {}) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? ''))) {
      throw new Error('Date must be in YYYY-MM-DD format.');
    }
    const statusFilter = includeInactive ? '' : "WHERE e.status = 'Active'";
    return db
      .prepare(`
        SELECT
          e.id AS employee_id,
          e.emp_code,
          e.full_name,
          e.department,
          e.designation,
          e.status AS employee_status,
          a.id AS attendance_id,
          a.status AS attendance_status,
          a.check_in,
          a.check_out,
          a.notes
        FROM employees e
        LEFT JOIN attendance a
          ON a.employee_id = e.id AND a.date = @date
        ${statusFilter}
        ORDER BY e.full_name ASC, e.emp_code ASC
      `)
      .all({ date });
  }

  const markAttendanceBulkTx = db.transaction((date, entries) => {
    let savedCount = 0;
    for (const entry of entries) {
      const status = String(entry.status ?? '').trim();
      if (!ATTENDANCE_STATUSES.includes(status)) {
        throw new Error(`Invalid attendance status: ${status}`);
      }
      statements.upsertAttendance.run({
        employee_id: Number(entry.employee_id),
        date,
        status,
        check_in: normalizeOptionalText(entry.check_in),
        check_out: normalizeOptionalText(entry.check_out),
        notes: normalizeOptionalText(entry.notes),
      });
      savedCount += 1;
    }
    return { savedCount };
  });

  function markAttendanceBulk(date, entries) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? ''))) {
      throw new Error('Date must be in YYYY-MM-DD format.');
    }
    if (!Array.isArray(entries) || entries.length === 0) {
      throw new Error('At least one attendance entry is required.');
    }
    return markAttendanceBulkTx(date, entries);
  }

  function listAttendanceRecords(filters = {}) {
    const clauses = [];
    const params = {};

    if (filters.startDate) {
      clauses.push('a.date >= @startDate');
      params.startDate = filters.startDate;
    }
    if (filters.endDate) {
      clauses.push('a.date <= @endDate');
      params.endDate = filters.endDate;
    }
    if (filters.employeeId && filters.employeeId !== 'All') {
      clauses.push('a.employee_id = @employeeId');
      params.employeeId = Number(filters.employeeId);
    }
    if (filters.status && filters.status !== 'All') {
      clauses.push('a.status = @status');
      params.status = filters.status;
    }
    if (filters.department && filters.department !== 'All') {
      clauses.push('e.department = @department');
      params.department = filters.department;
    }
    if (filters.search && String(filters.search).trim()) {
      clauses.push('(e.emp_code LIKE @search OR e.full_name LIKE @search OR a.notes LIKE @search)');
      params.search = `%${String(filters.search).trim()}%`;
    }

    const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    return db
      .prepare(`
        SELECT
          a.id,
          a.employee_id,
          a.date,
          a.status,
          a.check_in,
          a.check_out,
          a.notes,
          a.updated_at,
          e.emp_code,
          e.full_name,
          e.department,
          e.designation
        FROM attendance a
        JOIN employees e ON e.id = a.employee_id
        ${whereSql}
        ORDER BY a.date DESC, e.full_name ASC
      `)
      .all(params);
  }

  function updateAttendanceRecord(id, payload) {
    const existing = statements.getAttendanceById.get(id);
    if (!existing) {
      throw new Error('Attendance record not found.');
    }
    const status = String(payload.status ?? existing.status).trim();
    if (!ATTENDANCE_STATUSES.includes(status)) {
      throw new Error(`Invalid attendance status: ${status}`);
    }
    statements.updateAttendanceById.run({
      id,
      status,
      check_in: normalizeOptionalText(payload.check_in),
      check_out: normalizeOptionalText(payload.check_out),
      notes: normalizeOptionalText(payload.notes),
    });
    return statements.getAttendanceById.get(id);
  }

  function deleteAttendanceRecord(id) {
    const info = statements.deleteAttendanceById.run(id);
    return { deleted: info.changes > 0 };
  }

  function getAttendanceSummary({ startDate, endDate, department } = {}) {
    const empClauses = [];
    const empParams = {};
    const joinConditions = ['a.employee_id = e.id'];

    if (startDate) {
      joinConditions.push('a.date >= @startDate');
      empParams.startDate = startDate;
    }
    if (endDate) {
      joinConditions.push('a.date <= @endDate');
      empParams.endDate = endDate;
    }
    if (department && department !== 'All') {
      empClauses.push('e.department = @department');
      empParams.department = department;
    }

    const whereSql = empClauses.length > 0 ? `WHERE ${empClauses.join(' AND ')}` : '';
    const employeeRows = db
      .prepare(`
        SELECT
          e.id,
          e.emp_code,
          e.full_name,
          e.department,
          e.designation,
          e.status AS employee_status,
          COUNT(a.id) AS total_marked,
          SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_days,
          SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_days,
          SUM(CASE WHEN a.status = 'Late' THEN 1 ELSE 0 END) AS late_days,
          SUM(CASE WHEN a.status = 'Half-Day' THEN 1 ELSE 0 END) AS half_days,
          SUM(CASE WHEN a.status = 'Leave' THEN 1 ELSE 0 END) AS leave_days
        FROM employees e
        LEFT JOIN attendance a ON ${joinConditions.join(' AND ')}
        ${whereSql}
        GROUP BY e.id
        ORDER BY e.full_name ASC, e.emp_code ASC
      `)
      .all(empParams);

    const totals = {
      totalEmployees: employeeRows.length,
      activeEmployees: employeeRows.filter((r) => r.employee_status === 'Active').length,
      totalMarked: 0,
      present: 0,
      absent: 0,
      late: 0,
      halfDay: 0,
      leave: 0,
      attendanceRate: 0,
    };

    const employees = employeeRows.map((row) => {
      const totalMarked = row.total_marked || 0;
      const present = row.present_days || 0;
      const absent = row.absent_days || 0;
      const late = row.late_days || 0;
      const halfDay = row.half_days || 0;
      const leave = row.leave_days || 0;

      totals.totalMarked += totalMarked;
      totals.present += present;
      totals.absent += absent;
      totals.late += late;
      totals.halfDay += halfDay;
      totals.leave += leave;

      // Present + Late count as full attended, Half-Day counts as 0.5 attended
      const effectiveAttended = present + late + halfDay * 0.5;
      const rate = totalMarked > 0 ? Math.round((effectiveAttended / totalMarked) * 1000) / 10 : 0;

      return {
        ...row,
        present_days: present,
        absent_days: absent,
        late_days: late,
        half_days: halfDay,
        leave_days: leave,
        attendance_rate: rate,
      };
    });

    if (totals.totalMarked > 0) {
      const effectiveTotal = totals.present + totals.late + totals.halfDay * 0.5;
      totals.attendanceRate = Math.round((effectiveTotal / totals.totalMarked) * 1000) / 10;
    }

    return { totals, employees };
  }

  function close() {
    db.close();
  }

  return {
    EMPLOYEE_STATUSES,
    ATTENDANCE_STATUSES,
    listEmployees,
    getEmployeeById: (id) => statements.getEmployeeById.get(id),
    createEmployee,
    updateEmployee,
    deleteEmployee,
    getDepartments,
    getAttendanceForDate,
    markAttendanceBulk,
    listAttendanceRecords,
    updateAttendanceRecord,
    deleteAttendanceRecord,
    getAttendanceSummary,
    close,
  };
}

module.exports = {
  createDatabase,
  EMPLOYEE_STATUSES,
  ATTENDANCE_STATUSES,
};
