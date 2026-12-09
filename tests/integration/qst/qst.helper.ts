import { useFixture } from '../exm/exm.helper';

export const useQstFixture = () => useFixture('ITQST');
export const examApi = '/exams';

export function createExamBody(examSetId: string, title: string, questionCount = 2) {
  const questions = Array.from({ length: questionCount }, (_, i) => ({
    questionIndex: i + 1,
    questionNumber: i + 1,
    questionText: `Question ${i + 1}`,
    questionType: 'SINGLE_CHOICE',
    options: [{ label: 'A', text: 'Option A' }, { label: 'B', text: 'Option B' }]
  }));
  return {
    title,
    objectKey: `integration/${title}.pdf`,
    examSetId,
    examCodes: ['101'],
    hasEssay: false,
    parsedJson: {
      hasParts: true,
      parts: [{
        partIndex: 1,
        partTitle: 'Part 1',
        partDescription: null,
        questionType: 'SINGLE_CHOICE',
        mediaPlaceholders: [] as string[],
        questionGroups: [{ groupInstruction: 'Select the correct answer', questionIndices: questions.map(q => q.questionIndex), mediaPlaceholders: [] as string[] }],
        questions
      }]
    },
    answers: questions.map(q => ({ questionNumber: q.questionNumber, correctAnswer: ['A'], points: 1, partIndex: 1 }))
  };
}
