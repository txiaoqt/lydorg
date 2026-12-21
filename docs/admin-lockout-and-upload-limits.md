# C-01 and C-03 verification, 21 December 2026

Migration 20261221054417 applies to the Supabase project configured in this workspace. Release the updated admin frontend to expose the unlock menu and revised generic error message.

## C-01

Five failures in a rolling 15-minute window lock an active admin account for 15 minutes. Email and username share one counter. Attempts during lockout do not extend it. Success clears the counter. Existing sessions remain valid. Unknown identifiers and incorrect passwords return the same empty result. The UI explains the rule without confirming whether an account exists.

Super Admin → Administrators → More actions → Unlock sign-in clears an active lock. It does not reactivate suspended accounts. The RPC validates the session and role. Filter activity_logs by admin_sign_in_failed, admin_sign_in_locked or admin_sign_in_unlocked. The target is related_id when known. A failed attempt has no authenticated actor.

Y-CTRL-01 passed in a rolled-back transaction using a temporary admin. See supabase/tests/admin_sign_in_lockout.sql. The test simulates expiry and checks a non-Super Admin denial.

## C-03 with approved compatibility exceptions

| Bucket | MiB | Allowed uploads |
| --- | ---: | --- |
| brand-logo | 5 | JPEG, PNG, WebP, SVG |
| news-release-images | 5 | JPEG, PNG, WebP |
| organization-documents | 10 | PDF, JPEG, PNG, WebP |
| registration-seed-file | 10 | PDF |
| budget-request-files | 10 | PDF |
| liquidation-report-files | 10 | PDF |
| move-files | 10 | PDF, JPEG, PNG, DOCX |
| transparency-attachments | 10 | PDF, JPEG, PNG, DOCX |
| template-files | 15 | PDF, DOCX, XLSX, DOC, XLS |
| ypop-files | 10 | PDF, JPEG, PNG, DOCX, XLSX, DOC, TXT |

WebP supports news and profile images. SVG supports legacy logos. Template pickers support Excel and older Office formats. The template ceiling accommodates an existing file over 10 MiB. YPOP allows Excel proofs and mobile DOC/TXT attachments. The mobile picker may offer additional image formats outside this list. Browser limits can be narrower than the bucket ceiling.

Storage checks declared MIME type and size. This does not authenticate file contents. Existing objects and access policies were left unchanged.

Y-CTRL-03 live checks on news-release-images via the Storage client, bypassing browser validation

- Two bytes of text/plain returned HTTP 415, “mime type text/plain is not supported”.
- 5,242,881 bytes declared as image/png returned HTTP 413, “The object exceeded the maximum allowed size”.

All ten buckets had nonempty allowlists and positive size limits after migration.
