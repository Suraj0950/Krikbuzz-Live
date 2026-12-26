import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { FanShirt } from '@/components/ui/FanShirt';
import { TextField } from '@/components/ui/TextField';
import { ApiError, errorMessage } from '@/services/api';
import { AuthBackdrop } from './AuthBackdrop';
import { useDocumentTitle } from './PageTitle';

export interface AuthField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'password';
  autoComplete: string;
  hint?: string;
}

interface AuthFormProps<Schema extends z.ZodType> {
  title: string;
  subtitle: string;
  submitLabel: string;
  fields: AuthField[];
  /** The same schema the server validates with. */
  schema: Schema;
  onSubmit: (values: z.output<Schema>) => Promise<void>;
  footer: ReactNode;
}

const FIELD_ICONS = { text: UserRound, email: Mail, password: LockKeyhole };

type FieldErrors = Record<string, string>;

function serverFieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return {};
  return Object.fromEntries((error.details as { path: string; message: string }[]).map(({ path, message }) => [path, message]));
}

export function AuthForm<Schema extends z.ZodType>({ title, subtitle, submitLabel, fields, schema, onSubmit, footer }: AuthFormProps<Schema>) {
  useDocumentTitle(title);
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setFormError(null);
    const parsed = schema.safeParse(Object.fromEntries(fields.map(({ name }) => [name, values[name] ?? ''])));
    if (!parsed.success) {
      const found: FieldErrors = {};
      for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
      setErrors(found);
      form.querySelector<HTMLInputElement>(`[name="${Object.keys(found)[0]}"]`)?.focus();
      return;
    }
    setErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setErrors(serverFieldErrors(error));
      setFormError(errorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Only signup asks for a name, and prints it on a shirt as the fan types.
  const shirtName = fields.some(({ name }) => name === 'name') ? (values.name ?? '') : null;

  return (
    <div className="relative isolate grid items-center gap-14 py-2 sm:py-8 lg:min-h-[calc(100dvh-12rem)] lg:grid-cols-[minmax(0,1fr)_28rem]">
      <AuthBackdrop shirtName={shirtName} />
      <div className="mx-auto w-full max-w-md animate-rise rounded-card glass ticket bg-stand/88! [--stub:4.5rem] lg:backdrop-blur-xl">
        <div className="h-1.5 bg-linear-to-r from-pitch to-lime" />
        <form noValidate onSubmit={(event) => void submit(event)} className="space-y-5 p-5 sm:p-8">
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
              <p className="mt-2 text-sm text-pretty text-ink/75 sm:text-base">{subtitle}</p>
            </div>
            {shirtName !== null && <FanShirt name={shirtName} className="size-24 lg:hidden" />}
          </div>
          {formError && <p role="alert" className="rounded-2xl border border-danger/30 bg-danger/12 px-4 py-3 text-sm text-danger">{formError}</p>}
          {fields.map(({ name, label, type, autoComplete, hint }) => (
            <TextField key={name} name={name} label={label} hint={hint} error={errors[name]} icon={FIELD_ICONS[type]} autoComplete={autoComplete} required
              type={type === 'password' && isPasswordVisible ? 'text' : type}
              value={values[name] ?? ''}
              onChange={(event) => { setValues({ ...values, [name]: event.target.value }); setErrors({ ...errors, [name]: '' }); }}
              trailing={type === 'password' && (
                <button type="button" onClick={() => setIsPasswordVisible(!isPasswordVisible)} aria-label={isPasswordVisible ? 'Hide password' : 'Show password'} className="grid size-10 place-items-center rounded-lg text-muted hover:text-ink">
                  {isPasswordVisible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
                </button>
              )} />
          ))}
          <Button type="submit" size="lg" isLoading={isSubmitting} className="group w-full">
            {submitLabel}
            {!isSubmitting && <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden />}
          </Button>
        </form>
        <p className="mx-5 flex h-(--stub) items-center justify-between gap-3 border-t-2 border-dashed border-white/15 text-sm text-ink/80 sm:mx-8">{footer}</p>
      </div>
    </div>
  );
}
