import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export class GitService {
  async worktreeAdd(
    repoPath: string,
    destPath: string,
    branchName: string,
    baseBranch: string
  ): Promise<void> {
    try {
      // Try creating with new branch
      await execFileAsync('git', [
        '-C', repoPath,
        'worktree', 'add',
        destPath,
        '-b', branchName,
        baseBranch,
      ]);
    } catch (err: any) {
      // Branch might already exist, try reusing it
      if (err.stderr?.includes('already exists')) {
        await execFileAsync('git', [
          '-C', repoPath,
          'worktree', 'add',
          destPath,
          branchName,
        ]);
      } else {
        throw err;
      }
    }
  }

  async worktreeRemove(repoPath: string, worktreePath: string): Promise<void> {
    try {
      await execFileAsync('git', [
        '-C', repoPath,
        'worktree', 'remove',
        worktreePath,
        '--force',
      ]);
    } catch {
      // Ignore errors on removal
    }
  }

  async deleteBranch(repoPath: string, branchName: string): Promise<void> {
    try {
      await execFileAsync('git', [
        '-C', repoPath,
        'branch', '-D',
        branchName,
      ]);
    } catch {
      // Ignore if branch doesn't exist
    }
  }

  async getCurrentBranch(repoPath: string): Promise<string> {
    try {
      const { stdout } = await execFileAsync('git', [
        '-C', repoPath,
        'branch', '--show-current',
      ]);
      return stdout.trim();
    } catch {
      return '?';
    }
  }

  async getLocalBranches(repoPath: string): Promise<string[]> {
    try {
      const { stdout } = await execFileAsync('git', [
        '-C', repoPath,
        'branch', '--format=%(refname:short)',
      ]);
      return stdout.trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
  }

  isGitRepo(dirPath: string): boolean {
    const { existsSync } = require('fs');
    const path = require('path');
    return existsSync(path.join(dirPath, '.git'));
  }
}
