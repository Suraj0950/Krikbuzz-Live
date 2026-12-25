import { Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { z } from 'zod';
import { Button } from '@/components/ui/Button';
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

  return (
    <div className="relative isolate grid items-center gap-14 py-4 sm:py-10 lg:min-h-[calc(100dvh-14rem)] lg:grid-cols-[minmax(0,1fr)_27rem]">
      <AuthBackdrop />
      <div className="mx-auto w-full max-w-md lg:order-last">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-ink/80">{subtitle}</p>
      <form noValidate onSubmit={(event) => void submit(event)} className="mt-7 space-y-5 rounded-card border border-line/70 bg-card/90 p-5 shadow-card backdrop-blur-xl sm:p-7">
        {formError && <p role="alert" className="rounded-xl bg-danger/12 px-4 py-3 text-sm text-danger">{formError}</p>}
        {fields.map(({ name, label, type, autoComplete, hint }) => (
          <TextField key={name} name={name} label={label} hint={hint} error={errors[name]} autoComplete={autoComplete} required
            type={type === 'password' && isPasswordVisible ? 'text' : type}
            value={values[name] ?? ''}
            onChange={(event) => { setValues({ ...values, [name]: event.target.value }); setErrors({ ...errors, [name]: '' }); }}
            trailing={type === 'password' && (
              <button type="button" onClick={() => setIsPasswordVisible(!isPasswordVisible)} aria-label={isPasswordVisible ? 'Hide password' : 'Show password'} className="grid size-10 place-items-center rounded-lg text-muted hover:text-ink">
                {isPasswordVisible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
              </button>
            )} />
        ))}
        <Button type="submit" isLoading={isSubmitting} className="w-full">{submitLabel}</Button>
      </form>
      <p className="mt-5 text-center text-sm text-ink/80">{footer}</p>
      </div>
    </div>
  );
}
