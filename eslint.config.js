// ESLint's rules for all the TypeScript and JavaScript: the frontend, the end-to-end tests and the scripts.
// Formatting is Prettier's job, so eslint-config-prettier comes last and turns off any rule that would argue with it.
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig([
  // Built files, and folders that aren't part of the app
  globalIgnores([
    "**/dist/",
    "**/coverage/",
    "**/.venv/",
    "data/",
    "playwright-report/",
    "test-results/",
    "community_contributions/",
    "course/",
    "docs/",
    ".claude/",
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    // A comment that switches a rule off must still be needed
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: { complexity: ["error", { max: 15 }] },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["scripts/**/*.mjs", "e2e/**/*.ts", "*.{js,ts}", "frontend/*.ts"],
    languageOptions: { globals: globals.node },
  },
  prettier,
]);
