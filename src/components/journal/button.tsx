import { cloneElement, isValidElement, type ComponentProps } from 'react';
import clsx from 'clsx';

type Props = ComponentProps<'button'> & {
  variant?: 'outline' | 'ghost';
  size?: 'sm' | 'icon';
  asChild?: boolean;
};

export function Button({ asChild, variant, size, type = 'button', className, children, ...rest }: Props) {
  const style = clsx('j-button', variant, size, className);
  if (asChild && isValidElement<{ className?: string }>(children)) {
    return cloneElement(children, { className: clsx(style, children.props.className) });
  }
  return (
    <button type={type} className={style} {...rest}>
      {children}
    </button>
  );
}
