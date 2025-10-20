import React, { useState, useEffect } from 'react';
import { TaskCreateRequest, UrgencyLevel, URGENCY_LEVELS, Task } from '../types';
import { validateTaskCreate, ValidationResult } from '../utils/validation';
import styles from './TaskForm.module.css';

interface TaskFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (task: TaskCreateRequest) => void;
  isSubmitting?: boolean;
  initialTask?: Task;
}

const TaskForm: React.FC<TaskFormProps> = ({ 
  isOpen, 
  onClose, 
  onSubmit, 
  isSubmitting = false,
  initialTask 
}) => {
  interface FormData {
    name: string;
    deadline: string;
    breakdown: string[];
    relevantInfo: string[];
    link: string;
    urgencyLevel: UrgencyLevel;
  }

  const [formData, setFormData] = useState<FormData>({
    name: '',
    deadline: '',
    breakdown: ['', '', ''],
    relevantInfo: ['', '', ''],
    link: '',
    urgencyLevel: 'radar'
  });

  const [validation, setValidation] = useState<ValidationResult>({
    isValid: true,
    errors: []
  });

  const [touched, setTouched] = useState<Record<string, boolean>>({});

  // Reset form when modal opens/closes or initialTask changes
  useEffect(() => {
    if (isOpen) {
      if (initialTask) {
        // Populate form with existing task data
        setFormData({
          name: initialTask.name,
          deadline: formatDateForInput(initialTask.deadline),
          breakdown: initialTask.breakdown.map(step => step.description),
          relevantInfo: initialTask.relevantInfo,
          link: initialTask.link || '',
          urgencyLevel: initialTask.urgencyLevel
        });
      } else {
        // Reset to empty form
        setFormData({
          name: '',
          deadline: '',
          breakdown: ['', '', ''],
          relevantInfo: ['', '', ''],
          link: '',
          urgencyLevel: 'radar'
        });
      }
      setValidation({ isValid: true, errors: [] });
      setTouched({});
    }
  }, [isOpen, initialTask]);

  // Validate form data whenever it changes
  useEffect(() => {
    const result = validateTaskCreate(formData as Partial<TaskCreateRequest> & { deadline?: string | Date });
    setValidation(result);
  }, [formData]);

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    setTouched(prev => ({
      ...prev,
      [field]: true
    }));
  };

  const handleArrayFieldChange = (
    field: 'breakdown' | 'relevantInfo',
    index: number,
    value: string
  ) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field]?.map((item, i) => i === index ? value : item) || []
    }));
    setTouched(prev => ({
      ...prev,
      [`${field}[${index}]`]: true
    }));
  };

  const addArrayField = (field: 'breakdown' | 'relevantInfo') => {
    setFormData(prev => ({
      ...prev,
      [field]: [...(prev[field] || []), '']
    }));
  };

  const removeArrayField = (field: 'breakdown' | 'relevantInfo', index: number) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field]?.filter((_, i) => i !== index) || []
    }));
  };

  const getFieldError = (fieldName: string) => {
    return validation.errors.find(error => error.field === fieldName);
  };

  const isFieldTouched = (fieldName: string) => {
    return touched[fieldName] || false;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Mark all fields as touched to show validation errors
    const allFields = [
      'name', 'deadline', 'breakdown', 'relevantInfo', 'link', 'urgencyLevel'
    ];
    const newTouched: Record<string, boolean> = {};
    allFields.forEach(field => {
      newTouched[field] = true;
    });
    
    // Also mark array field indices as touched
    formData.breakdown?.forEach((_, index) => {
      newTouched[`breakdown[${index}]`] = true;
    });
    formData.relevantInfo?.forEach((_, index) => {
      newTouched[`relevantInfo[${index}]`] = true;
    });
    
    setTouched(newTouched);

    if (validation.isValid && formData.name && formData.deadline && formData.breakdown && formData.relevantInfo && formData.urgencyLevel) {
      const taskData: TaskCreateRequest = {
        name: formData.name,
        deadline: new Date(formData.deadline),
        breakdown: formData.breakdown,
        relevantInfo: formData.relevantInfo,
        link: formData.link || undefined,
        urgencyLevel: formData.urgencyLevel as UrgencyLevel
      };
      onSubmit(taskData);
    }
  };

  const formatDateForInput = (date: Date | string) => {
    if (!date) return '';
    const d = new Date(date);
    // Adjust for local timezone offset to prevent timezone conversion issues
    const offset = d.getTimezoneOffset();
    const localDate = new Date(d.getTime() - (offset * 60 * 1000));
    return localDate.toISOString().slice(0, 16); // Format for datetime-local input
  };

  // Handle escape key to close modal
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Focus the first input when modal opens
      setTimeout(() => {
        const firstInput = document.getElementById('taskName');
        firstInput?.focus();
      }, 100);
    }
    
    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className={styles.overlay} 
      onClick={onClose}
      role="presentation"
    >
      <div 
        className={styles.modal} 
        onClick={(e) => e.stopPropagation()} 
        role="dialog" 
        aria-labelledby="task-form-title" 
        aria-modal="true"
        aria-describedby="task-form-description"
      >
        <div className={styles.header}>
          <h2 id="task-form-title" className={styles.title}>
            {initialTask ? 'Edit Task' : 'Create New Task'}
          </h2>
          <p id="task-form-description" className="sr-only">
            {initialTask 
              ? 'Edit your task details including name, deadline, urgency level, breakdown steps, and relevant information.' 
              : 'Create a new task by filling in the required fields: task name, deadline, urgency level, at least 3 breakdown steps, and at least 3 relevant information fields.'
            }
          </p>
          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Close task form dialog"
          >
            <span aria-hidden="true">✕</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {/* Task Name */}
          <div className={styles.field}>
            <label htmlFor="taskName" className={styles.label}>
              Task Name <span aria-label="required">*</span>
            </label>
            <input
              id="taskName"
              type="text"
              value={formData.name || ''}
              onChange={(e) => handleInputChange('name', e.target.value)}
              className={`${styles.input} ${
                isFieldTouched('name') && getFieldError('name') ? styles.inputError : ''
              }`}
              placeholder="Enter task name"
              maxLength={200}
              required
              aria-required="true"
              aria-invalid={isFieldTouched('name') && !!getFieldError('name')}
              aria-describedby={isFieldTouched('name') && getFieldError('name') ? 'taskName-error' : undefined}
            />
            {isFieldTouched('name') && getFieldError('name') && (
              <span id="taskName-error" className={styles.errorMessage} role="alert">
                {getFieldError('name')?.message}
              </span>
            )}
          </div>

          {/* Deadline */}
          <div className={styles.field}>
            <label htmlFor="deadline" className={styles.label}>
              Deadline <span aria-label="required">*</span>
            </label>
            <input
              id="deadline"
              type="datetime-local"
              value={formatDateForInput(formData.deadline || '')}
              onChange={(e) => handleInputChange('deadline', e.target.value)}
              className={`${styles.input} ${
                isFieldTouched('deadline') && getFieldError('deadline') ? styles.inputError : ''
              }`}
              min={new Date().toISOString().slice(0, 16)}
              required
              aria-required="true"
              aria-invalid={isFieldTouched('deadline') && !!getFieldError('deadline')}
              aria-describedby={isFieldTouched('deadline') && getFieldError('deadline') ? 'deadline-error' : undefined}
            />
            {isFieldTouched('deadline') && getFieldError('deadline') && (
              <span id="deadline-error" className={styles.errorMessage} role="alert">
                {getFieldError('deadline')?.message}
              </span>
            )}
          </div>

          {/* Urgency Level */}
          <div className={styles.field}>
            <label htmlFor="urgencyLevel" className={styles.label}>
              Urgency Level <span aria-label="required">*</span>
            </label>
            <select
              id="urgencyLevel"
              value={formData.urgencyLevel || 'radar'}
              onChange={(e) => handleInputChange('urgencyLevel', e.target.value)}
              className={`${styles.select} ${
                isFieldTouched('urgencyLevel') && getFieldError('urgencyLevel') ? styles.inputError : ''
              }`}
              required
              aria-required="true"
              aria-invalid={isFieldTouched('urgencyLevel') && !!getFieldError('urgencyLevel')}
              aria-describedby={isFieldTouched('urgencyLevel') && getFieldError('urgencyLevel') ? 'urgencyLevel-error' : undefined}
            >
              {Object.values(URGENCY_LEVELS).map((level) => (
                <option key={level.level} value={level.level}>
                  {level.emoji} {level.label} - {level.description}
                </option>
              ))}
            </select>
            {isFieldTouched('urgencyLevel') && getFieldError('urgencyLevel') && (
              <span id="urgencyLevel-error" className={styles.errorMessage} role="alert">
                {getFieldError('urgencyLevel')?.message}
              </span>
            )}
          </div>

          {/* Task Breakdown */}
          <fieldset className={styles.field}>
            <legend className={styles.label}>
              Task Breakdown <span aria-label="required">*</span> (minimum 3 steps)
            </legend>
            {formData.breakdown?.map((step, index) => (
              <div key={index} className={styles.arrayFieldRow}>
                <label htmlFor={`breakdown-${index}`} className="sr-only">
                  Step {index + 1}
                </label>
                <input
                  id={`breakdown-${index}`}
                  type="text"
                  value={step}
                  onChange={(e) => handleArrayFieldChange('breakdown', index, e.target.value)}
                  className={`${styles.input} ${
                    isFieldTouched(`breakdown[${index}]`) && getFieldError(`breakdown[${index}]`) ? styles.inputError : ''
                  }`}
                  placeholder={`Step ${index + 1}`}
                  maxLength={500}
                  required
                  aria-required="true"
                  aria-invalid={isFieldTouched(`breakdown[${index}]`) && !!getFieldError(`breakdown[${index}]`)}
                  aria-describedby={isFieldTouched(`breakdown[${index}]`) && getFieldError(`breakdown[${index}]`) ? `breakdown-${index}-error` : undefined}
                />
                {formData.breakdown && formData.breakdown.length > 3 && (
                  <button
                    type="button"
                    onClick={() => removeArrayField('breakdown', index)}
                    className={styles.removeButton}
                    aria-label={`Remove step ${index + 1}`}
                  >
                    <span aria-hidden="true">✕</span>
                  </button>
                )}
                {isFieldTouched(`breakdown[${index}]`) && getFieldError(`breakdown[${index}]`) && (
                  <span id={`breakdown-${index}-error`} className={styles.errorMessage} role="alert">
                    {getFieldError(`breakdown[${index}]`)?.message}
                  </span>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => addArrayField('breakdown')}
              className={styles.addButton}
              aria-label="Add another breakdown step"
            >
              <span aria-hidden="true">+</span> Add Step
            </button>
            {isFieldTouched('breakdown') && getFieldError('breakdown') && (
              <span className={styles.errorMessage} role="alert">
                {getFieldError('breakdown')?.message}
              </span>
            )}
          </fieldset>

          {/* Relevant Information */}
          <fieldset className={styles.field}>
            <legend className={styles.label}>
              Relevant Information <span aria-label="required">*</span> (minimum 3 fields)
            </legend>
            {formData.relevantInfo?.map((info, index) => (
              <div key={index} className={styles.arrayFieldRow}>
                <label htmlFor={`relevantInfo-${index}`} className="sr-only">
                  Information field {index + 1}
                </label>
                <textarea
                  id={`relevantInfo-${index}`}
                  value={info}
                  onChange={(e) => handleArrayFieldChange('relevantInfo', index, e.target.value)}
                  className={`${styles.textarea} ${
                    isFieldTouched(`relevantInfo[${index}]`) && getFieldError(`relevantInfo[${index}]`) ? styles.inputError : ''
                  }`}
                  placeholder={`Information field ${index + 1}`}
                  maxLength={1000}
                  rows={2}
                  required
                  aria-required="true"
                  aria-invalid={isFieldTouched(`relevantInfo[${index}]`) && !!getFieldError(`relevantInfo[${index}]`)}
                  aria-describedby={isFieldTouched(`relevantInfo[${index}]`) && getFieldError(`relevantInfo[${index}]`) ? `relevantInfo-${index}-error` : undefined}
                />
                {formData.relevantInfo && formData.relevantInfo.length > 3 && (
                  <button
                    type="button"
                    onClick={() => removeArrayField('relevantInfo', index)}
                    className={styles.removeButton}
                    aria-label={`Remove information field ${index + 1}`}
                  >
                    <span aria-hidden="true">✕</span>
                  </button>
                )}
                {isFieldTouched(`relevantInfo[${index}]`) && getFieldError(`relevantInfo[${index}]`) && (
                  <span id={`relevantInfo-${index}-error`} className={styles.errorMessage} role="alert">
                    {getFieldError(`relevantInfo[${index}]`)?.message}
                  </span>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => addArrayField('relevantInfo')}
              className={styles.addButton}
              aria-label="Add another information field"
            >
              <span aria-hidden="true">+</span> Add Information Field
            </button>
            {isFieldTouched('relevantInfo') && getFieldError('relevantInfo') && (
              <span className={styles.errorMessage} role="alert">
                {getFieldError('relevantInfo')?.message}
              </span>
            )}
          </fieldset>

          {/* Optional Link */}
          <div className={styles.field}>
            <label htmlFor="link" className={styles.label}>
              Related Link (optional)
            </label>
            <input
              id="link"
              type="url"
              value={formData.link || ''}
              onChange={(e) => handleInputChange('link', e.target.value)}
              className={`${styles.input} ${
                isFieldTouched('link') && getFieldError('link') ? styles.inputError : ''
              }`}
              placeholder="https://example.com"
              aria-invalid={isFieldTouched('link') && !!getFieldError('link')}
              aria-describedby={isFieldTouched('link') && getFieldError('link') ? 'link-error' : undefined}
            />
            {isFieldTouched('link') && getFieldError('link') && (
              <span id="link-error" className={styles.errorMessage} role="alert">
                {getFieldError('link')?.message}
              </span>
            )}
          </div>

          {/* Form Actions */}
          <div className={styles.actions}>
            <button
              type="button"
              onClick={onClose}
              className={styles.cancelButton}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.submitButton}
              disabled={!validation.isValid || isSubmitting}
            >
              {isSubmitting 
                ? (initialTask ? 'Updating...' : 'Creating...') 
                : (initialTask ? 'Update Task' : 'Create Task')
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TaskForm;