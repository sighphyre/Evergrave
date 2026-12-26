import { describe, expect, it } from 'vitest';
import { welcome } from './welcome';
describe('welcome screen', () => { it('identifies the game and first milestone', () => { expect(welcome.title).toBe('Evergrave'); expect(welcome.status).toContain('The First Skeleton'); }); });
