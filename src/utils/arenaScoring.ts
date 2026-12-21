/** Чистая арифметика очков арены (тестируемая без React). */

/** Очки за верный ответ спринта: растут вместе со стриком. */
export function sprintGain(streak: number): number {
  return 100 * (streak + 1);
}
