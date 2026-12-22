import { BadRequestException } from '@nestjs/common';
import { ThresholdsController } from './thresholds.controller.js';
import { ThresholdsService } from './thresholds.service.js';

describe('ThresholdsController', () => {
  const findInForce = vi.fn().mockResolvedValue([]);
  const controller = new ThresholdsController({ findInForce } as unknown as ThresholdsService);

  beforeEach(() => findInForce.mockClear());

  it('passes a parsed date to the service', async () => {
    await controller.list('DE', 'DE_BLUE_CARD_STANDARD', '2026-06-01');
    expect(findInForce).toHaveBeenCalledWith({
      country: 'DE',
      code: 'DE_BLUE_CARD_STANDARD',
      on: new Date('2026-06-01T00:00:00.000Z'),
    });
  });

  it.each([
    ['de', undefined, undefined],
    [undefined, 'blue card', undefined],
    [undefined, undefined, '2026-02-30'],
  ])('rejects country=%s code=%s on=%s', async (country, code, on) => {
    await expect(controller.list(country, code, on)).rejects.toBeInstanceOf(BadRequestException);
    expect(findInForce).not.toHaveBeenCalled();
  });
});
