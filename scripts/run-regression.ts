// Chạy bộ hồi quy theo suite (smoke | critical | full)
import { loadRegressionSuite, RegressionSuite } from '../tests/regression/regression-runner';

const suite = (process.argv[2] as RegressionSuite) || 'smoke';
const data = loadRegressionSuite(suite);
console.log(`[run-regression] Suite=${data.suite}, total=${data.cases.length}`);
