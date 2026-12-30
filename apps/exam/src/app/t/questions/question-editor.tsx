'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useBusyAction } from '@/lib/ui/use-busy-action';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass, panelClass } from '@/components/ui/styles';
import {
  QUESTION_TYPES,
  TYPE_LABEL,
  tamilProgress,
  type QuestionPayload,
  type QuestionType,
} from '@/lib/questions/payload';
import type { Taxonomy } from '@/lib/questions/queries';
import { uploadQuestionImage } from '@/lib/questions/upload-image';
import { createClient } from '@/lib/supabase/client';
import { duplicateQuestion, saveQuestion, setQuestionArchived } from './actions';
import { MarkdownField, NumericEditor, OptionsEditor } from './editor-fields';
import { LangSwitch, QuestionPreview, SyllabusPanel } from './editor-panels';

export interface EditorProps {
  questionId: string | null;
  number: number | null;
  versionNo: number;
  inUse: boolean;
  canEdit: boolean;
  archived: boolean;
  initial: QuestionPayload;
  taxonomy: Taxonomy;
  mediaUrls: Record<string, string>;
}

type Notice = { tone: 'ok' | 'err'; text: string } | null;
const asText = (v: string | number | null | undefined) => (v === null || v === undefined ? '' : String(v));

/** The question editor (PLAN §8.3, mockup "t-edit"). Non-owners get a read-only view with Duplicate. */
export function QuestionEditor(props: EditorProps) {
  const { questionId, number, versionNo, inUse, canEdit, archived, taxonomy } = props;
  const router = useRouter();
  const [q, setQ] = useState<QuestionPayload>(props.initial);
  const [lang, setLang] = useState<'en' | 'ta'>('en');
  const [mediaUrls, setMediaUrls] = useState(props.mediaUrls);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<Notice>(null);
  const [dirty, setDirty] = useState(false);
  const { pending, run, isBusy } = useBusyAction<'save' | 'duplicate' | 'archive'>();
  // Nearly every question has one correct answer, so the type switch stays folded away unless it is in use.
  const [showTypes, setShowTypes] = useState(props.initial.type !== 'single');
  const fileInput = useRef<HTMLInputElement>(null);
  const imageResolver = useRef<((md: string | null) => void) | null>(null);
  const readOnly = !canEdit || archived;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = (patch: Partial<QuestionPayload>) => {
    setQ((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const changeType = (type: QuestionType) => {
    if (type === q.type) return;
    const options = q.options ?? [];
    // Going to single keeps only the first marked answer.
    const firstCorrect = options.findIndex((o) => o.correct);
    change({
      type,
      options:
        type === 'single'
          ? options.map((o, i) => ({ ...o, correct: i === Math.max(0, firstCorrect) }))
          : options,
    });
  };

  /** Pick a file, upload it, and resolve with the markdown to insert (or null). */
  function pickImage(): Promise<string | null> {
    return new Promise((resolve) => {
      imageResolver.current = resolve;
      fileInput.current?.click();
    });
  }

  async function onFile(file: File | undefined) {
    const resolve = imageResolver.current;
    imageResolver.current = null;
    if (fileInput.current) fileInput.current.value = '';
    if (!file) return resolve?.(null);
    setNotice(null);
    const result = await uploadQuestionImage(createClient(), file);
    if (!result.ok) {
      setNotice({ tone: 'err', text: result.message });
      return resolve?.(null);
    }
    setMediaUrls((m) => ({ ...m, [result.name]: result.url }));
    resolve?.(`![image](media:${result.name})`);
  }

  function save() {
    setNotice(null);
    run('save', async () => {
      const result = await saveQuestion(questionId, q);
      if (!result.ok) {
        setErrors(result.fields ?? {});
        setNotice({ tone: 'err', text: result.message });
        return;
      }
      setErrors({});
      setDirty(false);
      if (!questionId) {
        router.replace(`/t/questions/${result.questionId}?saved=1`);
        return;
      }
      setNotice({
        tone: 'ok',
        text: result.newVersion
          ? `Saved as version ${result.versionNo}. Tests that used the old version keep it.`
          : 'Saved.',
      });
      router.refresh();
    });
  }

  function duplicate() {
    run('duplicate', async () => {
      const result = await duplicateQuestion(questionId!);
      if (!result.ok) setNotice({ tone: 'err', text: result.message });
      else router.push(`/t/questions/${result.questionId}?copied=1`);
    });
  }

  function archive(next: boolean) {
    run('archive', async () => {
      const result = await setQuestionArchived(questionId!, next);
      if (!result.ok) setNotice({ tone: 'err', text: result.message });
      else router.refresh();
    });
  }

  const progress = tamilProgress(q);
  const ta = lang === 'ta';
  const saveLabel = !questionId ? 'Save question' : inUse ? `Save as v${versionNo + 1}` : 'Save';

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/t/questions" className="text-sm font-semibold text-ink-2 no-underline hover:underline">
          ← Question bank
        </Link>
        <h1 className="ml-2 font-serif text-[24px] leading-tight font-bold tracking-tight">
          {number ? `Q-${number}` : 'New question'}
          {number ? <span className="ml-2 text-sm font-normal text-ink-3">v{versionNo}</span> : null}
        </h1>
        <span className="flex-1" />
        {questionId && canEdit ? (
          <button
            type="button"
            className={buttonClass('ghost')}
            onClick={() => archive(!archived)}
            disabled={pending}
            aria-busy={isBusy('archive')}
          >
            {archived ? 'Restore' : 'Archive'}
          </button>
        ) : null}
        {questionId ? (
          <button type="button" className={buttonClass()} onClick={duplicate} disabled={pending} aria-busy={isBusy('duplicate')}>
            Duplicate
          </button>
        ) : null}
        {readOnly ? null : (
          <>
            <Link href="/t/questions" className={buttonClass()}>
              Cancel
            </Link>
            <button type="button" className={buttonClass('primary')} onClick={save} disabled={pending} aria-busy={isBusy('save')}>
              {isBusy('save') ? 'Saving…' : saveLabel}
            </button>
          </>
        )}
      </div>

      {notice ? (
        <Alert tone={notice.tone} live>
          {notice.text}
        </Alert>
      ) : null}
      {!canEdit ? (
        <Alert tone="info">
          This question belongs to another teacher. Duplicate it to make your own copy that you can edit.
        </Alert>
      ) : archived ? (
        <Alert tone="info">
          This question is archived: it is hidden from the bank but kept in every test that uses it. Restore
          it to edit.
        </Alert>
      ) : inUse ? (
        <Alert tone="warn">
          This question is used in a test. Saving creates <b>version {versionNo + 1}</b>; tests keep version{' '}
          {versionNo}, so their results don&apos;t change.
        </Alert>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <fieldset className={`${panelClass} flex flex-col gap-4 p-[18px]`} disabled={readOnly}>
          <legend className="sr-only">Question content</legend>
          {showTypes ? (
            <div
              role="radiogroup"
              aria-label="Answer type"
              className="inline-flex flex-wrap gap-0.5 self-start rounded-[8px] bg-sunk p-0.5"
            >
              {QUESTION_TYPES.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={q.type === t}
                  onClick={() => changeType(t)}
                  disabled={readOnly || (inUse && t !== q.type)}
                  className="min-h-8 rounded-[6px] px-3 text-[13px] font-semibold text-ink-3 aria-checked:bg-surface aria-checked:text-ink aria-checked:shadow-sm disabled:opacity-50"
                >
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-xs text-ink-3">
              Students choose one answer.{' '}
              {readOnly ? null : (
                <button
                  type="button"
                  className="font-semibold text-brand-700 underline underline-offset-2"
                  onClick={() => setShowTypes(true)}
                >
                  Other answer types
                </button>
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <LangSwitch
              value={lang}
              onChange={setLang}
              label="Editing language"
              tamilNote={`${progress.filled} of ${progress.total}`}
            />
            <span className="text-xs text-ink-3">
              English is required. Blank Tamil fields show the English text.
            </span>
          </div>

          <MarkdownField
            key={`stem-${lang}`}
            label={ta ? 'Question (Tamil)' : 'Question'}
            lang={lang}
            rows={5}
            value={asText(ta ? q.stem_ta : q.stem)}
            placeholder={ta ? q.stem || 'Tamil text' : 'Type the question. Use $…$ for maths.'}
            onChange={(v) => change(ta ? { stem_ta: v } : { stem: v })}
            error={ta ? undefined : errors.stem}
            onImage={pickImage}
            disabled={readOnly}
          />

          {q.type === 'numeric' ? (
            <NumericEditor
              min={asText(q.numeric_min)}
              max={asText(q.numeric_max)}
              onChange={(min, max) => change({ numeric_min: min, numeric_max: max })}
              error={errors.numeric_min ?? errors.numeric_max}
              disabled={readOnly}
            />
          ) : (
            <OptionsEditor
              type={q.type}
              lang={lang}
              options={q.options ?? []}
              onChange={(options) => change({ options })}
              error={errors.options ?? Object.entries(errors).find(([k]) => k.startsWith('options.'))?.[1]}
              disabled={readOnly}
            />
          )}

          <MarkdownField
            key={`expl-${lang}`}
            label={ta ? 'Explanation (Tamil)' : 'Explanation (shown after results are released)'}
            lang={lang}
            rows={3}
            value={asText(ta ? q.explanation_ta : q.explanation)}
            placeholder={ta ? q.explanation || 'Tamil text' : 'Optional: how to get the answer.'}
            onChange={(v) => change(ta ? { explanation_ta: v } : { explanation: v })}
            onImage={pickImage}
            disabled={readOnly}
          />
        </fieldset>

        <div className="flex flex-col gap-4">
          <QuestionPreview q={q} mediaUrls={mediaUrls} />
          <SyllabusPanel q={q} taxonomy={taxonomy} onChange={change} errors={errors} disabled={readOnly} />
        </div>
      </div>

      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => onFile(e.target.files?.[0])}
      />
    </>
  );
}
