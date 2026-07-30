import { describe, it, expect, vi } from 'vitest'
import { Skeleton } from "@/components/skeleton"
import { render, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'

describe('Skeleton', () => {
    it('renderiza com a classe padrão e classes adicionais', () => {
        render(<Skeleton className="custom-class" />)
        const skeletonElement = screen.getByTestId('presentation')
        expect(skeletonElement).toHaveClass('bg-zinc-50/10 animate-pulse rounded-md custom-class')
    })
})