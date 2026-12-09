import { useFixture } from '../exm/exm.helper';

export const useQstFixture = () => useFixture('ITQST');
export const examApi = '/exams';

export { createExamBody } from '@helpers/integration/exam-payload.helper';
