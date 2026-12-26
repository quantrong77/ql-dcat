import { describe, expect, it } from 'vitest';
import { renderNav } from '../src/components/nav.js';
import { parseRoute } from '../src/router.js';

describe('renderNav', () => {
  it('shows Quản trị only to admins', () => {
    expect(renderNav('dashboard', { perms: ['read', 'admin'], roles: ['ADMIN'], email: 'a@x' })).toContain('#/quan-tri');
    expect(renderNav('dashboard', { perms: ['read'], roles: ['QLDCAT'], email: 'b@x' })).not.toContain('#/quan-tri');
  });
  it('keeps account details out of the menu (they live in the header)', () => {
    const html = renderNav('dashboard', { perms: [], roles: [], ho_ten: 'Người Thử' });
    expect(html).not.toContain('Người Thử');
    expect(html).not.toContain('data-signout');
  });
  it('routes #/quan-tri', () => {
    expect(parseRoute('#/quan-tri')).toEqual({ name: 'quantri', params: {} });
  });
});
