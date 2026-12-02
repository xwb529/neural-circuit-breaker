# Third-party code

Original contracts, scripts, model and documentation are MIT licensed.

`vendor/reactive-lib-omni/` contains unmodified official Reactive Solidity interfaces and abstract bases. Provenance and exact commit are in its `UPSTREAM.md`. The upstream files are marked `SPDX-License-Identifier: UNLICENSED`, and the upstream tree fetched on 2026-11-17 has no LICENSE file. Their use as an official documented dependency is recorded here; this project's MIT license **does not relicense them**. Before public competition submission/distribution, obtain clarification of the official library's intended license or an appropriately licensed upstream release. Do not claim this dependency is MIT licensed.

Foundry binaries and foundryup are local development tools, ignored by git. They are downloaded from the official foundry-rs repositories. ethers and transitive dependency license notices remain in the installed npm packages; exact package versions and integrity hashes are pinned in `package-lock.json`.
