import js from '@eslint/js';
import type { Linter, Rule } from 'eslint';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

// Rules that gate on the type checker. Only src/ is part of the TypeScript project.
const typeCheckedRules: Linter.RulesRecord = {
  '@typescript-eslint/consistent-return': 'error',
  '@typescript-eslint/no-shadow': 'error',
  '@typescript-eslint/no-unsafe-type-assertion': 'error',
  '@typescript-eslint/no-unsafe-return': 'error',
  '@typescript-eslint/no-unsafe-enum-comparison': 'error',
  '@typescript-eslint/no-unnecessary-boolean-literal-compare': 'error',
  '@typescript-eslint/no-unnecessary-condition': 'error',
  '@typescript-eslint/no-confusing-void-expression': 'error',
  '@typescript-eslint/no-non-null-assertion': 'error',
  '@typescript-eslint/non-nullable-type-assertion-style': 'error',
  '@typescript-eslint/restrict-plus-operands': 'error',
  '@typescript-eslint/no-unused-expressions': 'error',
  '@typescript-eslint/no-useless-constructor': 'error',
  '@typescript-eslint/prefer-readonly': 'error',
  '@typescript-eslint/prefer-enum-initializers': 'error',
  '@typescript-eslint/unified-signatures': 'error',
  '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
  '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
  '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
  '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  '@typescript-eslint/member-ordering': 'error',
  '@typescript-eslint/naming-convention': [
    'error',
    { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
    { selector: 'import', format: ['camelCase', 'PascalCase'] },
    {
      selector: 'variable',
      modifiers: ['const'],
      format: ['camelCase', 'PascalCase'],
      leadingUnderscore: 'allow',
    },
    { selector: 'variable', format: ['camelCase'], leadingUnderscore: 'allow' },
    { selector: 'function', format: ['camelCase'] },
    { selector: 'typeLike', format: ['PascalCase'] },
    { selector: 'enumMember', format: ['PascalCase'] },
    { selector: 'property', format: null },
    { selector: 'typeParameter', format: ['PascalCase'] },
  ],
  '@typescript-eslint/no-magic-numbers': [
    'error',
    {
      ignore: [-1, 0, 1, 2],
      ignoreArrayIndexes: true,
      ignoreEnums: true,
      ignoreNumericLiteralTypes: true,
      ignoreReadonlyClassProperties: true,
      ignoreTypeIndexes: true,
      enforceConst: true,
    },
  ],
};

// A ternary is a one-liner: anything longer reads better as if/else.
const singleLineTernary: Rule.RuleModule = {
  meta: { messages: { multiline: 'Keep a ternary on one line or use if/else' } },
  create: (context) => ({
    ConditionalExpression(node) {
      if (node.loc && node.loc.start.line !== node.loc.end.line) {
        context.report({ node, messageId: 'multiline' });
      }
    },
  }),
};
const local = { rules: { 'single-line-ternary': singleLineTernary } };

// Project-wide rules, applied to all TypeScript files.
const baseRules: Linter.RulesRecord = {
  'local/single-line-ternary': 'error',
  'no-nested-ternary': 'error',
  'one-var': ['error', 'never'],
  'no-console': 'error',
  'no-restricted-syntax': [
    'error',
    {
      selector: 'TSEnumDeclaration',
      message: 'Use an `as const` object instead of an enum',
    },
    {
      selector: 'TSAsExpression[expression.object.name=/^(?!Math$)[A-Z]/]',
      message: 'Declare the type explicitly instead of `as` on a constant member',
    },
    {
      selector: 'PropertyDefinition[static=true]',
      message: 'Use a module-level const instead of a static field',
    },
    {
      selector:
        'TSPropertySignature > TSTypeAnnotation > TSUnionType > TSUndefinedKeyword, ' +
        'PropertyDefinition > TSTypeAnnotation > TSUnionType > TSUndefinedKeyword',
      message: 'Use `null` instead of `undefined` in field types',
    },
    {
      selector: 'CatchClause > BlockStatement[body.length=0]',
      message: 'A failure must not be swallowed: handle it, log it, or let it propagate',
    },
    {
      selector: 'SwitchStatement',
      message: 'Use an if/else chain or an object lookup instead of `switch`',
    },
    {
      selector: 'TSTypeReference[typeName.name="Pick"]',
      message: 'Declare the smaller type and compose the larger one from it instead of `Pick`',
    },
  ],
  'id-denylist': ['error', 'rect', 'rects', 'pos', 'cnt', 'coord', 'coords', 'vec', 'mat'],
};

export default tseslint.config(
  {
    ignores: ['dist/', 'node_modules/'],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.ts'],
    plugins: { local },
    extends: [tseslint.configs.strictTypeChecked, tseslint.configs.stylisticTypeChecked],
    languageOptions: {
      globals: globals.browser,
      parserOptions: {
        projectService: true,
      },
    },
    rules: { ...baseRules, ...typeCheckedRules },
  },
  {
    // Expected values in tests are plain numbers, not named constants.
    files: ['src/**/*.test.ts'],
    rules: { '@typescript-eslint/no-magic-numbers': 'off' },
  },
  {
    files: ['**/*.ts'],
    ignores: ['src/**/*.ts'],
    plugins: { local },
    extends: [tseslint.configs.recommended],
    rules: baseRules,
  },
  {
    files: ['scripts/**/*.ts', '*.config.ts'],
    languageOptions: {
      globals: globals.node,
    },
    rules: { 'no-console': 'off' },
  },
  // Must stay last: turns off stylistic rules that conflict with Prettier.
  prettier,
  // Re-enabled after `prettier`, which turns `curly` off.
  {
    rules: { curly: ['error', 'all'] },
  },
);
