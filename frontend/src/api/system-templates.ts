import type {
  ManagedSystemTemplate, SavedSystemTemplate, SaveSystemTemplateInput, SystemTemplateBundle,
  SystemTemplateClone, SystemTemplateCloneInput, SystemTemplatePage, SystemTemplateVersion,
} from '@rpg/contracts/http/system-templates';
import { authenticatedRequest, jsonRequest } from './client';

const library = '/api/v1/system-templates';
const ownerPath = (system: string) => '/api/v1/owner/game-systems/' + encodeURIComponent(system) + '/template';
const versionPath = (template: string, version: number) => library + '/' + encodeURIComponent(template) + '/versions/' + version;

export function readManagedSystemTemplate(system: string) {
  return authenticatedRequest<ManagedSystemTemplate>(ownerPath(system));
}

export function saveSystemTemplate(system: string, input: SaveSystemTemplateInput) {
  return jsonRequest<SavedSystemTemplate>(ownerPath(system), 'PUT', input);
}

export function listSystemTemplates(page: number) {
  return authenticatedRequest<SystemTemplatePage>(library + '?page=' + page);
}

export function readSystemTemplateVersion(template: string, version: number) {
  return authenticatedRequest<SystemTemplateVersion>(versionPath(template, version));
}

export function cloneSystemTemplate(template: string, version: number, input: SystemTemplateCloneInput) {
  return jsonRequest<SystemTemplateClone>(versionPath(template, version) + '/clones', 'POST', input);
}

export function downloadSystemTemplate(bundle: SystemTemplateBundle, version?: number) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2) + '\n'], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = version ? `bifrost-template-v${version}.json` : 'bifrost-template.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
