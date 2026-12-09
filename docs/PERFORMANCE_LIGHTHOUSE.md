# Lighthouse CI performance cases

PT-PERF001-07 (login and /admin/overview), PT-PERF002-07 (student list, face verification, 40-question takeExam), PT-PERF005-05 (monitor 100 students) are registered in the performance runner.

Run with npm run test:performance -- --case PT-PERF001-07. LHCI CLI is pinned in the runner (@lhci/cli@0.15.1 via npm exec; package installation requires npm registry access if not cached). Install Chromium or set CHROME_PATH. The test uses actual FE login and validates the Zustand auth-storage session, not guessed cookie injection. Use production FE on dedicated localhost/tunnel and actual test backend. One LHCI autorun for each of three fresh fixtures per page avoids measuring previously mutated exam state. Each invocation uses desktop, numberOfRuns=1; the aggregate is three independent runs.

For student camera page provide PERF_LH_FACE_FIXTURE_FILE as a local JSON object with authorized synthetic subjectId, embedding, jpeg and camera Y4M paths. Do not commit media or embeddings. Camera flags apply only to the camera page. The protected takeExam route contains real fixture UUIDs.

The current /admin/overview shows a profile, not the requested statistical dashboard. The runner records expected content failure, excludes invalid runs from median, and does not substitute a different route. Lighthouse metrics are separate from page validity. Median targets are proposed (80 score, 2500 ms LCP, 200 ms TBT, 0.1 CLS). A valid report is not formal SRS acceptance. Raw reports and test session data remain local. No test was executed here.
