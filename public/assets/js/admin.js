import { auth, db, storage } from './firebase.js';
import { logger } from './logger.js';
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, addDoc, getDocs, doc, setDoc, deleteDoc, serverTimestamp, query, where, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { ref, uploadBytes, getDownloadURL, listAll } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// Tabs
const tabs = document.querySelectorAll('.tab');
const panels = document.querySelectorAll('.panel');
tabs.forEach((tab) => tab.addEventListener('click', () => {
  tabs.forEach(t => t.classList.remove('active'));
  panels.forEach(p => p.classList.remove('active'));
  tab.classList.add('active');
  document.getElementById(`panel-${tab.dataset.tab}`).classList.add('active');
}));

// Logout
document.getElementById('logoutBtn')?.addEventListener('click', async () => {
  await signOut(auth);
  window.location.href = 'index.html';
});

// Guards
onAuthStateChanged(auth, async (user) => {
  if (!user) { window.location.href = 'index.html'; return; }
  await logger.info('admin_enter', { uid: user.uid });
  await refreshAll();
});

// Doctors CRUD
const doctorForm = document.getElementById('doctorForm');
const doctorsTableBody = document.querySelector('#doctorsTable tbody');

doctorForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = {
    name: document.getElementById('docName').value.trim(),
    speciality: document.getElementById('docSpeciality').value.trim(),
    email: document.getElementById('docEmail').value.trim()
  };

  // Validate using business rules
  const validation = window.businessRules?.validateForm(formData, 'doctor');
  if (!validation.isValid) {
    window.businessRules?.showValidationErrors('doctorForm', validation.errors);
    if (window.notifications) {
      window.notifications.error('Please fix validation errors');
    }
    return;
  }

  await setDoc(doc(db, 'doctors', formData.email), { 
    name: formData.name, 
    speciality: formData.speciality, 
    email: formData.email, 
    updatedAt: serverTimestamp() 
  }, { merge: true });
  
  await logger.info('doctor_upsert', { email: formData.email, name: formData.name });
  doctorForm.reset();
  await listDoctors();
  if (window.notifications) {
    window.notifications.success(`Doctor ${formData.name} ${formData.email ? 'updated' : 'added'} successfully`);
  }
});

async function listDoctors() {
  const snap = await getDocs(collection(db, 'doctors'));
  doctorsTableBody.innerHTML = '';
  snap.forEach(d => {
    const data = d.data();
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${data.name}</td><td>${data.speciality}</td><td>${data.email}</td>
      <td>
        <button class="btn" data-action="edit" data-id="${data.email}">Edit</button>
        <button class="btn" data-action="delete" data-id="${data.email}">Delete</button>
      </td>`;
    doctorsTableBody.appendChild(tr);
  });

  doctorsTableBody.querySelectorAll('button').forEach(btn => btn.addEventListener('click', async () => {
    const id = btn.dataset.id;
    if (btn.dataset.action === 'delete') {
      await deleteDoc(doc(db, 'doctors', id));
      await logger.warn('doctor_deleted', { id });
      await listDoctors();
    } else {
      // load into form
      const ds = await getDocs(query(collection(db, 'doctors'), where('email', '==', id)));
      ds.forEach(s => {
        const v = s.data();
        document.getElementById('docName').value = v.name;
        document.getElementById('docSpeciality').value = v.speciality;
        document.getElementById('docEmail').value = v.email;
      });
    }
  }));
}

// Patients CRUD
const patientForm = document.getElementById('patientForm');
const patientsTableBody = document.querySelector('#patientsTable tbody');

patientForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('patName').value.trim();
  const patientId = document.getElementById('patId').value.trim();
  const contact = document.getElementById('patContact').value.trim();
  if (!patientId) return;
  await setDoc(doc(db, 'patients', patientId), { name, patientId, contact, updatedAt: serverTimestamp() }, { merge: true });
  await logger.info('patient_upsert', { patientId, name });
  patientForm.reset();
  await listPatients();
  if (window.notifications) {
    window.notifications.success(`Patient ${name} ${patientId ? 'updated' : 'added'} successfully`);
  }
});

async function listPatients() {
  const snap = await getDocs(collection(db, 'patients'));
  patientsTableBody.innerHTML = '';
  snap.forEach(d => {
    const data = d.data();
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${data.name}</td><td>${data.patientId}</td><td>${data.contact}</td>
      <td>
        <button class="btn" data-action="edit" data-id="${data.patientId}">Edit</button>
        <button class="btn" data-action="delete" data-id="${data.patientId}">Delete</button>
      </td>`;
    patientsTableBody.appendChild(tr);
  });

  patientsTableBody.querySelectorAll('button').forEach(btn => btn.addEventListener('click', async () => {
    const id = btn.dataset.id;
    if (btn.dataset.action === 'delete') {
      await deleteDoc(doc(db, 'patients', id));
      await logger.warn('patient_deleted', { id });
      await listPatients();
    } else {
      // load into form
      document.getElementById('patId').value = id;
      // fetch by id not necessary as key contains data, but keep simple
    }
  }));
}

// Schedules CRUD
const scheduleForm = document.getElementById('scheduleForm');
const schedulesTableBody = document.querySelector('#schedulesTable tbody');

scheduleForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    patientId: document.getElementById('schPatientId').value.trim(),
    doctorId: document.getElementById('schDoctorId').value.trim(),
    otId: document.getElementById('schOTId').value.trim(),
    dateTime: new Date(document.getElementById('schDate').value).toISOString(),
    anesthesiaType: document.getElementById('schAnesthesia').value.trim(),
    anesthesiologist: document.getElementById('schAnesthesiologist').value.trim(),
    assistants: document.getElementById('schAssistants').value.trim(),
    orNurses: document.getElementById('schORNurses').value.trim(),
    status: document.getElementById('schStatus').value,
    remarks: document.getElementById('schRemarks').value.trim(),
    uniqueNeeds: document.getElementById('schUniqueNeeds').value.trim(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, 'schedules'), payload);
  await logger.info('schedule_created', { id: ref.id });
  scheduleForm.reset();
  await listSchedulesForDay();
  if (window.notifications) {
    window.notifications.success(`Schedule created successfully for ${payload.patientId}`);
  }
});

let schedulesUnsubscribe = null;
function detachSchedulesLive() {
  if (typeof schedulesUnsubscribe === 'function') {
    schedulesUnsubscribe();
    schedulesUnsubscribe = null;
  }
}

function renderScheduleRow(id, sc) {
  const dt = new Date(sc.dateTime);
  const tr = document.createElement('tr');
  tr.innerHTML = `<td>${dt.toLocaleString()}</td><td>${sc.otId}</td><td>${sc.patientId}</td><td>${sc.doctorId}</td><td><span class="badge ${sc.status}">${sc.status}</span></td>
    <td>
      <button class="btn" data-action="mark" data-id="${id}">Update Status</button>
      <button class="btn" data-action="delete" data-id="${id}">Delete</button>
    </td>`;
  return tr;
}

async function listSchedulesForDay(targetDateStr) {
  const dateInput = document.getElementById('filterDate');
  const baseDate = targetDateStr ? new Date(targetDateStr) : (dateInput.value ? new Date(dateInput.value) : new Date());
  const dayStart = new Date(baseDate);
  dayStart.setHours(0,0,0,0);
  const dayEnd = new Date(baseDate);
  dayEnd.setHours(23,59,59,999);

  // naive client filter, Firestore range requires timestamp fields; using ISO strings for demo simplicity
  const doctorFilter = (document.getElementById('filterDoctor')?.value || '').toLowerCase();
  const statusFilter = document.getElementById('filterStatus')?.value || '';

  const applyFiltersAndRender = (docs) => {
    schedulesTableBody.innerHTML = '';
    docs.forEach(s => {
      const sc = s.data();
      const dt = new Date(sc.dateTime);
      if (dt < dayStart || dt > dayEnd) return;
      if (statusFilter && sc.status !== statusFilter) return;
      if (doctorFilter && !(String(sc.doctorId || '').toLowerCase().includes(doctorFilter))) return;
      schedulesTableBody.appendChild(renderScheduleRow(s.id, sc));
    });

    schedulesTableBody.querySelectorAll('button').forEach(btn => btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      if (btn.dataset.action === 'delete') {
        await deleteDoc(doc(db, 'schedules', id));
        await logger.warn('schedule_deleted', { id });
        await listSchedulesForDay(dateInput.value);
      } else {
        const newStatus = prompt('Enter new status (planned, postponed, cancelled, completed, emergency):');
        if (!newStatus) return;
        await setDoc(doc(db, 'schedules', id), { status: newStatus, updatedAt: serverTimestamp() }, { merge: true });
        await logger.info('schedule_status_updated', { id, newStatus });
        await listSchedulesForDay(dateInput.value);
      }
    }));
  };

  const useLive = document.getElementById('liveToggle')?.checked;
  detachSchedulesLive();
  const qy = query(collection(db, 'schedules'), orderBy('dateTime'));
  if (useLive) {
    schedulesUnsubscribe = onSnapshot(qy, (snap) => {
      const docs = [];
      snap.forEach(d => docs.push(d));
      applyFiltersAndRender(docs);
    });
  } else {
    const snap = await getDocs(qy);
    const docs = [];
    snap.forEach(d => docs.push(d));
    applyFiltersAndRender(docs);
  }
}

document.getElementById('filterDate')?.addEventListener('change', () => listSchedulesForDay());
document.getElementById('filterDoctor')?.addEventListener('input', () => listSchedulesForDay());
document.getElementById('filterStatus')?.addEventListener('change', () => listSchedulesForDay());
document.getElementById('liveToggle')?.addEventListener('change', () => listSchedulesForDay());
document.getElementById('viewPrev')?.addEventListener('click', () => {
  const d = new Date(document.getElementById('filterDate').value || new Date());
  d.setDate(d.getDate() - 1);
  document.getElementById('filterDate').valueAsDate = d;
  listSchedulesForDay();
});
document.getElementById('viewNext')?.addEventListener('click', () => {
  const d = new Date(document.getElementById('filterDate').value || new Date());
  d.setDate(d.getDate() + 1);
  document.getElementById('filterDate').valueAsDate = d;
  listSchedulesForDay();
});

// Export CSV
document.getElementById('exportCsv')?.addEventListener('click', async () => {
  const qy = query(collection(db, 'schedules'), orderBy('dateTime'));
  const snap = await getDocs(qy);
  const rows = [['DateTime','OT','Patient','Doctor','Status','Remarks']];
  snap.forEach(s => {
    const d = s.data();
    rows.push([d.dateTime, d.otId, d.patientId, d.doctorId, d.status, (d.remarks || '').replace(/\n/g,' ') ]);
  });
  const csv = rows.map(r => r.map(v => `"${String(v || '').replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `schedules_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

// Reports upload/list
const reportForm = document.getElementById('reportForm');
const reportsList = document.getElementById('reportsList');

reportForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const scheduleId = document.getElementById('repScheduleId').value.trim();
  const file = document.getElementById('repFile').files[0];
  if (!file || !scheduleId) return;
  const path = `reports/${scheduleId}/${Date.now()}_${file.name}`;
  const r = ref(storage, path);
  await uploadBytes(r, file);
  const url = await getDownloadURL(r);
  await logger.info('report_uploaded', { scheduleId, path });
  alert('Uploaded');
  await listReports(scheduleId);
});

async function listReports(scheduleId) {
  reportsList.innerHTML = '';
  const base = ref(storage, `reports/${scheduleId}`);
  try {
    const res = await listAll(base);
    for (const item of res.items) {
      const url = await getDownloadURL(item);
      const li = document.createElement('li');
      li.innerHTML = `<a href="${url}" target="_blank">${item.name}</a>`;
      reportsList.appendChild(li);
    }
  } catch (e) {
    // ignore if folder empty
  }
}

// Analytics (basic)
async function loadAnalytics() {
  const schedulesSnap = await getDocs(collection(db, 'schedules'));
  let planned = 0, postponed = 0, cancelled = 0, completed = 0, emergency = 0;
  const needs = new Map();
  schedulesSnap.forEach(s => {
    const d = s.data();
    if (d.status === 'planned') planned++;
    if (d.status === 'postponed') postponed++;
    if (d.status === 'cancelled') cancelled++;
    if (d.status === 'completed') completed++;
    if (d.status === 'emergency') emergency++;
    if (d.uniqueNeeds) {
      d.uniqueNeeds.split(',').map(x => x.trim()).filter(Boolean).forEach(n => {
        needs.set(n, (needs.get(n) || 0) + 1);
      });
    }
  });
  document.getElementById('analyticsSummary').innerHTML =
    `<strong>Planned:</strong> ${planned} | <strong>Postponed:</strong> ${postponed} | <strong>Cancelled:</strong> ${cancelled} | <strong>Completed:</strong> ${completed} | <strong>Emergency:</strong> ${emergency}`;

  const needsList = Array.from(needs.entries()).map(([k,v]) => `${k} (${v})`).join(', ');
  document.getElementById('materialsNeeds').innerHTML = `<strong>Materials Needs:</strong> ${needsList || 'None'}`;

  // Draw simple bar chart without external libs
  const canvas = document.getElementById('statusChart');
  if (canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    const labels = ['planned','postponed','cancelled','completed','emergency'];
    const colors = ['#3b82f6','#eab308','#ef4444','#22c55e','#f97316'];
    const values = [planned, postponed, cancelled, completed, emergency];
    const w = canvas.width || canvas.getBoundingClientRect().width;
    const h = canvas.height || 160;
    // Clear
    ctx.clearRect(0, 0, w, h);
    const maxVal = Math.max(1, ...values);
    const padding = 24;
    const axisY = h - padding;
    const axisX = padding;
    const chartWidth = w - padding * 2;
    const chartHeight = h - padding * 2;
    // Axes
    ctx.strokeStyle = '#374151';
    ctx.beginPath();
    ctx.moveTo(axisX, padding);
    ctx.lineTo(axisX, axisY);
    ctx.lineTo(w - padding, axisY);
    ctx.stroke();
    // Bars
    const barGap = 10;
    const barWidth = Math.max(10, (chartWidth - barGap * (values.length - 1)) / values.length);
    values.forEach((val, idx) => {
      const x = axisX + idx * (barWidth + barGap);
      const barHeight = (val / maxVal) * (chartHeight - 10);
      const y = axisY - barHeight;
      ctx.fillStyle = colors[idx];
      ctx.fillRect(x, y, barWidth, barHeight);
      // label
      ctx.fillStyle = '#9ca3af';
      ctx.font = '12px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(labels[idx], x + barWidth / 2, h - 6);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillText(String(val), x + barWidth / 2, y - 4);
    });
  }
}

async function refreshAll() {
  await Promise.all([listDoctors(), listPatients(), listSchedulesForDay(), loadAnalytics()]);
}





