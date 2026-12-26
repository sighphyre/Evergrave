import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { welcome } from './welcome.ts';
describe('welcome screen', () => { it('identifies the game and first milestone', () => { assert.equal(welcome.title, 'Evergrave'); assert.ok(welcome.status.includes('The First Skeleton')); }); });
