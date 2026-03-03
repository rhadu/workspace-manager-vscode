import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { WorkspaceConfigService } from '../config/workspaceConfig';
import { GitService } from '../services/gitService';
import { WorkspaceScanner } from '../services/workspaceScanner';
import { WorkspaceTreeProvider } from '../providers/workspaceTreeProvider';

export async function removeWorkspaceCommand(
  configService: WorkspaceConfigService,
  gitService: GitService,
  scanner: WorkspaceScanner,
  treeProvider: WorkspaceTreeProvider
): Promise<void> {
  const result = await configService.findWorkspaceConfig();
  if (!result) {
    vscode.window.showErrorMessage('No .workspace.json found.');
    return;
  }

  const { config, rootPath } = result;
  const workspaces = await scanner.scanWorkspaces();
  const copies = workspaces.filter((w) => !w.isSource);

  if (copies.length === 0) {
    vscode.window.showInformationMessage('No workspace copies to remove.');
    return;
  }

  // Pick workspace to remove
  const items = copies.map((ws) => ({
    label: ws.name,
    description: ws.path,
    detail: ws.repos.map((r) => `${r.path} → ${r.branch}`).join(', '),
    ws,
  }));

  const pick = await vscode.window.showQuickPick(items, {
    placeHolder: 'Select workspace to remove',
    title: 'Remove Workspace',
  });
  if (!pick) { return; }

  // Confirm
  const confirm = await vscode.window.showWarningMessage(
    `Remove workspace "${pick.label}"? This will delete ${pick.ws.path}`,
    { modal: true },
    'Remove',
    'Remove + Delete Branches'
  );
  if (!confirm) { return; }

  const deleteBranches = confirm === 'Remove + Delete Branches';

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `Removing workspace "${pick.label}"`,
      cancellable: false,
    },
    async (progress) => {
      for (const repo of config.repos) {
        const repoSource = path.join(rootPath, repo.path);
        const repoDest = path.join(pick.ws.path, repo.path);

        if (gitService.isGitRepo(repoSource)) {
          // Get branch name before removing
          let branch: string | undefined;
          if (deleteBranches) {
            branch = await gitService.getCurrentBranch(repoDest);
          }

          progress.report({ message: `Removing worktree: ${repo.path}...` });
          await gitService.worktreeRemove(repoSource, repoDest);

          if (deleteBranches && branch && branch !== '?') {
            progress.report({ message: `Deleting branch: ${branch}...` });
            await gitService.deleteBranch(repoSource, branch);
          }
        }
      }

      // Remove directory
      try {
        fs.rmSync(pick.ws.path, { recursive: true, force: true });
      } catch (err: any) {
        vscode.window.showErrorMessage(`Failed to remove directory: ${err.message}`);
      }

      treeProvider.refresh();
      vscode.window.showInformationMessage(`Workspace "${pick.label}" removed.`);
    }
  );
}
