import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

const VARIANTS = {
  main: 'justify-center min-h-10 max-sm:min-h-9 px-4.5 max-sm:px-3.5 rounded-[10px] font-medium bg-accent text-on-accent',
  text: 'min-h-8 max-sm:min-h-11 rounded-md text-left text-quiet hover:text-ink disabled:opacity-45',
  // Comes without a size, because it isn't the same everywhere.
  icon: 'justify-center shrink-0 rounded-[10px] text-quiet hover:text-ink hover:bg-faint',
};

export type LookButtonVariant = keyof typeof VARIANTS;

/** Also for links that look like a button. */
export function buttonLook(variant: LookButtonVariant, className?: string) {
  return cn('inline-flex items-center disabled:cursor-default', VARIANTS[variant], className);
}

interface ButtonProps extends ComponentProps<'button'> {
  variant: LookButtonVariant;
}

export function Button({ variant, className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={buttonLook(variant, className)} {...props} />;
}
