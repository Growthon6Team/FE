import styled, { css } from 'styled-components';

export type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface StyledButtonProps {
  $variant: ButtonVariant;
  $size: ButtonSize;
  $fullWidth: boolean;
}

const variantStyles: Record<ButtonVariant, ReturnType<typeof css>> = {
  primary: css`
    border: 2px solid var(--color-bg-primary);
    background-color: var(--color-bg-primary);
    color: var(--color-text-inverse);

    &:active:not(:disabled) {
      border-color: var(--color-bg-primary-active);
      background-color: var(--color-bg-primary-active);
    }
  `,
  secondary: css`
    border: 2px solid var(--color-border);
    background-color: var(--color-bg-surface);
    color: var(--color-text-brand);

    &:active:not(:disabled) {
      background-color: var(--color-bg-subtle);
    }
  `,
  subtle: css`
    border: 1.5px solid var(--color-border-soft);
    background-color: var(--color-bg-subtle);
    color: var(--color-text-brand);

    &:active:not(:disabled) {
      background-color: var(--color-bg-muted);
    }
  `,
  ghost: css`
    border: 1.5px solid transparent;
    background-color: transparent;
    color: var(--color-text-brand);

    &:active:not(:disabled) {
      background-color: var(--color-bg-subtle);
    }
  `,
};

const sizeStyles: Record<ButtonSize, ReturnType<typeof css>> = {
  sm: css`
    min-height: 40px;
    padding: 8px 14px;
    font-size: var(--font-size-sm);
  `,
  md: css`
    min-height: 50px;
    padding: 12px 18px;
    font-size: 17px;
  `,
  lg: css`
    min-height: var(--button-height-lg);
    padding: 14px 20px;
    font-size: 20px;
  `,
};

export const StyledButton = styled.button<StyledButtonProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: ${({ $fullWidth }) => ($fullWidth ? '100%' : 'auto')};
  border-radius: var(--radius-md);
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  cursor: pointer;
  transition:
    background-color 0.14s ease,
    border-color 0.14s ease,
    opacity 0.14s ease;

  ${({ $variant }) => variantStyles[$variant]}
  ${({ $size }) => sizeStyles[$size]}

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;
