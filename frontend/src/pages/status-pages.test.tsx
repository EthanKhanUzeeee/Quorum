import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { expect, test } from 'vitest';
import { NoAccessPage } from './no-access-page';
import { NotFoundPage } from './not-found-page';

/** The dashboard route stands in for `/`, so a click proves the button links home. */
function renderPage(page: 'not-found' | 'no-access') {
  render(
    <MemoryRouter initialEntries={[page === 'not-found' ? '/nowhere' : '/admin/roster']}>
      <Routes>
        <Route path="/" element={<p>Dashboard</p>} />
        <Route path="/nowhere" element={<NotFoundPage />} />
        <Route path="/admin/roster" element={<NoAccessPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('the not-found page explains the dead end and goes to the dashboard', async () => {
  renderPage('not-found');
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  expect(screen.getByText('This page does not exist.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Go to dashboard' }));
  expect(screen.getByText('Dashboard')).toBeInTheDocument();
});

test('the no-access page explains the admin rule and goes to the dashboard', async () => {
  renderPage('no-access');
  expect(screen.getByRole('heading', { name: 'No access' })).toBeInTheDocument();
  expect(screen.getByText('Only admins can open this page.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Go to dashboard' }));
  expect(screen.getByText('Dashboard')).toBeInTheDocument();
});
