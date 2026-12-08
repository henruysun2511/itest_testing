import http from 'k6/http';
import { check } from 'k6';
import { k6Scenarios } from '../../../../config/k6/scenarios.js';
import { defaultThresholds } from '../../../../config/k6/thresholds.js';

const backendUrl = __ENV.BACKEND_URL || 'http://127.0.0.1:3000/api/v1';

export const options = {
  scenarios: { smoke: k6Scenarios.smoke },
  thresholds: defaultThresholds,
};

export default function () {
  http.setResponseCallback(http.expectedStatuses(401));
  const response = http.get(`${backendUrl}/exam-sessions`);
  check(response, {
    'unauthenticated exam-session request is rejected': (res) => res.status === 401,
  });
}
