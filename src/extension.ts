import * as vscode from 'vscode';
import { WorkspaceConfigService } from './config/workspaceConfig';
import { GitService } from './services/gitService';
import { PortService } from './services/portService';
import { InstallService } from './services/installService';
import { WorkspaceScanner } from './services/workspaceScanner';
import { WorkspaceTreeProvider } from './providers/workspaceTreeProvider';
import { StatusBarManager } from './statusBar/statusBarManager';
import { newWorkspaceCommand } from './commands/newWorkspace';
import { switchWorkspaceCommand } from './commands/switchWorkspace';
import { removeWorkspaceCommand } from './commands/removeWorkspace';

export function activate(context: vscode.ExtensionContext) {
  // Initialize services
  const configService = new WorkspaceConfigService();
  const gitService = new GitService();
  const portService = new PortService();
  const installService = new InstallService();
  const scanner = new WorkspaceScanner(configService, gitService, portService);

  // Initialize UI
  const treeProvider = new WorkspaceTreeProvider(scanner);
  const statusBar = new StatusBarManager();

  // Register tree view
  const treeView = vscode.window.createTreeView('workspaceManager.workspaces', {
    treeDataProvider: treeProvider,
    showCollapseAll: true,
  });

  // Register commands
  context.subscriptions.push(
    treeView,
    statusBar,

    vscode.commands.registerCommand('workspaceManager.new', () =>
      newWorkspaceCommand(configService, gitService, portService, installService, scanner, treeProvider)
    ),

    vscode.commands.registerCommand('workspaceManager.switch', () =>
      switchWorkspaceCommand(scanner)
    ),

    vscode.commands.registerCommand('workspaceManager.remove', () =>
      removeWorkspaceCommand(configService, gitService, scanner, treeProvider)
    ),

    vscode.commands.registerCommand('workspaceManager.refresh', () =>
      treeProvider.refresh()
    )
  );

  // Update status bar
  configService.findWorkspaceConfig().then((result) => {
    if (result) {
      statusBar.update(result.config.name, result.rootPath, result.config);
    }
  });
}

export function deactivate() {}
