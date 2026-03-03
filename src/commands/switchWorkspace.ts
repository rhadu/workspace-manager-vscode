import * as vscode from 'vscode';
import { WorkspaceScanner } from '../services/workspaceScanner';

export async function switchWorkspaceCommand(
  scanner: WorkspaceScanner
): Promise<void> {
  const workspaces = await scanner.scanWorkspaces();

  if (workspaces.length <= 1) {
    vscode.window.showInformationMessage(
      'No workspace copies found. Use "Workspace: New" to create one.'
    );
    return;
  }

  const items = workspaces.map((ws) => {
    const branches = ws.repos.map((r) => r.branch).join(', ');
    const ports = ws.ports
      ? Object.entries(ws.ports)
          .map(([n, p]) => `${n}:${p}`)
          .join(', ')
      : '';

    return {
      label: ws.name,
      description: ws.path,
      detail: `Branches: ${branches}${ports ? ` | Ports: ${ports}` : ''}`,
      ws,
    };
  });

  const pick = await vscode.window.showQuickPick(items, {
    placeHolder: 'Switch to workspace',
    title: 'Workspace Switcher',
  });

  if (pick) {
    await vscode.commands.executeCommand(
      'vscode.openFolder',
      vscode.Uri.file(pick.ws.path),
      true
    );
  }
}
