import { randomUUID } from 'node:crypto';
import { assertLocal } from '../ses/ses.helper';
import type { ResFixture } from './res.helper';

type ResultFault = { operation: 'UPDATE'; resultId: string } | { operation: 'INSERT'; examAttemptId: string };

export async function withResultWriteFailure<T>(fixture: ResFixture, fault: ResultFault, run: () => Promise<T>) {
  assertLocal();
  const isUpdate = fault.operation === 'UPDATE';
  const target = isUpdate
    ? await fixture.db.result.findUniqueOrThrow({
        where: { resultId: fault.resultId },
        include: { examAttempt: { include: { examSession: true } } },
      }).then(({ examAttempt }) => examAttempt.examSession)
    : await fixture.db.examAttempt.findUniqueOrThrow({
        where: { examAttemptId: fault.examAttemptId },
        include: { examSession: true },
      }).then(({ examSession }) => examSession);
  const id = isUpdate ? fault.resultId : fault.examAttemptId;
  if (!target.examSessionCode.startsWith(fixture.prefix + '-') || !/^[a-f0-9-]{36}$/i.test(id)) {
    throw new Error('RES fault injection requires a row owned by the current test');
  }

  const name = 'itres_' + randomUUID().replace(/-/g, '');
  const column = isUpdate ? 'result_id' : 'exam_attempt_id';
  await fixture.db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`
      CREATE FUNCTION "${name}"() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'RES integration test: forced result write failure';
      END;
      $$
    `);
    await tx.$executeRawUnsafe(`
      CREATE TRIGGER "${name}" BEFORE ${fault.operation} ON "results"
      FOR EACH ROW WHEN (NEW."${column}" = '${id}') EXECUTE FUNCTION "${name}"()
    `);
  });

  try {
    return await run();
  } finally {
    await fixture.db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`DROP TRIGGER "${name}" ON "results"`);
      await tx.$executeRawUnsafe(`DROP FUNCTION "${name}"()`);
    });
  }
}
