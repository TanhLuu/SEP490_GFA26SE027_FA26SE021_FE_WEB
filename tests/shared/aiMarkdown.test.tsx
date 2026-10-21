import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AiMarkdown } from '@/shared/ui/AiMarkdown';

it('formats headings, nested emphasis, lists, quotes, tables, task lists and line breaks', () => {
  const { container } = render(
    <AiMarkdown>{`## Chương trình Cầu nối xanh

1. **Phí tham dự:** *Miễn phí* và **không _đặt cọc_**.
2. Tối đa 2 người mỗi doanh nghiệp.
   - Mang thông tin liên hệ.

> Giờ Việt Nam.

| Nội dung | Giá trị |
| --- | --- |
| Doanh nghiệp | **18** |

- [x] Đã xác nhận
- [ ] Chưa gửi

~~Thông tin cũ~~

Dòng thứ nhất
Dòng thứ hai`}</AiMarkdown>,
  );
  expect(screen.getByRole('heading', { name: 'Chương trình Cầu nối xanh' })).toBeInTheDocument();
  expect(screen.getByText('Phí tham dự:').tagName).toBe('STRONG');
  expect(screen.getByText('Miễn phí').tagName).toBe('EM');
  expect(container.querySelector('ol li ul')).not.toBeNull();
  expect(container.querySelector('blockquote')).toHaveTextContent('Giờ Việt Nam.');
  expect(screen.getByRole('table')).toHaveTextContent('18');
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  for (const checkbox of screen.getAllByRole('checkbox')) expect(checkbox).toBeDisabled();
  expect(container.querySelector('del')).toHaveTextContent('Thông tin cũ');
  expect(container.querySelector('br')).not.toBeNull();
  expect(container).not.toHaveTextContent('**Phí tham dự:**');
});

it('keeps code, escaped punctuation, money and unfinished syntax intact', () => {
  const { container } = render(
    <AiMarkdown>
      {
        'Giá 1.200.000 đồng. Dấu \\*\\*giữ nguyên\\*\\* và `**mã**`.\n\n```html\n<script>**giữ trong mã**</script>\n```\n\n**Chưa hoàn tất'
      }
    </AiMarkdown>,
  );
  expect(container).toHaveTextContent('1.200.000 đồng');
  expect(container).toHaveTextContent('**giữ nguyên**');
  expect(container.querySelector('code')).toHaveTextContent('**mã**');
  expect(container.querySelector('pre')).toHaveTextContent('<script>**giữ trong mã**</script>');
  expect(container.querySelector('script')).toBeNull();
  expect(container).toHaveTextContent('**Chưa hoàn tất');
});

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
