module.exports = {
  ci: {
    collect: {
      url: [process.env.FRONTEND_URL || 'http://localhost:3001/auth/login'],
      numberOfRuns: 1,
    },
    assert: {
      assertions: {
        'categories:performance': ['warn', { minScore: 0.8 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: './reports/performance/lighthouse',
    },
  },
};
