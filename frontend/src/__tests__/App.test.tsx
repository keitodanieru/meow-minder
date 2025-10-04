import { render, screen } from '@testing-library/react';
import App from '../App';

describe('App Component', () => {
  it('renders MeowMinder heading', () => {
    render(<App />);
    const heading = screen.getByText('MeowMinder');
    expect(heading).toBeInTheDocument();
  });

  it('renders the tagline', () => {
    render(<App />);
    const tagline = screen.getByText('Task management with a purr-fect touch!');
    expect(tagline).toBeInTheDocument();
  });
});