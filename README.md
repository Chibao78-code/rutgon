# rutgon

A small URL shortener, built test-first, used to learn and showcase a complete CI/CD and GitOps pipeline: GitHub Actions, containers, Kubernetes (kind, then Amazon EKS), Argo CD and Terraform.

> Status: early development. The repository is being built task by task, each task through its own pull request.

## What it does

- Create a short link from a long URL, with an optional custom code.
- `GET /r/<code>` redirects with HTTP 302 and counts the click.
- List recent links. Delete a link with an admin token.

## Stack

| Part | Choice |
|---|---|
| api | Node.js 26, TypeScript, Fastify, PostgreSQL |
| web | React, Vite |
| Tests | Vitest, Testcontainers (real PostgreSQL in integration tests) |
| Delivery | GitHub Actions, Docker, Helm, Argo CD, Terraform on AWS |

## Repository layout

```
api/        Fastify service (src/, test/)
web/        React + Vite page (src/, test/)
scripts/    helper scripts used by the Makefile
docs/       adr/ (decisions), runbooks/, evidence/
Makefile    the single entry point for local work and CI
```

## Quick start

Requirements: Linux, macOS or WSL2 Ubuntu, Node.js 26 (`nvm use` reads `.nvmrc`), Docker, make.

```bash
make check-tools   # verify required tools
make install       # npm ci for api and web
make test          # unit tests
npm --prefix api run dev
curl -s http://localhost:3000/health
```

Run `make help` to list every command.

## Decisions

Architecture decisions are recorded in [docs/adr](docs/adr/).

## License

[MIT](LICENSE)
