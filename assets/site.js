window.addEventListener('DOMContentLoaded', () => {
  if (!window.PagefindUI) return;
  new PagefindUI({
    element: '#search',
    showSubResults: true,
    showImages: false,
    translations: { placeholder: '搜索语法…' },
  });
});
