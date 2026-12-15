import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { FileDrop } from './file-drop';

const MB = 1024 * 1024;

function drop(name: string, sizeBytes: number) {
  const onFile = vi.fn();
  render(<FileDrop onFile={onFile} />);
  const file = new File(['x'], name);
  Object.defineProperty(file, 'size', { value: sizeBytes });
  fireEvent.drop(screen.getByRole('button', { name: /upload file/i }), {
    dataTransfer: { files: [file] },
  });
  return onFile;
}

test('rejects an 11 MB file before upload', () => {
  const onFile = drop('budget.pdf', 11 * MB);
  expect(screen.getByRole('alert')).toHaveTextContent('File over 10 MB');
  expect(onFile).not.toHaveBeenCalled();
});

test('rejects a wrong file type', () => {
  const onFile = drop('notes.docx', 1);
  expect(screen.getByRole('alert')).toHaveTextContent('Unsupported file type');
  expect(onFile).not.toHaveBeenCalled();
});

test('accepts an allowed file at the limit', () => {
  const onFile = drop('RECEIPT.JPG', 10 * MB);
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(onFile).toHaveBeenCalledOnce();
});
