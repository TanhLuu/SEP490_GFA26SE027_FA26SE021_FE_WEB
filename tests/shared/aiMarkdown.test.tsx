import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AiMarkdown } from '@/shared/ui/AiMarkdown';

it('blocks HTML, dangerous links, credentials, local navigation and model image requests', () => {
  const { container } = render(
    <AiMarkdown>{`<script>alert('unsafe')</script>

[Web hợp lệ](https://example.com/path) và https://example.org

[JavaScript](javascript:alert(1)) [Tệp](file:///etc/passwd) [Dữ liệu](data:text/html,unsafe) [Nội bộ](/admin) [Có mật khẩu](https://user:secret@example.com)

![Ảnh ngoài](https://tracking.example/pixel)

<img src="https://tracking.example/raw" onerror="alert(1)">

<iframe src="https://example.com"></iframe>`}</AiMarkdown>,
  );
  const links = screen.getAllByRole('link');
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute('href', 'https://example.com/path');
  for (const link of links) {
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  }
  expect(container.querySelector('script,img,iframe,object,embed')).toBeNull();
  expect(screen.getByText('Ảnh ngoài')).toBeInTheDocument();
});
