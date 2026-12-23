import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { newHandoverCode, planTickets, promisedTime } from '../src/modules/orders/orders.rules';

describe('order rules', () => {
  it('promised time uses the longest prep time, not the sum, plus 3 minutes', () => {
    const placed = new Date('2026-12-23T14:30:00.000Z');
    assert.equal(promisedTime(placed, [12]).toISOString(), '2026-12-23T14:45:00.000Z');
    assert.equal(promisedTime(placed, [12, 18]).toISOString(), '2026-12-23T14:51:00.000Z');
  });

  it('handover code is always 4 digits and never one already in use', () => {
    for (let i = 0; i < 2000; i++) assert.match(newHandoverCode(new Set()), /^\d{4}$/);

    const allButOne = new Set(Array.from({ length: 10_000 }, (_, i) => String(i).padStart(4, '0')));
    allButOne.delete('0427');
    assert.equal(newHandoverCode(allButOne), '0427');
    allButOne.add('0427');
    assert.throws(() => newHandoverCode(allButOne));
  });

  it('makes one ticket per station with every base that station cooks', () => {
    const plan = planTickets([
      { orderLineId: 'l1', quantity: 2, bases: [{ basePrepId: 'dal', stationId: 'curry' }] },
      {
        orderLineId: 'l2',
        quantity: 1,
        bases: [
          { basePrepId: 'gravy', stationId: 'curry' },
          { basePrepId: 'fries', stationId: 'fry' },
        ],
      },
    ]);
    assert.deepEqual([...plan.keys()].sort(), ['curry', 'fry']);
    assert.deepEqual(plan.get('curry'), [
      { basePrepId: 'dal', orderLineId: 'l1', quantity: 2 },
      { basePrepId: 'gravy', orderLineId: 'l2', quantity: 1 },
    ]);
    assert.deepEqual(plan.get('fry'), [{ basePrepId: 'fries', orderLineId: 'l2', quantity: 1 }]);
  });
});
