export interface ExtractedSnippet {
  id: string;
  filePath: string;
  startLine: number;
  endLine: number;
  language: string;
  code: string;
  isDoctest: boolean;
  skip: boolean;
  skipReason?: string;
  expectError: boolean;
  expectedErrorPattern?: string;
  expectedOutputs: Array<{ line: number; expected: string }>;
}

export function extractCodeSnippets(markdownContent: string, filePath: string): ExtractedSnippet[] {
  const lines = markdownContent.split('\n');
  const snippets: ExtractedSnippet[] = [];

  let inBlock = false;
  let blockStartLine = 0;
  let blockLanguage = '';
  let blockTagString = '';
  let blockCodeLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      if (!inBlock) {
        // Fence open
        inBlock = true;
        blockStartLine = i + 1;
        const infoStr = line.trim().slice(3).trim();
        const parts = infoStr.split(/\s+/);
        blockLanguage = parts[0] || 'text';
        blockTagString = parts.slice(1).join(' ').toLowerCase();
        blockCodeLines = [];
      } else {
        // Fence close
        inBlock = false;
        const blockEndLine = i + 1;
        const rawCode = blockCodeLines.join('\n');

        const langLower = blockLanguage.toLowerCase();
        const isJsTsLang = ['js', 'jsx', 'ts', 'tsx', 'javascript', 'typescript', 'node'].includes(langLower);
        const hasDoctestTag = blockTagString.includes('doctest') || blockTagString.includes('doc-check');

        // Check if snippet should be processed as doctest
        const isDoctest = (isJsTsLang && hasDoctestTag) || hasDoctestTag;

        if (isDoctest) {
          const skip = blockTagString.includes('skip');
          const skipReasonMatch = blockTagString.match(/skip[:=]\s*["']?([^"'\s]+)["']?/i);
          const skipReason = skipReasonMatch ? skipReasonMatch[1] : undefined;

          const expectError = blockTagString.includes('expect-error');
          const errorPatternMatch = blockTagString.match(/expect-error[:=]\s*["']?([^"'\s]+)["']?/i);
          const expectedErrorPattern = errorPatternMatch ? errorPatternMatch[1] : undefined;

          // Parse expected inline outputs (// => expected)
          const expectedOutputs: Array<{ line: number; expected: string }> = [];
          for (let lIdx = 0; lIdx < blockCodeLines.length; lIdx++) {
            const codeLine = blockCodeLines[lIdx];
            const match = codeLine.match(/\/\/\s*=>\s*(.+)$/);
            if (match) {
              expectedOutputs.push({
                line: blockStartLine + lIdx,
                expected: match[1].trim(),
              });
            }
          }

          snippets.push({
            id: `${filePath}:${blockStartLine}`,
            filePath,
            startLine: blockStartLine,
            endLine: blockEndLine,
            language: blockLanguage,
            code: rawCode,
            isDoctest: true,
            skip,
            skipReason,
            expectError,
            expectedErrorPattern,
            expectedOutputs,
          });
        }
      }
    } else if (inBlock) {
      blockCodeLines.push(line);
    }
  }

  return snippets;
}
