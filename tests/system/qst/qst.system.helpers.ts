import type { Page } from '@playwright/test';

export function questionDraft(questionCount = 1) {
  const questions = Array.from({ length: questionCount }, (_, index) => ({
    questionIndex: index + 1,
    questionText: `System question ${index + 1}`,
    questionType: 'SINGLE_CHOICE',
    options: [
      { label: 'A', text: 'Answer A' }, { label: 'B', text: 'Answer B' },
      { label: 'C', text: 'Answer C' }, { label: 'D', text: 'Answer D' },
    ],
    mediaPlaceholders: [],
  }));
  return {
    hasParts: true,
    parts: [{
      partIndex: 1,
      partTitle: 'Part 1',
      partDescription: '',
      questionType: 'SINGLE_CHOICE',
      mediaPlaceholders: [],
      questionGroups: [{ groupInstruction: 'Test group instruction', questionIndices: questions.map(q => q.questionIndex), mediaPlaceholders: [] }],
      questions,
    }],
  };
}

export async function installParsedDraft(page: Page, questionCount = 1) {
  await page.addInitScript((draft) => {
    window.sessionStorage.setItem('sampleData1', JSON.stringify(draft));
  }, questionDraft(questionCount));
}

export const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jQioAAAAASUVORK5CYII=', 'base64');
export const tinyPdf = {
  name: 'system-fixture.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n%%EOF', 'ascii'),
};
