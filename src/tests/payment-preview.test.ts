import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCustomerWithSummary } from '../db/repositories/customer-repository';
import { getPayment } from '../db/repositories/payment-repository';
import { getOutstanding } from '../services/payment-service';

vi.mock('../db/repositories/customer-repository', () => ({ getCustomerWithSummary: vi.fn() }));
vi.mock('../db/repositories/payment-repository', () => ({
  getPayment: vi.fn(), createPayment: vi.fn(), updatePayment: vi.fn(), deletePayment: vi.fn(),
}));

beforeEach(() => vi.resetAllMocks());
describe('payment edit balance preview', () => {
  it('excludes the original payment before subtracting its replacement', async () => {
    vi.mocked(getCustomerWithSummary).mockResolvedValue({ outstandingMinor: 70000 } as NonNullable<Awaited<ReturnType<typeof getCustomerWithSummary>>>);
    vi.mocked(getPayment).mockResolvedValue({ customerId: 1, amount: 30000 } as NonNullable<Awaited<ReturnType<typeof getPayment>>>);
    expect(await getOutstanding(1, 12) - 30000).toBe(70000);
    expect(await getOutstanding(1, 12) - 40000).toBe(60000);
  });

  it('does not add the original payment when moving it to another customer', async () => {
    vi.mocked(getCustomerWithSummary).mockResolvedValue({ outstandingMinor: 50000 } as NonNullable<Awaited<ReturnType<typeof getCustomerWithSummary>>>);
    vi.mocked(getPayment).mockResolvedValue({ customerId: 1, amount: 30000 } as NonNullable<Awaited<ReturnType<typeof getPayment>>>);
    expect(await getOutstanding(2, 12) - 30000).toBe(20000);
    expect(await getOutstanding(2)).toBe(50000);
  });
});
