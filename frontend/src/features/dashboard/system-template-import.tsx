'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { SystemTemplateImportPreview } from '@rpg/contracts/http/system-templates';
import { importSystemTemplate, previewSystemTemplateImport } from '../../api/system-templates';

export function SystemTemplateImport({ busy, onBusy, onImported }: {
  busy: boolean; onBusy: (value: boolean) => void; onImported: (systemId: string) => void;
}) {
  const [file, setFile] = useState<{ bundle: Record<string, unknown>; preview: SystemTemplateImportPreview['preview'] }>();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const retry = useRef<{ name: string; request: string }>(null);

  async function inspect(selected: File | undefined) {
    setFile(undefined);
    setError('');
    retry.current = null;
    if (!selected) return;
    onBusy(true);
    try {
      if (selected.size>8_000_000) throw new Error('O arquivo excede o tamanho permitido.');
      const bundle: unknown = JSON.parse(await selected.text());
      if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) throw new Error('Selecione um pacote JSON do Bifrost.');
      const document = bundle as Record<string, unknown>;
      const { preview } = await previewSystemTemplateImport(document);
      setName(preview.title);
      setFile({ bundle: document, preview });
    } catch (reason) {
      setError(reason instanceof SyntaxError ? 'O arquivo não contém JSON válido.'
        : reason instanceof Error ? reason.message : 'Não foi possível validar o pacote.');
    } finally { onBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newName = name.trim();
    if (!file || !newName || busy) return;
    setError('');
    onBusy(true);
    if (retry.current?.name !== newName) retry.current = { name: newName, request: crypto.randomUUID() };
    try {
      const imported = await importSystemTemplate({ bundle: file.bundle, name: newName, request_id: retry.current.request });
      onImported(imported.system_id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível importar o pacote.');
    } finally { onBusy(false); }
  }

  return <form className="admin-form" onSubmit={event => void submit(event)}>
    <fieldset disabled={busy}>
      <legend>Importação de pacote</legend>
      <label>Arquivo JSON<input type="file" accept=".json,application/json" onChange={event => void inspect(event.target.files?.[0])} /></label>
      {file && <>
        <p role="status">Formato {file.preview.schema_version} · {file.preview.steps} etapa(s) de ficha · {file.preview.items} item(ns)</p>
        <label>Nome do sistema importado<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
        <button className="button primary" type="submit" disabled={!name.trim()}>Importar como sistema privado</button>
      </>}
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </form>;
}
