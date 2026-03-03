import * as fs from 'fs';
import * as path from 'path';
import { WorkspaceConfigService } from '../config/workspaceConfig';
import { GitService } from './gitService';
import { PortService } from './portService';
import { WorkspaceInstance, RepoInstanceInfo } from '../config/types';

export class WorkspaceScanner {
  constructor(
    private configService: WorkspaceConfigService,
    private gitService: GitService,
    private portService: PortService
  ) {}

  async scanWorkspaces(): Promise<WorkspaceInstance[]> {
    const result = await this.configService.findWorkspaceConfig();
    if (!result) { return []; }

    const { config, rootPath } = result;
    const merged = this.configService.getMergedConfig(config);
    const parent = path.dirname(rootPath);
    const wsName = config.name;
    const instances: WorkspaceInstance[] = [];

    // Source workspace
    const sourceRepos = await this.getRepoInfo(rootPath, config.repos.map((r) => r.path));
    instances.push({
      name: '(source)',
      path: rootPath,
      isSource: true,
      repos: sourceRepos,
      ports: this.portService.getPortsForWorkspace(config, 0, merged.portOffset),
    });

    // Scan for copies
    const prefix = `${wsName}-`;
    let dirs: string[];
    try {
      dirs = fs.readdirSync(parent).filter((d) => {
        const fullPath = path.join(parent, d);
        return (
          d.startsWith(prefix) &&
          fs.statSync(fullPath).isDirectory() &&
          fs.realpathSync(fullPath) !== fs.realpathSync(rootPath)
        );
      });
    } catch {
      dirs = [];
    }

    let copyIndex = 1;
    for (const dir of dirs.sort()) {
      const fullPath = path.join(parent, dir);
      const taskName = dir.slice(prefix.length);
      const repos = await this.getRepoInfo(fullPath, config.repos.map((r) => r.path));

      instances.push({
        name: taskName,
        path: fullPath,
        isSource: false,
        repos,
        ports: this.portService.getPortsForWorkspace(config, copyIndex, merged.portOffset),
      });
      copyIndex++;
    }

    return instances;
  }

  private async getRepoInfo(basePath: string, repoPaths: string[]): Promise<RepoInstanceInfo[]> {
    const infos: RepoInstanceInfo[] = [];
    for (const repoPath of repoPaths) {
      const fullPath = path.join(basePath, repoPath);
      if (fs.existsSync(fullPath)) {
        const branch = await this.gitService.getCurrentBranch(fullPath);
        infos.push({ path: repoPath, branch });
      }
    }
    return infos;
  }

  countWorkspaceCopies(): number {
    // Synchronous version for port offset calculation
    const result = this.configService.findWorkspaceConfig();
    // This is async, but we need a sync approach for new workspace creation
    // The caller should use scanWorkspaces() and count non-source entries
    return 0;
  }
}
