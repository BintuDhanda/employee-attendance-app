const ROUTES = {
  'employee-manage': {
    breadcrumb: 'Employee / Manage',
    title: 'Manage Employees',
    render: renderEmployeeManage,
  },
  'employee-register': {
    breadcrumb: 'Employee / Register',
    title: 'Register Employee',
    render: renderEmployeeRegister,
  },
  'attendance-summary': {
    breadcrumb: 'Attendance / Summary',
    title: 'Attendance Summary',
    render: renderAttendanceSummary,
  },
  'attendance-mark': {
    breadcrumb: 'Attendance / MarkAttendance',
    title: 'Mark Attendance',
    render: renderAttendanceMark,
  },
  'attendance-view-edit': {
    breadcrumb: 'Attendance / View and Edit',
    title: 'View & Edit Attendance',
    render: renderAttendanceViewEdit,
  },
};

const ATTENDANCE_STATUSES = ['Present', 'Absent', 'Late', 'Half-Day', 'Leave'];

const state = {
  route: 'attendance-summary',
  manageFilters: { search: '', department: 'All', status: 'All' },
  summaryFilters: {
    startDate: firstDayOfMonth(),
    endDate: todayIso(),
    department: 'All',
  },
  markDate: todayIso(),
  markIncludeInactive: false,
  markRows: [],
  viewFilters: {
    startDate: firstDayOfMonth(),
    endDate: todayIso(),
    employeeId: 'All',
    status: 'All',
    search: '',
  },
};

function todayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function firstDayOfMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function statusBadgeClass(status) {
  return `badge-${String(status ?? 'pending').toLowerCase()}`;
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3200);
}

async function invoke(promise) {
  const result = await promise;
  if (!result || !result.ok) {
    throw new Error(result?.error || 'Operation failed');
  }
  return result.data;
}

function openModal(title, bodyHtml, onMount) {
  const backdrop = document.getElementById('modal-backdrop');
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  body.innerHTML = bodyHtml;
  backdrop.classList.remove('hidden');
  if (onMount) onMount(body);
}

function closeModal() {
  document.getElementById('modal-backdrop').classList.add('hidden');
  document.getElementById('modal-body').innerHTML = '';
}

function setRoute(route) {
  if (!ROUTES[route]) return;
  state.route = route;

  const meta = ROUTES[route];
  document.getElementById('breadcrumb').textContent = meta.breadcrumb;
  document.getElementById('page-title').textContent = meta.title;
  document.getElementById('topbar-actions').innerHTML = '';

  meta.render();
}

function renderEmployeeFormFields(emp = {}) {
  return `
    <div class="form-grid">
      <div class="field">
        <label for="emp_code">Employee Code *</label>
        <input id="emp_code" name="emp_code" type="text" required placeholder="e.g. EMP-001" value="${escapeHtml(emp.emp_code)}" />
      </div>
      <div class="field">
        <label for="full_name">Full Name *</label>
        <input id="full_name" name="full_name" type="text" required placeholder="e.g. Jane Doe" value="${escapeHtml(emp.full_name)}" />
      </div>
      <div class="field">
        <label for="department">Department *</label>
        <input id="department" name="department" type="text" list="department-suggestions" required placeholder="e.g. Engineering" value="${escapeHtml(emp.department)}" />
        <datalist id="department-suggestions">
          <option value="Engineering"></option>
          <option value="Human Resources"></option>
          <option value="Finance"></option>
          <option value="Operations"></option>
          <option value="Sales"></option>
          <option value="Marketing"></option>
        </datalist>
      </div>
      <div class="field">
        <label for="designation">Designation *</label>
        <input id="designation" name="designation" type="text" required placeholder="e.g. Software Engineer" value="${escapeHtml(emp.designation)}" />
      </div>
      <div class="field">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" placeholder="jane@company.com" value="${escapeHtml(emp.email)}" />
      </div>
      <div class="field">
        <label for="phone">Phone</label>
        <input id="phone" name="phone" type="tel" placeholder="+1 555-0199" value="${escapeHtml(emp.phone)}" />
      </div>
      <div class="field">
        <label for="join_date">Join Date *</label>
        <input id="join_date" name="join_date" type="date" required value="${escapeHtml(emp.join_date || todayIso())}" />
      </div>
      <div class="field">
        <label for="status">Status *</label>
        <select id="status" name="status">
          <option value="Active" ${(emp.status || 'Active') === 'Active' ? 'selected' : ''}>Active</option>
          <option value="Inactive" ${emp.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
        </select>
      </div>
    </div>
  `;
}

function readEmployeeForm(form) {
  const fd = new FormData(form);
  return {
    emp_code: fd.get('emp_code'),
    full_name: fd.get('full_name'),
    department: fd.get('department'),
    designation: fd.get('designation'),
    email: fd.get('email'),
    phone: fd.get('phone'),
    join_date: fd.get('join_date'),
    status: fd.get('status'),
  };
}

// =========================================================
// 1. Employee -> Register
// =========================================================
function renderEmployeeRegister() {
  const topActions = document.getElementById('topbar-actions');
  topActions.innerHTML = `<button class="btn" id="btn-go-manage" type="button">View All Employees</button>`;
  document.getElementById('btn-go-manage').addEventListener('click', () => setRoute('employee-manage'));

  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h2 class="card-title">New Employee Registration</h2>
      </div>
      <form id="register-employee-form">
        ${renderEmployeeFormFields({ join_date: todayIso(), status: 'Active' })}
        <div class="form-actions">
          <button class="btn" type="reset">Clear</button>
          <button class="btn btn-primary" type="submit">Register Employee</button>
        </div>
      </form>
    </div>
  `;

  const form = document.getElementById('register-employee-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const payload = readEmployeeForm(form);
      const created = await invoke(window.api.employees.create(payload));
      showToast(`Registered ${created.full_name} (${created.emp_code})`, 'success');
      form.reset();
      form.querySelector('#join_date').value = todayIso();
      form.querySelector('#status').value = 'Active';
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// =========================================================
// 2. Employee -> Manage
// =========================================================
async function renderEmployeeManage() {
  const topActions = document.getElementById('topbar-actions');
  topActions.innerHTML = `<button class="btn btn-primary" id="btn-new-emp" type="button">+ Register Employee</button>`;
  document.getElementById('btn-new-emp').addEventListener('click', () => setRoute('employee-register'));

  const container = document.getElementById('view-container');
  let departments = [];
  try {
    departments = await invoke(window.api.employees.departments());
  } catch (err) {
    showToast(err.message, 'error');
  }

  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="field" style="flex:1; min-width:200px;">
          <label for="emp-search">Search</label>
          <input id="emp-search" type="text" placeholder="Code, name, email, designation..." value="${escapeHtml(state.manageFilters.search)}" />
        </div>
        <div class="field">
          <label for="emp-dept">Department</label>
          <select id="emp-dept">
            <option value="All">All Departments</option>
            ${departments
              .map(
                (d) =>
                  `<option value="${escapeHtml(d)}" ${state.manageFilters.department === d ? 'selected' : ''}>${escapeHtml(d)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="emp-status">Status</label>
          <select id="emp-status">
            <option value="All" ${state.manageFilters.status === 'All' ? 'selected' : ''}>All</option>
            <option value="Active" ${state.manageFilters.status === 'Active' ? 'selected' : ''}>Active</option>
            <option value="Inactive" ${state.manageFilters.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
          </select>
        </div>
      </div>

      <div class="table-wrap" id="employees-table-wrap"></div>
    </div>
  `;

  const searchInput = document.getElementById('emp-search');
  const deptSelect = document.getElementById('emp-dept');
  const statusSelect = document.getElementById('emp-status');

  const reload = async () => {
    state.manageFilters = {
      search: searchInput.value,
      department: deptSelect.value,
      status: statusSelect.value,
    };
    try {
      const employees = await invoke(window.api.employees.list(state.manageFilters));
      renderEmployeesTable(employees, reload);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  searchInput.addEventListener('input', reload);
  deptSelect.addEventListener('change', reload);
  statusSelect.addEventListener('change', reload);

  await reload();
}

function renderEmployeesTable(employees, reload) {
  const wrap = document.getElementById('employees-table-wrap');
  if (!employees.length) {
    wrap.innerHTML = `<div class="empty-state">No employees found. Click <strong>+ Register Employee</strong> to add one.</div>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Name</th>
          <th>Department</th>
          <th>Designation</th>
          <th>Contact</th>
          <th>Join Date</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${employees
          .map(
            (emp) => `
          <tr>
            <td><strong>${escapeHtml(emp.emp_code)}</strong></td>
            <td>${escapeHtml(emp.full_name)}</td>
            <td>${escapeHtml(emp.department)}</td>
            <td>${escapeHtml(emp.designation)}</td>
            <td>
              <div>${escapeHtml(emp.email || '—')}</div>
              <div style="font-size:12px; color:#64748b;">${escapeHtml(emp.phone || '')}</div>
            </td>
            <td>${escapeHtml(emp.join_date)}</td>
            <td><span class="badge ${statusBadgeClass(emp.status)}">${escapeHtml(emp.status)}</span></td>
            <td>
              <div class="actions-cell">
                <button class="btn btn-sm" data-action="edit" data-id="${emp.id}" type="button">Edit</button>
                <button class="btn btn-sm btn-danger" data-action="delete" data-id="${emp.id}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  wrap.querySelectorAll('button[data-action="edit"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const emp = employees.find((e) => e.id === Number(btn.dataset.id));
      if (emp) openEditEmployeeModal(emp, reload);
    });
  });

  wrap.querySelectorAll('button[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const emp = employees.find((e) => e.id === Number(btn.dataset.id));
      if (!emp) return;
      openModal(
        'Delete Employee',
        `
          <p>Delete <strong>${escapeHtml(emp.full_name)}</strong> (${escapeHtml(emp.emp_code)})?</p>
          <p style="color:#64748b; font-size:13px;">All attendance records for this employee will also be removed.</p>
          <div class="form-actions">
            <button class="btn" id="cancel-del" type="button">Cancel</button>
            <button class="btn btn-danger" id="confirm-del" type="button">Delete Employee</button>
          </div>
        `,
        (body) => {
          body.querySelector('#cancel-del').addEventListener('click', closeModal);
          body.querySelector('#confirm-del').addEventListener('click', async () => {
            try {
              await invoke(window.api.employees.delete(emp.id));
              closeModal();
              showToast(`Deleted ${emp.full_name}`, 'success');
              reload();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      );
    });
  });
}

function openEditEmployeeModal(emp, reload) {
  openModal(
    `Edit Employee — ${emp.emp_code}`,
    `
      <form id="edit-employee-form">
        ${renderEmployeeFormFields(emp)}
        <div class="form-actions">
          <button class="btn" id="cancel-edit" type="button">Cancel</button>
          <button class="btn btn-primary" type="submit">Save Changes</button>
        </div>
      </form>
    `,
    (body) => {
      body.querySelector('#cancel-edit').addEventListener('click', closeModal);
      const form = body.querySelector('#edit-employee-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const payload = readEmployeeForm(form);
          const updated = await invoke(window.api.employees.update(emp.id, payload));
          closeModal();
          showToast(`Updated ${updated.full_name}`, 'success');
          reload();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

// =========================================================
// 3. Attendance -> Summary
// =========================================================
async function renderAttendanceSummary() {
  const topActions = document.getElementById('topbar-actions');
  topActions.innerHTML = `<button class="btn btn-primary" id="btn-go-mark" type="button">Mark Today's Attendance</button>`;
  document.getElementById('btn-go-mark').addEventListener('click', () => setRoute('attendance-mark'));

  let departments = [];
  try {
    departments = await invoke(window.api.employees.departments());
  } catch (err) {
    showToast(err.message, 'error');
  }

  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="field">
          <label for="sum-start">From Date</label>
          <input id="sum-start" type="date" value="${escapeHtml(state.summaryFilters.startDate)}" />
        </div>
        <div class="field">
          <label for="sum-end">To Date</label>
          <input id="sum-end" type="date" value="${escapeHtml(state.summaryFilters.endDate)}" />
        </div>
        <div class="field">
          <label for="sum-dept">Department</label>
          <select id="sum-dept">
            <option value="All">All Departments</option>
            ${departments
              .map(
                (d) =>
                  `<option value="${escapeHtml(d)}" ${state.summaryFilters.department === d ? 'selected' : ''}>${escapeHtml(d)}</option>`
              )
              .join('')}
          </select>
        </div>
        <button class="btn" id="sum-refresh" type="button">Apply</button>
      </div>
    </div>

    <div id="summary-kpis" class="kpi-grid"></div>

    <div class="card">
      <div class="card-header">
        <h2 class="card-title">Employee Attendance Breakdown</h2>
      </div>
      <div class="table-wrap" id="summary-table-wrap"></div>
    </div>
  `;

  const startEl = document.getElementById('sum-start');
  const endEl = document.getElementById('sum-end');
  const deptEl = document.getElementById('sum-dept');

  const loadSummary = async () => {
    state.summaryFilters = {
      startDate: startEl.value,
      endDate: endEl.value,
      department: deptEl.value,
    };
    try {
      const { totals, employees } = await invoke(window.api.attendance.summary(state.summaryFilters));
      renderSummaryKpis(totals);
      renderSummaryTable(employees);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  document.getElementById('sum-refresh').addEventListener('click', loadSummary);
  startEl.addEventListener('change', loadSummary);
  endEl.addEventListener('change', loadSummary);
  deptEl.addEventListener('change', loadSummary);

  await loadSummary();
}

function renderSummaryKpis(totals) {
  const kpis = [
    { label: 'Employees', value: totals.totalEmployees, sub: `${totals.activeEmployees} Active` },
    { label: 'Attendance Rate', value: `${totals.attendanceRate}%`, sub: `${totals.totalMarked} Marked entries` },
    { label: 'Present', value: totals.present, sub: 'On-time check-ins' },
    { label: 'Late', value: totals.late, sub: 'Marked late' },
    { label: 'Half-Day', value: totals.halfDay, sub: 'Half-day shifts' },
    { label: 'Absent', value: totals.absent, sub: 'Unexcused / absent' },
    { label: 'Leave', value: totals.leave, sub: 'Approved leave' },
  ];

  document.getElementById('summary-kpis').innerHTML = kpis
    .map(
      (k) => `
    <div class="kpi-card">
      <div class="kpi-label">${escapeHtml(k.label)}</div>
      <div class="kpi-value">${escapeHtml(k.value)}</div>
      <div class="kpi-sub">${escapeHtml(k.sub)}</div>
    </div>
  `
    )
    .join('');
}

function renderSummaryTable(employees) {
  const wrap = document.getElementById('summary-table-wrap');
  if (!employees.length) {
    wrap.innerHTML = `<div class="empty-state">No employees registered yet. Register employees under <strong>Employee &rarr; Register</strong>.</div>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Code</th>
          <th>Employee</th>
          <th>Department</th>
          <th>Marked</th>
          <th>Present</th>
          <th>Late</th>
          <th>Half-Day</th>
          <th>Absent</th>
          <th>Leave</th>
          <th>Attendance %</th>
        </tr>
      </thead>
      <tbody>
        ${employees
          .map(
            (e) => `
          <tr>
            <td><strong>${escapeHtml(e.emp_code)}</strong></td>
            <td>${escapeHtml(e.full_name)}</td>
            <td>${escapeHtml(e.department)}</td>
            <td>${e.total_marked}</td>
            <td>${e.present_days}</td>
            <td>${e.late_days}</td>
            <td>${e.half_days}</td>
            <td>${e.absent_days}</td>
            <td>${e.leave_days}</td>
            <td>
              <span class="progress-track"><span class="progress-fill" style="width:${e.attendance_rate}%"></span></span>
              <strong>${e.attendance_rate}%</strong>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;
}

// =========================================================
// 4. Attendance -> MarkAttendance
// =========================================================
async function renderAttendanceMark() {
  const topActions = document.getElementById('topbar-actions');
  topActions.innerHTML = `
    <button class="btn" id="btn-mark-all-present" type="button">Mark All Present</button>
    <button class="btn btn-primary" id="btn-save-attendance" type="button">Save Attendance</button>
  `;

  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="card">
      <div class="toolbar" style="justify-content:space-between;">
        <div style="display:flex; gap:12px; align-items:flex-end; flex-wrap:wrap;">
          <div class="field">
            <label for="mark-date">Attendance Date</label>
            <input id="mark-date" type="date" value="${escapeHtml(state.markDate)}" />
          </div>
          <label style="display:flex; align-items:center; gap:6px; height:36px; font-size:13px; color:#475569; cursor:pointer;">
            <input id="mark-include-inactive" type="checkbox" ${state.markIncludeInactive ? 'checked' : ''} />
            Include inactive employees
          </label>
        </div>
        <div id="mark-stats" style="font-size:13px; color:#64748b;"></div>
      </div>

      <div class="table-wrap" id="mark-table-wrap"></div>
    </div>
  `;

  const dateEl = document.getElementById('mark-date');
  const inactiveEl = document.getElementById('mark-include-inactive');

  const loadForDate = async () => {
    state.markDate = dateEl.value || todayIso();
    state.markIncludeInactive = inactiveEl.checked;
    try {
      const rows = await invoke(
        window.api.attendance.forDate(state.markDate, {
          includeInactive: state.markIncludeInactive,
        })
      );
      state.markRows = rows.map((r) => ({
        ...r,
        draftStatus: r.attendance_status || 'Present',
        draftCheckIn: r.check_in || '09:00',
        draftCheckOut: r.check_out || '17:00',
        draftNotes: r.notes || '',
      }));
      renderMarkTable();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  dateEl.addEventListener('change', loadForDate);
  inactiveEl.addEventListener('change', loadForDate);

  document.getElementById('btn-mark-all-present').addEventListener('click', () => {
    state.markRows.forEach((row) => {
      row.draftStatus = 'Present';
      if (!row.draftCheckIn) row.draftCheckIn = '09:00';
      if (!row.draftCheckOut) row.draftCheckOut = '17:00';
    });
    renderMarkTable();
    showToast('Set all listed employees to Present (click Save Attendance to persist).');
  });

  document.getElementById('btn-save-attendance').addEventListener('click', async () => {
    if (!state.markRows.length) {
      showToast('No employees to save attendance for.', 'error');
      return;
    }
    try {
      const entries = state.markRows.map((row) => ({
        employee_id: row.employee_id,
        status: row.draftStatus,
        check_in: row.draftStatus === 'Absent' || row.draftStatus === 'Leave' ? null : row.draftCheckIn,
        check_out: row.draftStatus === 'Absent' || row.draftStatus === 'Leave' ? null : row.draftCheckOut,
        notes: row.draftNotes,
      }));
      const res = await invoke(window.api.attendance.markBulk(state.markDate, entries));
      showToast(`Saved attendance for ${res.savedCount} employee(s) on ${state.markDate}.`, 'success');
      await loadForDate();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  await loadForDate();
}

function updateMarkStats() {
  const total = state.markRows.length;
  const saved = state.markRows.filter((r) => Boolean(r.attendance_id)).length;
  const el = document.getElementById('mark-stats');
  if (el) {
    el.textContent = `${total} employees listed • ${saved} already saved for ${state.markDate}`;
  }
}

function renderMarkTable() {
  updateMarkStats();
  const wrap = document.getElementById('mark-table-wrap');
  if (!state.markRows.length) {
    wrap.innerHTML = `<div class="empty-state">No active employees found. Register employees first under <strong>Employee &rarr; Register</strong>.</div>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Employee</th>
          <th>Department</th>
          <th>State</th>
          <th>Status</th>
          <th>Check-In</th>
          <th>Check-Out</th>
          <th>Notes</th>
        </tr>
      </thead>
      <tbody>
        ${state.markRows
          .map(
            (row, idx) => `
          <tr data-row-idx="${idx}">
            <td>
              <strong>${escapeHtml(row.full_name)}</strong>
              <div style="font-size:12px; color:#64748b;">${escapeHtml(row.emp_code)}</div>
            </td>
            <td>${escapeHtml(row.department)}</td>
            <td>
              <span class="badge ${row.attendance_id ? 'badge-active' : 'badge-pending'}">
                ${row.attendance_id ? 'Saved' : 'Unsaved'}
              </span>
            </td>
            <td>
              <div class="status-pills">
                ${ATTENDANCE_STATUSES.map(
                  (st) => `
                  <button
                    type="button"
                    class="status-pill ${row.draftStatus === st ? 'selected' : ''}"
                    data-status="${st}"
                    data-idx="${idx}"
                  >${st}</button>
                `
                ).join('')}
              </div>
            </td>
            <td><input type="time" data-field="draftCheckIn" data-idx="${idx}" value="${escapeHtml(row.draftCheckIn)}" style="width:110px;" /></td>
            <td><input type="time" data-field="draftCheckOut" data-idx="${idx}" value="${escapeHtml(row.draftCheckOut)}" style="width:110px;" /></td>
            <td><input type="text" data-field="draftNotes" data-idx="${idx}" placeholder="Optional note" value="${escapeHtml(row.draftNotes)}" style="width:160px;" /></td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  wrap.querySelectorAll('.status-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const idx = Number(pill.dataset.idx);
      const status = pill.dataset.status;
      state.markRows[idx].draftStatus = status;
      const rowEl = wrap.querySelector(`tr[data-row-idx="${idx}"]`);
      rowEl.querySelectorAll('.status-pill').forEach((b) => {
        b.classList.toggle('selected', b.dataset.status === status);
      });
    });
  });

  wrap.querySelectorAll('input[data-field]').forEach((input) => {
    input.addEventListener('input', () => {
      const idx = Number(input.dataset.idx);
      state.markRows[idx][input.dataset.field] = input.value;
    });
  });
}

// =========================================================
// 5. Attendance -> View and Edit
// =========================================================
async function renderAttendanceViewEdit() {
  const topActions = document.getElementById('topbar-actions');
  topActions.innerHTML = `<button class="btn btn-primary" id="btn-go-mark-2" type="button">+ Mark Attendance</button>`;
  document.getElementById('btn-go-mark-2').addEventListener('click', () => setRoute('attendance-mark'));

  let employees = [];
  try {
    employees = await invoke(window.api.employees.list({}));
  } catch (err) {
    showToast(err.message, 'error');
  }

  const container = document.getElementById('view-container');
  container.innerHTML = `
    <div class="card">
      <div class="toolbar">
        <div class="field">
          <label for="ve-start">From Date</label>
          <input id="ve-start" type="date" value="${escapeHtml(state.viewFilters.startDate)}" />
        </div>
        <div class="field">
          <label for="ve-end">To Date</label>
          <input id="ve-end" type="date" value="${escapeHtml(state.viewFilters.endDate)}" />
        </div>
        <div class="field">
          <label for="ve-emp">Employee</label>
          <select id="ve-emp">
            <option value="All">All Employees</option>
            ${employees
              .map(
                (e) =>
                  `<option value="${e.id}" ${String(state.viewFilters.employeeId) === String(e.id) ? 'selected' : ''}>${escapeHtml(e.emp_code)} — ${escapeHtml(e.full_name)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="ve-status">Status</label>
          <select id="ve-status">
            <option value="All">All Statuses</option>
            ${ATTENDANCE_STATUSES.map(
              (st) => `<option value="${st}" ${state.viewFilters.status === st ? 'selected' : ''}>${st}</option>`
            ).join('')}
          </select>
        </div>
        <div class="field" style="flex:1; min-width:170px;">
          <label for="ve-search">Search</label>
          <input id="ve-search" type="text" placeholder="Name, code, or notes..." value="${escapeHtml(state.viewFilters.search)}" />
        </div>
      </div>

      <div class="table-wrap" id="ve-table-wrap"></div>
    </div>
  `;

  const startEl = document.getElementById('ve-start');
  const endEl = document.getElementById('ve-end');
  const empEl = document.getElementById('ve-emp');
  const statusEl = document.getElementById('ve-status');
  const searchEl = document.getElementById('ve-search');

  const reload = async () => {
    state.viewFilters = {
      startDate: startEl.value,
      endDate: endEl.value,
      employeeId: empEl.value,
      status: statusEl.value,
      search: searchEl.value,
    };
    try {
      const records = await invoke(window.api.attendance.list(state.viewFilters));
      renderAttendanceRecordsTable(records, reload);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  [startEl, endEl, empEl, statusEl].forEach((el) => el.addEventListener('change', reload));
  searchEl.addEventListener('input', reload);

  await reload();
}

function renderAttendanceRecordsTable(records, reload) {
  const wrap = document.getElementById('ve-table-wrap');
  if (!records.length) {
    wrap.innerHTML = `<div class="empty-state">No attendance records match the current filters.</div>`;
    return;
  }

  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Code</th>
          <th>Employee</th>
          <th>Department</th>
          <th>Status</th>
          <th>Check-In</th>
          <th>Check-Out</th>
          <th>Notes</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${records
          .map(
            (rec) => `
          <tr>
            <td><strong>${escapeHtml(rec.date)}</strong></td>
            <td>${escapeHtml(rec.emp_code)}</td>
            <td>${escapeHtml(rec.full_name)}</td>
            <td>${escapeHtml(rec.department)}</td>
            <td><span class="badge ${statusBadgeClass(rec.status)}">${escapeHtml(rec.status)}</span></td>
            <td>${escapeHtml(rec.check_in || '—')}</td>
            <td>${escapeHtml(rec.check_out || '—')}</td>
            <td>${escapeHtml(rec.notes || '—')}</td>
            <td>
              <div class="actions-cell">
                <button class="btn btn-sm" data-action="edit" data-id="${rec.id}" type="button">Edit</button>
                <button class="btn btn-sm btn-danger" data-action="delete" data-id="${rec.id}" type="button">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  wrap.querySelectorAll('button[data-action="edit"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = records.find((r) => r.id === Number(btn.dataset.id));
      if (rec) openEditAttendanceModal(rec, reload);
    });
  });

  wrap.querySelectorAll('button[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rec = records.find((r) => r.id === Number(btn.dataset.id));
      if (!rec) return;
      openModal(
        'Delete Attendance Record',
        `
          <p>Delete attendance entry for <strong>${escapeHtml(rec.full_name)}</strong> on <strong>${escapeHtml(rec.date)}</strong>?</p>
          <div class="form-actions">
            <button class="btn" id="cancel-att-del" type="button">Cancel</button>
            <button class="btn btn-danger" id="confirm-att-del" type="button">Delete Record</button>
          </div>
        `,
        (body) => {
          body.querySelector('#cancel-att-del').addEventListener('click', closeModal);
          body.querySelector('#confirm-att-del').addEventListener('click', async () => {
            try {
              await invoke(window.api.attendance.delete(rec.id));
              closeModal();
              showToast('Attendance record deleted.', 'success');
              reload();
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        }
      );
    });
  });
}

function openEditAttendanceModal(rec, reload) {
  openModal(
    `Edit Attendance — ${rec.full_name} (${rec.date})`,
    `
      <form id="edit-attendance-form">
        <div class="form-grid">
          <div class="field">
            <label for="att-status">Status *</label>
            <select id="att-status" name="status">
              ${ATTENDANCE_STATUSES.map(
                (st) => `<option value="${st}" ${rec.status === st ? 'selected' : ''}>${st}</option>`
              ).join('')}
            </select>
          </div>
          <div class="field">
            <label>Date</label>
            <input type="date" value="${escapeHtml(rec.date)}" disabled />
          </div>
          <div class="field">
            <label for="att-in">Check-In</label>
            <input id="att-in" name="check_in" type="time" value="${escapeHtml(rec.check_in || '')}" />
          </div>
          <div class="field">
            <label for="att-out">Check-Out</label>
            <input id="att-out" name="check_out" type="time" value="${escapeHtml(rec.check_out || '')}" />
          </div>
        </div>
        <div class="field" style="margin-top:14px;">
          <label for="att-notes">Notes</label>
          <input id="att-notes" name="notes" type="text" placeholder="Optional remarks..." value="${escapeHtml(rec.notes || '')}" />
        </div>
        <div class="form-actions">
          <button class="btn" id="cancel-att-edit" type="button">Cancel</button>
          <button class="btn btn-primary" type="submit">Save Changes</button>
        </div>
      </form>
    `,
    (body) => {
      body.querySelector('#cancel-att-edit').addEventListener('click', closeModal);
      const form = body.querySelector('#edit-attendance-form');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        try {
          await invoke(
            window.api.attendance.update(rec.id, {
              status: fd.get('status'),
              check_in: fd.get('check_in'),
              check_out: fd.get('check_out'),
              notes: fd.get('notes'),
            })
          );
          closeModal();
          showToast(`Updated attendance for ${rec.full_name}.`, 'success');
          reload();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

// =========================================================
// Bootstrap
// =========================================================
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  if (window.api?.onNavigate) {
    window.api.onNavigate((route) => setRoute(route));
  }

  setRoute('attendance-summary');
});
