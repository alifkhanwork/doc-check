import { ExtractedSnippet } from '../scan/extract';

export interface SnippetAnnotationSummary {
  snippet: ExtractedSnippet;
  status: 'run' | 'skipped' | 'expect-error';
  reason?: string;
}

export function evaluateSnippetAnnotation(snippet: ExtractedSnippet): SnippetAnnotationSummary {
  if (snippet.skip) {
    return {
      snippet,
      status: 'skipped',
      reason: snippet.skipReason || 'Tagged with skip annotation',
    };
  }

  if (snippet.expectError) {
    return {
      snippet,
      status: 'expect-error',
      reason: snippet.expectedErrorPattern ? `Expected error pattern: ${snippet.expectedErrorPattern}` : 'Tagged with expect-error',
    };
  }

  return {
    snippet,
    status: 'run',
  };
}
