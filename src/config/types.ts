export interface RepoConfig {
  path: string;
  defaultBranch?: string;
  install?: {
    dir?: string;
    cmd: string;
  };
}

export interface ServerConfig {
  name: string;
  dir: string;
  cmd: string;
  args: string[];
  basePort: number;
  portEnv?: string;
  portArg?: string;
}

export interface PortRefConfig {
  file: string;
  pattern: string;
  server: string;
}

export interface WorkspaceJsonConfig {
  name: string;
  repos: RepoConfig[];
  copy?: string[];
  servers?: ServerConfig[];
  portRefs?: PortRefConfig[];
  postCreate?: string;
  branchPrefix?: string;
  branchTemplate?: string;
  destTemplate?: string;
  portOffset?: number;
}

export interface GlobalConfig {
  branchPrefix: string;
  branchTemplate: string;
  destTemplate: string;
  defaultNoInstall: boolean;
  editor: string;
  portOffset: number;
}

export interface MergedConfig {
  branchPrefix: string;
  branchTemplate: string;
  destTemplate: string;
  portOffset: number;
  editor: string;
}

export interface WorkspaceInstance {
  name: string;
  path: string;
  isSource: boolean;
  repos: RepoInstanceInfo[];
  ports?: { [serverName: string]: number };
}

export interface RepoInstanceInfo {
  path: string;
  branch: string;
}

export const DEFAULT_CONFIG: GlobalConfig = {
  branchPrefix: 'rt/',
  branchTemplate: '{prefix}{name}',
  destTemplate: '{parent}/{wsName}-{name}',
  defaultNoInstall: false,
  editor: 'cursor',
  portOffset: 100,
};
