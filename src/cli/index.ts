import { Command } from 'commander';
import pc from 'picocolors';
import fs from 'node:fs';
import path from 'node:path';
import { glob } from 'glob';
import { extractCodeSnippets } from '../scan/extract';
import { ExecutorRegistry } from '../run/executor';
import { assertSnippetOutput } from '../compare/assert';
import { evaluateSnippetAnnotation } from '../config/annotate';

const program = new Command();

program
  .name('doc-check')
  .description('Turn your README code examples into real tests and prevent documentation rot')
  .version('0.1.0')
  .argument('[files...]', 'Markdown file paths or glob patterns to check', ['README.md'])
  .option('-v, --verbose', 'Enable verbose output', false)
  .action(async (files: string[], options: { verbose: boolean }) => {
    console.log(pc.bold(pc.cyan('\n🔍 doc-check: Scanning Documentation Snippets...\n')));

    const matchedFiles: string[] = [];
    for (const pattern of files) {
      const globFiles = await glob(pattern, { nodir: true });
      if (globFiles.length > 0) {
        matchedFiles.push(...globFiles);
      } else if (fs.existsSync(pattern)) {
        matchedFiles.push(pattern);
      }
    }

    const uniqueFiles = Array.from(new Set(matchedFiles));

    if (uniqueFiles.length === 0) {
      console.log(pc.yellow(`ℹ No markdown files found matching pattern(s): ${files.join(', ')}`));
      process.exit(0);
    }

    const registry = new ExecutorRegistry();
    let totalSnippets = 0;
    let passedCount = 0;
    let failedCount = 0;
    let skippedCount = 0;

    for (const file of uniqueFiles) {
      const absPath = path.resolve(file);
      if (!fs.existsSync(absPath)) {
        continue;
      }

      const content = fs.readFileSync(absPath, 'utf8');
      const snippets = extractCodeSnippets(content, file);

      if (snippets.length === 0) {
        if (options.verbose) {
          console.log(pc.gray(`  • ${file}: No doctest snippets found`));
        }
        continue;
      }

      console.log(pc.bold(`📄 ${file} (${snippets.length} doctest snippet(s))`));

      for (const snippet of snippets) {
        totalSnippets++;
        const annotation = evaluateSnippetAnnotation(snippet);

        if (annotation.status === 'skipped') {
          skippedCount++;
          console.log(
            `  ${pc.yellow('⏭ SKIP')} Line ${snippet.startLine}-${snippet.endLine} (${pc.gray(
              annotation.reason || 'skipped'
            )})`
          );
          continue;
        }

        const executor = registry.getExecutor(snippet.language);
        if (!executor) {
          skippedCount++;
          console.log(
            `  ${pc.yellow('⏭ SKIP')} Line ${snippet.startLine}-${snippet.endLine} (${pc.gray(
              `Unsupported language: ${snippet.language}`
            )})`
          );
          continue;
        }

        const execResult = await executor.execute(snippet);
        const assertion = assertSnippetOutput(execResult);

        if (assertion.passed) {
          passedCount++;
          console.log(`  ${pc.green('✔ PASS')} Line ${snippet.startLine}-${snippet.endLine} [${snippet.language}]`);
        } else {
          failedCount++;
          console.log(`  ${pc.red('✖ FAIL')} Line ${snippet.startLine}-${snippet.endLine} [${snippet.language}]`);
          for (const mismatch of assertion.mismatches) {
            console.log(pc.red(`     └─ ${mismatch.message}`));
            if (options.verbose) {
              console.log(pc.gray(`        Expected: ${mismatch.expected}`));
              console.log(pc.gray(`        Actual:   ${mismatch.actual}`));
            }
          }
        }
      }

      console.log('');
    }

    console.log(pc.bold('Summary:'));
    console.log(`  Passed:  ${pc.green(passedCount)}`);
    console.log(`  Failed:  ${failedCount > 0 ? pc.red(failedCount) : pc.gray(failedCount)}`);
    console.log(`  Skipped: ${pc.yellow(skippedCount)}`);
    console.log(`  Total:   ${totalSnippets}\n`);

    if (failedCount > 0) {
      console.log(pc.bold(pc.red('❌ doc-check failed: Documentation code snippets contain errors.\n')));
      process.exit(1);
    } else {
      console.log(pc.bold(pc.green('✅ doc-check passed: All documentation code snippets verified.\n')));
    }
  });

program.parse(process.argv);
