import React from 'react';
import renderHook from './test-hook';
import useStyling from '../useStyling';

describe('useStyling', () => {
  let ref;
  let theme;

  beforeEach(() => {
    ref = React.createRef();
    theme = { getStyle: jest.fn(), name: () => 'dark' };
  });

  test('should not throw when layout.visualization is undefined', async () => {
    const layout = { components: [] };
    await renderHook(ref, useStyling, [{ layout, theme, app: {} }]);
    expect(ref.current.result).toEqual(expect.objectContaining({ titleStyles: expect.any(Object) }));
    const objectPaths = theme.getStyle.mock.calls.map((c) => c[0]);
    expect(objectPaths).not.toContain('object.lineChart');
  });

  test('should map visualization to theme object type', async () => {
    const layout = { visualization: 'linechart', components: [] };
    await renderHook(ref, useStyling, [{ layout, theme, app: {} }]);
    expect(theme.getStyle).toHaveBeenCalledWith('object.lineChart', 'title.main', 'fontFamily');
  });
});
