import { renderHook } from '@testing-library/react';
import { useCatReminder, getMostUrgentTask, hasUrgentIncompleteTasks, getUrgentTaskCounts } from '../useCatReminder';
import { Task, UrgencyLevel } from '../../types';

// Helper function to create mock tasks
const createMockTask = (
  id: string,
  urgencyLevel: UrgencyLevel,
  completed: boolean = false,
  deadline: Date = new Date()
): Task => ({
  id,
  name: `Task ${id}`,
  deadline,
  urgencyLevel,
  breakdown: [],
  relevantInfo: [],
  completed,
  userId: 'user1',
  createdAt: new Date(),
  updatedAt: new Date()
});

describe('useCatReminder', () => {
  it('should show cat for Code Red incomplete tasks', () => {
    const tasks = [
      createMockTask('1', 'codered', false),
      createMockTask('2', 'radar', false)
    ];

    const { result } = renderHook(() => useCatReminder(tasks));

    expect(result.current.shouldShowCat).toBe(true);
    expect(result.current.urgencyLevel).toBe('codered');
    expect(result.current.urgentTask?.id).toBe('1');
  });

  it('should show cat for Stare Down tasks when no Code Red tasks exist', () => {
    const tasks = [
      createMockTask('1', 'staredown', false),
      createMockTask('2', 'radar', false)
    ];

    const { result } = renderHook(() => useCatReminder(tasks));

    expect(result.current.shouldShowCat).toBe(true);
    expect(result.current.urgencyLevel).toBe('staredown');
    expect(result.current.urgentTask?.id).toBe('1');
  });

  it('should prioritize Code Red over Stare Down tasks', () => {
    const tasks = [
      createMockTask('1', 'staredown', false),
      createMockTask('2', 'codered', false),
      createMockTask('3', 'radar', false)
    ];

    const { result } = renderHook(() => useCatReminder(tasks));

    expect(result.current.shouldShowCat).toBe(true);
    expect(result.current.urgencyLevel).toBe('codered');
    expect(result.current.urgentTask?.id).toBe('2');
  });

  it('should not show cat when no urgent tasks exist', () => {
    const tasks = [
      createMockTask('1', 'radar', false),
      createMockTask('2', 'catnap', false)
    ];

    const { result } = renderHook(() => useCatReminder(tasks));

    expect(result.current.shouldShowCat).toBe(false);
    expect(result.current.urgencyLevel).toBe(null);
    expect(result.current.urgentTask).toBe(null);
  });

  it('should not show cat when urgent tasks are completed', () => {
    const tasks = [
      createMockTask('1', 'codered', true), // completed
      createMockTask('2', 'staredown', true), // completed
      createMockTask('3', 'radar', false)
    ];

    const { result } = renderHook(() => useCatReminder(tasks));

    expect(result.current.shouldShowCat).toBe(false);
    expect(result.current.urgencyLevel).toBe(null);
    expect(result.current.urgentTask).toBe(null);
  });

  it('should not show cat when no tasks exist', () => {
    const tasks: Task[] = [];

    const { result } = renderHook(() => useCatReminder(tasks));

    expect(result.current.shouldShowCat).toBe(false);
    expect(result.current.urgencyLevel).toBe(null);
    expect(result.current.urgentTask).toBe(null);
  });

  it('should update when tasks change', () => {
    let tasks = [createMockTask('1', 'radar', false)];

    const { result, rerender } = renderHook(() => useCatReminder(tasks));

    // Initially no urgent tasks
    expect(result.current.shouldShowCat).toBe(false);

    // Add urgent task
    tasks = [...tasks, createMockTask('2', 'codered', false)];
    rerender();

    expect(result.current.shouldShowCat).toBe(true);
    expect(result.current.urgencyLevel).toBe('codered');
  });
});

describe('getMostUrgentTask', () => {
  it('should return Code Red task when available', () => {
    const tasks = [
      createMockTask('1', 'radar', false),
      createMockTask('2', 'codered', false),
      createMockTask('3', 'staredown', false)
    ];

    const result = getMostUrgentTask(tasks);
    expect(result?.id).toBe('2');
    expect(result?.urgencyLevel).toBe('codered');
  });

  it('should return Stare Down task when no Code Red exists', () => {
    const tasks = [
      createMockTask('1', 'radar', false),
      createMockTask('2', 'staredown', false),
      createMockTask('3', 'catnap', false)
    ];

    const result = getMostUrgentTask(tasks);
    expect(result?.id).toBe('2');
    expect(result?.urgencyLevel).toBe('staredown');
  });

  it('should return task with earliest deadline within same urgency level', () => {
    const today = new Date();
    const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
    const dayAfter = new Date(today.getTime() + 48 * 60 * 60 * 1000);

    const tasks = [
      createMockTask('1', 'codered', false, dayAfter),
      createMockTask('2', 'codered', false, tomorrow),
      createMockTask('3', 'codered', false, today)
    ];

    const result = getMostUrgentTask(tasks);
    expect(result?.id).toBe('3'); // Earliest deadline
  });

  it('should ignore completed tasks', () => {
    const tasks = [
      createMockTask('1', 'codered', true), // completed
      createMockTask('2', 'staredown', false)
    ];

    const result = getMostUrgentTask(tasks);
    expect(result?.id).toBe('2');
    expect(result?.urgencyLevel).toBe('staredown');
  });

  it('should return null when no incomplete tasks exist', () => {
    const tasks = [
      createMockTask('1', 'codered', true),
      createMockTask('2', 'staredown', true)
    ];

    const result = getMostUrgentTask(tasks);
    expect(result).toBe(null);
  });
});

describe('hasUrgentIncompleteTasks', () => {
  it('should return true for Code Red incomplete tasks', () => {
    const tasks = [createMockTask('1', 'codered', false)];
    expect(hasUrgentIncompleteTasks(tasks)).toBe(true);
  });

  it('should return true for Stare Down incomplete tasks', () => {
    const tasks = [createMockTask('1', 'staredown', false)];
    expect(hasUrgentIncompleteTasks(tasks)).toBe(true);
  });

  it('should return false for non-urgent tasks', () => {
    const tasks = [
      createMockTask('1', 'radar', false),
      createMockTask('2', 'catnap', false)
    ];
    expect(hasUrgentIncompleteTasks(tasks)).toBe(false);
  });

  it('should return false for completed urgent tasks', () => {
    const tasks = [
      createMockTask('1', 'codered', true),
      createMockTask('2', 'staredown', true)
    ];
    expect(hasUrgentIncompleteTasks(tasks)).toBe(false);
  });
});

describe('getUrgentTaskCounts', () => {
  it('should count urgent incomplete tasks correctly', () => {
    const tasks = [
      createMockTask('1', 'codered', false),
      createMockTask('2', 'codered', false),
      createMockTask('3', 'staredown', false),
      createMockTask('4', 'codered', true), // completed
      createMockTask('5', 'radar', false) // not urgent
    ];

    const result = getUrgentTaskCounts(tasks);
    expect(result.codeRed).toBe(2);
    expect(result.stareDown).toBe(1);
  });

  it('should return zero counts when no urgent tasks exist', () => {
    const tasks = [
      createMockTask('1', 'radar', false),
      createMockTask('2', 'catnap', false)
    ];

    const result = getUrgentTaskCounts(tasks);
    expect(result.codeRed).toBe(0);
    expect(result.stareDown).toBe(0);
  });
});