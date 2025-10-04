import { UrgencyLevel, URGENCY_LEVELS } from '../types';

/**
 * Calculates urgency level based on deadline and current date
 * @param deadline - The task deadline
 * @param currentDate - Current date (defaults to now)
 * @returns The calculated urgency level
 */
export function calculateUrgencyLevel(
  deadline: Date,
  currentDate: Date = new Date()
): UrgencyLevel {
  const deadlineTime = new Date(deadline).getTime();
  const currentTime = currentDate.getTime();
  const timeDiff = deadlineTime - currentTime;
  
  // Convert to days
  const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
  
  // Urgency level assignment logic
  if (daysDiff < 0) {
    // Overdue tasks are always Code Red
    return 'codered';
  } else if (daysDiff <= 1) {
    // Due today or tomorrow - Code Red
    return 'codered';
  } else if (daysDiff <= 3) {
    // Due within 3 days - Stare Down
    return 'staredown';
  } else if (daysDiff <= 7) {
    // Due within a week - On your Radar
    return 'radar';
  } else {
    // More than a week away - Catnap
    return 'catnap';
  }
}

/**
 * Gets urgency level information including display properties
 * @param level - The urgency level
 * @returns Urgency level information object
 */
export function getUrgencyLevelInfo(level: UrgencyLevel) {
  return URGENCY_LEVELS[level];
}

/**
 * Gets all urgency levels in priority order (highest to lowest)
 * @returns Array of urgency levels in priority order
 */
export function getUrgencyLevelsInOrder(): UrgencyLevel[] {
  return ['codered', 'staredown', 'radar', 'catnap'];
}

/**
 * Compares two urgency levels for sorting (highest priority first)
 * @param a - First urgency level
 * @param b - Second urgency level
 * @returns Comparison result for sorting
 */
export function compareUrgencyLevels(a: UrgencyLevel, b: UrgencyLevel): number {
  const order = getUrgencyLevelsInOrder();
  return order.indexOf(a) - order.indexOf(b);
}

/**
 * Filters tasks by urgency level
 * @param tasks - Array of tasks to filter
 * @param urgencyFilter - Urgency level to filter by, or 'all' for no filter
 * @returns Filtered array of tasks
 */
export function filterTasksByUrgency<T extends { urgencyLevel: UrgencyLevel }>(
  tasks: T[],
  urgencyFilter: UrgencyLevel | 'all'
): T[] {
  if (urgencyFilter === 'all') {
    return tasks;
  }
  
  return tasks.filter(task => task.urgencyLevel === urgencyFilter);
}

/**
 * Gets the count of tasks for each urgency level
 * @param tasks - Array of tasks to count
 * @returns Object with counts for each urgency level
 */
export function getUrgencyLevelCounts<T extends { urgencyLevel: UrgencyLevel }>(
  tasks: T[]
): Record<UrgencyLevel, number> {
  const counts: Record<UrgencyLevel, number> = {
    catnap: 0,
    radar: 0,
    staredown: 0,
    codered: 0
  };
  
  tasks.forEach(task => {
    counts[task.urgencyLevel]++;
  });
  
  return counts;
}