export type ReviewState = {
  repetitions: number;
  easeFactor: number;
  intervalDays: number;
  dueAt: string;
  lastGrade?: number;
};

export function reviewCard(state: ReviewState, grade: number, reviewedAt = new Date()): ReviewState {
  if (!Number.isInteger(grade) || grade < 0 || grade > 5) throw new Error("A avaliação deve estar entre 0 e 5.");
  if (!Number.isFinite(state.easeFactor) || state.easeFactor < 1.3 || state.repetitions < 0 || state.intervalDays < 0) {
    throw new Error("Estado de revisão inválido.");
  }
  const easeFactor = Math.max(1.3, state.easeFactor + (0.1 - (5 - grade) * (0.08 + (5 - grade) * 0.02)));
  const repetitions = grade < 3 ? 0 : state.repetitions + 1;
  const intervalDays = grade < 3 ? 1 : repetitions === 1 ? 1 : repetitions === 2 ? 6 : Math.max(1, Math.round(state.intervalDays * easeFactor));
  const due = new Date(reviewedAt);
  due.setUTCDate(due.getUTCDate() + intervalDays);
  return { repetitions, easeFactor, intervalDays, dueAt: due.toISOString(), lastGrade: grade };
}

export function createReviewState(now = new Date()): ReviewState {
  return { repetitions: 0, easeFactor: 2.5, intervalDays: 0, dueAt: now.toISOString() };
}

export function isReviewDue(state: ReviewState, now = new Date()): boolean {
  const due = Date.parse(state.dueAt);
  return Number.isFinite(due) && due <= now.getTime();
}
