import * as vscode from 'vscode';
import * as path from 'path';
import { RepoConfig } from '../config/types';

export class InstallService {
  runInstall(destPath: string, repos: RepoConfig[]): void {
    const commands: string[] = [];

    for (const repo of repos) {
      if (!repo.install?.cmd) { continue; }
      const targetDir = repo.install.dir
        ? path.join(destPath, repo.path, repo.install.dir)
        : path.join(destPath, repo.path);
      commands.push(`cd "${targetDir}" && ${repo.install.cmd}`);
    }

    if (commands.length === 0) { return; }

    const terminal = vscode.window.createTerminal({
      name: 'Workspace Install',
      cwd: destPath,
    });

    terminal.show();
    for (const cmd of commands) {
      terminal.sendText(cmd);
    }
  }
}
