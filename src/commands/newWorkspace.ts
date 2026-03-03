import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { WorkspaceConfigService } from '../config/workspaceConfig';
import { GitService } from '../services/gitService';
import { PortService } from '../services/portService';
import { InstallService } from '../services/installService';
import { WorkspaceScanner } from '../services/workspaceScanner';
import { WorkspaceTreeProvider } from '../providers/workspaceTreeProvider';

export async function newWorkspaceCommand(
  configService: WorkspaceConfigService,
  gitService: GitService,
  portService: PortService,
  installService: InstallService,
  scanner: WorkspaceScanner,
  treeProvider: WorkspaceTreeProvider
): Promise<void> {
  const result = await configService.findWorkspaceConfig();
  if (!result) {
    vscode.window.showErrorMessage('No .workspace.json found in current workspace.');
    return;
  }

  const { config, rootPath } = result;
  const merged = configService.getMergedConfig(config);

  // Step 1: Get task name
  const name = await vscode.window.showInputBox({
    prompt: 'Task name for the new workspace',
    placeHolder: 'e.g. SWI-20, fix-login',
    validateInput: (value) => {
      if (!value.trim()) { return 'Name is required'; }
      if (/[\/\\:*?"<>|]/.test(value)) { return 'Name contains invalid characters'; }
      return null;
    },
  });
  if (!name) { return; }

  // Step 2: Pick base branch
  const firstRepo = config.repos[0];
  const firstRepoPath = path.join(rootPath, firstRepo.path);
  const branches = await gitService.getLocalBranches(firstRepoPath);
  const branchItems = [
    { label: 'HEAD', description: 'Current commit' },
    ...branches.map((b) => ({ label: b, description: '' })),
  ];

  const basePick = await vscode.window.showQuickPick(branchItems, {
    placeHolder: 'Select base branch',
    title: 'Base Branch',
  });
  if (!basePick) { return; }
  const baseBranch = basePick.label;

  // Step 3: Install?
  const installChoice = await vscode.window.showQuickPick(
    [
      { label: 'Yes', description: 'Run install commands after creating workspace' },
      { label: 'No', description: 'Skip install (faster)' },
    ],
    { placeHolder: 'Run install commands?' }
  );
  if (!installChoice) { return; }
  const doInstall = installChoice.label === 'Yes';

  // Create workspace
  const parent = path.dirname(rootPath);
  const dest = configService.resolveTemplate(merged.destTemplate, {
    name,
    parent,
    wsName: config.name,
  });

  if (fs.existsSync(dest)) {
    vscode.window.showErrorMessage(`Workspace already exists: ${dest}`);
    return;
  }

  await vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: 'Creating workspace',
      cancellable: false,
    },
    async (progress) => {
      const createdWorktrees: { source: string; dest: string }[] = [];

      try {
        // Create directory
        fs.mkdirSync(dest, { recursive: true });

        // Copy workspace files
        progress.report({ message: 'Copying workspace files...' });
        for (const item of config.copy || []) {
          const src = path.join(rootPath, item);
          const dst = path.join(dest, item);
          if (fs.existsSync(src)) {
            fs.cpSync(src, dst, { recursive: true });
          }
        }
        fs.copyFileSync(
          path.join(rootPath, '.workspace.json'),
          path.join(dest, '.workspace.json')
        );

        // Create worktrees
        progress.report({ message: 'Creating worktrees...' });
        for (const repo of config.repos) {
          const repoSource = path.join(rootPath, repo.path);
          const repoDest = path.join(dest, repo.path);
          const branchName = configService.resolveTemplate(merged.branchTemplate, {
            name,
            prefix: merged.branchPrefix,
            repo: repo.path,
          });

          const repoBase = baseBranch === 'HEAD' ? (repo.defaultBranch || 'HEAD') : baseBranch;

          if (!gitService.isGitRepo(repoSource)) {
            fs.cpSync(repoSource, repoDest, { recursive: true });
            continue;
          }

          progress.report({ message: `Worktree: ${repo.path}...` });
          await gitService.worktreeAdd(repoSource, repoDest, branchName, repoBase);
          createdWorktrees.push({ source: repoSource, dest: repoDest });
        }

        // Port management
        const workspaces = await scanner.scanWorkspaces();
        const offsetIndex = workspaces.filter((w) => !w.isSource).length;

        if (config.servers && config.servers.length > 0) {
          progress.report({ message: 'Configuring ports...' });
          portService.generateLaunchJson(config, dest, offsetIndex, merged.portOffset);
          portService.patchPortRefs(config, rootPath, dest, offsetIndex, merged.portOffset);
        }

        // Install
        if (doInstall) {
          installService.runInstall(dest, config.repos);
        }

        treeProvider.refresh();

        // Offer to open
        const openChoice = await vscode.window.showInformationMessage(
          `Workspace "${name}" created at ${dest}`,
          'Open in New Window',
          'Stay Here'
        );
        if (openChoice === 'Open in New Window') {
          await vscode.commands.executeCommand('vscode.openFolder', vscode.Uri.file(dest), true);
        }
      } catch (err: any) {
        // Rollback
        vscode.window.showErrorMessage(`Failed to create workspace: ${err.message}`);
        for (const wt of createdWorktrees) {
          await gitService.worktreeRemove(wt.source, wt.dest);
        }
        try { fs.rmSync(dest, { recursive: true, force: true }); } catch { /* ignore */ }
      }
    }
  );
}
