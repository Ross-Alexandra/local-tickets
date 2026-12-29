/** Packaged template paths relative to templates/ and their required substitutions. */
export const Template = {
  agents: { path: 'initialization/AGENTS.md', placeholders: ['launcher'] },
  readme: { path: 'initialization/README.md', placeholders: ['launcher'] },
  launcher: { path: 'initialization/lt.sh', placeholders: ['parent', 'target'] },
  embeddedTarget: { path: 'initialization/embedded.sh', placeholders: ['checkout', 'entry'] },
  pathTarget: { path: 'initialization/path.sh', placeholders: [] },
  bashCompletion: { path: 'completion/bash.sh', placeholders: ['commandCases'] },
} as const;
