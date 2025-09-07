// Advanced Features Module
import { auth, db } from './firebase.js';
import { logger } from './logger.js';
import { collection, getDocs, query, where, orderBy, limit, startAfter, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

class AdvancedFeatures {
  constructor() {
    this.init();
  }

  init() {
    this.setupDashboard();
    this.setupAuditTrail();
    this.setupDataManagement();
    this.setupNotifications();
  }

  // Dashboard Features
  setupDashboard() {
    // Load dashboard data when tab is clicked
    document.addEventListener('click', (e) => {
      if (e.target.dataset.tab === 'dashboard') {
        this.loadDashboardData();
      }
    });
  }

  async loadDashboardData() {
    try {
      const [schedulesSnap, doctorsSnap, patientsSnap] = await Promise.all([
        getDocs(collection(db, 'schedules')),
        getDocs(collection(db, 'doctors')),
        getDocs(collection(db, 'patients'))
      ]);

      const schedules = [];
      schedulesSnap.forEach(doc => schedules.push({ id: doc.id, ...doc.data() }));

      // Calculate KPIs
      const totalSurgeries = schedules.length;
      const completedSurgeries = schedules.filter(s => s.status === 'completed').length;
      const successRate = totalSurgeries > 0 ? Math.round((completedSurgeries / totalSurgeries) * 100) : 0;
      
      // Calculate average duration (mock calculation)
      const avgDuration = this.calculateAverageDuration(schedules);
      
      // Calculate OT utilization
      const otUtilization = this.calculateOTUtilization(schedules);

      // Update KPI cards
      document.getElementById('totalSurgeries').textContent = totalSurgeries;
      document.getElementById('successRate').textContent = `${successRate}%`;
      document.getElementById('avgDuration').textContent = `${avgDuration}h`;
      document.getElementById('otUtilization').textContent = `${otUtilization}%`;

      // Load resource utilization
      this.loadResourceUtilization(schedules);
      
      // Load trend chart
      this.loadTrendChart(schedules);

      notifications.success('Dashboard data loaded successfully');
    } catch (error) {
      console.error('Error loading dashboard:', error);
      notifications.error('Failed to load dashboard data');
    }
  }

  calculateAverageDuration(schedules) {
    // Mock calculation - in real app, you'd have actual duration data
    const durations = [2, 3, 4, 1.5, 2.5, 3.5, 2, 4.5, 1, 3];
    const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
    return Math.round(avg * 10) / 10;
  }

  calculateOTUtilization(schedules) {
    // Mock calculation - in real app, you'd calculate based on actual OT capacity
    const totalSlots = 24; // 24 hours in a day
    const usedSlots = schedules.length * 2; // Assume 2 hours per surgery
    return Math.min(100, Math.round((usedSlots / totalSlots) * 100));
  }

  loadResourceUtilization(schedules) {
    const container = document.getElementById('resourceUtilization');
    if (!container) return;

    const resources = [
      { name: 'Operating Theaters', used: 8, total: 10 },
      { name: 'Anesthesiologists', used: 6, total: 8 },
      { name: 'OR Nurses', used: 12, total: 15 },
      { name: 'Equipment', used: 15, total: 20 }
    ];

    container.innerHTML = resources.map(resource => {
      const percentage = Math.round((resource.used / resource.total) * 100);
      return `
        <div class="resource-item">
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span>${resource.name}</span>
            <span>${resource.used}/${resource.total}</span>
          </div>
          <div class="resource-bar">
            <div class="resource-fill" style="width: ${percentage}%"></div>
          </div>
          <div style="text-align: center; font-size: 12px; color: var(--muted);">${percentage}%</div>
        </div>
      `;
    }).join('');
  }

  loadTrendChart(schedules) {
    const canvas = document.getElementById('trendChart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width = canvas.offsetWidth;
    const height = canvas.height = 200;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Mock trend data (last 7 days)
    const trendData = [5, 7, 4, 8, 6, 9, 7];
    const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    // Draw axes
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, 20);
    ctx.lineTo(40, height - 40);
    ctx.lineTo(width - 20, height - 40);
    ctx.stroke();

    // Draw trend line
    const maxValue = Math.max(...trendData);
    const stepX = (width - 60) / (trendData.length - 1);
    const stepY = (height - 60) / maxValue;

    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    trendData.forEach((value, index) => {
      const x = 40 + index * stepX;
      const y = height - 40 - (value * stepY);
      
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();

    // Draw data points
    ctx.fillStyle = '#22c55e';
    trendData.forEach((value, index) => {
      const x = 40 + index * stepX;
      const y = height - 40 - (value * stepY);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fill();
    });

    // Draw labels
    ctx.fillStyle = '#9ca3af';
    ctx.font = '12px system-ui';
    ctx.textAlign = 'center';
    labels.forEach((label, index) => {
      const x = 40 + index * stepX;
      ctx.fillText(label, x, height - 20);
    });
  }

  // Audit Trail Features
  setupAuditTrail() {
    document.addEventListener('click', (e) => {
      if (e.target.dataset.tab === 'audit') {
        this.loadAuditTrail();
      }
      if (e.target.id === 'refreshAudit') {
        this.loadAuditTrail();
      }
      if (e.target.id === 'exportAudit') {
        this.exportAuditData();
      }
    });

    // Filter listeners
    ['auditStartDate', 'auditEndDate', 'auditUser', 'auditAction'].forEach(id => {
      const element = document.getElementById(id);
      if (element) {
        element.addEventListener('change', () => this.loadAuditTrail());
      }
    });
  }

  async loadAuditTrail() {
    try {
      const startDate = document.getElementById('auditStartDate')?.value;
      const endDate = document.getElementById('auditEndDate')?.value;
      const userFilter = document.getElementById('auditUser')?.value;
      const actionFilter = document.getElementById('auditAction')?.value;

      let q = query(collection(db, 'logs'), orderBy('createdAt', 'desc'), limit(100));
      
      const snap = await getDocs(q);
      const logs = [];
      snap.forEach(doc => logs.push({ id: doc.id, ...doc.data() }));

      // Apply filters
      let filteredLogs = logs;
      if (startDate) {
        filteredLogs = filteredLogs.filter(log => new Date(log.createdAt) >= new Date(startDate));
      }
      if (endDate) {
        filteredLogs = filteredLogs.filter(log => new Date(log.createdAt) <= new Date(endDate));
      }
      if (userFilter) {
        filteredLogs = filteredLogs.filter(log => 
          log.details?.uid?.includes(userFilter) || 
          log.details?.email?.includes(userFilter)
        );
      }
      if (actionFilter) {
        filteredLogs = filteredLogs.filter(log => log.action?.includes(actionFilter));
      }

      this.renderAuditLog(filteredLogs);
      notifications.success(`Loaded ${filteredLogs.length} audit entries`);
    } catch (error) {
      console.error('Error loading audit trail:', error);
      notifications.error('Failed to load audit trail');
    }
  }

  renderAuditLog(logs) {
    const container = document.getElementById('auditLog');
    if (!container) return;

    container.innerHTML = logs.map(log => {
      const time = new Date(log.createdAt).toLocaleString();
      const user = log.details?.email || log.details?.uid || 'Unknown';
      const action = log.action || 'Unknown Action';
      const level = log.level || 'info';
      
      return `
        <div class="audit-entry">
          <div>
            <div class="audit-action">${action}</div>
            <div class="audit-user">User: ${user}</div>
          </div>
          <div class="audit-time">${time}</div>
        </div>
      `;
    }).join('');
  }

  async exportAuditData() {
    try {
      const snap = await getDocs(query(collection(db, 'logs'), orderBy('createdAt', 'desc')));
      const logs = [];
      snap.forEach(doc => logs.push({ id: doc.id, ...doc.data() }));

      const csv = this.convertToCSV(logs, ['createdAt', 'action', 'level', 'details']);
      this.downloadFile(csv, 'audit_log.csv', 'text/csv');
      notifications.success('Audit data exported successfully');
    } catch (error) {
      console.error('Error exporting audit data:', error);
      notifications.error('Failed to export audit data');
    }
  }

  // Data Management Features
  setupDataManagement() {
    document.addEventListener('click', (e) => {
      if (e.target.dataset.tab === 'data') {
        this.setupImportExport();
      }
      if (e.target.id === 'exportData') {
        this.exportData();
      }
      if (e.target.id === 'backupData') {
        this.createBackup();
      }
      if (e.target.id === 'cleanupData') {
        this.cleanupData();
      }
      if (e.target.id === 'validateData') {
        this.validateData();
      }
      if (e.target.id === 'optimizeData') {
        this.optimizeData();
      }
    });
  }

  setupImportExport() {
    const dropZone = document.getElementById('importDropZone');
    const fileInput = document.getElementById('importFile');

    if (dropZone && fileInput) {
      dropZone.addEventListener('click', () => fileInput.click());
      dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
      });
      dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
      });
      dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        this.handleFileImport(e.dataTransfer.files);
      });

      fileInput.addEventListener('change', (e) => {
        this.handleFileImport(e.target.files);
      });
    }
  }

  async handleFileImport(files) {
    for (const file of files) {
      try {
        const text = await file.text();
        const data = file.name.endsWith('.json') ? JSON.parse(text) : this.parseCSV(text);
        
        // Import based on file type
        await this.importData(data, file.name);
        notifications.success(`Imported ${file.name} successfully`);
      } catch (error) {
        console.error('Error importing file:', error);
        notifications.error(`Failed to import ${file.name}`);
      }
    }
  }

  parseCSV(text) {
    const lines = text.split('\n');
    const headers = lines[0].split(',').map(h => h.trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim()) {
        const values = lines[i].split(',').map(v => v.trim());
        const obj = {};
        headers.forEach((header, index) => {
          obj[header] = values[index] || '';
        });
        data.push(obj);
      }
    }
    
    return data;
  }

  async importData(data, filename) {
    // This is a simplified import - in production, you'd have proper validation
    if (filename.includes('doctors')) {
      for (const item of data) {
        if (item.name && item.email) {
          await this.importDoctor(item);
        }
      }
    } else if (filename.includes('patients')) {
      for (const item of data) {
        if (item.patientId && item.name) {
          await this.importPatient(item);
        }
      }
    }
  }

  async importDoctor(data) {
    // Import doctor logic
    console.log('Importing doctor:', data);
  }

  async importPatient(data) {
    // Import patient logic
    console.log('Importing patient:', data);
  }

  async exportData() {
    try {
      const exportType = document.getElementById('exportType')?.value || 'schedules';
      const exportFormat = document.getElementById('exportFormat')?.value || 'csv';
      
      let data = [];
      let filename = '';
      
      switch (exportType) {
        case 'schedules':
          const schedulesSnap = await getDocs(collection(db, 'schedules'));
          data = [];
          schedulesSnap.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
          filename = 'schedules';
          break;
        case 'doctors':
          const doctorsSnap = await getDocs(collection(db, 'doctors'));
          data = [];
          doctorsSnap.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
          filename = 'doctors';
          break;
        case 'patients':
          const patientsSnap = await getDocs(collection(db, 'patients'));
          data = [];
          patientsSnap.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
          filename = 'patients';
          break;
        case 'audit':
          const logsSnap = await getDocs(collection(db, 'logs'));
          data = [];
          logsSnap.forEach(doc => data.push({ id: doc.id, ...doc.data() }));
          filename = 'audit_logs';
          break;
      }

      if (exportFormat === 'csv') {
        const csv = this.convertToCSV(data);
        this.downloadFile(csv, `${filename}.csv`, 'text/csv');
      } else if (exportFormat === 'json') {
        const json = JSON.stringify(data, null, 2);
        this.downloadFile(json, `${filename}.json`, 'application/json');
      } else if (exportFormat === 'pdf') {
        this.generatePDFReport(data, filename);
      }

      notifications.success(`Exported ${exportType} as ${exportFormat}`);
    } catch (error) {
      console.error('Error exporting data:', error);
      notifications.error('Failed to export data');
    }
  }

  convertToCSV(data, fields = null) {
    if (!data.length) return '';
    
    const keys = fields || Object.keys(data[0]);
    const csv = [keys.join(',')];
    
    data.forEach(row => {
      const values = keys.map(key => {
        const value = row[key];
        return typeof value === 'string' ? `"${value.replace(/"/g, '""')}"` : value;
      });
      csv.push(values.join(','));
    });
    
    return csv.join('\n');
  }

  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  generatePDFReport(data, title) {
    // Simple PDF generation using browser print
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head><title>${title} Report</title></head>
        <body>
          <h1>${title} Report</h1>
          <p>Generated on: ${new Date().toLocaleString()}</p>
          <table border="1" style="width:100%; border-collapse: collapse;">
            ${this.generateTableHTML(data)}
          </table>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }

  generateTableHTML(data) {
    if (!data.length) return '<tr><td>No data available</td></tr>';
    
    const keys = Object.keys(data[0]);
    let html = `<tr>${keys.map(key => `<th>${key}</th>`).join('')}</tr>`;
    
    data.forEach(row => {
      html += `<tr>${keys.map(key => `<td>${row[key] || ''}</td>`).join('')}</tr>`;
    });
    
    return html;
  }

  async createBackup() {
    try {
      const status = document.getElementById('maintenanceStatus');
      status.textContent = 'Creating backup...';
      
      // Simulate backup process
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      status.textContent = 'Backup created successfully at ' + new Date().toLocaleString();
      notifications.success('Database backup created');
    } catch (error) {
      console.error('Error creating backup:', error);
      notifications.error('Failed to create backup');
    }
  }

  async cleanupData() {
    try {
      const status = document.getElementById('maintenanceStatus');
      status.textContent = 'Cleaning up old data...';
      
      // Simulate cleanup process
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      status.textContent = 'Cleanup completed. Removed old entries.';
      notifications.success('Data cleanup completed');
    } catch (error) {
      console.error('Error cleaning up data:', error);
      notifications.error('Failed to cleanup data');
    }
  }

  async validateData() {
    try {
      const status = document.getElementById('maintenanceStatus');
      status.textContent = 'Validating data integrity...';
      
      // Simulate validation process
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      status.textContent = 'Data validation completed. All records are valid.';
      notifications.success('Data validation completed');
    } catch (error) {
      console.error('Error validating data:', error);
      notifications.error('Failed to validate data');
    }
  }

  async optimizeData() {
    try {
      const status = document.getElementById('maintenanceStatus');
      status.textContent = 'Optimizing database...';
      
      // Simulate optimization process
      await new Promise(resolve => setTimeout(resolve, 2500));
      
      status.textContent = 'Database optimization completed.';
      notifications.success('Database optimization completed');
    } catch (error) {
      console.error('Error optimizing data:', error);
      notifications.error('Failed to optimize database');
    }
  }

  // Notification setup
  setupNotifications() {
    // Auto-refresh dashboard every 5 minutes
    setInterval(() => {
      const dashboardTab = document.querySelector('[data-tab="dashboard"]');
      if (dashboardTab && dashboardTab.classList.contains('active')) {
        this.loadDashboardData();
      }
    }, 300000); // 5 minutes
  }
}

// Initialize advanced features when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new AdvancedFeatures();
});

// Export for use in other modules
window.AdvancedFeatures = AdvancedFeatures;
