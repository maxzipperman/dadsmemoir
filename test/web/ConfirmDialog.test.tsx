import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfirmDialog } from '../../src/web/ui/ConfirmDialog'

describe('ConfirmDialog', () => {
  it('shows the remove copy and does nothing on "No, keep it"', async () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()
    render(<ConfirmDialog open onConfirm={onConfirm} onCancel={onCancel} />)
    expect(screen.getByText('Remove this? You can get it back later from Settings → Recently removed.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'No, keep it' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Yes, remove it' }))
    expect(onConfirm).toHaveBeenCalled()
  })
})
