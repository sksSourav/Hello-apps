# Tests of the AI course

They open the course in Chrome with [Playwright](https://playwright.dev), use every animation as a reader would, and print
page errors, text that does not fit, and whether each animation reaches its goal.

```bash
npm install --no-save playwright && npx playwright install chromium   # once, in the repo's folder
mkdir -p /tmp/shots                                                   # screenshots go here
(cd Hello-AI-Learning && python3 -m http.server 8123) &
node scripts/ai-course-tests/test.cjs phone      # or desktop: layout of the teen route's 16 chapters
node scripts/ai-course-tests/goals.cjs           # the 16 animations of the teen route, Today's five, the order game
node scripts/ai-course-tests/goals2.cjs          # 14 more animations
node scripts/ai-course-tests/goals3.cjs          # the 16 short step-throughs
```

Good is `errors []` at the end and `GOAL true` on every chapter line.
