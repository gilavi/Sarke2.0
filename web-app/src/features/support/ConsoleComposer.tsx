import { useRef, useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Paperclip, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { consoleClient as client } from './consoleClient';
import { supportApi, FILE_TYPES, SUPPORT_BUCKET, fileMime, type SupportFile } from './supportApi';
const api = supportApi(client);

export function ConsoleComposer({ threadId }: { threadId: string }) {
  const qc = useQueryClient(); const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(''); const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false); const [retry, setRetry] = useState(false);
  const pending = useRef<{ id: string; file: SupportFile | null; uploaded: boolean } | null>(null);
  async function send(e: FormEvent) {
    e.preventDefault(); if (busy || (!text.trim() && !file)) return;
    setBusy(true);
    try {
      const p = pending.current ?? { id: crypto.randomUUID(), file: null, uploaded: false }; pending.current = p;
      if (file && !p.file) p.file = await api.prepare(threadId, file.name, file.size);
      if (file && p.file && !p.uploaded) {
        const r = await client.storage.from(SUPPORT_BUCKET).upload(`${threadId}/${p.file.id}`, file, { contentType: p.file.mime, upsert: true });
        if (r.error) throw r.error; p.uploaded = true;
      }
      await api.send(threadId, p.id, text, p.file?.id ?? null);
      pending.current = null; setText(''); setFile(null); setRetry(false);
      await qc.invalidateQueries({ queryKey: ['support'] });
    } catch { setRetry(true); toast.error('გაგზავნა ვერ დადასტურდა. ხელახლა გაგზავნა დუბლიკატს არ შექმნის.'); }
    finally { setBusy(false); }
  }
  const locked = busy || retry;
  return <form className="console-composer" onSubmit={send}>
    {file && <div className="console-selected-file"><Paperclip size={16} />{file.name}<button type="button" aria-label="ფაილის მოხსნა" disabled={locked} onClick={() => setFile(null)}><X size={16} /></button></div>}
    {retry && <p className="console-error" role="alert">შეტყობინება შენახულია ამ ფანჯარაში. დააჭირე ხელახლა გაგზავნას.</p>}
    <div className="console-compose-row"><input ref={input} type="file" accept={FILE_TYPES} hidden onChange={e => {
      const next = e.target.files?.[0]; e.target.value = ''; if (!next) return;
      try { fileMime(next.name, next.size); setFile(next); } catch { toast.error('დაშვებულია ფოტო, PDF, TXT, MP4, DOCX, XLSX — მაქსიმუმ 10 მბ.'); }
    }} /><button type="button" aria-label="ფაილის მიმაგრება" disabled={locked} onClick={() => input.current?.click()}><Paperclip /></button>
      <textarea aria-label="შეტყობინება" placeholder="დაწერე პასუხი…" maxLength={6000} rows={2} disabled={locked} value={text} onChange={e => setText(e.target.value)} />
      <button className="primary" aria-label={retry ? 'ხელახლა გაგზავნა' : 'გაგზავნა'} disabled={busy || (!text.trim() && !file)}><Send size={20} />{busy ? 'იგზავნება…' : retry ? 'ხელახლა' : 'გაგზავნა'}</button></div>
    <small>ფაილი მაქსიმუმ 10 მბ · უცნობი ფაილები გახსნამდე შეამოწმე.</small>
  </form>;
}
