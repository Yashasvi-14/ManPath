import type { InputHTMLAttributes, Ref } from 'react'
import { cn } from '@/lib/cn'
import { inputStyles } from '@/components/ui/inputStyles'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>
}

export function Input({ className, ...props }: InputProps) {
  return <input className={cn(inputStyles, className)} {...props} />
}
