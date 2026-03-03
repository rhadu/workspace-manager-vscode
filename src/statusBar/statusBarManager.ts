import * as vscode from 'vscode';
import * as path from 'path';
import { WorkspaceJsonConfig } from '../config/types';

export class StatusBarManager {
  private statusBarItem: vscode.StatusBarItem;

  constructor() {
    this.statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Left,
      100
    );
    this.statusBarItem.command = 'workspaceManager.switch';
    this.statusBarItem.tooltip = 'Click to switch workspace';
  }

  update(wsName: string, rootPath: string, config: WorkspaceJsonConfig): void {
    const taskName = this.extractTaskName(rootPath, config.name);

    if (taskName) {
      this.statusBarItem.text = `$(git-branch) ${wsName}/${taskName}`;
    } else {
      this.statusBarItem.text = `$(git-branch) ${wsName} (source)`;
    }

    this.statusBarItem.show();
  }

  private extractTaskName(rootPath: string, wsName: string): string | null {
    const dirName = path.basename(rootPath);
    const prefix = `${wsName}-`;
    if (dirName.startsWith(prefix)) {
      return dirName.slice(prefix.length);
    }
    return null;
  }

  dispose(): void {
    this.statusBarItem.dispose();
  }
}
