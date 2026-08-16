import { describe, it, expect } from 'vitest';
import { NodeJsSnippetExecutor } from '../../src/run/executor';
import { ExtractedSnippet } from '../../src/scan/extract';

describe('NodeJsSnippetExecutor', () => {
  it('should execute JS snippet and capture console logs', async () => {
    const executor = new NodeJsSnippetExecutor();

    const snippet: ExtractedSnippet = {
      id: 'README.md:5',
      filePath: 'README.md',
      startLine: 5,
      endLine: 8,
      language: 'js',
      code: 'console.log("Hello doc-check!");',
      isDoctest: true,
      skip: false,
      expectError: false,
      expectedOutputs: [],
    };

    const res = await executor.execute(snippet);
    expect(res.success).toBe(true);
    expect(res.logs).toContain('Hello doc-check!');
  });
});
