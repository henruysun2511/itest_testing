export const k6Scenarios = {
  smoke: {
    executor: 'constant-vus',
    vus: 5,
    duration: '1m',
  },
  load: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m', target: 100 },
      { duration: '5m', target: 100 },
      { duration: '1m', target: 0 },
    ],
  },
};

export function performanceStages(vus, rampSeconds, steadySeconds, downSeconds) {
  return { executor: 'ramping-vus', startVUs: 0, stages: [
    {duration:rampSeconds+'s', target:vus},
    {duration:steadySeconds+'s', target:vus},
    {duration:downSeconds+'s', target:0}
  ], gracefulRampDown:'0s', gracefulStop:'0s' };
}
