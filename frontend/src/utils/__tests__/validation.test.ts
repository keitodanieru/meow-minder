import {
  isValidUrl,
  isValidUrgencyLevel,
  validateTaskCreate,
  validateTaskUpdate
} from '../validation';

describe('validation utilities', () => {
  describe('isValidUrl', () => {
    it('should return true for valid HTTP URLs', () => {
      expect(isValidUrl('http://example.com')).toBe(true);
      expect(isValidUrl('http://www.example.com')).toBe(true);
    });

    it('should return true for valid HTTPS URLs', () => {
      expect(isValidUrl('https://example.com')).toBe(true);
      expect(isValidUrl('https://www.example.com/path')).toBe(true);
    });

    it('should return true for empty string (optional field)', () => {
      expect(isValidUrl('')).toBe(true);
    });

    it('should return false for invalid URLs', () => {
      expect(isValidUrl('not-a-url')).toBe(false);
      expect(isValidUrl('ftp://example.com')).toBe(false);
      expect(isValidUrl('example')).toBe(false);
    });
  });

  describe('isValidUrgencyLevel', () => {
    it('should return true for valid urgency levels', () => {
      expect(isValidUrgencyLevel('catnap')).toBe(true);
      expect(isValidUrgencyLevel('radar')).toBe(true);
      expect(isValidUrgencyLevel('staredown')).toBe(true);
      expect(isValidUrgencyLevel('codered')).toBe(true);
    });

    it('should return false for invalid urgency levels', () => {
      expect(isValidUrgencyLevel('invalid')).toBe(false);
      expect(isValidUrgencyLevel('')).toBe(false);
      expect(isValidUrgencyLevel('CODERED')).toBe(false);
    });
  });

  describe('validateTaskCreate', () => {
    const validTaskData = {
      name: 'Test Task',
      deadline: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
      breakdown: ['Step 1', 'Step 2', 'Step 3'],
      relevantInfo: ['Info 1', 'Info 2', 'Info 3'],
      urgencyLevel: 'radar' as const
    };

    it('should validate a complete valid task', () => {
      const result = validateTaskCreate(validTaskData);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject task without name', () => {
      const result = validateTaskCreate({ ...validTaskData, name: '' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'name')).toBe(true);
    });

    it('should reject task with name too long', () => {
      const result = validateTaskCreate({ ...validTaskData, name: 'a'.repeat(201) });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'name')).toBe(true);
    });

    it('should reject task without deadline', () => {
      const { deadline, ...dataWithoutDeadline } = validTaskData;
      const result = validateTaskCreate(dataWithoutDeadline);
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'deadline')).toBe(true);
    });

    it('should reject task with past deadline', () => {
      const result = validateTaskCreate({
        ...validTaskData,
        deadline: new Date(Date.now() - 86400000).toISOString()
      });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'deadline')).toBe(true);
    });

    it('should reject task with fewer than 3 breakdown steps', () => {
      const result = validateTaskCreate({ ...validTaskData, breakdown: ['Step 1', 'Step 2'] });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'breakdown')).toBe(true);
    });

    it('should reject task with empty breakdown step', () => {
      const result = validateTaskCreate({ ...validTaskData, breakdown: ['Step 1', '', 'Step 3'] });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field.startsWith('breakdown'))).toBe(true);
    });

    it('should reject task with fewer than 3 relevant info fields', () => {
      const result = validateTaskCreate({ ...validTaskData, relevantInfo: ['Info 1', 'Info 2'] });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'relevantInfo')).toBe(true);
    });

    it('should reject task with empty relevant info field', () => {
      const result = validateTaskCreate({ ...validTaskData, relevantInfo: ['Info 1', '', 'Info 3'] });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field.startsWith('relevantInfo'))).toBe(true);
    });

    it('should reject task with invalid URL', () => {
      const result = validateTaskCreate({ ...validTaskData, link: 'not-a-url' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'link')).toBe(true);
    });

    it('should accept task with valid URL', () => {
      const result = validateTaskCreate({ ...validTaskData, link: 'https://example.com' });
      expect(result.isValid).toBe(true);
    });

    it('should reject task with invalid urgency level', () => {
      const result = validateTaskCreate({ ...validTaskData, urgencyLevel: 'invalid' as any });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'urgencyLevel')).toBe(true);
    });
  });

  describe('validateTaskUpdate', () => {
    it('should validate empty update (all fields optional)', () => {
      const result = validateTaskUpdate({});
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate partial update with name', () => {
      const result = validateTaskUpdate({ name: 'Updated Task' });
      expect(result.isValid).toBe(true);
    });

    it('should reject update with empty name', () => {
      const result = validateTaskUpdate({ name: '' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'name')).toBe(true);
    });

    it('should reject update with past deadline', () => {
      const result = validateTaskUpdate({
        deadline: new Date(Date.now() - 86400000)
      });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'deadline')).toBe(true);
    });

    it('should reject update with fewer than 3 breakdown steps', () => {
      const result = validateTaskUpdate({ breakdown: ['Step 1', 'Step 2'] });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'breakdown')).toBe(true);
    });

    it('should reject update with invalid URL', () => {
      const result = validateTaskUpdate({ link: 'not-a-url' });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'link')).toBe(true);
    });

    it('should accept update with valid urgency level', () => {
      const result = validateTaskUpdate({ urgencyLevel: 'codered' });
      expect(result.isValid).toBe(true);
    });

    it('should reject update with invalid urgency level', () => {
      const result = validateTaskUpdate({ urgencyLevel: 'invalid' as any });
      expect(result.isValid).toBe(false);
      expect(result.errors.some(e => e.field === 'urgencyLevel')).toBe(true);
    });
  });
});
