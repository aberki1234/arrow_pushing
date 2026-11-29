// Lint and complexity rules for TypeScript, the user's standard limits
// (see "Code conventions" in ~/.claude/CLAUDE.md): complexity 12, 6 parameters, 40 statements,
// 50 lines per function, 500 lines per file, 100 characters per line, no single-letter names
// except loop indices. Layout is Prettier's job (make format); eslint-config-prettier, last in
// the list, turns off the layout rules that would disagree with it.
import eslint from "@eslint/js";
import eslintConfigPrettier from "eslint-config-prettier";
import sveltePlugin from "eslint-plugin-svelte";
import globals from "globals";
import tseslint from "typescript-eslint";

const sizeAndComplexityRules = {
  complexity: ["error", 12],
  "max-params": ["error", 6],
  "max-statements": ["error", 40],
  "max-lines-per-function": ["error", { max: 50 }],
  "max-lines": ["error", { max: 500 }],
  "id-length": ["error", { min: 2, exceptions: ["i", "j", "k"], properties: "never" }],
};

// Prettier wraps code at 100 characters but cannot split a long string or comment; this rule
// catches those. It must come after eslintConfigPrettier, which would otherwise switch it off.
const lineLengthRule = {
  // Prettier keeps an import of one name on one line however long its path; such lines are exempt.
  "max-len": [
    "error",
    {
      code: 100,
      ignoreUrls: true,
      ignoreRegExpLiterals: true,
      ignorePattern: '^\\s*import (type )?\\{? ?[\\w$]+( as [\\w$]+)?(,)? ?\\}? from "[^"]+";$',
    },
  ],
};

export default tseslint.config(
  {
    ignores: [
      "node_modules",
      // Git worktrees of other working sessions: each is linted in its own checkout.
      ".claude",
      // Local drafting work (gitignored): scripts there are not part of the code base.
      "content/drafts",
      "dist",
      "build",
      "vendor",
      "mockups",
      "docs",
      ".dependency-cruiser.cjs",
    ],
  },
  eslint.configs.recommended,
  {
    files: ["**/*.js"],
    languageOptions: { globals: globals.node },
    rules: sizeAndComplexityRules,
  },
  {
    files: ["**/*.ts"],
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      ...sizeAndComplexityRules,
      "@typescript-eslint/explicit-function-return-type": "error",
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: ["camelCase"] },
        { selector: "variable", format: ["camelCase", "UPPER_CASE"] },
        { selector: "typeLike", format: ["PascalCase"] },
        { selector: "enumMember", format: ["PascalCase"] },
        // JSON keys and library option names are written as they are, e.g. "$schema".
        { selector: "property", modifiers: ["requiresQuotes"], format: null },
        // Names fixed by outside formats: environment variables (UPPER_CASE), GitHub's JSON
        // (repository_dispatch's event_type, the OAuth token and /user answers) and Hono's
        // per-request `Variables`.
        {
          selector: "property",
          format: null,
          filter: {
            // Keys of other services' JSON (GitHub, Google, GitHub Actions) and Hono's Variables.
            regex:
              "^([A-Z][A-Z0-9_]*|event_type|access_token|token_type|avatar_url|id_token|" +
              "expires_in|email_verified|Variables)$",
            match: true,
          },
        },
        { selector: "import", format: ["camelCase", "PascalCase"] },
      ],
    },
  },
  // Svelte components: the same limits and naming, with TypeScript in <script lang="ts">.
  ...sveltePlugin.configs.recommended,
  {
    files: ["**/*.svelte"],
    extends: [...tseslint.configs.strictTypeChecked],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: [".svelte"],
        parser: tseslint.parser,
      },
    },
    rules: {
      ...sizeAndComplexityRules,
      // Inline event handlers in the markup are expressions; functions in <script> need types.
      "@typescript-eslint/explicit-function-return-type": ["error", { allowExpressions: true }],
    },
  },
  eslintConfigPrettier,
  ...sveltePlugin.configs.prettier,
  { rules: lineLengthRule },
);
