'use client';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useCreationExit } from '../shell/use-creation-exit';
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { deleteGameSystemCover, updateGameSystem, uploadGameSystemCover, type CharacterSheetDefinition, type CreateGameSystemInput, type GameSystem } from '../../api';
import { ProfessionalSheetBuilder } from './professional-sheet-builder';
import { creationIssue } from './sheet-rule-validation';
import { SystemDetailsFields } from './system-details-fields';
import { SystemPresentationFields } from './system-presentation-fields';
import { AppHeader } from '../shell/app-header';
import { PageNavigation } from '../shell/page-navigation';
import { createDefaultCharacterSheetDefinition, isCharacterSheetDefinitionValid } from './sheet-model';
import './system-creation.css';

const SystemTemplateLibrary = lazy(() => import('../dashboard/system-template-library').then(module => ({ default: module.SystemTemplateLibrary })));

interface SystemCreationWizardProps {
  createSystem: (input: CreateGameSystemInput) => Promise<{ system: GameSystem; definition: CharacterSheetDefinition }>;
  push: (path: string) => void;
}

export function SystemCreationWizard({ createSystem, push }: SystemCreationWizardProps) {
  const [access, setAccess] = useState<NonNullable<CreateGameSystemInput['access_mode']>>('public');
  const [password, setPassword] = useState('');
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [step, setStep] = useState<'details' | 'sheet'>('details');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [coverFileError, setCoverFileError] = useState('');
  const [coverFocusX, setCoverFocusX] = useState(50);
  const [coverFocusY, setCoverFocusY] = useState(50);
  const [createdSystem, setCreatedSystem] = useState<GameSystem | null>(null);
  const [pendingCoverPath, setPendingCoverPath] = useState<string | null>(null);
  const [valid, setValid] = useState(true);
  const [definition, setDefinition] = useState<CharacterSheetDefinition>(createDefaultCharacterSheetDefinition);
  const [initialDefinition] = useState(definition);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const sheetTitle = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const dirty = !createdSystem && Boolean(name || description || password || coverFile || tags.length
    || access !== 'public' || definition !== initialDefinition);
  const exit = useCreationExit(dirty, saving, () => push('/dashboard'));
  useEffect(() => { if (step === 'sheet') sheetTitle.current?.focus(); }, [step]);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview(null);
      return;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  function continueToSheet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    if (access === 'password' && new TextEncoder().encode(password).length > 72) {
      setError('A senha ultrapassa 72 bytes. Reduza o tamanho ou use menos caracteres especiais.');
      return;
    }
    if (coverFileError) {
      document.querySelector<HTMLInputElement>('.system-presentation-cover input[type=file]')?.focus();
      return;
    }
    setError(null);
    setStep('sheet');
  }

  async function finishCreation(system: GameSystem) {
    if (coverFile) {
      const coverPath = pendingCoverPath ?? await uploadGameSystemCover(system.id, coverFile);
      setPendingCoverPath(coverPath);
      await updateGameSystem(system.id, {
        name: name.trim(),
        description: description.trim() || null,
        is_public: system.is_public,
        tags,
        cover_image_path: coverPath,
        cover_focus_x: coverFocusX,
        cover_focus_y: coverFocusY,
      });
    }
    push(`/dashboard/systems/${encodeURIComponent(system.id)}/manage#localities`);
  }

  async function submitSystem() {
    setError(null);
    if (coverFileError) {
      setError(coverFileError);
      setStep('details');
      return;
    }
    const problem = creationIssue(definition);
    if (!valid || problem) {
      setError(problem ?? 'Corrija as fórmulas antes de criar o sistema.');
      return;
    }
    if (!isCharacterSheetDefinitionValid(definition)) {
      setError('Revise as etapas, campos, opções e elementos visuais (incluindo URLs HTTPS) antes de continuar.');
      return;
    }
    setSaving(true);
    let system = createdSystem;
    try {
      system ??= (await createSystem({
        name: name.trim(),
        description: description.trim() || null,
        access_mode: access,
        ...(access === 'password' ? { password } : {}),
        definition,
        tags,
      })).system;
      if (!createdSystem) setCreatedSystem(system);
      await finishCreation(system);
    } catch (error) {
      const reason = error instanceof Error ? error.message : '';
      setError(system
        ? 'Sistema criado. ' + (reason || 'Não foi possível salvar a imagem.')
        : reason || 'Não foi possível criar o sistema. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  async function continueWithoutCover() {
    if (!createdSystem) return;
    if (pendingCoverPath) {
      try {
        await deleteGameSystemCover(pendingCoverPath);
        setPendingCoverPath(null);
      } catch {
        setError('Não foi possível limpar a imagem temporária. Tente novamente ou salve a imagem antes de continuar.');
        return;
      }
    }
    push(`/dashboard/systems/${encodeURIComponent(createdSystem.id)}/manage#localities`);
  }

  return (
    <main className="system-creation-page">
      {templatesOpen && <Suspense fallback={<BifrostLoading variant="panel" label="Carregando biblioteca…" />}><SystemTemplateLibrary onClose={() => setTemplatesOpen(false)} onCloned={id => push(`/dashboard/systems/${encodeURIComponent(id)}/manage#localities`)} /></Suspense>}
      <AppHeader activeItem="Criar sistema" />
      {exit.confirmation}
      <PageNavigation onBack={exit.requestExit} backHref="/dashboard" backLabel="Voltar aos sistemas" />
      <div className="system-creation-progress"><span>ETAPA {step === 'details' ? '1' : '2'} DE 2</span><span>{step === 'details' ? 'Detalhes do sistema' : 'Ficha do personagem'}</span></div>
      {step === 'details' ? (
        <form className="system-creation-panel" onSubmit={continueToSheet}>
          <span className="sheet-builder-eyebrow">NOVO SISTEMA</span>
          <h1>Crie um mundo para jogar</h1>
          <p>Defina a apresentação do sistema e, em seguida, os campos da ficha de personagem.</p>
          <button className="secondary-button" type="button" onClick={() => setTemplatesOpen(true)}>Biblioteca de templates</button>
          <SystemDetailsFields name={name} description={description} autoFocus onNameChange={setName} onDescriptionChange={setDescription} />
          <label>Quem pode entrar?
            <select value={access} onChange={event => { setAccess(event.target.value as typeof access); setPassword(''); }}>
              <option value="public">Qualquer jogador</option>
              <option value="invite_only">Somente por convite</option>
              <option value="approval">Mediante aprovação</option>
              <option value="password">Com senha</option>
            </select>
          </label>
          {access === 'password' && <label>Senha do sistema
            <input type="password" required minLength={8} maxLength={72} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} />
            <small>Use pelo menos 8 caracteres e até 72 bytes.</small>
          </label>}
          <SystemPresentationFields
            tags={tags}
            imagePreviewUrl={coverPreview}
            focusX={coverFocusX}
            focusY={coverFocusY}
            imageError={coverFileError}
            onTagsChange={setTags}
            onImageChange={(file) => {
              if (file && (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
                setCoverFile(null);
                setCoverFileError('Escolha uma imagem JPEG, PNG, WebP ou AVIF de até 5 MB.');
                setError(null);
                return;
              }
              setCoverFileError('');
              setError(null);
              setCoverFile(file);
            }}
            onRemoveImage={() => setCoverFile(null)}
            onFocusXChange={setCoverFocusX}
            onFocusYChange={setCoverFocusY}
          />
          {error && <p ref={alert} tabIndex={-1} className="systems-error" role="alert">{error}</p>}
          <button type="submit" className="primary-button" disabled={!name.trim()}>Continuar para ficha →</button>
        </form>
      ) : (
        <div className="system-creation-panel system-creation-sheet-panel">
          <div className="system-creation-title"><span className="sheet-builder-eyebrow">{name.trim()}</span><h1 ref={sheetTitle} tabIndex={-1}>Como são os personagens?</h1><p>Adicione os campos usados pela ficha deste sistema.</p></div>
          <fieldset disabled={saving || !!createdSystem} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <ProfessionalSheetBuilder definition={definition} onValidityChange={setValid} onChange={setDefinition} />
          </fieldset>
          {error && <p ref={alert} tabIndex={-1} className="systems-error" role="alert">{error}</p>}
          <div className="system-creation-actions">
            <button type="button" className="secondary-button" disabled={saving || Boolean(createdSystem)} onClick={() => { setError(null); setValid(true); setStep('details'); }}>Voltar</button>
            <button type="button" className="primary-button" disabled={saving} onClick={() => void submitSystem()}>{saving ? (createdSystem ? <BifrostLoading variant="inline" label="Salvando imagem..." /> : <BifrostLoading variant="inline" label="Criando sistema..." />) : createdSystem ? 'Tentar salvar imagem novamente' : 'Criar sistema'}</button>
          </div>
          {createdSystem && <button type="button" className="secondary-button" disabled={saving} onClick={() => void continueWithoutCover()}>Continuar sem imagem</button>}
        </div>
      )}
    </main>
  );
}
