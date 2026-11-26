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
    border: 1px solid var(--color-bg-primary);
    background-color: var(--color-bg-primary);
    color: var(--color-text-inverse);

    &:active:not(:disabled) {
      background-color: var(--color-bg-primary-active);
    }
  `,
  secondary: css`
    border: 1px solid var(--color-border);
    background-color: var(--color-bg-surface);
    color: var(--color-text-primary);

    &:active:not(:disabled) {
      background-color: var(--color-bg-subtle);
    }
  `,
  subtle: css`
    border: 1px solid var(--color-border);
    background-color: var(--color-bg-muted);
    color: var(--color-text-primary);

    &:active:not(:disabled) {
      background-color: var(--color-bg-placeholder);
    }
  `,
  ghost: css`
    border: 1px solid transparent;
    background-color: transparent;
    color: var(--color-text-secondary);

    &:active:not(:disabled) {
      background-color: var(--color-bg-subtle);
    }
  `,
};

const sizeStyles: Record<ButtonSize, ReturnType<typeof css>> = {
  sm: css`
    min-height: 36px;
    padding: 6px 14px;
    font-size: var(--font-size-sm);
  `,
  md: css`
    min-height: 48px;
    padding: 12px 18px;
    font-size: 16px;
  `,
  lg: css`
    min-height: var(--button-height-lg);
    padding: 14px 20px;
    font-size: var(--font-size-md);
  `,
};

export const StyledButton = styled.button<StyledButtonProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: ${({ $fullWidth }) => ($fullWidth ? '100%' : 'auto')};
  font-weight: 700;
  line-height: 1.25;
  text-align: center;
  cursor: pointer;
  transition: background-color 0.12s ease, opacity 0.12s ease;

  ${({ $variant }) => variantStyles[$variant]}
  ${({ $size }) => sizeStyles[$size]}

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
`;
