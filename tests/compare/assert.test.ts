import { describe, it, expect } from 'vitest';
import { assertSnippetOutput } from '../../src/compare/assert';
import { ExecutionResult } from '../../src/run/executor';
import { ExtractedSnippet } from '../../src/scan/extract';

describe('Output Assertion Engine', () => {
  it('should pass when console output matches expected output', () => {
    const snippet: ExtractedSnippet = {
      id: 'README.md:10',
      filePath: 'README.md',
      startLine: 10,
      endLine: 14,
      language: 'js',
      code: 'console.log("val");',
      isDoctest: true,
      skip: false,
      expectError: false,
      expectedOutputs: [{ line: 12, expected: 'val' }],
    };

    const execResult: ExecutionResult = {
      snippet,
      success: true,
      logs: ['val'],
      executionTimeMs: 5,
    };

    const assertion = assertSnippetOutput(execResult);
    expect(assertion.passed).toBe(true);
  });

  it('should pass when expectError is set and snippet throws error', () => {
    const snippet: ExtractedSnippet = {
      id: 'README.md:20',
      filePath: 'README.md',
      startLine: 20,
      endLine: 22,
      language: 'js',
      code: 'throw new Error("fail");',
      isDoctest: true,
      skip: false,
      expectError: true,
      expectedOutputs: [],
    };

    const execResult: ExecutionResult = {
      snippet,
      success: false,
      logs: [],
      error: new Error('fail'),
      executionTimeMs: 5,
    };

    const assertion = assertSnippetOutput(execResult);
    expect(assertion.passed).toBe(true);
  });
});
