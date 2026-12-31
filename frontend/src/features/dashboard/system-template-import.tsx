'use client';

import { useRef, useState, type FormEvent } from 'react';
import type { SystemTemplateImportPreview } from '@rpg/contracts/http/system-templates';
import { importSystemTemplate, previewSystemTemplateImport } from '../../api/system-templates';

export function SystemTemplateImport({ busy, run, onImported }: {
  busy: boolean; run: (operation: () => Promise<void>) => void; onImported: (systemId: string) => void;
}) {
  const [file, setFile] = useState<{ bundle: Record<string, unknown>; preview: SystemTemplateImportPreview['preview'] }>();
  const [name, setName] = useState('');
  const retry = useRef<{ name: string; request: string }>(null);

  function inspect(input: HTMLInputElement) {
    const selected = input.files?.[0];
    setFile(undefined);
    retry.current = null;
    if (!selected) return;
    run(async () => {
      try {
        const limit = 'O arquivo excede o tamanho permitido.';
        if (selected.size > 8_000_000) throw new Error(limit);
        const bundle = JSON.parse(await selected.text());
        if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) throw new Error('Selecione um pacote JSON do Bifrost.');
        if (new Blob([JSON.stringify(bundle)]).size > 2_000_000) throw new Error(limit);
        const { preview } = await previewSystemTemplateImport(bundle);
        setName(preview.title);
        setFile({ bundle, preview });
      } catch (error) {
        input.value = '';
        throw error;
      }
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newName = name.trim();
    if (!file || !newName) return;
    run(async () => {
      if (retry.current?.name !== newName) retry.current = { name: newName, request: crypto.randomUUID() };
      const imported = await importSystemTemplate({ bundle: file.bundle, name: newName, request_id: retry.current.request });
      onImported(imported.system_id);
    });
  }

  return <form className="admin-form" onSubmit={submit}>
    <fieldset disabled={busy}>
      <legend>Importação de pacote</legend>
      <label>Arquivo JSON<input type="file" accept=".json,application/json" onChange={event => inspect(event.currentTarget)} /></label>
      {file && <>
        <p role="status">Formato {file.preview.schema_version} · {file.preview.steps} etapa(s) de ficha · {file.preview.items} item(ns)</p>
        <label>Nome do sistema importado<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} /></label>
        <button className="button primary" type="submit" disabled={!name.trim()}>Importar como sistema privado</button>
      </>}
    </fieldset>
  </form>;
}
