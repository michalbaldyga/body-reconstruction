Synthetic backups, containing no user data, exported by the repository's original code:

- `backup-v1.json`: `ec4a77b` (`src/db.ts` and `src/domain.ts`).
- `backup-v2.json`: `956239b` (`src/db.ts`, `src/domain.ts`, `src/catalog.ts`).

Each original database was populated with two distinct pain logs (including zero), a completed session, and a partially completed active session. V2 also includes a custom template with bilateral and unilateral exercises, different loads, and notes. Files were produced with the respective original `exportBackup()` and validated with its original schema; only `exportedAt` was fixed for reproducibility.
