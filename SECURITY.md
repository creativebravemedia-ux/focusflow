# Security policy

## Supported versions

Only the latest version on `main` receives fixes.

## Reporting a vulnerability

Please do not open a public issue with the details. If this repository's **Security** tab offers **Report a vulnerability**, use it. Otherwise contact the maintainer through their GitHub profile. Include the steps to reproduce it and what an attacker could do.

## What to know

FocusFlow has no backend and stores data unencrypted in the browser's IndexedDB. Anyone who can use your browser profile, and any extension with access to the page, can read it. Exported backups are plain text.
