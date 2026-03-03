import * as fs from 'fs';
import * as path from 'path';
import { WorkspaceJsonConfig, MergedConfig } from '../config/types';

export class PortService {
  calculatePort(basePort: number, offsetIndex: number, portOffset: number): number {
    return basePort + offsetIndex * portOffset;
  }

  generateLaunchJson(
    config: WorkspaceJsonConfig,
    destPath: string,
    offsetIndex: number,
    portOffset: number
  ): void {
    const servers = config.servers || [];
    if (servers.length === 0) { return; }

    const configurations = servers.map((server) => {
      const port = this.calculatePort(server.basePort, offsetIndex, portOffset);
      const entry: any = {
        name: server.name,
        runtimeExecutable: server.cmd,
        runtimeArgs: [...server.args],
        port,
      };

      if (server.portEnv) {
        entry.env = { [server.portEnv]: String(port) };
      }
      if (server.portArg) {
        entry.runtimeArgs.push(server.portArg, String(port));
      }

      return entry;
    });

    const launch = {
      version: '0.0.1',
      configurations,
    };

    const claudeDir = path.join(destPath, '.claude');
    fs.mkdirSync(claudeDir, { recursive: true });
    fs.writeFileSync(
      path.join(claudeDir, 'launch.json'),
      JSON.stringify(launch, null, 2) + '\n'
    );
  }

  patchPortRefs(
    config: WorkspaceJsonConfig,
    sourcePath: string,
    destPath: string,
    offsetIndex: number,
    portOffset: number
  ): string[] {
    const portRefs = config.portRefs || [];
    const servers = new Map((config.servers || []).map((s) => [s.name, s]));
    const messages: string[] = [];

    for (const ref of portRefs) {
      const server = servers.get(ref.server);
      if (!server) { continue; }

      const destFile = path.join(destPath, ref.file);
      const sourceFile = path.join(sourcePath, ref.file);

      // Copy gitignored files from source if missing in dest
      if (!fs.existsSync(destFile)) {
        if (fs.existsSync(sourceFile)) {
          fs.mkdirSync(path.dirname(destFile), { recursive: true });
          fs.copyFileSync(sourceFile, destFile);
          messages.push(`Copied: ${ref.file} (gitignored)`);
        } else {
          messages.push(`Skipped: ${ref.file} (not found)`);
          continue;
        }
      }

      const oldPort = server.basePort;
      const newPort = this.calculatePort(oldPort, offsetIndex, portOffset);
      const oldPattern = ref.pattern;
      const newPattern = oldPattern.replace(String(oldPort), String(newPort));

      let content = fs.readFileSync(destFile, 'utf-8');
      if (content.includes(oldPattern)) {
        content = content.replace(new RegExp(oldPattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), newPattern);
        fs.writeFileSync(destFile, content);
        messages.push(`Patched: ${ref.file}: ${oldPattern} -> ${newPattern}`);
      }
    }

    return messages;
  }

  getPortsForWorkspace(
    config: WorkspaceJsonConfig,
    offsetIndex: number,
    portOffset: number
  ): { [name: string]: number } {
    const ports: { [name: string]: number } = {};
    for (const server of config.servers || []) {
      ports[server.name] = this.calculatePort(server.basePort, offsetIndex, portOffset);
    }
    return ports;
  }
}
