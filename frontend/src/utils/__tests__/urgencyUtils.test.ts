import {
  calculateUrgencyLevel,
  getUrgencyLevelInfo,
  getUrgencyLevelsInOrder,
  compareUrgencyLevels,
  filterTasksByUrgency,
  getUrgencyLevelCounts
} from '../urgencyUtils';
import { UrgencyLevel } from '../../types';

describe('urgencyUtils', () => {
  describe('calculateUrgencyLevel', () => {
    const baseDate = new Date('2024-01-15T12:00:00Z');

    it('should return codered for overdue tasks', () => {
      const deadline = new Date('2024-01-15T11:00:00Z');
      expect(calculateUrgencyLevel(deadline, baseDate)).toBe('codered');
    });

    it('should return codered for tasks within 6 hours', () => {
      const deadline = new Date('2024-01-15T17:00:00Z');
      expect(calculateUrgencyLevel(deadline, baseDate)).toBe('codered');
    });

    it('should return staredown for tasks within 24 hours', () => {
      const deadline = new Date('2024-01-16T10:00:00Z');
      expect(calculateUrgencyLevel(deadline, baseDate)).toBe('staredown');
    });

    it('should return radar for tasks within 48 hours', () => {
      const deadline = new Date('2024-01-17T10:00:00Z');
      expect(calculateUrgencyLevel(deadline, baseDate)).toBe('radar');
    });

    it('should return catnap for tasks more than 48 hours away', () => {
      const deadline = new Date('2024-01-20T12:00:00Z');
      expect(calculateUrgencyLevel(deadline, baseDate)).toBe('catnap');
    });
  });

  describe('getUrgencyLevelInfo', () => {
    it('should return correct info for codered', () => {
      const info = getUrgencyLevelInfo('codered');
      expect(info.label).toContain('Code Red');
      expect(info.emoji).toBe('🐱🔥');
    });

    it('should return correct info for all levels', () => {
      const levels: UrgencyLevel[] = ['catnap', 'radar', 'staredown', 'codered'];
      levels.forEach(level => {
        const info = getUrgencyLevelInfo(level);
        expect(info).toHaveProperty('label');
        expect(info).toHaveProperty('emoji');
        expect(info).toHaveProperty('color');
      });
    });
  });

  describe('getUrgencyLevelsInOrder', () => {
    it('should return urgency levels in priority order', () => {
      const order = getUrgencyLevelsInOrder();
      expect(order).toEqual(['codered', 'staredown', 'radar', 'catnap']);
    });
  });

  describe('compareUrgencyLevels', () => {
    it('should sort codered before staredown', () => {
      expect(compareUrgencyLevels('codered', 'staredown')).toBeLessThan(0);
    });

    it('should sort staredown before radar', () => {
      expect(compareUrgencyLevels('staredown', 'radar')).toBeLessThan(0);
    });

    it('should sort radar before catnap', () => {
      expect(compareUrgencyLevels('radar', 'catnap')).toBeLessThan(0);
    });

    it('should return 0 for same levels', () => {
      expect(compareUrgencyLevels('codered', 'codered')).toBe(0);
    });
  });

  describe('filterTasksByUrgency', () => {
    const mockTasks = [
      { id: '1', urgencyLevel: 'codered' as UrgencyLevel },
      { id: '2', urgencyLevel: 'staredown' as UrgencyLevel },
      { id: '3', urgencyLevel: 'radar' as UrgencyLevel },
      { id: '4', urgencyLevel: 'codered' as UrgencyLevel }
    ];

    it('should return all tasks when filter is "all"', () => {
      const result = filterTasksByUrgency(mockTasks, 'all');
      expect(result).toHaveLength(4);
    });

    it('should filter tasks by codered urgency', () => {
      const result = filterTasksByUrgency(mockTasks, 'codered');
      expect(result).toHaveLength(2);
      expect(result.every(t => t.urgencyLevel === 'codered')).toBe(true);
    });

    it('should filter tasks by staredown urgency', () => {
      const result = filterTasksByUrgency(mockTasks, 'staredown');
      expect(result).toHaveLength(1);
      expect(result[0].urgencyLevel).toBe('staredown');
    });

    it('should return empty array when no tasks match', () => {
      const result = filterTasksByUrgency(mockTasks, 'catnap');
      expect(result).toHaveLength(0);
    });
  });

  describe('getUrgencyLevelCounts', () => {
    it('should count tasks by urgency level', () => {
      const mockTasks = [
        { urgencyLevel: 'codered' as UrgencyLevel },
        { urgencyLevel: 'staredown' as UrgencyLevel },
        { urgencyLevel: 'codered' as UrgencyLevel },
        { urgencyLevel: 'radar' as UrgencyLevel }
      ];

      const counts = getUrgencyLevelCounts(mockTasks);
      expect(counts.codered).toBe(2);
      expect(counts.staredown).toBe(1);
      expect(counts.radar).toBe(1);
      expect(counts.catnap).toBe(0);
    });

    it('should return zero counts for empty array', () => {
      const counts = getUrgencyLevelCounts([]);
      expect(counts.codered).toBe(0);
      expect(counts.staredown).toBe(0);
      expect(counts.radar).toBe(0);
      expect(counts.catnap).toBe(0);
    });
  });
});
