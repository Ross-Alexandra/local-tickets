/** Select an explicit root or override the starting directory for discovery. */
export interface ProjectRootOptions {
  /** Project directory, resolved from cwd when relative. */
  root?: string;

  /** Directory from which discovery starts. Defaults to the process working directory. */
  cwd?: string;
}
