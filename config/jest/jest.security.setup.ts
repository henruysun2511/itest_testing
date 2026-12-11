import * as fs from 'node:fs';
import * as path from 'node:path';
import * as dotenv from 'dotenv';

// Use only an object recorded by the local cloud fixture generator.
if (!process.env.EXM_SECURITY_DISPOSABLE_FILE_PATH) {
  const dir = path.resolve(__dirname, '../../fixtures/integration/.local');
  try {
    const fixture = dotenv.parse(fs.readFileSync(path.join(dir, 'fixtures.env')));
    const state = JSON.parse(fs.readFileSync(path.join(dir, 'cloud-state.json'), 'utf8'));
    const objectKey = fixture.EXM_SECURITY_DISPOSABLE_FILE_PATH || fixture.EXM_PARSED_OBJECT_KEY;
    if (state.version === 2 && state.bucket === fixture.EXM_TEST_STORAGE_BUCKET &&
        /^exams\/[0-9a-f-]{36}\.pdf$/i.test(objectKey || '') &&
        Array.isArray(state.keys) && state.keys.includes(objectKey)) {
      process.env.EXM_SECURITY_DISPOSABLE_FILE_PATH = objectKey;
    }
  } catch {
    // The security case reports a missing fixture with setup instructions.
  }
}
