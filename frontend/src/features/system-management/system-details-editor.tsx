'use client';

import { useTabRecovery } from './tab-recovery';
import { useManagementDraft } from './management-drafts-provider';
import { BifrostLoading } from '../loading/bifrost-loading';

import { useEffect, useState, type FormEvent } from 'react';
import { deleteGameSystemCover, getGameSystemCoverUrl, updateGameSystem, uploadGameSystemCover, type GameSystem, type SystemTagOption } from '../../api';
import { SystemDetailsFields } from '../system-creation/system-details-fields';
import { SystemPresentationFields } from '../system-creation/system-presentation-fields';

export function SystemDetailsEditor({ system, section, onSaved }: {
  system: Pick<GameSystem, 'id' | 'name' | 'description' | 'is_public' | 'tags' | 'cover_image_path' | 'cover_focus_x' | 'cover_focus_y'> & Partial<Pick<GameSystem, 'is_active'>>;
  section: 'overview' | 'settings';
  onSaved: (system: GameSystem) => void;
}) {
  const [name, setName] = useState(system.name);
  const [description, setDescription] = useState(system.description ?? '');
  const [isPublic, setIsPublic] = useState(system.is_public ?? true);
  const [tags, setTags] = useState((system.tags ?? []).map(({ slug }) => slug));
  const [tagOptions, setTagOptions] = useState<SystemTagOption[]>([]);
  const [coverImagePath, setCoverImagePath] = useState(system.cover_image_path ?? null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(getGameSystemCoverUrl(system.cover_image_path));
  const [coverFocusX, setCoverFocusX] = useState(system.cover_focus_x ?? 50);
  const [coverFocusY, setCoverFocusY] = useState(system.cover_focus_y ?? 50);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [savedDraft, setSavedDraft] = useState(() => JSON.stringify([system.name.trim(), (system.description ?? '').trim(), system.is_public ?? true, (system.tags ?? []).map(({ slug }) => slug), system.cover_image_path ?? null, system.cover_focus_x ?? 50, system.cover_focus_y ?? 50]));
  const dirty = Boolean(coverFile || password) || JSON.stringify([name.trim(), description.trim(), isPublic, tags, coverImagePath, coverFocusX, coverFocusY]) !== savedDraft;

  // Only presentation fields are recoverable. Never cache passwords or uploads.
  const recovery = useTabRecovery('details:' + system.id, section === 'overview' ? savedDraft : '',
    dirty ? JSON.stringify({ name, description, tags, coverFocusX, coverFocusY }) : null, value => {
      if (!value || typeof value !== 'object') return false;
      const copy = value as Record<string, unknown>;
      if (typeof copy.name !== 'string' || typeof copy.description !== 'string'
        || !Array.isArray(copy.tags) || !copy.tags.every(tag => typeof tag === 'string')
        || typeof copy.coverFocusX !== 'number' || typeof copy.coverFocusY !== 'number') return false;
      setName(copy.name);
      setDescription(copy.description);
      setTags(copy.tags);
      setCoverFocusX(copy.coverFocusX);
      setCoverFocusY(copy.coverFocusY);
      return true;
    });

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview(getGameSystemCoverUrl(coverImagePath));
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile, coverImagePath]);

  useManagementDraft('details-'+section, { dirty, saving, save: submit, discard: () => {
    recovery.clear();
    setName(system.name); setDescription(system.description ?? ''); setIsPublic(system.is_public ?? true);
    setTags((system.tags ?? []).map(tag => tag.slug));
    setCoverImagePath(system.cover_image_path ?? null); setCoverFile(null); setPassword('');
    setCoverFocusX(system.cover_focus_x ?? 50); setCoverFocusY(system.cover_focus_y ?? 50);
  } });
  async function submit(event?: FormEvent<HTMLFormElement>): Promise<boolean> {
    event?.preventDefault();
    if (saving) return false;
    if (!name.trim()) {
      setMessage('Informe o nome do sistema.');
      setError(true);
      return false;
    }
    if (!isPublic && (system.is_public ?? true) && password.length < 8) {
      setMessage('Defina uma senha com pelo menos 8 caracteres para tornar o sistema privado.');
      setError(true);
      return false;
    }
    setSaving(true);
    setMessage('');
    setError(false);
    let uploadedPath: string | null = null;
    let saved = false;
    try {
      const previousCoverPath = system.cover_image_path ?? null;
      let nextCoverPath = coverImagePath;
      if (coverFile) {
        uploadedPath = await uploadGameSystemCover(system.id, coverFile);
        nextCoverPath = uploadedPath;
      }
      const result = await updateGameSystem(system.id, {
        name: name.trim(),
        description: description.trim() || null,
        is_public: isPublic,
        ...(password ? { password } : {}),
        tags,
        cover_image_path: nextCoverPath,
        cover_focus_x: coverFocusX,
        cover_focus_y: coverFocusY,
      });
      saved = true;
      recovery.clear();
      setName(result.system.name);
      setDescription(result.system.description ?? '');
      setIsPublic(result.system.is_public ?? true);
      setCoverImagePath(result.system.cover_image_path ?? null);
      setCoverFile(null);
      setPassword('');
      setTags((result.system.tags ?? []).map(({ slug }) => slug));
      setCoverFocusX(result.system.cover_focus_x ?? 50);
      setCoverFocusY(result.system.cover_focus_y ?? 50);
      setSavedDraft(JSON.stringify([result.system.name.trim(), (result.system.description ?? '').trim(), result.system.is_public ?? true, (result.system.tags ?? []).map(({ slug }) => slug), result.system.cover_image_path ?? null, result.system.cover_focus_x ?? 50, result.system.cover_focus_y ?? 50]));
      onSaved(result.system);
      if (previousCoverPath && previousCoverPath !== nextCoverPath) {
        try {
          await deleteGameSystemCover(previousCoverPath);
        } catch {
          setMessage('Informações salvas, mas não foi possível remover a imagem substituída.');
          setError(true);
          return false;
        }
      }
      setMessage('Informações do sistema salvas.');
      return true;
    } catch (saveError) {
      if (uploadedPath && !saved) {
        try {
          await deleteGameSystemCover(uploadedPath);
        } catch {
          setMessage('Não foi possível salvar as informações e também falhou a limpeza da imagem enviada.');
          setError(true);
          return false;
        }
      }
      setMessage(saveError instanceof Error ? saveError.message : 'Não foi possível salvar as informações do sistema.');
      setError(true);
      return saved;
    } finally {
      setSaving(false);
    }
  }

  return <div className={section === 'overview' ? 'system-management-presentation' : undefined}>
    {recovery.prompt}
    <form className="system-details-editor" onSubmit={(event) => void submit(event)}>
    <fieldset disabled={saving || recovery.pending} style={{ display: 'contents' }}>
    {section === 'overview' && <SystemDetailsFields name={name} description={description} onNameChange={setName} onDescriptionChange={setDescription} />}
    <SystemPresentationFields
      tags={tags}
      imagePreviewUrl={coverPreview}
      focusX={coverFocusX}
      focusY={coverFocusY}
      onTagsChange={setTags}
      onImageChange={(file) => {
        if (file && (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
          setCoverFile(null);
          setMessage('Escolha uma imagem JPEG, PNG, WebP ou AVIF de até 5 MB.');
          setError(true);
          return false;
        }
        setMessage('');
        setError(false);
        setCoverFile(file);
      }}
      onRemoveImage={() => { setCoverFile(null); setCoverImagePath(null); }}
      onFocusXChange={setCoverFocusX}
      onFocusYChange={setCoverFocusY}
      showTags={section === 'overview'}
      showCover={section === 'overview'}
      showCoverPreview={false}
      onTagOptions={setTagOptions}
    />
    {section === 'settings' && <label className="daily-field">Visibilidade do sistema
      <select value={isPublic ? 'public' : 'private'} onChange={(event) => setIsPublic(event.target.value === 'public')}>
        <option value="public">Público: qualquer pessoa pode entrar</option>
        <option value="private">Privado: exige senha para novos participantes</option>
      </select>
    </label>}
    {section === 'settings' && !isPublic && <label className="daily-field">Senha do sistema
      <input type="password" autoComplete="new-password" minLength={8} maxLength={72} required={(system.is_public ?? true) && !password} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={(system.is_public ?? true) ? 'Defina uma senha com pelo menos 8 caracteres' : 'Deixe em branco para manter a senha atual'} />
      {(system.is_public ?? true) ? <small>Jogadores precisarão desta senha antes de acessar o sistema.</small> : <small>Preencha para trocar a senha. Vazia, a senha atual será mantida.</small>}
    </label>}
    <div className="system-details-editor-actions">
      {dirty && <p role="status">Alterações não salvas. Salve antes de trocar de seção.</p>}
      <button type="submit" className="primary-button" disabled={saving}>{saving ? <BifrostLoading variant="inline" label="Salvando..." /> : section === 'overview' ? 'Salvar visão geral' : 'Salvar configurações'}</button>
    </div>
    </fieldset>
    {message && <p className={error ? 'systems-error' : 'system-sheet-saved'} role={error ? 'alert' : 'status'}>{message}</p>}
    </form>
    {section === 'overview' && <aside className="system-management-presentation-preview" aria-label="Prévia da apresentação">
      <h4>Prévia</h4>
      <div className="system-management-preview-card">
        <img src={coverPreview ?? '/images/codex-landscape.png'} alt={coverPreview ? 'Prévia da imagem do sistema' : ''} style={{ objectPosition: `${coverFocusX}% ${coverFocusY}%` }} />
        <div className="system-management-preview-copy">
          <div className="system-management-preview-status">
            <span className={system.is_active === false ? undefined : 'is-active'}>{system.is_active === false ? 'Desativado' : 'Ativo'}</span>
            <span>{isPublic ? 'Público' : 'Privado'}</span>
          </div>
          <h5>{name.trim() || 'Nome do sistema'}</h5>
          {description.trim() && <p>{description.trim()}</p>}
          {tags.length > 0 && <ul className="system-management-preview-tags">{tags.map(slug => (
            <li key={slug}>{tagOptions.find(tag => tag.slug === slug)?.label ?? system.tags?.find(tag => tag.slug === slug)?.label ?? slug}</li>
          ))}</ul>}
        </div>
      </div>
    </aside>}
  </div>;
}
