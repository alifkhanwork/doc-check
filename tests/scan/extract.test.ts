import { describe, it, expect } from 'vitest';
import { extractCodeSnippets } from '../../src/scan/extract';

describe('Markdown Snippet Extractor', () => {
  it('should extract js doctest snippets with expected outputs', () => {
    const md = `
# Example Docs

\`\`\`js doctest
const a = 10;
console.log(a);
// => 10
\`\`\`
    `;

    const snippets = extractCodeSnippets(md, 'README.md');
    expect(snippets).toHaveLength(1);
    expect(snippets[0].isDoctest).toBe(true);
    expect(snippets[0].expectedOutputs).toHaveLength(1);
    expect(snippets[0].expectedOutputs[0].expected).toBe('10');
  });

  it('should parse skip and expect-error annotations', () => {
    const md = `
\`\`\`ts doctest skip
console.log("skipped");
\`\`\`

\`\`\`js doctest expect-error
throw new Error("BOOM");
\`\`\`
    `;

    const snippets = extractCodeSnippets(md, 'README.md');
    expect(snippets).toHaveLength(2);
    expect(snippets[0].skip).toBe(true);
    expect(snippets[1].expectError).toBe(true);
  });
});
