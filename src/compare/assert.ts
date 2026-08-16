import { ExecutionResult } from '../run/executor';

export interface AssertionResult {
  passed: boolean;
  mismatches: Array<{
    expected: string;
    actual: string;
    line?: number;
    message: string;
  }>;
}

export function assertSnippetOutput(execResult: ExecutionResult): AssertionResult {
  const { snippet, success, logs, error, returnValue } = execResult;
  const mismatches: AssertionResult['mismatches'] = [];

  // Handle `expect-error` annotation
  if (snippet.expectError) {
    if (success) {
      mismatches.push({
        expected: 'Error expected during execution',
        actual: 'Snippet executed successfully without throwing an error',
        message: `Expected snippet at line ${snippet.startLine} to fail, but it succeeded.`,
      });
      return { passed: false, mismatches };
    }

    if (snippet.expectedErrorPattern && error) {
      const errorMsg = error.message;
      if (!errorMsg.toLowerCase().includes(snippet.expectedErrorPattern.toLowerCase())) {
        mismatches.push({
          expected: `Error matching pattern "${snippet.expectedErrorPattern}"`,
          actual: errorMsg,
          message: `Error message "${errorMsg}" did not match expected pattern "${snippet.expectedErrorPattern}".`,
        });
        return { passed: false, mismatches };
      }
    }

    return { passed: true, mismatches: [] };
  }

  // If snippet threw an unhandled error and expectError was not set
  if (!success && error) {
    mismatches.push({
      expected: 'Successful execution',
      actual: error.message,
      message: `Snippet at line ${snippet.startLine} threw an unhandled error: ${error.message}`,
    });
    return { passed: false, mismatches };
  }

  // Verify inline output expectation comments (// => expected)
  if (snippet.expectedOutputs.length > 0) {
    const combinedLogs = logs.join('\n').trim();
    const lastReturnValue = returnValue !== undefined ? (typeof returnValue === 'object' ? JSON.stringify(returnValue) : String(returnValue)) : '';

    for (const exp of snippet.expectedOutputs) {
      const expectedClean = exp.expected.trim();
      const matchInLogs = logs.some((log) => normalizeStr(log) === normalizeStr(expectedClean));
      const matchInReturn = normalizeStr(lastReturnValue) === normalizeStr(expectedClean);

      if (!matchInLogs && !matchInReturn) {
        mismatches.push({
          expected: expectedClean,
          actual: combinedLogs || lastReturnValue || '(empty output)',
          line: exp.line,
          message: `Expected output "${expectedClean}" on line ${exp.line}, but got "${combinedLogs || lastReturnValue || '(empty output)'}".`,
        });
      }
    }
  }

  return {
    passed: mismatches.length === 0,
    mismatches,
  };
}

function normalizeStr(str: string): string {
  return str.trim().replace(/^["']|["']$/g, '');
}
