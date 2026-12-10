# Incremental catalog preparation
Provider-neutral deterministic reducer, isolated from the live site. Run per bounded marketplace/category partition. No provider API calls, AI calls, or publishing. Before activation: obtain production permission, validate provider ordering and affiliate links, implement a provider feed adapter, persistent storage, checkpoints, expiry and safe tombstone retention. Do not use sample data on the live website.
Tests: node --test catalog-delta.test.mjs ebay-import.test.mjs
Never commit developer credentials.
