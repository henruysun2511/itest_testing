import { readFileSync } from 'node:fs';
import type { Answer } from './perf.helper';

type DraftRecord = Answer & { examSessionId: string; studentId: string; timestamp: number };
type SubmitRecord = { examSessionId: string; examAttemptId: string; answerCount: number; answers: Answer[] };

function readJsonLines(file: string): Array<Record<string, unknown>> {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) throw new Error('Expected at least one successful request in ' + file);
  return lines.map((line, index) => {
    try {
      const record = JSON.parse(line);
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Expected a JSON object');
      return record;
    } catch {
      throw new Error(`Invalid JSONL record ${index + 1} in ${file}`);
    }
  });
}

function isAnswer(value: unknown): value is Answer {
  if (value === null || typeof value !== 'object') return false;
  const { questionId, answer, fileUrls } = value as Record<string, unknown>;
  return typeof questionId === 'string' && questionId.length > 0 &&
    (typeof answer === 'string' || answer === null || (Array.isArray(answer) && answer.every((item) => typeof item === 'string'))) &&
    (fileUrls === undefined || (Array.isArray(fileUrls) && fileUrls.every((item) => typeof item === 'string')));
}

export function readDraftRecords(file: string, sessionId: string): DraftRecord[] {
  return readJsonLines(file).map((record, index) => {
    const { studentId, examSessionId, timestamp } = record;
    const time = typeof timestamp === 'number' ? timestamp : typeof timestamp === 'string' ? Date.parse(timestamp) : NaN;
    if (!isAnswer(record) || typeof studentId !== 'string' || !studentId ||
        examSessionId !== sessionId || !Number.isFinite(time)) {
      throw new Error(`Invalid draft record ${index + 1} for session ${sessionId}`);
    }
    return { ...record, studentId, examSessionId, timestamp: time };
  });
}

export function readSubmitRecords(file: string, sessionId: string): SubmitRecord[] {
  return readJsonLines(file).map((record, index) => {
    const { examSessionId, examAttemptId, answerCount, answers } = record;
    if (examSessionId !== sessionId || typeof examAttemptId !== 'string' || !examAttemptId ||
        answerCount !== 40 || !Array.isArray(answers) || answers.length !== answerCount ||
        !answers.every(isAnswer) || new Set(answers.map(({ questionId }) => questionId)).size !== answerCount) {
      throw new Error(`Invalid submission record ${index + 1} for session ${sessionId}; expected 40 distinct answers`);
    }
    return { examSessionId, examAttemptId, answerCount, answers };
  });
}
