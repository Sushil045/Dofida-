import test from 'node:test';
import assert from 'node:assert/strict';
import {createScope} from './scope.js';

test('scope starts empty and supports adding each service only once',()=>{
  const scope=createScope(); assert.deepEqual(scope.items(),[]);
  scope.add('listing'); scope.add('listing'); assert.deepEqual(scope.items().map(x=>x.id),['listing']);
});
test('toggling last item leaves an empty scope',()=>{
  const scope=createScope(); scope.toggle('films'); assert.equal(scope.has('films'),true);
  scope.toggle('films'); assert.deepEqual(scope.items(),[]);
});
test('scope is canonically ordered and ignores unknown IDs',()=>{
  const scope=createScope(); scope.add('films'); scope.add('aplus'); scope.add('listing'); scope.add('<script>');
  assert.deepEqual(scope.items().map(x=>x.id),['listing','aplus','films']);
});
test('instances and returned arrays do not share mutable state',()=>{
  const a=createScope(),b=createScope(); a.add('listing');
  const items=a.items();items.pop();assert.equal(a.items().length,1);assert.equal(b.items().length,0);
});
