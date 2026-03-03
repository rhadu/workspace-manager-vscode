import * as vscode from 'vscode';
import { WorkspaceScanner } from '../services/workspaceScanner';
import { WorkspaceInstance } from '../config/types';

export class WorkspaceTreeItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly workspace?: WorkspaceInstance,
    public readonly repoPath?: string,
    public readonly branch?: string
  ) {
    super(label, collapsibleState);

    if (workspace && !repoPath) {
      // Workspace-level item
      this.contextValue = workspace.isSource ? 'workspaceSource' : 'workspaceCopy';
      this.tooltip = workspace.path;
      this.description = workspace.isSource ? 'source' : undefined;

      if (workspace.ports && Object.keys(workspace.ports).length > 0) {
        const portList = Object.entries(workspace.ports)
          .map(([name, port]) => `${name}:${port}`)
          .join(', ');
        this.tooltip += `\nPorts: ${portList}`;
      }

      this.iconPath = workspace.isSource
        ? new vscode.ThemeIcon('home')
        : new vscode.ThemeIcon('git-branch');

      if (!workspace.isSource) {
        this.command = {
          command: 'vscode.openFolder',
          title: 'Open Workspace',
          arguments: [vscode.Uri.file(workspace.path), true],
        };
      }
    } else if (repoPath && branch) {
      // Repo-level item
      this.contextValue = 'repo';
      this.description = branch;
      this.iconPath = new vscode.ThemeIcon('repo');
    }
  }
}

export class WorkspaceTreeProvider implements vscode.TreeDataProvider<WorkspaceTreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<WorkspaceTreeItem | undefined>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private workspaces: WorkspaceInstance[] = [];

  constructor(private scanner: WorkspaceScanner) {
    this.loadWorkspaces();
  }

  refresh(): void {
    this.loadWorkspaces();
  }

  private async loadWorkspaces(): Promise<void> {
    this.workspaces = await this.scanner.scanWorkspaces();
    this._onDidChangeTreeData.fire(undefined);
  }

  getTreeItem(element: WorkspaceTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: WorkspaceTreeItem): vscode.ProviderResult<WorkspaceTreeItem[]> {
    if (!element) {
      // Top level: workspaces
      return this.workspaces.map(
        (ws) =>
          new WorkspaceTreeItem(
            ws.name,
            vscode.TreeItemCollapsibleState.Expanded,
            ws
          )
      );
    }

    if (element.workspace) {
      // Second level: repos within workspace
      const items: WorkspaceTreeItem[] = element.workspace.repos.map(
        (repo) =>
          new WorkspaceTreeItem(
            repo.path,
            vscode.TreeItemCollapsibleState.None,
            undefined,
            repo.path,
            repo.branch
          )
      );

      // Add port info as a child item
      if (element.workspace.ports && Object.keys(element.workspace.ports).length > 0) {
        const portLabel = Object.entries(element.workspace.ports)
          .map(([name, port]) => `${name}:${port}`)
          .join('  ');
        const portItem = new WorkspaceTreeItem(
          portLabel,
          vscode.TreeItemCollapsibleState.None
        );
        portItem.iconPath = new vscode.ThemeIcon('plug');
        portItem.contextValue = 'ports';
        items.push(portItem);
      }

      return items;
    }

    return [];
  }
}
