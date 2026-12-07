// Every hook must run on every render, in the same order.
//
// The Family Kitchen page declared a useState below `if (loading) return`, so
// the loading render called one hook fewer than the loaded render. React threw
// "Rendered more hooks than during the previous render" and every Kitchen
// crashed to "Something didn't cook right" the moment its data arrived — for
// three months, because nothing ran the rule that would have caught it.
//
// The project's full lint has hundreds of unrelated `any` errors, so it can't
// gate the build. This runs only rules-of-hooks, which has no tolerable
// violations, and fails the build on the first one.
import { ESLint } from 'eslint';
import tsParser from '@typescript-eslint/parser';
import reactHooks from 'eslint-plugin-react-hooks';

const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [{
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error' },
  }],
});

const results = await eslint.lintFiles(['app', 'components', 'lib']);
const bad = results.flatMap(r => r.messages
  .filter(m => m.ruleId === 'react-hooks/rules-of-hooks' || m.fatal)
  .map(m => `${r.filePath.replace(process.cwd() + '/', '')}:${m.line}  ${m.message}`));

if (bad.length) {
  console.error(`✗ hooks order — ${bad.length} violation(s):\n  ` + bad.join('\n  '));
  process.exit(1);
}
console.log(`✓ hooks order — ${results.length} files, no conditional hooks`);
