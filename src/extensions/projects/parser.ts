import {
  DocumentMetadataError, isNonblankString, parseDocumentMetadata, requireNonblankString, requireTimestamp,
} from '../documents/index.ts';
import { PROJECT_DEFAULTS, PROJECT_METADATA_MARKER } from './config.ts';
import { isProjectStatus, ProjectStatus, type Project, type ProjectIdentifiers } from './types.ts';

const projectStatusChoices = new Intl.ListFormat('en', { type: 'disjunction' }).format(Object.values(ProjectStatus));

/**
 * Parse a project document and retain its source path and original body.
 * @throws If the document lacks valid project metadata.
 */
export function parseProject(document: string, sourcePath: string): Project {
  return parseProjectWithMetadata(document, sourcePath).value;
}

/**
 * Parse a project and retain the raw metadata for lifecycle updates.
 * @throws If the document lacks valid project metadata.
 */
export function parseProjectWithMetadata(document: string, sourcePath: string) {
  try {
    const { metadata, body } = parseDocumentMetadata(document, PROJECT_METADATA_MARKER);
    return { value: parseProjectFields(metadata, sourcePath, body), metadata };
  } catch (cause) {
    if (!(cause instanceof DocumentMetadataError)) throw cause;

    throw cause.withResource('project', sourcePath);
  }
}

function parseProjectFields(metadata: Record<string, unknown>, sourcePath: string, body: string): Project {
  const {
    status, identifiers,
    default: isDefault = PROJECT_DEFAULTS.default,
    priorityAdjustment = PROJECT_DEFAULTS.priorityAdjustment,
  } = metadata;
  const id = requireNonblankString(metadata, 'id');
  const title = requireNonblankString(metadata, 'title');
  if (!isProjectStatus(status)) {
    throw new DocumentMetadataError(`status must be ${projectStatusChoices}.`);
  }
  if (typeof isDefault !== 'boolean') throw new DocumentMetadataError('default must be a boolean.');
  if (typeof priorityAdjustment !== 'number' || !Number.isInteger(priorityAdjustment)) {
    throw new DocumentMetadataError('priorityAdjustment must be an integer.');
  }
  const createdAt = requireTimestamp(metadata, 'createdAt');
  const closedAt = metadata.closedAt === undefined ? undefined : requireTimestamp(metadata, 'closedAt');
  const settings = parseIdentifiers(identifiers);
  const fields = { id, title, createdAt, default: isDefault, priorityAdjustment, identifiers: settings, sourcePath, body };
  if (status === ProjectStatus.closed) {
    if (closedAt === undefined) throw new DocumentMetadataError('closedAt is required for closed projects.');

    return { ...fields, status, closedAt };
  }

  return closedAt === undefined ? { ...fields, status } : { ...fields, status, closedAt };
}

function parseIdentifiers(value: unknown): ProjectIdentifiers {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new DocumentMetadataError('identifiers must be an object.');
  }

  for (const field of Object.keys(value)) {
    if (field !== 'strategy' && field !== 'prefix' && field !== 'padding' && field !== 'length') {
      throw new DocumentMetadataError(`identifiers contains unsupported field ${JSON.stringify(field)}.`);
    }
  }

  const {
    strategy = PROJECT_DEFAULTS.identifierStrategy,
    prefix = PROJECT_DEFAULTS.identifierPrefix,
    padding = PROJECT_DEFAULTS.sequentialPadding,
    length = PROJECT_DEFAULTS.randomLength,
  } = value as Record<string, unknown>;

  if (!isNonblankString(prefix)) throw new DocumentMetadataError('identifiers.prefix must be a nonblank string.');
  if (strategy === 'sequential') {
    if (Object.hasOwn(value, 'length')) {
      throw new DocumentMetadataError('identifiers.length is only allowed for numeric or alphanumeric identifiers.');
    }
    if (!isPositiveInteger(padding)) throw new DocumentMetadataError('identifiers.padding must be a positive integer.');

    return { strategy, prefix, padding };
  }

  if (strategy !== 'numeric' && strategy !== 'alphanumeric') {
    throw new DocumentMetadataError('identifiers.strategy must be sequential, numeric, or alphanumeric.');
  }
  if (Object.hasOwn(value, 'padding')) {
    throw new DocumentMetadataError('identifiers.padding is only allowed for sequential identifiers.');
  }
  if (!isPositiveInteger(length)) throw new DocumentMetadataError('identifiers.length must be a positive integer.');

  return { strategy, prefix, length };
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
