import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { WorkspaceJsonConfig, GlobalConfig, MergedConfig, DEFAULT_CONFIG } from './types';

export class WorkspaceConfigService {
  private globalConfigPath: string;

  constructor() {
    this.globalConfigPath = path.join(
      process.env.HOME || process.env.USERPROFILE || '',
      '.config',
      'workspace',
      'config.json'
    );
  }

  async findWorkspaceConfig(): Promise<{ config: WorkspaceJsonConfig; rootPath: string } | undefined> {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders) { return undefined; }

    for (const folder of folders) {
      const configPath = path.join(folder.uri.fsPath, '.workspace.json');
      if (fs.existsSync(configPath)) {
        const content = fs.readFileSync(configPath, 'utf-8');
        return { config: JSON.parse(content), rootPath: folder.uri.fsPath };
      }
      // Walk up from the workspace folder
      let dir = folder.uri.fsPath;
      while (dir !== path.dirname(dir)) {
        const check = path.join(dir, '.workspace.json');
        if (fs.existsSync(check)) {
          const content = fs.readFileSync(check, 'utf-8');
          return { config: JSON.parse(content), rootPath: dir };
        }
        dir = path.dirname(dir);
      }
    }
    return undefined;
  }

  getGlobalConfig(): GlobalConfig {
    if (!fs.existsSync(this.globalConfigPath)) {
      return { ...DEFAULT_CONFIG };
    }
    try {
      const content = fs.readFileSync(this.globalConfigPath, 'utf-8');
      const parsed = JSON.parse(content);
      return { ...DEFAULT_CONFIG, ...parsed };
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }

  getMergedConfig(project: WorkspaceJsonConfig): MergedConfig {
    const global = this.getGlobalConfig();
    return {
      branchPrefix: project.branchPrefix ?? global.branchPrefix,
      branchTemplate: project.branchTemplate ?? global.branchTemplate,
      destTemplate: project.destTemplate ?? global.destTemplate,
      portOffset: project.portOffset ?? global.portOffset,
      editor: global.editor,
    };
  }

  resolveTemplate(
    template: string,
    vars: { name?: string; parent?: string; wsName?: string; repo?: string; prefix?: string }
  ): string {
    let result = template;
    if (vars.prefix !== undefined) { result = result.replace(/\{prefix\}/g, vars.prefix); }
    if (vars.name !== undefined) { result = result.replace(/\{name\}/g, vars.name); }
    if (vars.parent !== undefined) { result = result.replace(/\{parent\}/g, vars.parent); }
    if (vars.wsName !== undefined) { result = result.replace(/\{wsName\}/g, vars.wsName); }
    if (vars.repo !== undefined) { result = result.replace(/\{repo\}/g, vars.repo); }
    return result;
  }
}
