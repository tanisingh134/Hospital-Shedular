// Business Rules and Validation System
class BusinessRules {
  constructor() {
    this.rules = {
      doctor: {
        email: { required: true, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Valid email required' },
        name: { required: true, minLength: 2, message: 'Name must be at least 2 characters' },
        speciality: { required: true, minLength: 2, message: 'Speciality is required' }
      },
      patient: {
        patientId: { required: true, pattern: /^[A-Z0-9]{6,12}$/, message: 'Patient ID must be 6-12 alphanumeric characters' },
        name: { required: true, minLength: 2, message: 'Name must be at least 2 characters' },
        contact: { required: true, pattern: /^[\d\s\-\+\(\)]{10,}$/, message: 'Valid contact number required' }
      },
      schedule: {
        patientId: { required: true, message: 'Patient ID is required' },
        doctorId: { required: true, message: 'Doctor email is required' },
        otId: { required: true, pattern: /^OT\d{1,2}$/, message: 'OT ID must be in format OT1, OT2, etc.' },
        dateTime: { required: true, future: true, message: 'Schedule must be in the future' },
        anesthesiaType: { required: true, message: 'Anesthesia type is required' },
        anesthesiologist: { required: true, message: 'Anesthesiologist is required' }
      }
    };
  }

  validate(field, value, type) {
    const rule = this.rules[type]?.[field];
    if (!rule) return { valid: true };

    const errors = [];

    if (rule.required && (!value || value.trim() === '')) {
      errors.push(rule.message || `${field} is required`);
    }

    if (value && rule.pattern && !rule.pattern.test(value)) {
      errors.push(rule.message || `${field} format is invalid`);
    }

    if (value && rule.minLength && value.length < rule.minLength) {
      errors.push(rule.message || `${field} must be at least ${rule.minLength} characters`);
    }

    if (value && rule.future && new Date(value) <= new Date()) {
      errors.push(rule.message || `${field} must be in the future`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  validateForm(formData, type) {
    const errors = {};
    let isValid = true;

    Object.keys(formData).forEach(field => {
      const validation = this.validate(field, formData[field], type);
      if (!validation.valid) {
        errors[field] = validation.errors;
        isValid = false;
      }
    });

    return { isValid, errors };
  }

  showValidationErrors(formId, errors) {
    // Clear previous errors
    document.querySelectorAll(`#${formId} .validation-error`).forEach(el => el.remove());
    document.querySelectorAll(`#${formId} .field-error`).forEach(el => el.classList.remove('field-error'));

    // Show new errors
    Object.keys(errors).forEach(field => {
      const input = document.getElementById(field);
      if (input) {
        input.classList.add('field-error');
        const errorDiv = document.createElement('div');
        errorDiv.className = 'validation-error';
        errorDiv.textContent = errors[field].join(', ');
        input.parentNode.appendChild(errorDiv);
      }
    });
  }

  // Business logic validations
  async validateScheduleConflicts(scheduleData) {
    const conflicts = [];
    
    // Check for OT conflicts
    const otConflicts = await this.checkOTConflicts(scheduleData.otId, scheduleData.dateTime);
    if (otConflicts.length > 0) {
      conflicts.push(`OT ${scheduleData.otId} is already booked at this time`);
    }

    // Check for doctor conflicts
    const doctorConflicts = await this.checkDoctorConflicts(scheduleData.doctorId, scheduleData.dateTime);
    if (doctorConflicts.length > 0) {
      conflicts.push(`Doctor ${scheduleData.doctorId} is already scheduled at this time`);
    }

    // Check for anesthesiologist conflicts
    const anesthesiologistConflicts = await this.checkAnesthesiologistConflicts(scheduleData.anesthesiologist, scheduleData.dateTime);
    if (anesthesiologistConflicts.length > 0) {
      conflicts.push(`Anesthesiologist ${scheduleData.anesthesiologist} is already scheduled at this time`);
    }

    return conflicts;
  }

  async checkOTConflicts(otId, dateTime) {
    // This would check against existing schedules
    // For now, return empty array as mock
    return [];
  }

  async checkDoctorConflicts(doctorId, dateTime) {
    // This would check against existing schedules
    // For now, return empty array as mock
    return [];
  }

  async checkAnesthesiologistConflicts(anesthesiologist, dateTime) {
    // This would check against existing schedules
    // For now, return empty array as mock
    return [];
  }

  // Data integrity checks
  async validateDataIntegrity() {
    const issues = [];

    try {
      // Check for orphaned schedules
      const orphanedSchedules = await this.findOrphanedSchedules();
      if (orphanedSchedules.length > 0) {
        issues.push(`Found ${orphanedSchedules.length} schedules with invalid patient or doctor references`);
      }

      // Check for duplicate patient IDs
      const duplicatePatients = await this.findDuplicatePatients();
      if (duplicatePatients.length > 0) {
        issues.push(`Found ${duplicatePatients.length} duplicate patient IDs`);
      }

      // Check for invalid email formats
      const invalidEmails = await this.findInvalidEmails();
      if (invalidEmails.length > 0) {
        issues.push(`Found ${invalidEmails.length} records with invalid email formats`);
      }

    } catch (error) {
      issues.push(`Error during validation: ${error.message}`);
    }

    return issues;
  }

  async findOrphanedSchedules() {
    // Mock implementation
    return [];
  }

  async findDuplicatePatients() {
    // Mock implementation
    return [];
  }

  async findInvalidEmails() {
    // Mock implementation
    return [];
  }

  // Performance metrics
  calculatePerformanceMetrics(schedules) {
    const metrics = {
      totalSchedules: schedules.length,
      completedSchedules: schedules.filter(s => s.status === 'completed').length,
      cancelledSchedules: schedules.filter(s => s.status === 'cancelled').length,
      postponedSchedules: schedules.filter(s => s.status === 'postponed').length,
      emergencySchedules: schedules.filter(s => s.status === 'emergency').length,
      successRate: 0,
      cancellationRate: 0,
      emergencyRate: 0
    };

    if (metrics.totalSchedules > 0) {
      metrics.successRate = Math.round((metrics.completedSchedules / metrics.totalSchedules) * 100);
      metrics.cancellationRate = Math.round((metrics.cancelledSchedules / metrics.totalSchedules) * 100);
      metrics.emergencyRate = Math.round((metrics.emergencySchedules / metrics.totalSchedules) * 100);
    }

    return metrics;
  }

  // Resource optimization suggestions
  generateOptimizationSuggestions(schedules) {
    const suggestions = [];

    // Check for underutilized OTs
    const otUsage = this.calculateOTUsage(schedules);
    const underutilizedOTs = Object.entries(otUsage)
      .filter(([ot, usage]) => usage < 50)
      .map(([ot, usage]) => `OT ${ot} is only ${usage}% utilized`);

    if (underutilizedOTs.length > 0) {
      suggestions.push({
        type: 'resource_optimization',
        message: 'Consider redistributing schedules to underutilized OTs',
        details: underutilizedOTs
      });
    }

    // Check for peak hours
    const peakHours = this.identifyPeakHours(schedules);
    if (peakHours.length > 0) {
      suggestions.push({
        type: 'scheduling_optimization',
        message: 'Consider spreading schedules to reduce peak hour congestion',
        details: [`Peak hours: ${peakHours.join(', ')}`]
      });
    }

    return suggestions;
  }

  calculateOTUsage(schedules) {
    const otUsage = {};
    schedules.forEach(schedule => {
      const ot = schedule.otId;
      if (!otUsage[ot]) {
        otUsage[ot] = 0;
      }
      otUsage[ot]++;
    });

    // Convert to percentages (mock calculation)
    Object.keys(otUsage).forEach(ot => {
      otUsage[ot] = Math.min(100, otUsage[ot] * 10); // Mock: each schedule = 10% usage
    });

    return otUsage;
  }

  identifyPeakHours(schedules) {
    const hourCounts = {};
    schedules.forEach(schedule => {
      const hour = new Date(schedule.dateTime).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });

    const maxCount = Math.max(...Object.values(hourCounts));
    return Object.entries(hourCounts)
      .filter(([hour, count]) => count === maxCount)
      .map(([hour, count]) => `${hour}:00`);
  }
}

// Initialize business rules
window.businessRules = new BusinessRules();

// Export for use in other modules
window.BusinessRules = BusinessRules;
