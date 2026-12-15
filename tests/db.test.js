const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../src/main/db');

describe('Employee & Attendance SQLite Database', () => {
  let db;

  beforeEach(() => {
    db = createDatabase(':memory:');
  });

  afterEach(() => {
    db.close();
  });

  it('registers, lists, filters, updates, and deletes employees', () => {
    const alice = db.createEmployee({
      emp_code: 'EMP-001',
      full_name: 'Alice Johnson',
      email: 'alice@example.com',
      phone: '555-1001',
      department: 'Engineering',
      designation: 'Senior Developer',
      join_date: '2026-01-15',
      status: 'Active',
    });

    const bob = db.createEmployee({
      emp_code: 'EMP-002',
      full_name: 'Bob Smith',
      department: 'HR',
      designation: 'HR Lead',
      join_date: '2026-02-01',
      status: 'Inactive',
    });

    assert.equal(alice.emp_code, 'EMP-001');
    assert.equal(bob.status, 'Inactive');

    assert.throws(() => {
      db.createEmployee({
        emp_code: 'EMP-001',
        full_name: 'Duplicate',
        department: 'Engineering',
        designation: 'QA',
        join_date: '2026-03-01',
      });
    }, /already exists/);

    assert.equal(db.listEmployees({}).length, 2);
    assert.equal(db.listEmployees({ status: 'Active' }).length, 1);
    assert.equal(db.listEmployees({ department: 'HR' }).length, 1);
    assert.equal(db.listEmployees({ search: 'Alice' }).length, 1);
    assert.deepEqual(db.getDepartments(), ['Engineering', 'HR']);

    const updated = db.updateEmployee(bob.id, {
      emp_code: 'EMP-002',
      full_name: 'Robert Smith',
      department: 'HR',
      designation: 'People Ops Manager',
      join_date: '2026-02-01',
      status: 'Active',
    });
    assert.equal(updated.full_name, 'Robert Smith');
    assert.equal(updated.status, 'Active');

    const del = db.deleteEmployee(alice.id);
    assert.equal(del.deleted, true);
    assert.equal(db.listEmployees({}).length, 1);
  });

  it('marks attendance in bulk, retrieves for date, edits, deletes, and summarizes', () => {
    const emp1 = db.createEmployee({
      emp_code: 'E-101',
      full_name: 'Clara Lee',
      department: 'Engineering',
      designation: 'Engineer',
      join_date: '2026-01-10',
    });
    const emp2 = db.createEmployee({
      emp_code: 'E-102',
      full_name: 'David Kim',
      department: 'Engineering',
      designation: 'QA',
      join_date: '2026-01-12',
    });
    const emp3 = db.createEmployee({
      emp_code: 'E-103',
      full_name: 'Eve Former',
      department: 'Sales',
      designation: 'Rep',
      join_date: '2025-05-01',
      status: 'Inactive',
    });

    // Only active employees returned by default
    const initialDay = db.getAttendanceForDate('2026-12-10');
    assert.equal(initialDay.length, 2);
    assert.equal(initialDay[0].attendance_status, null);

    // Include inactive
    assert.equal(db.getAttendanceForDate('2026-12-10', { includeInactive: true }).length, 3);

    // Mark day 1
    const bulk1 = db.markAttendanceBulk('2026-12-10', [
      { employee_id: emp1.id, status: 'Present', check_in: '09:00', check_out: '17:30', notes: 'On time' },
      { employee_id: emp2.id, status: 'Half-Day', check_in: '09:00', check_out: '13:00', notes: 'Doctor visit' },
    ]);
    assert.equal(bulk1.savedCount, 2);

    // Re-marking same date upserts without duplicate error
    db.markAttendanceBulk('2026-12-10', [
      { employee_id: emp1.id, status: 'Late', check_in: '09:45', check_out: '18:00', notes: 'Traffic' },
    ]);

    // Mark day 2
    db.markAttendanceBulk('2026-12-11', [
      { employee_id: emp1.id, status: 'Present', check_in: '08:55', check_out: '17:00' },
      { employee_id: emp2.id, status: 'Absent', notes: 'Sick' },
    ]);

    const records = db.listAttendanceRecords({ startDate: '2026-12-10', endDate: '2026-12-11' });
    assert.equal(records.length, 4);

    // Edit record
    const absentRec = records.find((r) => r.employee_id === emp2.id && r.date === '2026-12-11');
    const edited = db.updateAttendanceRecord(absentRec.id, {
      status: 'Leave',
      notes: 'Approved sick leave',
    });
    assert.equal(edited.status, 'Leave');
    assert.equal(edited.notes, 'Approved sick leave');

    // Summary check:
    // emp1: Late (1) + Present (1) => 2/2 = 100%
    // emp2: Half-Day (0.5) + Leave (0) => 0.5/2 = 25%
    // total effective = 2.5 / 4 = 62.5%
    const summary = db.getAttendanceSummary({ startDate: '2026-12-10', endDate: '2026-12-11' });
    assert.equal(summary.totals.totalEmployees, 3);
    assert.equal(summary.totals.activeEmployees, 2);
    assert.equal(summary.totals.totalMarked, 4);
    assert.equal(summary.totals.present, 1);
    assert.equal(summary.totals.late, 1);
    assert.equal(summary.totals.halfDay, 1);
    assert.equal(summary.totals.leave, 1);
    assert.equal(summary.totals.absent, 0);
    assert.equal(summary.totals.attendanceRate, 62.5);

    // Delete one attendance record
    const delRec = db.deleteAttendanceRecord(absentRec.id);
    assert.equal(delRec.deleted, true);
    assert.equal(db.listAttendanceRecords({}).length, 3);
    assert.equal(emp3.status, 'Inactive');
  });
});
