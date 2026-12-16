'use client';

import { useEffect, useState } from 'react';
import { formatDate } from '@playpeak/shared';
import { apiRequest } from '@/lib/api/browser-request';
import type { RoleChange } from './admin-types';
import { describeChange } from './team-labels';

/** The latest role changes in plain words, so everyone can see who changed whose access. Read again when `version` changes. */
export function TeamChanges({ version }: { version: number }) {
  const [changes, setChanges] = useState<RoleChange[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    void apiRequest<RoleChange[]>('GET', '/api/v1/admin/team/changes?limit=20').then((result) => {
      if (!current) return;
      setFailed(!result.ok);
      if (result.ok) setChanges(result.data);
    });
    return () => {
      current = false;
    };
  }, [version]);

  return (
    <section aria-labelledby="changes-heading" className="flex flex-col gap-3">
      <h2 id="changes-heading">Recent changes</h2>
      {failed ? <p className="text-ink-soft">We could not load the recent changes.</p> : null}
      {changes?.length === 0 ? <p className="text-ink-soft">No changes yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {changes?.map((change) => (
          <li key={change.id} className="rounded-field border border-rule bg-card px-4 py-3">
            {describeChange(change)} <span className="text-ink-soft">{formatDate(change.at)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
