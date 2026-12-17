import { expect, test } from '@playwright/test';
import mongoose from 'mongoose';
import { withDatabase } from '../support/database';
import { logInAsAdmin } from '../support/people';

const { ObjectId } = mongoose.Types;
const SLUG = 'monopoly';
const SAYS = { name: 'Customers say' };

/**
 * Three more published reviews with words, put straight into the database (the review flow has its own test).
 * The seed already gives every game two or three demo reviews, so the summary may exist before this runs.
 */
async function addPublishedReviews(): Promise<void> {
  return withDatabase(async (db) => {
    const game = await db.collection('products').findOne({ slug: SLUG });
    const now = new Date();
    const docs = [
      'Great fun for the whole family.',
      'The pieces feel solid.',
      'Kids ask for it daily.',
    ].map((body, i) => ({
      productId: game!._id,
      userId: new ObjectId(),
      orderId: new ObjectId(),
      rating: 5,
      body,
      authorName: 'Asha',
      status: 'published',
      version: 0,
      createdAt: new Date(now.getTime() - i * 1000),
      updatedAt: now,
    }));
    await db.collection('reviews').insertMany(docs);
    await db
      .collection('products')
      .updateOne({ _id: game!._id }, { $inc: { ratingCount: 3, ratingSum: 15 } });
  });
}

test('a game with 3 or more reviews gets a labelled "Customers say" summary, and the team can hide it', async ({
  page,
}) => {
  await addPublishedReviews();

  // The first visit finds no summary and starts writing one; a later visit finds it.
  await page.goto(`/products/${SLUG}`);
  await expect(async () => {
    await page.reload();
    await expect(page.getByRole('heading', SAYS)).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  const card = page.getByRole('region', SAYS);
  await expect(card.getByText('AI-generated from customer reviews.')).toBeVisible();
  await expect(card.getByText(/Based on \d+ reviews/)).toBeVisible();
  await expect(
    card.getByRole('list', { name: 'What reviewers mention' }).getByRole('listitem').first(),
  ).toHaveText('Fun: high');

  // A phone shows the same card without sideways scrolling.
  await page.setViewportSize({ width: 375, height: 800 });
  await page.reload();
  await expect(page.getByRole('heading', SAYS)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  // The team hides it, and shoppers stop seeing it.
  await logInAsAdmin(page);
  await page.goto('/admin/reviews');
  // Other games have summaries too (earlier tests visited their pages), so every check stays inside this row.
  const rowOf = () =>
    page
      .getByRole('listitem')
      .filter({ hasText: 'Monopoly' })
      .filter({ has: page.getByRole('button', { name: 'Regenerate' }) });
  await expect(rowOf().getByText('Shown to shoppers.')).toBeVisible();
  await rowOf().getByRole('button', { name: 'Hide' }).click();
  await expect(rowOf().getByText('Hidden by the team. Shoppers do not see it.')).toBeVisible();
  await page.goto(`/products/${SLUG}`);
  await expect(page.getByRole('heading', { name: 'Reviews' })).toBeVisible();
  await expect(page.getByRole('heading', SAYS)).toHaveCount(0);

  // Shown again, then a review it used is taken down: it goes at once.
  await page.goto('/admin/reviews');
  await rowOf().getByRole('button', { name: 'Show' }).click();
  await expect(rowOf().getByText('Shown to shoppers.')).toBeVisible();
  await page.goto(`/products/${SLUG}`);
  await expect(page.getByRole('heading', SAYS)).toBeVisible();
  // Reject a review the summary actually used (it may have been written before the three above were added).
  await withDatabase(async (db) => {
    const game = await db.collection('products').findOne({ slug: SLUG });
    const stored = await db.collection('review_summaries').findOne({ productId: game!._id });
    const used = new ObjectId(String(stored!.sources[0]).split(':')[0]);
    await db.collection('reviews').updateOne({ _id: used }, { $set: { status: 'rejected' } });
  });
  await page.reload();
  await expect(page.getByRole('heading', SAYS)).toHaveCount(0);
});
