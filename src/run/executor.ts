import vm from 'node:vm';
import { ExtractedSnippet } from '../scan/extract';

export interface ExecutionResult {
  snippet: ExtractedSnippet;
  success: boolean;
  logs: string[];
  returnValue?: any;
  error?: Error;
  executionTimeMs: number;
}

export interface SnippetExecutor {
  language: string;
  supports(language: string): boolean;
  execute(snippet: ExtractedSnippet): Promise<ExecutionResult>;
}

/**
 * Node.js VM Executor for JavaScript / TypeScript snippets.
 */
export class NodeJsSnippetExecutor implements SnippetExecutor {
  language = 'js/ts';

  supports(language: string): boolean {
    const norm = language.toLowerCase();
    return ['js', 'jsx', 'ts', 'tsx', 'javascript', 'typescript', 'node'].includes(norm);
  }

  async execute(snippet: ExtractedSnippet): Promise<ExecutionResult> {
    const startTime = Date.now();
    const logs: string[] = [];

    const customConsole = {
      log: (...args: any[]) => logs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
      info: (...args: any[]) => logs.push(args.map((a) => String(a)).join(' ')),
      warn: (...args: any[]) => logs.push(args.map((a) => String(a)).join(' ')),
      error: (...args: any[]) => logs.push(args.map((a) => String(a)).join(' ')),
    };

    const sandbox = {
      console: customConsole,
      require: require,
      module: { exports: {} },
      exports: {},
      process: process,
      Buffer: Buffer,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
    };

    const context = vm.createContext(sandbox);

    try {
      // Strip TS annotations or use basic evaluation for JS/TS snippet
      const cleanCode = stripTypeScriptSimple(snippet.code);
      const script = new vm.Script(cleanCode, {
        filename: snippet.filePath,
        lineOffset: snippet.startLine - 1,
      });

      const result = script.runInContext(context, { timeout: 5000 });
      const executionTimeMs = Date.now() - startTime;

      return {
        snippet,
        success: true,
        logs,
        returnValue: result,
        executionTimeMs,
      };
    } catch (err: any) {
      const executionTimeMs = Date.now() - startTime;

      return {
        snippet,
        success: false,
        logs,
        error: err instanceof Error ? err : new Error(String(err)),
        executionTimeMs,
      };
    }
  }
}

/**
 * Strips basic TypeScript type annotations for VM execution.
 */
function stripTypeScriptSimple(code: string): string {
  return code
    .replace(/:\s*(string|number|boolean|any|void|object|unknown|never|Record<[^>]+>|Array<[^>]+>|[\w\d_]+\[\])/g, '')
    .replace(/interface\s+[\w\d_]+\s*\{[^}]*\}/g, '')
    .replace(/type\s+[\w\d_]+\s*=\s*[^;]+;/g, '');
}

/**
 * Registry for pluggable executors (Node.js, Python, etc.)
 */
export class ExecutorRegistry {
  private executors: SnippetExecutor[] = [];

  constructor() {
    this.register(new NodeJsSnippetExecutor());
  }

  public register(executor: SnippetExecutor): void {
    this.executors.push(executor);
  }

  public getExecutor(language: string): SnippetExecutor | undefined {
    return this.executors.find((e) => e.supports(language));
  }
}
