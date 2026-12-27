# PDF.js browser text extraction dependency
Mozilla PDF.js `pdfjs-dist@5.6.205`, Apache-2.0, official npm distribution and upstream [release](https://github.com/mozilla/pdf.js/releases/tag/v5.6.205).
Tarball: `npm pack pdfjs-dist@5.6.205 --ignore-scripts`, expected npm integrity:
`sha512-tlUj+2IDa7G1SbvBNN74UHRLJybZDWYom+k6p5KIZl7huBvsA4APi6mKL+zCxd3tLjN5hOOEE9Tv7VdzO88pfg==`.
Unmodified upstream bytes; filename extension changed from .mjs to .js solely for existing local HTTP MIME handling. No CDN, installation step, build changes or external fonts/CMaps/WASM. These two files are lazy-loaded for local text extraction only.
- pdf.min.js SHA-256: 2221020ea508479dcc1221f36f2731656339230097c69ba1f78802832c0ad685
- pdf.worker.min.js SHA-256: 51a2fd1ea47f1a9b0814e65e0c336c739c54957795ee774e8f93cb81e8028dd1
- LICENSE SHA-256: 0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594

Source and license notices retained. Update both files together, verify package integrity and run browser/security tests before shipping a new version. This is a pinned version, not a claim of perpetual vulnerability-free parsing.
