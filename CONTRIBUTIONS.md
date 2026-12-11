# Contribution and Review Process

## Current collaboration model

This capstone is being developed by **one learner working independently**. The repository does not claim multiple contributors, teammate approvals, independent peer reviews or peer evaluations that did not occur.

The course brief specifies a team of 3–4 learners and collaborative review. Solo development is a disclosed deviation from that course requirement; using feature branches and automated checks improves traceability but does not substitute for a real team or peer evaluation.

## Branching

- `main` is the integration branch and should remain deployable.
- Create a focused branch from `main` for each change, using prefixes such as `feat/`, `fix/`, `docs/` or `test/`.
- Do not develop directly on `main`.
- Keep changes scoped to one coherent outcome.
- Avoid force-pushing shared branches. If a rewrite is needed, inspect the branch and preserve required history.

## Commit conventions

Use concise conventional-style commit messages:

- `feat(scope): add a user-visible capability`
- `fix(scope): correct a defect`
- `test(scope): add regression coverage`
- `refactor(scope): simplify code without changing behavior`
- `docs(scope): update project guidance`
- `chore(scope): maintain tooling or configuration`

Each commit should describe one logical change. Do not commit credentials, local environment files, generated build output or unrelated formatting changes.

## Pull requests and self-review

Open a pull request for each feature or material fix, even when working alone. The PR description should include:

1. Problem and intended behavior.
2. Scope and affected components.
3. Database migration implications, if any.
4. Security and authorization implications.
5. Tests added or changed.
6. Exact verification results and any checks not run.
7. Deployment or configuration requirements.

Before merging, perform a documented self-review:

- Compare the full diff against the acceptance criteria.
- Check authorization, ownership, input validation and error handling.
- Check transaction boundaries and database constraints for concurrent operations.
- Search for duplicate or unused implementations before removing code.
- Confirm migrations are additive and safe for existing data.
- Run API lint, unit tests, E2E tests and build.
- Run client tests and production build when client files change.
- Confirm CI is green for the final PR head commit.
- Check documentation and environment examples.
- Review the deployed behavior separately; CI success is not production verification.

A self-review must be labelled as self-review. It must not be represented as peer approval.

## Review expectations if collaborators join later

If the course or project later adds collaborators:

- Give each person a separate GitHub account and meaningful scoped work.
- Require feature branches and pull requests.
- Ask another contributor to inspect the implementation and test evidence.
- Record real review comments and responses.
- Complete peer evaluations only from actual collaboration.
- Update this document to describe the real team and division of work.

Do not create placeholder contributors, fabricated commit attribution, artificial approvals or retrospective peer evaluations.

## Engineering governance

The project uses the [Agent Organization Handbook](https://github.com/davidbritonooko-lang/agent-org-handbook) as an engineering governance reference for requirements, architecture, database design, security, testing, operations, version control and documentation. The capstone brief remains the authority for project scope. Governance practices should improve correctness without introducing unnecessary architecture or features.
