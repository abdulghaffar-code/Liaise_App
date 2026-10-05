/**
 * Development seed data (spec §41).
 *
 * NEVER runs automatically. Only invoked from the dashboard's dev-only
 * "Load sample data" action (guarded by __DEV__). Creates a realistic
 * multi-week dataset so reports, balances and history can be exercised.
 */

import { eq } from 'drizzle-orm';

import { db } from './client';
import { customers, expenseCategories, expenses, ledgerEntries, payments } from './schema';
import { multiplyRateQuantity, parseAmountToMinorUnits } from '@/utils/money';

function isoDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
// NOTE: local-date math (getFullYear etc.) is deliberate — ISO day strings
// must match the device's local calendar, not UTC.

export async function seedDevelopmentData(): Promise<void> {
  const now = new Date().toISOString();

  const insertedCustomers = await db
    .insert(customers)
    .values([
      { name: 'Ahmed Traders', phone: '0300-1234567', address: 'Main Bazaar', isActive: true, createdAt: now, updatedAt: now },
      { name: 'Bilal Store', phone: '0321-7654321', address: 'Saddar', isActive: true, createdAt: now, updatedAt: now },
      { name: 'Usman Kiryana', isActive: true, createdAt: now, updatedAt: now },
      { name: 'Old Customer (archived)', isActive: false, createdAt: now, updatedAt: now },
    ])
    .returning();

  const [ahmed, bilal, usman] = insertedCustomers;

  // Entries spread across the last ~35 days (crosses a month boundary).
  const entryPlan: { customerId: number; daysAgo: number; rateRupees: string; qty: string }[] = [
    { customerId: ahmed.id, daysAgo: 0, rateRupees: '150', qty: '10' },   // 1500
    { customerId: bilal.id, daysAgo: 0, rateRupees: '200', qty: '5' },    // 1000
    { customerId: ahmed.id, daysAgo: 1, rateRupees: '150', qty: '8' },    // 1200
    { customerId: usman.id, daysAgo: 2, rateRupees: '125.50', qty: '12' },// 1506
    { customerId: bilal.id, daysAgo: 3, rateRupees: '200', qty: '7.5' },  // 1500
    { customerId: ahmed.id, daysAgo: 10, rateRupees: '140', qty: '15' },  // 2100
    { customerId: usman.id, daysAgo: 20, rateRupees: '130', qty: '9' },   // 1170
    { customerId: bilal.id, daysAgo: 35, rateRupees: '190', qty: '11' },  // 2090
  ];

  await db.insert(ledgerEntries).values(
    entryPlan.map((e) => {
      const rate = parseAmountToMinorUnits(e.rateRupees) as number;
      const qty = Math.round(Number(e.qty) * 100);
      return {
        customerId: e.customerId,
        entryDate: isoDaysAgo(e.daysAgo),
        rate,
        quantity: qty,
        totalAmount: multiplyRateQuantity(rate, qty),
        notes: null as string | null,
        createdAt: now,
        updatedAt: now,
      };
    }),
  );

  await db.insert(payments).values([
    { customerId: ahmed.id, paymentDate: isoDaysAgo(0), amount: parseAmountToMinorUnits('1000') as number, notes: 'cash', createdAt: now, updatedAt: now },
    { customerId: bilal.id, paymentDate: isoDaysAgo(2), amount: parseAmountToMinorUnits('800') as number, notes: null, createdAt: now, updatedAt: now },
  ]);

  const categoryId = async (name: string): Promise<number | null> => {
    const [row] = await db
      .select({ id: expenseCategories.id })
      .from(expenseCategories)
      .where(eq(expenseCategories.name, name))
      .limit(1);
    return row?.id ?? null;
  };

  await db.insert(expenses).values([
    { categoryId: await categoryId('Transport'), title: 'Rickshaw fare', amount: 30000, expenseDate: isoDaysAgo(0), createdAt: now, updatedAt: now },
    { categoryId: await categoryId('Electricity / Bills'), title: 'Monthly bill', amount: 20000, expenseDate: isoDaysAgo(0), createdAt: now, updatedAt: now },
    { categoryId: await categoryId('Food'), title: 'Team lunch', amount: 45000, expenseDate: isoDaysAgo(1), createdAt: now, updatedAt: now },
    { categoryId: await categoryId('Purchase'), title: 'Stock purchase', amount: 500000, expenseDate: isoDaysAgo(5), createdAt: now, updatedAt: now },
  ]);
}
